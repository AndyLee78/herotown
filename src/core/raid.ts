import { raidLoot } from './loot'
import { endgameRules, lootRules } from './data'
import type { DungeonVariant } from './dungeon'
import type { GameState } from './game'
import type { BossTests } from './types'
import { isOrdeal, ordealRules, type Ordeal } from './ordeals'
import { localDateKey } from './game'
import { freshVault, type VaultKey } from './trials'
import { archBonus } from './monuments'
import { prosperityBonus } from './prosperity'

// The share the arch and prosperity add to gold and fame brought home (Docs/endgame.md 4d).
export function rewardBonus(state: GameState): number {
  return archBonus(state) + prosperityBonus(state)
}

// The weekly raid (Docs/endgame.md 4c): one great boss a week with a deep
// pool of health. Every party sent wears it down and the damage stays; the
// party that brings it down wins the spoils. A new boss comes each Monday.

export type RaidBoss = (typeof endgameRules.raid.bosses)[number]
// `tier` 1-3: after the boss falls it can be fought again, harder, the same week (Docs/endgame.md 4d).
export type Raid = { week: string; bossId: string; hp: number | null; max: number | null; killed: boolean; tier: number }

const DAY = 86_400_000

// The Monday that starts this week, as a local date key.
export function raidWeek(now: number): string {
  const date = new Date(now)
  const back = (date.getDay() + 6) % 7
  return localDateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - back, 12).getTime())
}

// When this raid week (and the week's operations) ends: the coming Monday at
// local midnight (2026-12-11).
export function nextWeekAt(now: number): number {
  const date = new Date(now)
  const days = (8 - date.getDay()) % 7 || 7
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days).getTime()
}

export function raidBoss(week: string): RaidBoss {
  const [year, month, day] = week.split('-').map(Number)
  const weeks = Math.floor(new Date(year!, month! - 1, day!, 12).getTime() / (7 * DAY))
  const bosses = endgameRules.raid.bosses
  return bosses[((weeks % bosses.length) + bosses.length) % bosses.length]!
}

// This week's raid, fresh if the week has turned.
export function currentRaid(state: GameState, now: number): Raid {
  const week = raidWeek(now)
  if (state.raid && state.raid.week === week) {
    return state.raid
  }
  return { week, bossId: raidBoss(week).id, hp: null, max: null, killed: false, tier: 1 }
}

// Each boss brought down makes the next week's stronger, so the raid keeps
// pace with a growing party (Docs/endgame.md 4c).
export function raidGrowth(state: GameState): number {
  return 1 + endgameRules.raid.growthPerKill * (state.raidKills ?? 0)
}

// Minions first, then the boss with a guard, at this week's strength.
export function raidVariant(state: GameState, now: number): DungeonVariant & { raid: NonNullable<DungeonVariant['raid']> } {
  const raid = currentRaid(state, now)
  const boss = endgameRules.raid.bosses.find((entry) => entry.id === raid.bossId)!
  const grow = raidGrowth(state) * (endgameRules.raid.tiers[(raid.tier ?? 1) - 1]?.grow ?? 1)
  return {
    floors: [
      { monsters: [...boss.minions], scale: boss.scale * 0.6 * grow },
      // A phase of its own tests at each health line (Docs/combat-depth.md 5).
      { monsters: [boss.boss, boss.minions[0]!], scale: boss.scale * grow, bossTests: boss.tests as BossTests, ...raidOrdeal(boss.id, raid.tier ?? 1) },
    ],
    raid: { hpScale: boss.hpScale * grow, hp: raid.hp },
  }
}

// From the third tier the raid boss puts five bloodline trials (Docs/bloodline.md 9).
export function raidOrdeal(bossId: string, tier: number): { ordeals?: Ordeal } {
  const rules = ordealRules.raid
  const ids = (rules.bosses as Record<string, string[] | undefined>)[bossId]?.filter(isOrdeal) ?? []
  return tier >= rules.fromTier && ids.length ? { ordeals: { ids, grade: rules.grade } } : {}
}

