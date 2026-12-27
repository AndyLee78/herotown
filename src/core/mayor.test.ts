import { describe, expect, it } from 'vitest'
import { familyRules, mayorRules, maxAge, timeRules } from './data'
import { allSuggestions } from './advice'
import { bondOf } from './family'
import { exportSave, freshState, importSave, reduce, type GameState } from './game'
import { createHero } from './hero'
import { mayorOf, mayorRank, mayorTarget } from './mayor'
import { sendOffNotes } from './sendOff'
import type { Hero } from './types'

// Docs/mayor.md: a retiree keeps the village going while the player is away.

const now = 1_700_000_000_000
const HOUR = 3_600_000

function hero(id: string, extra: Partial<Hero> = {}, stat = 12): Hero {
  const potentials = { str: stat, agi: stat, vit: stat, int: stat, wil: stat, wis: stat }
  return { ...createHero({ id, name: id, gender: 'male', classId: 'warrior', age: 30, potentials, personality: 'timid' }), ...extra }
}

const able = (hero: Hero, value: number): Hero => ({ ...hero, stats: { ...hero.stats, wil: value, wis: value } })

function town(extra: Partial<GameState> = {}): GameState {
  const base = freshState(5, now)
  return {
    ...base,
    gold: 20_000,
    buildings: { ...base.buildings, house: 4, inn: 2, training: 2, retreat: 1 },
    roster: [hero('a'), hero('b', { gender: 'female' }), hero('c')],
    retirees: [{ hero: able(hero('elder', { age: 55 }), 75), retiredYear: 1, building: null }],
    ...extra,
  }
}
const seat = (state: GameState) => reduce(state, { type: 'setMayor', heroId: 'elder' })
const close = (state: GameState, ms: number) => reduce(state, { type: 'catchUp', now: state.lastTickAt + ms })
// The game left open: a tick a minute.
function leaveOpen(state: GameState, hours: number, live = false, idle = true): GameState {
  for (let minute = 0; minute < hours * 60; minute += 1) state = reduce(state, { type: 'catchUp', now: state.lastTickAt + 60_000, live, open: true, idle })
  return state
}
const ageOf = (state: GameState, id: string) => state.roster.find((entry) => entry.id === id)?.age

describe('ageing while nobody is at the game', () => {
  it('stops adults after two years and lets children grow', () => {
    const start = town({ roster: [hero('a'), hero('kid', { age: 6, parents: ['x', 'y'] }), hero('kid2', { age: 6, parents: ['x', 'y'] })] })
    const hidden = leaveOpen(start, 16)
    expect(ageOf(hidden, 'a')).toBe(30 + mayorRules.awayAdultTurns)
    expect(ageOf(hidden, 'kid2')).toBeGreaterThan(6)
    // In view but untouched is the same.
    expect(ageOf(leaveOpen(start, 16, true), 'a')).toBe(30 + mayorRules.awayAdultTurns)
    // With the player there it goes on as before.
    expect(ageOf(leaveOpen(start, 16, true, false), 'a')).toBe(38)
  })

  it('takes nobody of old age once they stopped ageing, and starts over when the player is back', () => {
    const start = town({ roster: [hero('a', { age: maxAge - mayorRules.awayAdultTurns - 1 })] })
    // Only the years that passed may take them.
    const spared = { ...start, aging: { ms: 0, turns: 0, away: mayorRules.awayAdultTurns } }
    expect(ageOf(leaveOpen(spared, 24), 'a')).toBe(maxAge - mayorRules.awayAdultTurns - 1)
    const back = reduce(leaveOpen(town(), 16), { type: 'catchUp', now: now + 16 * HOUR + 60_000, live: true, open: true })
    expect(back.aging.away).toBeUndefined()
    expect(ageOf(leaveOpen(back, 4), 'a')).toBe(34)
  })

  it('keeps count through a save', () => {
    const state = importSave(exportSave(leaveOpen(town(), 8)), now + 8 * HOUR)
    expect(state.aging.away).toBe(mayorRules.awayAdultTurns)
  })
})

