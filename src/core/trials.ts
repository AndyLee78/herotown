import { dungeonById, endgameRules } from './data'
import type { GameState } from './game'
import { localDateKey, townLevelOf } from './game'
import { hashString } from './genes'
import { createRng } from './rng'
import type { BossTests, DungeonFloor, Essence } from './types'
import { ORDEALS, ordealRules, type Ordeal } from './ordeals'

// Late-game rewards (Docs/endgame.md 4a): weekday trials give essences, the
// endless abyss gives abyss shards. Both go into the vault, which later stages
// add raid spoils, valour and event tokens to.

// Raid spoils (dragon scale, lich crown, titan core) and valour from invasions came with 4c.
// Lethe bloom (2026-12-10): from wins in dungeons of the middle tiers on,
// spent to unlearn a hero's skills.
export type VaultKey = Essence | 'abyss' | 'scale' | 'crown' | 'core' | 'valor' | 'token' | 'lethe'
export type Vault = Record<VaultKey, number>
// 'bank' is the attempts carried over from earlier days into 'date', on top of
// the day's own (2026-12-12).
export type Trials = { date: string; used: number; bank?: number }
export type Abyss = { best: number; checkpoint: number }

export const ESSENCES: Essence[] = ['flame', 'frost', 'light']

export function freshVault(): Vault {
  return { flame: 0, frost: 0, light: 0, abyss: 0, scale: 0, crown: 0, core: 0, valor: 0, token: 0, lethe: 0 }
}

// Which essence today's trial gives; on Sundays the player picks.
export function todayElement(now: number): Essence | 'choice' {
  return endgameRules.weekday.schedule[new Date(now).getDay()] as Essence | 'choice'
}

// When the day's trials come back: the next local midnight (2026-12-11).
export function nextDayAt(now: number): number {
  const date = new Date(now)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime()
}

// Whole days from one date key to a later one.
function daysBetween(from: string, to: string): number {
  const at = (key: string) => {
    const [year, month, day] = key.split('-').map(Number) as [number, number, number]
    return Date.UTC(year, month - 1, day)
  }
  return Math.round((at(to) - at(from)) / 86_400_000)
}

// The attempts carried into today: what was left the last day the trials were
// used, plus every day since that went unused, up to the cap (2026-12-12).
// Missing the one light day of the week no longer costs the week's light.
export function trialBank(state: GameState, now: number): number {
  const today = localDateKey(now)
  const trials = state.trials
  if (!trials || today < trials.date) {
    return 0
  }
  const rules = endgameRules.weekday
  const bank = trials.bank ?? 0
  if (trials.date === today) {
    return bank
  }
  const left = Math.max(0, rules.attemptsPerDay + bank - trials.used)
  return Math.min(rules.maxCarry, left + rules.attemptsPerDay * (daysBetween(trials.date, today) - 1))
}

export function trialsLeft(state: GameState, now: number): number {
  const today = localDateKey(now)
  // Setting the clock back to an earlier day does not refill it (review b80777c).
  if (state.trials && today < state.trials.date) {
    return 0
  }
  const used = state.trials && state.trials.date === today ? state.trials.used : 0
  return Math.max(0, endgameRules.weekday.attemptsPerDay + trialBank(state, now) - used)
}

// Why a special dungeon cannot be entered now, or null when it can.
export function specialBlock(state: GameState, dungeonId: string, now: number): 'lockedDungeon' | 'trialDay' | 'trialsUsed' | null {
  const dungeon = dungeonById(dungeonId)
  if (dungeon.special === 'weekday') {
    if (townLevelOf(state).level < endgameRules.weekday.unlockTown) {
      return 'lockedDungeon'
    }
    const today = todayElement(now)
    if (today !== 'choice' && today !== dungeon.element) {
      return 'trialDay'
    }
    return trialsLeft(state, now) < 1 ? 'trialsUsed' : null
  }
  if (dungeon.special === 'endless') {
    return townLevelOf(state).level < endgameRules.abyss.unlockTown ? 'lockedDungeon' : null
  }
  return null
}

