import { describe, expect, it } from 'vitest'
import { familyRules, villageRules } from './data'
import { makeChild } from './family'
import { freshState, reduce, type GameState } from './game'
import { createHero } from './hero'
import { bestLine, canHaveChild, firstChildLevel, FIRST_TRIAL, foundersByPromise, houseGuide } from './houseGuide'
import { houseRules } from './houses'
import { createRng } from './rng'
import type { Hero } from './types'
import { openAll } from './unlocks'

// The way to a house and its first heir (Docs/bloodline.md, 2026-12-12).

const stats = { str: 12, agi: 12, vit: 12, int: 12, wil: 12, wis: 12 }
const person = (id: string, gender: 'male' | 'female', extra: Partial<Hero> = {}): Hero =>
  ({ ...createHero({ id, name: id, gender, classId: 'warrior', age: 25, potentials: stats, potential: 50 }), ...extra })
const couple = () => [person('arn', 'male', { spouseId: 'bea' }), person('bea', 'female', { spouseId: 'arn' })]
const fame = villageRules.levels.find((entry) => entry.level === houseRules.unlockTown)!.fame
const village = (roster: Hero[], extra: Partial<GameState> = {}): GameState => ({ ...openAll(freshState(1, 0)), fame, gold: 10_000, roster, visitors: [], ...extra })
const found = (state: GameState, bloodline: 'grove' | 'steel' = 'grove') => reduce(state, { type: 'foundHouse', heroId: 'arn', crest: { color: 0, pattern: 'lion' }, bloodline, now: 0 })

describe('house guide', () => {
  it('walks from the district to a won trial, one step at a time', () => {
    expect(houseGuide(village([], { fame: 0 })).current).toBe('open')
    expect(houseGuide(village([person('cal', 'male')])).current).toBe('marry')
    expect(houseGuide(village(couple())).current).toBe('found')
    const founded = found(village(couple()))
    expect(houseGuide(founded).current).toBe('estate')
    const built = { ...founded, houses: founded.houses.map((house) => ({ ...house, estate: 1 })) }
    expect(houseGuide(built).current).toBe('child')
    const [father, mother] = [built.roster.find((hero) => hero.id === 'arn')!, built.roster.find((hero) => hero.id === 'bea')!]
    const child = makeChild(createRng(3), 'kid', mother, father)
    // What the form promises is what the child is born with.
    expect(child.blood?.main).toEqual({ id: 'grove', level: 2 })
    expect(firstChildLevel(village(couple()), village(couple()).roster[0]!, 'grove')).toBe(2)
    const expecting = { ...built, roster: built.roster.map((hero) => (hero.id === 'bea' ? { ...hero, expecting: { dueAt: 1, child } } : hero)) }
    expect(houseGuide(expecting)).toMatchObject({ current: 'child', expecting: { id: 'bea' } })
    const born = { ...built, roster: [...built.roster, child] }
    expect(houseGuide(born)).toMatchObject({ current: 'grow', heir: { id: 'kid' } })
    const grown = { ...built, roster: [...built.roster, { ...child, age: familyRules.adultAge }] }
    expect(houseGuide(grown).current).toBe('trial')
    expect(houseGuide({ ...grown, cleared: [FIRST_TRIAL.id] }).current).toBeNull()
  })

  it('recommends the line that answers most of the first trial no house covers', () => {
    const state = village(couple())
    expect(bestLine(state, houseRules.foundable)).toMatchObject({ line: 'grove', dungeonId: 'sunken_capital' })
    expect(bestLine(found(state), houseRules.foundable)).toMatchObject({ line: 'arcane', dungeonId: 'coral_prison' })
  })

  it('puts a couple who can still have a strong child first', () => {
    const old = [person('old', 'male', { spouseId: 'eve' }), person('eve', 'female', { spouseId: 'old', age: familyRules.maxMotherAge + 1 })]
    const state = village([...old, ...couple()])
    expect(canHaveChild(state, old[0]!)).toBe(false)
    expect(foundersByPromise(state).map((hero) => hero.id)).toEqual(['arn', 'old'])
    // A wife of another line gives no sure rise.
    const mixed = village([couple()[0]!, { ...couple()[1]!, blood: { main: { id: 'steel', level: 1 } } }])
    expect(firstChildLevel(mixed, mixed.roster[0]!, 'grove')).toBe(1)
    expect(firstChildLevel(mixed, mixed.roster[0]!, 'steel')).toBe(2)
  })
})
