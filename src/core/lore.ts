import type { GameState } from './game'
import { isChild } from './hero'
import type { Hero } from './types'

// The village's story (Docs/lore.md): one thread told across the regular
// dungeons. A warning before the first trip to the cave on the hill, then a
// short scene after each dungeon's first clear, each pointing to the next.

export const FIRST_BOSS_DUNGEON = 'hill_cave'

// The order the story runs in; each dungeon's scene follows its first clear.
export const STORY_DUNGEONS = [
  'hill_cave', 'moss_path', 'abandoned_mine', 'deep_shaft', 'barrow',
  'sunken_crypt', 'venom_marsh', 'bandit_fort', 'haunted_citadel', 'dragon_nest',
  'frost_pass', 'ember_forge', 'sky_ruins', 'demon_throne',
  // The late dungeons go on past the throne (Docs/combat-depth.md 4).
  'sunken_capital', 'starfall_forest', 'world_root',
  // Tiers 15-20, chapters 13-18 (Docs/tiers-20.md).
  'oath_hall', 'glass_desert', 'ancestor_crypt', 'dragon_grave', 'hollow_gate', 'hollow_throne',
] as const
export type StoryDungeon = (typeof STORY_DUNGEONS)[number]

// The cave's scene keeps its first id so saves that saw it stay counted.
export type LoreBeat = 'cave.before' | 'cave.after' | `clear.${Exclude<StoryDungeon, 'hill_cave'>}`

export function beatFor(dungeonId: StoryDungeon): LoreBeat {
  return dungeonId === FIRST_BOSS_DUNGEON ? 'cave.after' : (`clear.${dungeonId}` as LoreBeat)
}

export function dungeonOfBeat(beat: LoreBeat): StoryDungeon | null {
  if (beat === 'cave.after') return FIRST_BOSS_DUNGEON
  if (beat.startsWith('clear.')) return beat.slice('clear.'.length) as StoryDungeon
  return null
}

const BEATS: LoreBeat[] = ['cave.before', ...STORY_DUNGEONS.map(beatFor)]

export function readLore(value: unknown): LoreBeat[] | undefined {
  if (!Array.isArray(value)) return undefined
  return [...new Set(value.filter((entry): entry is LoreBeat => BEATS.includes(entry as LoreBeat)))]
}

// A save from before the story counts what it already cleared as told, so
// only new clears bring a scene; the archive still lets it read them all.
export function loreFromCleared(cleared: readonly string[]): LoreBeat[] {
  const told = STORY_DUNGEONS.filter((id) => cleared.includes(id)).map(beatFor)
  return told.length ? ['cave.before', ...told] : []
}

export function markLore(state: GameState, beat: string): GameState {
  if (!BEATS.includes(beat as LoreBeat) || state.lore?.includes(beat as LoreBeat)) return state
  return { ...state, lore: [...(state.lore ?? []), beat as LoreBeat] }
}

// The beat to tell now, one at a time, in story order.
export function loreDue(state: GameState): LoreBeat | null {
  const seen = state.lore ?? []
  const adults = state.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead')
  if (!seen.includes('cave.before')) {
    return !state.cleared.includes(FIRST_BOSS_DUNGEON) && adults.length > 0 && !state.firstHero && state.expeditions.length === 0 ? 'cave.before' : null
  }
  for (const id of STORY_DUNGEONS) {
    const beat = beatFor(id)
    if (state.cleared.includes(id) && !seen.includes(beat)) return beat
  }
  return null
}

// What can be read again: every beat told, plus every cleared dungeon's.
export function loreArchive(state: GameState): LoreBeat[] {
  const seen = new Set<LoreBeat>([...(state.lore ?? []), ...loreFromCleared(state.cleared)])
  return BEATS.filter((beat) => seen.has(beat))
}

// Who cleared a dungeon first: the heroes whose chronicle holds that first clear.
export function slayersOf(state: GameState, dungeonId: string): Hero[] {
  const slayers = state.roster.filter((hero) => hero.condition !== 'dead'
    && (hero.chronicle ?? []).some((entry) => entry.kind === 'firstClear' && entry.params?.dungeon === dungeonId))
  return slayers.length ? slayers : state.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead').slice(0, 1)
}

export function bossSlayers(state: GameState): Hero[] {
  return slayersOf(state, FIRST_BOSS_DUNGEON)
}
