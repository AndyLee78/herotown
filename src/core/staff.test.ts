import { describe, expect, it } from 'vitest'
import { allSuggestions } from './advice'
import { familyRules, maxAge, mayorRules } from './data'
import { exportSave, freshState, importSave, reduce, type GameState } from './game'
import { createHero } from './hero'
import { mayorOf } from './mayor'
import { ageless, handStaff, readStaff, restMs, restsAfter, staffMade, staffWin, trustStaff, type Staff } from './staff'
import type { Hero } from './types'

// Docs/mayor.md: the mayor's staff, and what happens to who lays it down.

const now = 1_700_000_000_000
const rules = mayorRules.staff
const DAY = 86_400_000

function hero(id: string, age: number): Hero {
  const potentials = { str: 12, agi: 12, vit: 12, int: 12, wil: 12, wis: 12 }
  return { ...createHero({ id, name: id, gender: 'male', classId: 'warrior', age: 30, potentials, personality: 'timid' }), age }
}
const made: Staff = { step: 4, wins: 3, dungeonId: 'hill_cave' }
function town(ages: Record<string, number>, staff?: Staff): GameState {
  const base = freshState(5, now)
  const start: GameState = {
    ...base,
    buildings: { ...base.buildings, retreat: 1 },
    roster: [hero('a', 25)],
    retirees: Object.entries(ages).map(([id, age]) => ({ hero: hero(id, age), retiredYear: 1, building: null })),
    ...(staff ? { staff } : {}),
  }
  return reduce(start, { type: 'setMayor', heroId: 'elder' })
}
const change = (state: GameState, heroId: string | null) => reduce(state, { type: 'setMayor', heroId })
// Time away is caught up half a day at a time, tick after tick, as in the app.
function close(state: GameState, ms: number): GameState {
  const until = state.lastTickAt + ms
  while (state.lastTickAt < until) state = reduce(state, { type: 'catchUp', now: until })
  return state
}
// Years of play with the player there, one birthday at a time.
function play(state: GameState, turns: number): GameState {
  for (let turn = 0; turn < turns; turn += 1) {
    state = reduce({ ...state, aging: { ...state.aging, ms: familyRules.ageEveryMs - 1000 } }, { type: 'catchUp', now: state.lastTickAt + 1000, live: true, open: true })
  }
  return state
}
const ageOf = (state: GameState, id: string) => state.retirees.find((entry) => entry.hero.id === id)?.hero.age

describe("the staff's quest", () => {
  it('goes from trust to the branch to the carving', () => {
    let state = town({ elder: 62 })
    expect(state.staff).toMatchObject({ step: 1 })
    expect(trustStaff({ ...state, mayor: { ...state.mayor!, nonce: rules.jobs - 1 } }).staff?.step).toBe(1)
    state = trustStaff({ ...state, cleared: ['hill_cave', 'barrow', 'trial_flame_1'], mayor: { ...state.mayor!, nonce: rules.jobs } })
    expect(state.staff).toMatchObject({ step: 2, dungeonId: 'barrow' })
    expect(allSuggestions(state, now).map(({ id }) => id)).toContain('staffBranch')
    // Easier places, defeats and special dungeons do not count.
    expect(staffWin(state, 'hill_cave', true)).toBe(state)
    expect(staffWin(state, 'barrow', false)).toBe(state)
    expect(staffWin(state, 'abyss', true)).toBe(state)
    for (let win = 0; win < rules.wins; win += 1) state = staffWin(state, win ? 'dragon_nest' : 'barrow', true)
    expect(state.staff?.step).toBe(3)
    expect(reduce({ ...state, gold: 0 }, { type: 'carveStaff' }).notice).toBe('resources')
    const rich = { ...state, gold: 5000, materials: { wood: 500, stone: 500, iron: 500, bone: 500, herb: 500, crystal: 500 } }
    expect(allSuggestions(rich, now).map(({ id }) => id)).toContain('staff')
    const done = reduce(rich, { type: 'carveStaff' })
    expect(staffMade(done)).toBe(true)
    expect(done.gold).toBe(5000 - rules.cost.gold)
    expect(reduce(done, { type: 'carveStaff' }).notice).toBe('locked')
  })

  it('cannot be carved before the branch is found, and starts with the easiest dungeon in a new town', () => {
    const state = town({ elder: 62 })
    expect(reduce({ ...state, gold: 99_999 }, { type: 'carveStaff' }).staff?.step).toBe(1)
    expect(trustStaff({ ...state, cleared: [], mayor: { ...state.mayor!, nonce: rules.jobs } }).staff?.dungeonId).toBe(rules.firstDungeon)
  })
})