describe('the mayor', () => {
  it('is a retiree, ranked by will and wisdom', () => {
    expect(reduce(town(), { type: 'setMayor', heroId: 'a' }).notice).toBe('missing')
    expect(mayorOf(seat(town()))?.id).toBe('elder')
    expect([10, 26, 27, 39, 51, 63, 75, 90].map((value) => mayorRank(able(hero('x'), value)).rank)).toEqual([1, 1, 2, 3, 4, 5, 5, 5])
    const advised = (state: GameState) => allSuggestions(state, now).some(({ id }) => id === 'mayor')
    expect([advised(town()), advised(seat(town()))]).toEqual([true, false])
    expect(sendOffNotes(seat(town()), 'elder').notes).toContain('mayor')
  })

  it('does nothing without a mayor or while the player is there', () => {
    expect(close(town(), 6 * HOUR).roster).toHaveLength(3)
    const played = leaveOpen(seat(town()), 6, true, false)
    expect(played.mayor?.report).toBeUndefined()
    expect(played.roster).toHaveLength(3)
  })

  it('hires while closed, one an hour at most, within the budget, and reports it', () => {
    const before = seat(town())
    expect(before.visitors.length).toBeGreaterThan(1)
    const after = close(before, 6 * HOUR)
    const hired = after.mayor?.report?.hired ?? []
    expect(hired.length).toBe(mayorRules.hire.perDay)
    expect(after.roster.map(({ name }) => name)).toEqual(expect.arrayContaining(hired))
    expect(after.mayor!.jobs).toBeLessThanOrEqual(6)
    expect(after.mayor!.spent).toBeLessThanOrEqual(before.mayor!.budget)
    expect(after.mayor!.report!.spent).toBe(after.mayor!.spent)
    // What they spent is no loss of the village's, and an ad never doubles a loss.
    expect(after.absence?.goldGained).toBe(0)
    const loss = { ...after, absence: { ...after.absence!, goldGained: -500 } }
    expect(reduce(loss, { type: 'adReward', placement: 'absence', now: after.lastTickAt }).gold).toBe(after.gold)
    expect(reduce(after, { type: 'dismissAbsence' }).mayor?.report).toBeUndefined()
    expect(importSave(exportSave(after), after.lastTickAt).mayor).toEqual(after.mayor)
  })

  it('works too while the game is open but untouched', () => {
    expect(leaveOpen(seat(town()), 3).mayor?.report?.hired.length).toBeGreaterThan(0)
  })

  it('stops hiring at a full village, with the wages kept back, or when told to', () => {
    const full = town({ roster: Array.from({ length: mayorTarget(town()) }, (_, index) => hero(`h${index}`)) })
    expect(close(seat(full), 6 * HOUR).mayor?.report?.hired ?? []).toEqual([])
    expect(close(seat(town({ gold: 40 })), 6 * HOUR).mayor?.report?.hired ?? []).toEqual([])
    const told = reduce(seat(town()), { type: 'planMayor', duty: 'hire', on: false })
    expect(close(told, 6 * HOUR).mayor?.report?.hired ?? []).toEqual([])
  })

  it('says yes to a proposal, but leaves a founded house to the player', () => {
    const asked = seat(town({ proposals: [{ a: 'a', b: 'b', at: now }], bonds: [{ a: 'a', b: 'b', affinity: 90 }] }))
    const wed = close(asked, 2 * HOUR)
    expect(wed.roster.find(({ id }) => id === 'a')?.spouseId).toBe('b')
    expect(wed.mayor?.report?.wed).toEqual([['a', 'b']])
    const house = { id: 'h', name: 'a', founderId: 'a', estate: 0 } as unknown as GameState['houses'][number]
    const noble = close({ ...asked, houses: [house], roster: asked.roster.map((entry) => (entry.id === 'a' ? { ...entry, family: 'a' } : entry)) }, 2 * HOUR)
    expect(noble.proposals).toHaveLength(1)
    expect(bondOf(noble, 'a', 'b')).toBeGreaterThan(0)
  })

  it('trains the one furthest behind', () => {
    const roster = [hero('p1', { level: 12 }), hero('p2', { level: 12 }), hero('p3', { level: 12 }), hero('p4', { level: 12 }), hero('late', { level: 3 })]
    const state = reduce(seat(town({ roster })), { type: 'planMayor', duty: 'hire', on: false })
    expect(close(state, 2 * HOUR).mayor?.report?.trained[0]).toBe('late')
  })

  it('starts each day afresh', () => {
    const start = seat(town())
    const late = { ...start, calendar: { ...start.calendar, intoSeasonMs: timeRules.seasonMs - 2 * HOUR }, mayor: { ...start.mayor!, day: `${start.calendar.year}-${start.calendar.season}`, jobs: 6 } }
    expect(close(late, 1.5 * HOUR).mayor?.report).toBeUndefined()
    expect(close(late, 5 * HOUR).mayor?.report?.hired.length).toBeGreaterThan(0)
  })

  it('leaves the seat empty when they die, and the news says so', () => {
    const start = seat(town({ aging: { ms: familyRules.ageEveryMs - 1000, turns: 0 }, retirees: [{ hero: hero('elder', { age: maxAge - 1 }), retiredYear: 1, building: null }] }))
    const after = reduce(start, { type: 'catchUp', now: now + 1000, live: true, open: true })
    expect(mayorOf(after)).toBeUndefined()
    expect(after.passings?.[0]).toMatchObject({ id: 'elder', mayor: true })
  })
})
