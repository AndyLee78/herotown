import { describe, expect, it } from 'vitest'
import { familyRules, schoolRules } from './data'
import { firstborn, playLeftToGrow } from './family'
import { freshState, liveOn, type GameState } from './game'
import { createHero, isChild } from './hero'
import type { Hero } from './types'

const now = 1_700_000_000_000
const stats = { str: 10, dex: 10, vit: 10, int: 10, wis: 10, wil: 10 }

function person(id: string, age: number, parents?: [string, string]): Hero {
  return createHero({ id, name: id, gender: 'female', classId: 'warrior', age, training: 10, potentials: { ...stats }, potential: 60, level: 1, gear: [], ...(parents ? { parents } : {}) } as unknown as Parameters<typeof createHero>[0])
}

const kid = (id: string, age = 0) => person(id, age, ['mum', 'dad'])

function town(roster: Hero[], more: Partial<GameState> = {}): GameState {
  return { ...freshState(3, now), roster, gold: 100_000, ...more }
}

function play(state: GameState, turns: number): GameState {
  let next = state
  for (let turn = 0; turn < turns; turn += 1) next = liveOn(next, familyRules.ageEveryMs, now, { births: [], proposals: 0, deaths: [] })
  return next
}

const ageOf = (state: GameState, id: string) => state.roster.find((hero) => hero.id === id)!.age

describe("the village's first child (2026-12-26)", () => {
  it('goes out within six hours of play, and the hours shown are right', () => {
    const state = town([person('mum', 25), kid('a')])
    expect(playLeftToGrow(state, state.roster[1]!)).toBe(6 * 3_600_000)
    expect([1, 2, 3].map((turns) => ageOf(play(state, turns), 'a'))).toEqual([5, 10, 14])
    expect(play(state, 3).comingOfAge).toContain('a')
    expect(isChild(play(state, 3).roster[1]!)).toBe(false)
  })

  it('leaves brothers and sisters at the usual pace', () => {
    const state = town([kid('a', 5), kid('b', 0)])
    expect(firstborn(state)?.id).toBe('a')
    const later = play(state, 2)
    expect([ageOf(later, 'a'), ageOf(later, 'b')]).toEqual([14, 6])
    // The second does not take over once the first is grown.
    expect(firstborn(later)).toBeUndefined()
    expect(ageOf(play(later, 1), 'b')).toBe(6)
  })

  it('is nobody in a village whose children have grown, retired, left or died', () => {
    const grown = person('old', 30, ['mum', 'dad'])
    expect(firstborn(town([kid('a'), grown]))).toBeUndefined()
    expect(firstborn(town([kid('a')], { retirees: [{ hero: grown }] as unknown as GameState['retirees'] }))).toBeUndefined()
    expect(firstborn(town([kid('a')], { graveyard: [grown] as unknown as GameState['graveyard'] }))).toBeUndefined()
    expect(firstborn(town([kid('a')], { departed: [grown] as unknown as NonNullable<GameState['departed']> }))).toBeUndefined()
  })

  it('takes only one of twins', () => {
    const later = play(town([kid('a'), kid('b')]), 1)
    expect([ageOf(later, 'a'), ageOf(later, 'b')]).toEqual([5, 3])
  })

  it('learns at school as much as any other child', () => {
    // Both start school as soon as they may; an older sibling abroad makes the other ordinary.
    const study = (departed: Hero[]) => {
      let state = town([kid('a')], { departed: departed as unknown as NonNullable<GameState['departed']> })
      state = { ...state, buildings: { ...state.buildings, school: 1 } }
      let spent = 0
      for (let turn = 0; turn < 40 && isChild(state.roster[0]!); turn += 1) {
        if (state.roster[0]!.age >= schoolRules.minAge && !state.roster[0]!.school) state = { ...state, roster: [{ ...state.roster[0]!, school: { career: 'rogue', seasons: 0 } }] }
        const before = state.gold
        state = play(state, 1)
        spent += before - state.gold
      }
      return { potential: state.roster[0]!.potential, classId: state.roster[0]!.classId, spent }
    }
    const first = study([])
    const other = study([person('old', 30, ['mum', 'dad'])])
    expect(first).toEqual(other)
    expect(first.classId).toBe('rogue')
  })

  it('pays only for the lessons the village can afford', () => {
    const state = town([{ ...kid('a', 5), school: { seasons: 0 } }], { gold: schoolRules.tuition * 2 + 1 })
    const later = play({ ...state, buildings: { ...state.buildings, school: 1 } }, 1)
    expect([later.gold, later.roster[0]!.school?.seasons]).toEqual([1, 2])
  })

  it('finishes a special lesson in a fifth of the play', () => {
    const special = { stat: 'str' as const, left: schoolRules.special.durationMs, gain: 1, paid: 300 }
    const state = town([{ ...kid('a', 5), school: { seasons: 0, special } }])
    const later = liveOn(state, schoolRules.special.durationMs / familyRules.firstborn.lessonsPerTurn, now, { births: [], proposals: 0, deaths: [] })
    expect(later.roster[0]!.school?.special).toBeUndefined()
    expect(later.roster[0]!.potentials.str).toBe(state.roster[0]!.potentials.str + 1)
  })
})
