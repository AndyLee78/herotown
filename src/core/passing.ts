import { isLegend } from './family'
import type { BuildingId, GameState, Grave } from './game'
import type { Gear, Hero } from './types'

// Heroes who died for good, kept until the player has read about it
// (Docs/generations.md, 2026-12-24). The grave holds who they were; this
// holds what the town lost with them.
export type Passing = {
  id: string
  at: number
  dungeonId?: string
  retired?: boolean
  post?: BuildingId
  coach?: boolean
  mayor?: boolean
  // An old mayor who laid down the staff, as they were, for the farewell (Docs/mayor.md).
  rest?: Hero
  legend?: boolean
  // What they left in the stash, by gear id.
  heirlooms?: string[]
}

const PASSING_KEEP = 20

// `state` is the town just before they left.
export function passingOf(state: GameState, hero: Hero, at: number, left: Gear[], dungeonId?: string): Passing {
  const retiree = state.retirees.find((entry) => entry.hero.id === hero.id)
  return {
    id: hero.id,
    at,
    ...(dungeonId ? { dungeonId } : {}),
    ...(retiree ? { retired: true } : {}),
    ...(retiree?.building ? { post: retiree.building } : {}),
    ...(state.posts?.coach === hero.id ? { coach: true } : {}),
    ...(state.mayor?.id === hero.id ? { mayor: true } : {}),
    ...(isLegend(hero) ? { legend: true } : {}),
    ...(left.length ? { heirlooms: left.map((gear) => gear.id) } : {}),
  }
}

export function addPassings(state: GameState, fresh: Passing[]): Passing[] | undefined {
  return fresh.length ? [...(state.passings ?? []), ...fresh].slice(-PASSING_KEEP) : state.passings
}

// Read: the same loss is not told again by the casualty alert.
export function heardPassings(state: GameState): GameState {
  const told = new Set((state.passings ?? []).map(({ id }) => id))
  return { ...state, passings: undefined, casualties: (state.casualties ?? []).filter((entry) => entry.kind !== 'lost' || !told.has(entry.heroId)) }
}

export function readPassings(value: unknown): Passing[] | undefined {
  if (!Array.isArray(value)) return undefined
  const read = (value as Passing[])
    .filter((entry) => entry != null && typeof entry.id === 'string' && Number.isFinite(entry.at))
    .map((entry) => ({ ...entry, rest: entry.rest?.id === entry.id && Array.isArray(entry.rest.gear) && typeof entry.rest.classId === 'string' ? entry.rest : undefined, heirlooms: Array.isArray(entry.heirlooms) ? entry.heirlooms.filter((id) => typeof id === 'string') : undefined }))
  return read.length ? read.slice(-PASSING_KEEP) : undefined
}

export type PassingNews = Passing & { grave: Grave; gear: Gear[]; vacant: boolean; family: Hero[]; friends: Hero[] }

// Everything the news shows, read against the town as it is now.
export function passingNews(state: GameState): PassingNews[] {
  const people = [...state.roster, ...state.retirees.map(({ hero }) => hero)]
  return (state.passings ?? []).flatMap((entry) => {
    const grave = state.graveyard.find(({ id }) => id === entry.id)
    if (!grave) return []
    const kin = (hero: Hero) => hero.id === grave.spouseId || (grave.parents?.includes(hero.id) ?? false) || (hero.parents?.includes(grave.id) ?? false)
    return [{
      ...entry,
      grave,
      gear: state.stash.filter(({ id }) => entry.heirlooms?.includes(id)),
      vacant: entry.post != null && !state.retirees.some(({ building }) => building === entry.post),
      family: people.filter(kin),
      friends: people.filter((hero) => grave.friends?.includes(hero.id) && !kin(hero)),
    }]
  })
}
