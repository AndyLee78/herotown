import { endgameRules, villageRules } from './data'
import type { GameState, MaterialName } from './game'
import { townLevelOf } from './game'
import { freshVault, type VaultKey } from './trials'

// Prosperity (Docs/endgame.md 4d): past town level 10 the town keeps rising
// in ranks. Each rank needs more fame and an offering that grows with it, and
// adds a little to the gold and fame every trip and raid brings home.

const top = () => villageRules.levels[villageRules.levels.length - 1]!

export function prosperityRank(state: GameState): number {
  return state.prosperity ?? 0
}

// Fame the next rank needs.
export function nextRankFame(state: GameState): number {
  return top().fame + endgameRules.prosperity.fameStep * (prosperityRank(state) + 1)
}

export function rankOffering(rank: number): Partial<Record<VaultKey, number>> {
  const per = endgameRules.prosperity.offeringPerRank as Partial<Record<VaultKey, number>>
  return Object.fromEntries(Object.entries(per).map(([key, amount]) => [key, (amount ?? 0) * rank]))
}

// Materials a rank asks for, growing with the rank like the offering (2026-11-30).
export function rankMaterials(rank: number): Partial<Record<MaterialName, number>> {
  const per = endgameRules.prosperity.materialsPerRank as Partial<Record<MaterialName, number>>
  return Object.fromEntries(Object.entries(per).map(([key, amount]) => [key, (amount ?? 0) * rank]))
}

// The share prosperity adds to gold and fame brought home.
export function prosperityBonus(state: GameState): number {
  return prosperityRank(state) * endgameRules.prosperity.bonusPerRank
}

export function prosper(state: GameState): GameState {
  if (townLevelOf(state).level < top().level) {
    return { ...state, notice: 'locked' }
  }
  const rank = prosperityRank(state) + 1
  if (rank > endgameRules.prosperity.maxRank) {
    return { ...state, notice: 'promoteMax' }
  }
  if (state.fame < nextRankFame(state)) {
    return { ...state, notice: 'promoteFame' }
  }
  const offering = rankOffering(rank)
  const vault = { ...(state.vault ?? freshVault()) }
  const needs = rankMaterials(rank)
  if ((Object.keys(vault) as VaultKey[]).some((key) => vault[key] < (offering[key] ?? 0))
    || (Object.keys(needs) as MaterialName[]).some((key) => state.materials[key] < (needs[key] ?? 0))) {
    return { ...state, notice: 'promoteOffering' }
  }
  for (const key of Object.keys(vault) as VaultKey[]) {
    vault[key] -= offering[key] ?? 0
  }
  const materials = { ...state.materials }
  for (const key of Object.keys(needs) as MaterialName[]) materials[key] -= needs[key] ?? 0
  return { ...state, notice: null, vault, materials, prosperity: rank }
}
