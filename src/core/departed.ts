import { graveFor, residents } from './family'
import type { GameState, Grave } from './game'
import type { Hero } from './types'

// Heroes who left town and are still someone's family (Docs/generations.md,
// 2026-12-23): only what the family tree needs, so the name stays on it. They
// bring no bonus, and a legend sent away is still lost to the hall of fame.
export type Departed = Pick<Grave, 'id' | 'name' | 'classId' | 'level' | 'year' | 'age' | 'gender' | 'family' | 'parents' | 'spouseId' | 'genes'>

function slim(entry: Departed): Departed {
  const { id, name, classId, level, year, age, gender, family, parents, spouseId, genes } = entry
  const kept = { id, name, classId, level, year, age, gender, family, parents, spouseId, genes }
  return Object.fromEntries(Object.entries(kept).filter(([, value]) => value != null)) as Departed
}

// Adds whoever is leaving, unless they have no family at all: most hired
// heroes come and go, and the list would only grow.
export function recordDeparture(state: GameState, hero: Hero): GameState {
  const known = [...residents(state), ...state.graveyard, ...(state.departed ?? [])]
  const kin = hero.parents != null || hero.spouseId != null || hero.expecting != null
    || known.some((entry) => entry.parents?.includes(hero.id) || entry.spouseId === hero.id)
  if (!kin) return state
  return { ...state, departed: [...(state.departed ?? []).filter((entry) => entry.id !== hero.id), slim(graveFor(hero, 'oldAge', state.calendar.year))] }
}

// Undefined rather than an empty list, so a town nobody left stays as it was.
export function readDeparted(value: unknown): Departed[] | undefined {
  if (!Array.isArray(value)) return undefined
  const read = (value as Partial<Departed>[])
    .filter((entry): entry is Departed => entry != null && typeof entry.id === 'string' && typeof entry.name === 'string' && typeof entry.classId === 'string')
    .map((entry) => slim({ ...entry, parents: Array.isArray(entry.parents) && entry.parents.length === 2 ? entry.parents : undefined }))
  return read.length ? read : undefined
}

// Parents and children who died or left town, for the family lines.
export type AbsentKin = { id: string; name: string; family?: string; left: boolean }

export function absentKin(state: GameState, hero: Hero): { parents: AbsentKin[]; children: AbsentKin[] } {
  const gone = [
    ...state.graveyard.map((entry) => ({ entry, left: false })),
    ...(state.departed ?? []).map((entry) => ({ entry: entry as Pick<Grave, 'id' | 'name' | 'family' | 'parents'>, left: true })),
  ]
  const pick = (test: (entry: Pick<Grave, 'id' | 'parents'>) => boolean) =>
    gone.filter(({ entry }) => test(entry)).map(({ entry, left }) => ({ id: entry.id, name: entry.name, family: entry.family, left }))
  return {
    parents: pick((entry) => hero.parents?.includes(entry.id) ?? false),
    children: pick((entry) => entry.parents?.includes(hero.id) ?? false),
  }
}
