import { describe, expect, it } from 'vitest'
import { forecastChild, makeChild } from './family'
import { freshState, migrate, reduce, type GameState } from './game'
import { createHero } from './hero'
import { dissolveHouse, foundHouse, homeOf, joinableHouse, type House } from './houses'
import { createRng } from './rng'
import type { BloodlineId, Hero } from './types'
import { openAll } from './unlocks'

// A man of good blood may join his wife's house, so the house takes it in
// without being dissolved (Docs/bloodline.md, 2026-12-25).

const now = 1_700_000_000_000
const stats = { str: 12, agi: 12, vit: 12, int: 12, wil: 12, wis: 12 }
const person = (id: string, gender: 'male' | 'female', extra: Partial<Hero> = {}): Hero =>
  ({ ...createHero({ id, name: id, gender, classId: 'warrior', age: 25, potentials: stats, potential: 50 }), ...extra })
const line = (id: BloodlineId, level: number) => ({ id, level })
const house = (id: string, name: string, bloodline: BloodlineId): House =>
  ({ id, name, founderId: 'old', crest: { color: 0, pattern: 'lion' }, bloodline, plot: 0, estate: 1, foundedAt: 0 })

const bride = () => person('bea', 'female', { family: 'Oak', blood: { main: line('steel', 2) } })
const groom = (extra: Partial<Hero> = {}) => person('arn', 'male', { potential: 74, blood: { main: line('dragon', 2) }, ...extra })
function village(roster: Hero[], houses = [house('h1', 'Oak', 'steel')]): GameState {
  return { ...openAll(freshState(1, now)), roster, houses, visitors: [], proposals: [{ a: 'arn', b: 'bea', at: now }], fame: 100_000, gold: 10_000 }
}
const of = (state: GameState, id: string) => state.roster.find((hero) => hero.id === id)!
const wed = (state: GameState, join: boolean) => reduce(state, { type: 'acceptProposal', a: 'arn', b: 'bea', now, ...(join ? { join } : {}) })
const child = (state: GameState, id = 'c') => makeChild(createRng(7), id, of(state, 'bea'), of(state, 'arn'))

describe('a husband who joins his wife’s house', () => {
  it('gives the child the house name and its main line, his own as the side line', () => {
    const state = wed(village([groom(), bride()]), true)
    expect(state.notice).toBeNull()
    expect(of(state, 'arn')).toMatchObject({ family: 'Oak', joined: {}, spouseId: 'bea' })
    expect(homeOf(state, of(state, 'arn'))?.id).toBe('h1')
    expect(homeOf(state, of(state, 'bea'))?.id).toBe('h1')
    expect(child(state)).toMatchObject({ family: 'Oak', blood: { main: line('steel', 2), side: line('dragon', 1) } })
  })

  it('raises the house line for sure when he carries the same one', () => {
    const state = wed(village([groom({ blood: { main: line('steel', 1) } }), bride()]), true)
    for (let index = 0; index < 20; index += 1) expect(child(state, `c${index}`).blood?.main).toEqual(line('steel', 3))
  })

  it('changes nothing when he does not join', () => {
    const state = wed(village([groom(), bride()]), false)
    expect(of(state, 'arn').joined).toBeUndefined()
    expect(child(state)).toMatchObject({ family: 'arn', blood: { main: line('dragon', 2), side: line('steel', 1) } })
  })

  it('forecasts the child it will be', () => {
    const state = village([groom(), bride()])
    expect(forecastChild(state, of(state, 'arn'), of(state, 'bea')).blood.main).toEqual(line('dragon', 2))
    const joined = forecastChild(state, of(state, 'arn'), of(state, 'bea'), true)
    expect(joined.blood).toMatchObject({ main: line('steel', 2), side: line('dragon', 1) })
    const after = wed(state, true)
    expect(forecastChild(after, of(after, 'arn'), of(after, 'bea'))).toEqual(joined)
  })

  it('is refused to a man of a house of his own, or for a wife of none', () => {
    const own = village([groom({ family: 'Ash' }), bride()], [house('h1', 'Oak', 'steel'), house('h2', 'Ash', 'dragon')])
    expect(joinableHouse(own, of(own, 'arn'), of(own, 'bea'))).toBeUndefined()
    expect(wed(own, true)).toMatchObject({ notice: 'missing', proposals: own.proposals })
    const none = village([groom(), person('bea', 'female')])
    expect(joinableHouse(none, of(none, 'arn'), of(none, 'bea'))).toBeUndefined()
  })

  it('may come after the wedding, and is kept in a save', () => {
    const before = wed(village([groom({ family: 'Reed' }), bride()]), false)
    const state = reduce(before, { type: 'joinHouse', heroId: 'arn' })
    expect(of(state, 'arn')).toMatchObject({ family: 'Oak', joined: { from: 'Reed' } })
    expect(reduce(state, { type: 'joinHouse', heroId: 'arn' }).notice).toBe('missing')
    const loaded = migrate(JSON.parse(JSON.stringify(state)), now)
    expect(of(loaded, 'arn')).toMatchObject({ family: 'Oak', joined: { from: 'Reed' } })
    expect(child(loaded).family).toBe('Oak')
  })

  it('ends when he weds again or founds a house', () => {
    const joined = wed(village([groom({ family: 'Reed' }), bride()]), true)
    const widower = { ...joined, roster: [{ ...of(joined, 'arn'), spouseId: undefined, widowedAt: 0 }, person('cid', 'female')], proposals: [{ a: 'arn', b: 'cid', at: now }] }
    const again = reduce(widower, { type: 'acceptProposal', a: 'arn', b: 'cid', now })
    expect(of(again, 'arn').family).toBe('Reed')
    expect(of(again, 'arn').joined).toBeUndefined()
    const freed = dissolveHouse(joined, 'h1')
    const founded = foundHouse(freed, 'arn', { color: 0, pattern: 'lion' }, 'dragon', now)
    expect(founded.notice).toBeNull()
    expect(of(founded, 'arn').joined).toBeUndefined()
    expect(child(founded).blood?.main?.id).toBe('dragon')
  })
})
