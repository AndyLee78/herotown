import { retirementRules } from './data'
import type { BuildingId, GameState } from './game'
import type { Hero, StatKey } from './types'

// What a retiree does for the building they look after (Docs/retreat.md):
// the better the two stats the job asks for, the bigger the bonus (2026-12-21).

export function postStats(building: BuildingId): StatKey[] {
  return (retirementRules.postStats as Partial<Record<BuildingId, StatKey[]>>)[building] ?? []
}

// The average of the job's two stats.
export function postAbility(hero: Hero, building: BuildingId): number {
  const keys = postStats(building)
  return keys.length ? keys.reduce((sum, key) => sum + (hero.stats?.[key] ?? 0), 0) / keys.length : 0
}

// `min` for an unskilled keeper, up to `max` for a master.
export function postScale(hero: Hero, building: BuildingId): number {
  const { from, to, min, max } = retirementRules.ability
  const share = Math.max(0, Math.min(1, (postAbility(hero, building) - from) / (to - from)))
  return min + (max - min) * share
}

export function postBonus(hero: Hero, building: BuildingId): number {
  const bonus = retirementRules.bonus[building] * postScale(hero, building)
  // Visitor potential is counted in whole points.
  return building === 'inn' ? Math.round(bonus) : bonus
}

// The bonus a building gets from the retiree running it, or 0.
export function retireeBonus(state: Pick<GameState, 'retirees'>, building: BuildingId): number {
  const keeper = (state.retirees ?? []).find((retiree) => retiree.building === building)
  return keeper ? postBonus(keeper.hero, building) : 0
}

// The standing building nobody looks after that suits a retiree best.
export function bestPost(state: Pick<GameState, 'retirees' | 'buildings'>, hero: Hero): BuildingId | null {
  const free = (Object.keys(retirementRules.bonus) as BuildingId[]).filter((id) => retirementRules.bonus[id] > 0 && state.buildings[id] > 0
    && !(state.retirees ?? []).some((other) => other.building === id && other.hero.id !== hero.id))
  return free.sort((a, b) => postAbility(hero, b) - postAbility(hero, a))[0] ?? null
}

// The bonus as the screen shows it: a percentage to one decimal, or whole points for the inn.
export function shownBonus(hero: Hero, building: BuildingId): number {
  const value = postBonus(hero, building)
  return building === 'inn' ? value : Math.round(value * 1000) / 10
}

type Posts = Pick<GameState, 'retirees' | 'buildings'>

// Standing buildings a retiree can look after.
export function openPosts(state: Posts): BuildingId[] {
  return (Object.keys(retirementRules.bonus) as BuildingId[]).filter((id) => retirementRules.bonus[id] > 0 && state.buildings[id] > 0)
}

const gap = (a: number, b: number) => Math.round((a - b) * 10) / 10

// Every post for one retiree beside whoever holds it now (2026-12-22): their
// own post first, then where they would add the most. `gain` is the change in
// the shown bonus if they took over; without a keeper that is the whole bonus.
export type PostOption = { building: BuildingId; value: number; keeper: Hero | null; gain: number; own: boolean }

export function comparePosts(state: Posts, hero: Hero): PostOption[] {
  const rows = openPosts(state).map((building) => {
    const holder = state.retirees.find((retiree) => retiree.building === building)?.hero ?? null
    const own = holder?.id === hero.id
    const value = shownBonus(hero, building)
    // Bonuses differ in size from job to job, so they are ranked by the multiplier.
    const added = postScale(hero, building) - (holder && !own ? postScale(holder, building) : 0)
    return { building, value, keeper: own ? null : holder, gain: own ? 0 : gap(value, holder ? shownBonus(holder, building) : 0), own, added }
  })
  return rows.sort((a, b) => Number(b.own) - Number(a.own) || b.added - a.added).map(({ added: _, ...row }) => row)
}

// Every retiree for one post, the best at it first. `gain` is against the keeper.
export type KeeperOption = { hero: Hero; value: number; post: BuildingId | null; gain: number; own: boolean }

export function compareKeepers(state: Posts, building: BuildingId): KeeperOption[] {
  const holder = state.retirees.find((retiree) => retiree.building === building)?.hero ?? null
  const base = holder ? shownBonus(holder, building) : 0
  return state.retirees
    .map(({ hero, building: post }) => ({ hero, value: shownBonus(hero, building), post, gain: gap(shownBonus(hero, building), base), own: hero.id === holder?.id }))
    .sort((a, b) => postAbility(b.hero, building) - postAbility(a.hero, building))
}

// A retiree without a post who would do better than the keeper, or fill an empty post.
export function betterKeeper(state: Posts, building: BuildingId): KeeperOption | null {
  return compareKeepers(state, building).find((entry) => entry.post == null && entry.gain > 0) ?? null
}
