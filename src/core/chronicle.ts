import { personalityRules } from './data'
import type { Hero } from './types'

// A hero's own chronicle (Docs/growth.md, 2026-11-30): the moments the player
// lived through with this hero, kept so attachment has something to hold.

export type ChronicleKind = 'joined' | 'firstClear' | 'level' | 'fell' | 'title' | 'promoted' | 'married' | 'child' | 'born' | 'reunion' | 'quest'
export type ChronicleEntry = { at: number; kind: ChronicleKind; params?: Record<string, string | number> }

export const CHRONICLE_CAP = 40
export const NICKNAME_MAX = 12
export const LEVEL_MILESTONES = [5, 10, 15, 20, 25, 30]

const KINDS = new Set<ChronicleKind>(['joined', 'firstClear', 'level', 'fell', 'title', 'promoted', 'married', 'child', 'born', 'reunion', 'quest'])

export function chronicle(hero: Hero, kind: ChronicleKind, at: number, params?: ChronicleEntry['params']): Hero {
  const entry: ChronicleEntry = { at, kind, ...(params ? { params } : {}) }
  return { ...hero, chronicle: [...(hero.chronicle ?? []), entry].slice(-CHRONICLE_CAP) }
}

// What one trip adds: a first clear, level milestones reached, a fall.
export function chronicleTrip(before: Hero, after: Hero, dungeonId: string, at: number): Hero {
  let next = after
  if (after.clears.length > before.clears.length) {
    next = chronicle(next, 'firstClear', at, { dungeon: dungeonId })
  }
  for (const level of LEVEL_MILESTONES) {
    if (before.level < level && after.level >= level) {
      next = chronicle(next, 'level', at, { level })
    }
  }
  if (after.condition === 'dead' && before.condition !== 'dead') {
    next = chronicle(next, 'fell', at, { dungeon: dungeonId })
  }
  return next
}

// What the graveyard tells of a hero besides the grave's own facts
// (Docs/legends.md, 2026-12-24). Older graves never kept it.
export type LifeStory = Pick<Hero, 'chronicle' | 'nickname'> & { personality?: Hero['personality'] }

export function readLifeStory(raw: LifeStory): LifeStory {
  return {
    chronicle: readChronicle(raw.chronicle),
    nickname: cleanNickname(raw.nickname),
    personality: personalityRules.ids.some((id) => id === raw.personality) ? raw.personality : undefined,
  }
}

export function readChronicle(value: unknown): ChronicleEntry[] | undefined {
  if (!Array.isArray(value)) return undefined
  const entries = value.filter(
    (entry): entry is ChronicleEntry =>
      entry != null && typeof entry === 'object' && typeof entry.at === 'number' && KINDS.has(entry.kind) && (entry.params == null || typeof entry.params === 'object'),
  )
  return entries.length ? entries.slice(-CHRONICLE_CAP) : undefined
}

export function cleanNickname(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim().slice(0, NICKNAME_MAX)
  return trimmed || undefined
}
