import { describe, expect, it } from 'vitest'
import { FEATURES } from './firstTry'
import { guildRules, timeRules } from './data'
import { freshState, migrate, reduce, type GameState } from './game'
import { ensureBoard } from './guild'
import { aidBlock, aidLeft, guildPoints, guildRank, guildXp } from './guildAid'
import { createHero } from './hero'
import { openAll } from './unlocks'
import { spendTrial, trialsLeft } from './trials'

// Docs/guild.md: the support desk and the guild's titles.

const now = 1_700_000_000_000
const stats = { str: 14, agi: 12, vit: 14, int: 12, wil: 12, wis: 14 }

function town(record = 50, extra: Partial<GameState> = {}): GameState {
  const base = openAll(freshState(5, now))
  const state = ensureBoard({ ...base, tried: [...FEATURES], fame: 5000, cleared: ['hill_cave', 'moss_path', 'abandoned_mine'], buildings: { ...base.buildings, guild: 3, inn: 2 }, ...extra })
  return { ...state, guild: { ...state.guild!, record } }
}

describe('guild support desk', () => {
  it('counts old finished contracts as points and leaves the record alone', () => {
    const state = reduce(town(50), { type: 'guildAid', aid: 'training', now })
    expect(state.notice).toBeNull()
    expect(state.guild!.record).toBe(50)
    expect(guildPoints(state)).toBe(50 - guildRules.aid.training.cost)
    expect(guildPoints(migrate(JSON.parse(JSON.stringify(state)), now)!)).toBe(guildPoints(state))
  })

  it('gives nothing without the guild or the points', () => {
    expect(reduce(town(0), { type: 'guildAid', aid: 'training', now }).notice).toBe('guildPoints')
    expect(aidBlock({ ...town(50), buildings: { ...town(50).buildings, guild: 0 } }, 'heal', now)).toBe('noGuild')
  })

  it('swaps an unfinished contract, so many times a season', () => {
    let state = town(50)
    const job = (entry: GameState) => entry.guild!.seasonal[0]!.dungeonId ?? entry.guild!.seasonal[0]!.material
    for (let turn = 0; turn < guildRules.aid.reroll.perSeason; turn += 1) {
      const next = reduce(state, { type: 'guildAid', aid: 'reroll', contractId: state.guild!.seasonal[0]!.id, now })
      expect(job(next)).not.toBe(job(state))
      expect(next.guild!.seasonal[0]!.progress).toBe(0)
      expect(next.guild!.seasonal.slice(1)).toEqual(state.guild!.seasonal.slice(1))
      state = next
    }
    expect(reduce(state, { type: 'guildAid', aid: 'reroll', contractId: state.guild!.seasonal[0]!.id, now }).notice).toBe('aidUsed')
    expect(aidLeft({ ...state, calendar: { ...state.calendar, year: state.calendar.year + 1 } }, 'reroll')).toBe(guildRules.aid.reroll.perSeason)
  })

  it('charges nothing for a contract already done', () => {
    const base = town(50)
    const state = { ...base, guild: { ...base.guild!, seasonal: base.guild!.seasonal.map((entry) => ({ ...entry, done: true })) } }
    const next = reduce(state, { type: 'guildAid', aid: 'reroll', contractId: state.guild.seasonal[0]!.id, now })
    expect([next.notice, guildPoints(next)]).toEqual(['missing', 50])
  })

  it('sells a few valor medals a season (2026-12-21)', () => {
    const { cost, perSeason } = guildRules.aid.valor
    let state = town(50)
    const had = state.vault.valor
    for (let turn = 0; turn < perSeason; turn += 1) state = reduce(state, { type: 'guildAid', aid: 'valor', now })
    expect(state.vault.valor).toBe(had + perSeason * guildRules.aidValor)
    expect([guildPoints(state), state.guild!.record]).toEqual([50 - perSeason * cost, 50])
    const more = reduce(state, { type: 'guildAid', aid: 'valor', now })
    expect([more.notice, more.vault.valor]).toEqual(['aidUsed', state.vault.valor])
    expect(aidLeft(migrate(JSON.parse(JSON.stringify(state)), now)!, 'valor')).toBe(0)
    const nextYear = { ...state, calendar: { ...state.calendar, year: state.calendar.year + 1 } }
    expect(reduce(nextYear, { type: 'guildAid', aid: 'valor', now }).vault.valor).toBe(state.vault.valor + guildRules.aidValor)
    expect(reduce(town(cost - 1), { type: 'guildAid', aid: 'valor', now }).notice).toBe('guildPoints')
  })

  it('adds one weekday trial, fresh or used', () => {
    const fresh = town(50)
    const before = trialsLeft(fresh, now)
    expect(trialsLeft(reduce(fresh, { type: 'guildAid', aid: 'trial', now }), now)).toBe(before + 1)
    const spent = spendTrial(spendTrial(fresh, now), now)
    expect(trialsLeft(reduce(spent, { type: 'guildAid', aid: 'trial', now }), now)).toBe(before - 1)
    const loaded = migrate(JSON.parse(JSON.stringify(reduce(fresh, { type: 'guildAid', aid: 'trial', now }))), now)!
    expect(trialsLeft(loaded, now)).toBe(before + 1)
  })

  it('heals one wounded hero at home', () => {
    const hero = { ...createHero({ id: 'w', name: 'w', gender: 'male', classId: 'warrior', age: 25, potentials: stats, level: 6, training: 5 }), condition: 'critical' as const, fatigue: 60, recoverAt: now + 9e6 }
    const healed = reduce(town(50, { roster: [hero] }), { type: 'guildAid', aid: 'heal', heroId: 'w', now })
    expect(healed.roster[0]).toMatchObject({ condition: 'healthy', fatigue: 0 })
    expect(healed.roster[0]!.recoverAt).toBeUndefined()
    const well = reduce(town(50, { roster: [{ ...hero, condition: 'healthy' }] }), { type: 'guildAid', aid: 'heal', heroId: 'w', now })
    expect([well.notice, guildPoints(well)]).toEqual(['treat', 50])
  })

  it('calls a guest of the class asked for', () => {
    const state = town(50)
    const called = reduce(state, { type: 'guildAid', aid: 'call', classId: 'cleric', now })
    expect(called.visitors).toHaveLength(state.visitors.length + 1)
    expect(called.visitors[0]!.classId).toBe('cleric')
    expect(new Set(called.visitors.map((hero) => hero.id)).size).toBe(called.visitors.length)
    const hired = reduce({ ...called, gold: 1e6 }, { type: 'hire', id: called.visitors[0]!.id } as never)
    expect(hired.roster.some((hero) => hero.id === called.visitors[0]!.id)).toBe(true)
  })

  it('trains for one season and cannot be stacked', () => {
    const state = reduce(town(50), { type: 'guildAid', aid: 'training', now })
    expect(guildXp(state, now + timeRules.seasonMs - 1)).toBe(guildRules.trainingXp)
    expect(guildXp(state, now + timeRules.seasonMs)).toBe(0)
    expect(reduce(state, { type: 'guildAid', aid: 'training', now }).notice).toBe('aidRunning')
  })

  it('teaches a party more while the training runs', () => {
    const party = ['a', 'b', 'c'].map((id) => createHero({ id, name: id, gender: 'male', classId: 'warrior', age: 25, potentials: stats, level: 10, training: 9 }))
    const base = town(50, { roster: party, dungeonId: 'hill_cave', expeditions: [] })
    const ready = { ...base, presets: base.presets.map((preset, index) => (index ? preset : { ...preset, slots: party.map((hero, at) => ({ id: hero.id, row: at < 2 ? 'front' as const : 'back' as const })) })) }
    const gained = (state: GameState) => {
      const out = reduce(state, { type: 'depart', presetId: state.presets[0]!.id, confirm: true, now })
      expect(out.expeditions).toHaveLength(1)
      return reduce(out, { type: 'catchUp', now: out.expeditions[0]!.returnAt + 1 }).history[0]!.xp
    }
    const plain = gained(ready)
    expect(plain).toBeGreaterThan(0)
    expect(gained(reduce(ready, { type: 'guildAid', aid: 'training', now }))).toBe(Math.round(plain * (1 + guildRules.trainingXp)))
  })

  it('names the guild by its record', () => {
    expect([0, 49, 50, 200, 500, 9999].map(guildRank)).toEqual([0, 0, 1, 2, 3, 4])
  })
})