describe('holding the staff', () => {
  it('keeps the mayor from ageing and dying, and nobody else', () => {
    const after = play(town({ elder: maxAge - 1, other: 50 }, made), 6)
    expect(ageOf(after, 'elder')).toBe(maxAge - 1)
    expect(ageOf(after, 'other')).toBe(56)
    expect(mayorOf(play(town({ elder: maxAge - 1 }), 6))).toBeUndefined()
  })

  it('passes to the next mayor, and the old one goes three days later', () => {
    const start = town({ elder: 70, next: 61 }, made)
    expect(restsAfter(start)).toBe(true)
    const handed = change(start, 'next')
    expect(ageless(handed)).toEqual(new Set(['elder', 'next']))
    expect(handed.staff?.resting).toEqual([{ id: 'elder', at: now + restMs }])
    const waiting = close(handed, 3 * DAY - 60_000)
    expect(ageOf(waiting, 'elder')).toBe(70)
    const gone = close(waiting, 120_000)
    expect(ageOf(gone, 'elder')).toBeUndefined()
    expect(gone.staff?.resting).toBeUndefined()
    expect(gone.graveyard.at(-1)).toMatchObject({ id: 'elder', cause: 'oldAge' })
    expect(gone.passings).toHaveLength(1)
    expect(gone.passings?.[0]).toMatchObject({ id: 'elder', rest: { id: 'elder', age: 70 } })
    expect(mayorOf(gone)?.id).toBe('next')
    // The same after a long absence in one go.
    expect(close(handed, 9 * DAY).passings).toHaveLength(1)
  })

  it('lets the old mayor live on when seated again in time', () => {
    const back = change(close(change(town({ elder: 70, next: 61 }, made), null), DAY), 'elder')
    expect(back.staff?.resting).toBeUndefined()
    expect(ageOf(close(back, 9 * DAY), 'elder')).toBe(70)
  })

  it('gives each their own days when two lay it down in turn', () => {
    const first = close(change(town({ elder: 70, next: 61 }, made), 'next'), DAY)
    const both = change(first, null)
    expect(both.staff?.resting?.map(({ id }) => id)).toEqual(['elder', 'next'])
    const later = close(both, 2 * DAY + 60_000)
    expect([ageOf(later, 'elder'), ageOf(later, 'next')]).toEqual([undefined, 61])
  })

  it('lets a mayor under sixty simply age again', () => {
    const start = town({ elder: 50, next: 61 }, made)
    expect(restsAfter(start)).toBe(false)
    const after = change(start, 'next')
    expect(after.staff?.resting).toBeUndefined()
    expect(ageOf(play(after, 2), 'elder')).toBe(52)
  })

  it('does nothing without the staff, or when the same mayor is picked again', () => {
    expect(change(town({ elder: 70, next: 61 }), 'next').staff?.resting).toBeUndefined()
    const start = town({ elder: 70 }, made)
    expect(change(start, 'elder').staff?.resting).toBeUndefined()
    expect(handStaff(start, start, now).staff).toEqual(made)
  })

  it('forgets a resting mayor who is sent away', () => {
    const away = reduce(change(town({ elder: 70 }, made), null), { type: 'sendOff', id: 'elder' })
    const later = close(away, 4 * DAY)
    expect(later.passings).toBeUndefined()
    expect(later.staff?.resting).toBeUndefined()
  })

  it('survives a save, and a broken one is dropped', () => {
    const start = change(town({ elder: 70 }, made), null)
    expect(importSave(exportSave(start), now).staff).toEqual(start.staff)
    const news = close(start, 4 * DAY)
    expect(importSave(exportSave(news), news.lastTickAt).passings?.[0]?.rest?.id).toBe('elder')
    expect(readStaff({ step: 9 })).toBeUndefined()
    expect(readStaff({ step: 2, wins: -4, dungeonId: 'nowhere', resting: [null, { id: 3 }] })).toEqual({ step: 2, wins: 0, dungeonId: rules.firstDungeon })
  })
})