// A weekday trial spends one of today's attempts as the party sets out.
export function spendTrial(state: GameState, now: number): GameState {
  const date = localDateKey(now)
  const used = state.trials && state.trials.date === date ? state.trials.used + 1 : 1
  const bank = trialBank(state, now)
  return { ...state, trials: { date, used, ...(bank > 0 ? { bank } : {}) } }
}

// The abyss floors below the checkpoint: the same floor always has the same
// monsters, a boss every fifth floor, and each floor a little stronger.
export function abyssFloors(from: number): DungeonFloor[] {
  const rules = endgameRules.abyss
  return Array.from({ length: rules.floorsPerRun }, (_, index) => {
    const floor = from + index + 1
    const rng = createRng(hashString(`abyss:${floor}`))
    const band = [...rules.bands].reverse().find((entry) => floor >= entry.from) ?? rules.bands[0]!
    // Floors as full as a dungeon's (2026-12-11; was 2, 3 every third floor).
    const count = floor % 5 === 0 ? rules.bossFloorMonsters : rules.monstersPerFloor
    const monsters = Array.from({ length: count }, () => rng.pick(band.monsters))
    // Each floor is a share stronger than the one above: the abyss always has a bottom for a party.
    const scale = rules.baseScale * Math.pow(rules.scaleGrowth, floor - 1)
    if (floor % 5 === 0) {
      monsters[0] = rules.bosses[Math.floor(floor / 5 - 1) % rules.bosses.length]!
      // Each boss floor puts one test, the same on every run (Docs/combat-depth.md 5).
      const bossTests = rng.pick(rules.tests) as BossTests
      return { monsters, scale, bossTests, ...abyssOrdeal(floor) }
    }
    return { monsters, scale, ...abyssOrdeal(floor) }
  })
}

// Bloodline trials deep in the abyss (Docs/bloodline.md 9): one a floor from
// floor 40, two on boss floors, and grade 3 from floor 60. Their own stream,
// so the floors' monsters roll as before.
export function abyssOrdeal(floor: number): { ordeals?: Ordeal } {
  const rules = ordealRules.abyss
  if (floor < rules.from) return {}
  const rng = createRng(hashString(`ordeal:abyss:${floor}`))
  const pool = [...ORDEALS]
  const count = floor % 5 === 0 ? rules.bossCount : 1
  const ids = Array.from({ length: count }, () => pool.splice(Math.floor(rng.next() * pool.length), 1)[0]!)
  return { ordeals: { ids, grade: floor >= rules.deepFrom ? 3 : 2 } }
}

export function abyssShards(floor: number, best: number): number {
  const rules = endgameRules.abyss
  return floor > best ? rules.shardsFirst + Math.floor(floor / 5) * rules.shardsPerFive : rules.shardsRepeat
}

// Rewards when a trial or an abyss run comes home.
export function settleSpecial(state: GameState, dungeonId: string, floorsCleared: number, victory: boolean, abyssFrom?: number): GameState {
  const dungeon = dungeonById(dungeonId)
  const vault = { ...(state.vault ?? freshVault()) }
  if (dungeon.special === 'weekday') {
    if (!victory || !dungeon.element) {
      return state
    }
    vault[dungeon.element] += endgameRules.weekday.essence[(dungeon.difficulty ?? 1) - 1] ?? 0
    return { ...state, vault }
  }
  if (dungeon.special !== 'endless') {
    return state
  }
  const abyss = state.abyss ?? { best: 0, checkpoint: 0 }
  const from = abyssFrom ?? abyss.checkpoint
  let fame = state.fame
  for (let floor = from + 1; floor <= from + floorsCleared; floor += 1) {
    vault.abyss += abyssShards(floor, abyss.best)
    if (floor > abyss.best && floor % endgameRules.abyss.fameEvery === 0) {
      fame += endgameRules.abyss.fame
    }
  }
  const reached = from + floorsCleared
  const checkpoint = floorsCleared >= endgameRules.abyss.floorsPerRun ? Math.max(abyss.checkpoint, reached) : abyss.checkpoint
  return { ...state, vault, fame, abyss: { best: Math.max(abyss.best, reached), checkpoint } }
}
