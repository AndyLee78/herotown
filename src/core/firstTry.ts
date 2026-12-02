import guideFile from '../data/guide.json'
import { schoolRules } from './data'
import type { BuildingId, GameState } from './game'
import { isChild } from './hero'

// First tries (2026-12-02): when a building that does something new is
// built, a card says what it is for and asks the player to try it once.
// The first real use pays a small reward and the card goes away.

// The hall of fame is left out: it needs an heirloom, rare early on.
export type FeatureId = 'guild' | 'smith' | 'alchemy' | 'magic' | 'training' | 'school' | 'market' | 'tavern'

export const FEATURES: FeatureId[] = ['guild', 'smith', 'training', 'alchemy', 'market', 'tavern', 'school', 'magic']

// The actions that count as trying each feature.
const BY_ACTION: Record<string, FeatureId> = {
  deliver: 'guild',
  craft: 'smith',
  enhance: 'smith',
  brew: 'alchemy',
  enchant: 'magic',
  drill: 'training',
  enroll: 'school',
  trade: 'market',
  sellGear: 'market',
  sellPotion: 'market',
  buyOffer: 'market',
  gather: 'tavern',
}

export const firstTryRewards = (guideFile as { firstTries: Record<FeatureId, { gold: number }> }).firstTries

for (const id of FEATURES) {
  if (!Number.isInteger(firstTryRewards[id]?.gold) || firstTryRewards[id]!.gold <= 0) {
    throw new Error(`First try ${id} needs a gold reward`)
  }
}

export function triedFeature(state: Pick<GameState, 'tried' | 'guild'>, id: FeatureId): boolean {
  // Contracts also fill by themselves on runs: one finished counts for the guild.
  return (state.tried ?? []).includes(id) || (id === 'guild' && (state.guild?.record ?? 0) > 0)
}

// Built features the player has not tried yet, in the order they open.
// The school waits for a child old enough to enrol.
export function untriedFeatures(state: Pick<GameState, 'tried' | 'guild' | 'buildings' | 'roster'>): FeatureId[] {
  const pupil = state.roster.some((hero) => isChild(hero) && hero.age >= schoolRules.minAge)
  return FEATURES.filter((id) => state.buildings[id as BuildingId] > 0 && !triedFeature(state, id) && (id !== 'school' || pupil))
}

// Called after every action: a first successful use is recorded and paid.
export function noteFirstTry(before: GameState, after: GameState, actionType: string): GameState {
  const id = BY_ACTION[actionType]
  if (!id || after === before || after.notice != null || (after.tried ?? []).includes(id)) return after
  const reward = after.buildings[id as BuildingId] > 0 ? firstTryRewards[id].gold : 0
  return { ...after, tried: [...(after.tried ?? []), id], gold: after.gold + reward }
}

// Saves before this kept their built features: those count as tried.
export function markBuiltTried(state: GameState): GameState {
  return { ...state, tried: FEATURES.filter((id) => state.buildings[id as BuildingId] > 0) }
}
