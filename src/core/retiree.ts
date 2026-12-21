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
