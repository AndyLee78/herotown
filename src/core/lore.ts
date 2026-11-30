import type { GameState } from './game'
import { isChild } from './hero'
import type { Hero } from './types'

// Short story beats (Docs/lore.md): the cave boss behind the village is the
// first one told — a warning before the first trip, thanks after the win.

export type LoreBeat = 'cave.before' | 'cave.after'
const BEATS: LoreBeat[] = ['cave.before', 'cave.after']
export const FIRST_BOSS_DUNGEON = 'hill_cave'

export function readLore(value: unknown): LoreBeat[] | undefined {
  if (!Array.isArray(value)) return undefined
  const seen = value.filter((entry): entry is LoreBeat => BEATS.includes(entry as LoreBeat))
  return seen.length ? [...new Set(seen)] : undefined
}

export function markLore(state: GameState, beat: string): GameState {
  if (!BEATS.includes(beat as LoreBeat) || state.lore?.includes(beat as LoreBeat)) return state
  return { ...state, lore: [...(state.lore ?? []), beat as LoreBeat] }
}

// The beat to tell now, if any. A save that cleared the cave before the story
// existed hears neither; one that heard the warning hears the thanks.
export function loreDue(state: GameState): LoreBeat | null {
  const seen = state.lore ?? []
  const cleared = state.cleared.includes(FIRST_BOSS_DUNGEON)
  const adults = state.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead')
  if (!seen.includes('cave.before')) {
    return !cleared && adults.length > 0 && !state.firstHero && state.expeditions.length === 0 ? 'cave.before' : null
  }
  if (!seen.includes('cave.after') && cleared) return 'cave.after'
  return null
}

// Who brought the boss down: the heroes whose chronicle holds the first clear.
export function bossSlayers(state: GameState): Hero[] {
  const slayers = state.roster.filter((hero) => hero.condition !== 'dead'
    && (hero.chronicle ?? []).some((entry) => entry.kind === 'firstClear' && entry.params?.dungeon === FIRST_BOSS_DUNGEON))
  return slayers.length ? slayers : state.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead').slice(0, 1)
}