// A party's damage lands when it comes home, on whatever is left by then,
// so parties sent together each count. A raid from last week is over.
export function settleRaid(state: GameState, week: string, start: number | null, left: number | undefined, max: number | undefined, returnAt?: number, fromTier = 1, trip?: string): GameState {
  const raid = state.raid
  // Damage from an earlier tier does not land on the next one (review 1eeb27b).
  if (raid && (raid.tier ?? 1) !== fromTier) {
    return state
  }
  // A party home after the week turned finds its raid over (review 1650b75).
  if (!raid || raid.week !== week || raid.killed || left == null || max == null || (returnAt != null && raidWeek(returnAt) !== week)) {
    return state
  }
  const damage = Math.max(0, (start ?? max) - left)
  const hp = Math.max(0, (raid.hp ?? max) - damage)
  if (hp > 0) {
    return { ...state, raid: { ...raid, hp, max } }
  }
  const boss = endgameRules.raid.bosses.find((entry) => entry.id === raid.bossId)!
  const tiers = endgameRules.raid.tiers
  const tier = raid.tier ?? 1
  const vault = { ...(state.vault ?? freshVault()) }
  vault[boss.spoil as VaultKey] += tiers[tier - 1]?.spoils ?? endgameRules.raid.spoils
  // The next tier opens at once the same week; after the last the raid is done.
  const next = tier < tiers.length ? { ...raid, hp: null, max: null, killed: false, tier: tier + 1 } : { ...raid, hp: 0, max, killed: true }
  // The boss may leave one of its uniques (Docs/identity.md 5c).
  const looted = raidLoot(
    {
      ...state,
      vault,
      fame: state.fame + Math.round(endgameRules.raid.fame * (1 + rewardBonus(state))),
      raid: next,
      raidKills: (state.raidKills ?? 0) + 1,
    },
    boss.id,
    tier,
    { at: returnAt ?? state.lastTickAt, ...(trip ? { trip } : {}) },
  )
  // No unique this time: medals toward trading for one (2026-12-25).
  return looted.stash.length > state.stash.length ? looted : { ...looted, vault: { ...looted.vault, valor: looted.vault.valor + raidMissValor(tier) } }
}

export function raidMissValor(tier: number): number {
  return lootRules.raidMissValor[tier - 1] ?? 0
}

// What a raid party's trip came to, for its return report (2026-12-25): the
// boss felled, worn down, never reached past its minions, already felled by
// another party, or its week over.
export type RaidOutcome = { tier: number; kind: 'felled' | 'hit' | 'unmet' | 'late' | 'over'; dealt: number; hp: number; max: number; unique?: string; valor?: number }

export function raidOutcome(before: GameState, after: GameState, trip: { week: string; tier?: number; left?: number; max?: number }, returnAt: number): RaidOutcome {
  const tier = trip.tier ?? 1
  const raid = before.raid
  const max = trip.max ?? raid?.max ?? 0
  const none = { tier, dealt: 0, hp: 0, max }
  if (!raid || raid.week !== trip.week || raidWeek(returnAt) !== trip.week) return { ...none, kind: 'over' }
  if (raid.killed || (raid.tier ?? 1) !== tier) return { ...none, kind: 'late' }
  if (trip.left == null) return { ...none, kind: 'unmet' }
  const had = raid.hp ?? max
  if (after.raidKills > before.raidKills) {
    const unique = after.stash.length > before.stash.length ? after.stash.at(-1)?.unique : undefined
    return { tier, kind: 'felled', dealt: had, hp: 0, max, ...(unique ? { unique } : { valor: raidMissValor(tier) }) }
  }
  const hp = after.raid?.hp ?? had
  return { tier, kind: 'hit', dealt: had - hp, hp, max }
}
