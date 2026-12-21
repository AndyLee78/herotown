import { endgameRules, guildRules, timeRules } from './data'
import { localDateKey, townLevelOf, type GameState } from './game'
import { emptyBoard, rerollContract, type GuildBoard } from './guild'
import { seasonKey } from './nest'
import { freshVault, trialBank } from './trials'

// The guild's support desk (Docs/guild.md, 2026-12-13): every finished contract
// is also a point to spend. The record itself never goes down, so spending
// never holds back the guild's level or its title.

export type GuildAid = 'reroll' | 'trial' | 'heal' | 'call' | 'training' | 'valor'
export const GUILD_AIDS: readonly GuildAid[] = ['reroll', 'trial', 'heal', 'call', 'training', 'valor']

export const guildPoints = (state: GameState) => Math.max(0, (state.guild?.record ?? 0) - (state.guild?.spent ?? 0))

// Uses left this season; training is limited by its own running time instead.
export function aidLeft(state: GameState, aid: GuildAid): number {
  const rule = guildRules.aid[aid]
  const aids = state.guild?.aids
  const used = aids && aids.season === seasonKey(state.calendar) ? aids.used[aid] ?? 0 : 0
  return Math.max(0, rule.perSeason - used)
}

export const trainingLeftMs = (state: GameState, now: number) => Math.max(0, (state.guild?.trainingUntil ?? 0) - now)
export const guildXp = (state: GameState, now: number) => (trainingLeftMs(state, now) > 0 ? guildRules.trainingXp : 0)

// Why an aid cannot be had now, or null when it can.
export function aidBlock(state: GameState, aid: GuildAid, now: number): 'noGuild' | 'locked' | 'aidRunning' | 'aidUsed' | 'aidFull' | 'guildPoints' | null {
  if (state.buildings.guild < 1) return 'noGuild'
  if (aid === 'trial' && townLevelOf(state).level < endgameRules.weekday.unlockTown) return 'locked'
  if (aid === 'call' && state.buildings.inn < 1) return 'locked'
  if (aid === 'training' && trainingLeftMs(state, now) > 0) return 'aidRunning'
  if (aidLeft(state, aid) < 1) return 'aidUsed'
  if (aid === 'trial' && !giveTrial(state, now)) return 'aidFull'
  return guildPoints(state) < guildRules.aid[aid].cost ? 'guildPoints' : null
}

export function payAid(state: GameState, aid: GuildAid): GameState {
  const board: GuildBoard = state.guild ?? emptyBoard()
  const season = seasonKey(state.calendar)
  const used = board.aids?.season === season ? board.aids.used : {}
  return {
    ...state,
    notice: null,
    guild: { ...board, spent: (board.spent ?? 0) + guildRules.aid[aid].cost, aids: { season, used: { ...used, [aid]: (used[aid] ?? 0) + 1 } } },
  }
}

// One more weekday trial today: an attempt given back, or one kept on top.
export function giveTrial(state: GameState, now: number): GameState | null {
  const date = localDateKey(now)
  if (state.trials && date < state.trials.date) return null
  const bank = trialBank(state, now)
  const used = state.trials && state.trials.date === date ? state.trials.used : 0
  if (used === 0 && bank >= endgameRules.weekday.maxCarry) return null
  const trials = used > 0 ? { date, used: used - 1, ...(bank > 0 ? { bank } : {}) } : { date, used, bank: bank + 1 }
  return { ...state, trials }
}

export function applyAid(state: GameState, aid: 'reroll' | 'trial' | 'training' | 'valor', now: number, contractId?: string): GameState {
  const block = aidBlock(state, aid, now)
  if (block) return { ...state, notice: block }
  if (aid === 'training') {
    const paid = payAid(state, aid)
    return { ...paid, guild: { ...paid.guild!, trainingUntil: now + timeRules.seasonMs } }
  }
  // A few valor medals a season, a steady income beside the week's operations (2026-12-21).
  if (aid === 'valor') {
    const vault = state.vault ?? freshVault()
    return payAid({ ...state, vault: { ...vault, valor: vault.valor + guildRules.aidValor } }, aid)
  }
  const next = aid === 'trial' ? giveTrial(state, now) : rerollContract(state, contractId ?? '')
  return next ? payAid(next, aid) : { ...state, notice: 'missing' }
}

// Titles for the record, beyond the last guild level: 0 for none yet.
export function guildRank(record: number): number {
  return guildRules.ranks.filter((need) => record >= need).length
}
