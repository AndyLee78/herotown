import { dungeons } from './data'
import { dungeonUnlocked, type GameState } from './game'

// The dungeon list, cut down to what matters now (Docs/dungeons.md, 2026-12-12):
// forty rows pushed the details and the button out of reach.

export type ListedDungeon = (typeof dungeons)[number]
export type DungeonGroups = { done: ListedDungeon[]; now: ListedDungeon[]; far: ListedDungeon[] }

// The highest open tier and the ones just before it stay; cleared places below fold away.
const KEEP_TIERS = 3
// A fold is worth its own row only from this many.
const FOLD_MIN = 3

const SORTED = [...dungeons].sort((a, b) => a.tier - b.tier || a.recommendedLevel - b.recommendedLevel)

export function dungeonGroups(state: GameState): DungeonGroups {
  const open = new Set(SORTED.filter((entry) => dungeonUnlocked(state, entry.id)).map((entry) => entry.id))
  const top = Math.max(0, ...SORTED.filter((entry) => open.has(entry.id)).map((entry) => entry.tier))
  const next = SORTED.find((entry) => !open.has(entry.id))?.tier ?? Number.POSITIVE_INFINITY
  const doneIds = SORTED.filter((entry) => open.has(entry.id) && state.cleared.includes(entry.id) && entry.tier <= top - KEEP_TIERS)
  const farIds = SORTED.filter((entry) => !open.has(entry.id) && entry.tier > next)
  const done = doneIds.length >= FOLD_MIN ? doneIds : []
  const far = farIds.length >= FOLD_MIN ? farIds : []
  return { done, far, now: SORTED.filter((entry) => !done.includes(entry) && !far.includes(entry)) }
}
