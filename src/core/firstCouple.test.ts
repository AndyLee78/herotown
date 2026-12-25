import { describe, expect, it } from 'vitest'
import { allSuggestions } from './advice'
import { familyRules } from './data'
import { bondOf, bondParty, everWed, familyHour, femaleChance, firstPair, missingGender } from './family'
import { freshState, type GameState } from './game'
import { createHero } from './hero'
import type { Gender, Hero } from './types'

const now = 1_700_000_000_000
const stats = { str: 10, dex: 10, vit: 10, int: 10, wis: 10, wil: 10 }

function person(id: string, gender: Gender, more: Partial<Hero> = {}): Hero {
  return createHero({ id, name: id, gender, classId: 'warrior', age: 25, training: 10, potentials: { ...stats }, potential: 60, level: 1, gear: [], personality: 'ambitious', ...more } as unknown as Parameters<typeof createHero>[0])
}

function town(roster: Hero[], more: Partial<GameState> = {}): GameState {
  return { ...freshState(3, now), roster, visitors: [], ...more }
}

const wins = (state: GameState, ids: string[], count: number) => {
  let next = state
  for (let trip = 0; trip < count; trip += 1) next = bondParty(next, ids, true)
  return next
}
const wed = [person('h', 'male', { spouseId: 'w' }), person('w', 'female', { spouseId: 'h' })]
const events = () => ({ births: [], proposals: 0, deaths: [] })

describe("the village's first couple (2026-12-26)", () => {
  it('grows close enough to propose from trips alone, within some fifteen wins', () => {
    const state = wins(town([person('a', 'male'), person('b', 'female')]), ['a', 'b'], 15)
    expect(bondOf(state, 'a', 'b')).toBeGreaterThanOrEqual(familyRules.proposeAt)
    expect(bondOf(wins(town([person('a', 'male'), person('b', 'female')]), ['a', 'b'], 5), 'a', 'b')).toBeLessThan(familyRules.loverAt)
  })

  it('is one pair only: the others in the party stay friends', () => {
    const party = ['a', 'b', 'c', 'd']
    const state = wins(town([person('a', 'male'), person('b', 'female'), person('c', 'male'), person('d', 'female')]), party, 14)
    const past = state.bonds.filter((bond) => bond.affinity > familyRules.tripAffinityCap)
    expect(past).toHaveLength(1)
  })

  it('is over once anyone has married or been born here', () => {
    for (const more of [
      { roster: [person('a', 'male'), person('b', 'female'), ...wed] },
      { roster: [person('a', 'male'), person('b', 'female'), person('kid', 'male', { age: 3, parents: ['x', 'y'] })] },
      { graveyard: [wed[0]] as unknown as GameState['graveyard'] },
      { departed: [wed[1]] as unknown as NonNullable<GameState['departed']> },
    ] as Partial<GameState>[]) {
      const state = town([person('a', 'male'), person('b', 'female')], more)
      expect(everWed(state)).toBe(true)
      expect(bondOf(wins(state, ['a', 'b'], 14), 'a', 'b')).toBe(familyRules.tripAffinityCap)
    }
  })

  it('picks neither the too old, nor kin, nor a pair the player turned down', () => {
    expect(firstPair(town([person('a', 'male'), person('b', 'female', { age: familyRules.maxMotherAge - 1 })]))).toBeUndefined()
    const cooling = [{ a: 'a', b: 'b', affinity: 65, cooldownUntil: now + 1000 }]
    const state = town([person('a', 'male'), person('b', 'female'), person('c', 'female')], { bonds: cooling })
    expect(firstPair(state)).toMatchObject({ a: 'a', b: 'c' })
  })

  it('proposes the very next hour, home or away; later couples wait on luck', () => {
    const bonds = [{ a: 'a', b: 'b', affinity: familyRules.proposeAt }]
    const asked = (extra: Hero[], live: boolean) => Array.from({ length: 40 }, (_, familyNonce) =>
      familyHour(town([person('a', 'male'), person('b', 'female'), ...extra], { bonds, familyNonce }), now, events(), live).proposals.length).reduce((sum, count) => sum + count, 0)
    expect([asked([], true), asked([], false)]).toEqual([40, 40])
    expect(asked(wed, true)).toBeLessThan(40)
  })

  it('brings guests of the gender the village lacks', () => {
    const men = town([person('a', 'male'), person('c', 'male')])
    expect([missingGender(men), femaleChance(men)]).toEqual(['female', familyRules.firstCouple.missingGender])
    const women = town([person('a', 'female'), person('c', 'female')])
    expect([missingGender(women), femaleChance(women)]).toEqual(['male', 1 - familyRules.firstCouple.missingGender])
    expect(missingGender(town([person('a', 'male'), person('b', 'female')]))).toBeUndefined()
  })

  it('tells the player who, and where to look when there is nobody', () => {
    const ids = (state: GameState) => allSuggestions(state, now).map((entry) => entry.id)
    const close = town([person('a', 'male'), person('b', 'female')], { bonds: [{ a: 'a', b: 'b', affinity: 52.6 }] })
    expect(allSuggestions(close, now).find((entry) => entry.id === 'firstCouple')?.params).toMatchObject({ value: 52, need: familyRules.proposeAt })
    expect(ids({ ...close, bonds: [] })).not.toContain('firstCouple')
    const men = town([person('a', 'male'), person('c', 'male'), person('d', 'male')])
    expect(ids({ ...men, visitors: [person('v', 'female')] })).toContain('firstMatch')
    expect(ids({ ...men, visitors: [person('v', 'male')] })).not.toContain('firstMatch')
  })
})
