import { describe, expect, it } from 'vitest'
import { awakened, bloodRules, forecastBlood, inheritBlood, nobleBlood, raiseChance } from './blood'
import { familyRules } from './data'
import { forecastChild, makeChild } from './family'
import { freshState, reduce, type GameState } from './game'
import { createHero } from './hero'
import { createRng } from './rng'
import type { BloodlineId, Hero } from './types'
import { openAll } from './unlocks'
import { villageRules } from './data'

// Town level fame thresholds come from the data (Docs/unlock.md U6 raised the early ones).
const fameFor = (level: number) => villageRules.levels.find((entry) => entry.level === level)!.fame

// Feature tests start with the whole unlock chain open (Docs/unlock.md).
const openFresh = (seed: number, at: number) => openAll(freshState(seed, at))

// Bloodlines on heroes (Docs/bloodline.md 6.2, stage G3).

const stats = { str: 12, agi: 12, vit: 12, int: 12, wil: 12, wis: 12 }
const person = (id: string, gender: 'male' | 'female', extra: Partial<Hero> = {}): Hero =>
  ({ ...createHero({ id, name: id, gender, classId: 'warrior', age: 25, potentials: stats, potential: 50 }), ...extra })
const line = (id: BloodlineId, level: number) => ({ id, level })
const share = (count: number, test: (index: number) => boolean) => Array.from({ length: count }, (_, index) => index).filter(test).length / count

function village(fame: number, roster: Hero[]): GameState {
  return { ...openFresh(1, 0), fame, gold: 10_000, roster, visitors: [] }
}

describe('bloodlines', () => {
  it('pass the father line at its level and raise it when the mother shares it', () => {
    const father = person('f', 'male', { blood: { main: line('steel', 1) } })
    expect(inheritBlood('c1', person('m', 'female'), father, false)).toEqual({ main: line('steel', 1) })
    const sameLine = person('m', 'female', { blood: { main: line('radiance', 2), side: line('steel', 1) } })
    expect(inheritBlood('c2', sameLine, father, false)?.main).toEqual(line('steel', 2))
    // A legend or a gifted mother raises it now and then; level 3 is the top.
    expect(raiseChance(person('m', 'female', { potential: 95 }), father, false)).toBe(bloodRules.raise.legendOrPotential)
    expect(raiseChance(person('m', 'female'), father, true)).toBe(bloodRules.raise.legendOrPotential)
    expect(raiseChance(sameLine, person('f', 'male', { blood: { main: line('steel', 3) } }), false)).toBe(0)
  })

  it('take the mother line as a side line one level lower', () => {
    const father = person('f', 'male', { blood: { main: line('steel', 2) } })
    const strong = person('m', 'female', { blood: { main: line('arcane', 2) } })
    expect(inheritBlood('c', strong, father, false)).toEqual({ main: line('steel', 2), side: line('arcane', 1) })
    const weak = person('m', 'female', { blood: { main: line('arcane', 1) } })
    const rate = share(2000, (index) => inheritBlood(`w${index}`, weak, father, false)?.side != null)
    expect(rate).toBeGreaterThan(bloodRules.sideFromWeak - 0.05)
    expect(rate).toBeLessThan(bloodRules.sideFromWeak + 0.05)
  })

  it('join two strong lines into a combined ability now and then', () => {
    const father = person('f', 'male', { blood: { main: line('steel', 2) } })
    const mother = person('m', 'female', { blood: { main: line('radiance', 3) } })
    expect(forecastBlood(mother, father, false)).toMatchObject({ side: line('radiance', 2), combo: 'guardOath', comboChance: bloodRules.combo.chance })
    const rate = share(3000, (index) => inheritBlood(`k${index}`, mother, father, false)?.combo === 'guardOath')
    expect(rate).toBeGreaterThan(bloodRules.combo.chance - 0.03)
    expect(rate).toBeLessThan(bloodRules.combo.chance + 0.03)
    expect(awakened(mother)).toEqual(['radiance'])
  })

  it('carry the blood through birth and a save', () => {
    const father = person('f', 'male', { blood: { main: line('grove', 2) } })
    const mother = person('m', 'female', { blood: { main: line('grove', 1) } })
    const child = makeChild(createRng(3), 'baby', mother, father)
    expect(child.blood?.main).toEqual(line('grove', 3))
    expect(createHero(JSON.parse(JSON.stringify(child))).blood).toEqual(child.blood)
  })

  it('come with about one visitor in twenty, dragon blood included, stronger from town Lv9', () => {
    const drawn = Array.from({ length: 4000 }, (_, index) => nobleBlood(`v${index}`, 5)).filter((blood) => blood != null)
    expect(drawn.length / 4000).toBeGreaterThan(bloodRules.noble.chance - 0.015)
    expect(drawn.length / 4000).toBeLessThan(bloodRules.noble.chance + 0.015)
    expect(drawn.some((blood) => blood?.main?.id === 'dragon')).toBe(true)
    expect(drawn.every((blood) => blood?.main?.level === 1)).toBe(true)
    const late = Array.from({ length: 4000 }, (_, index) => nobleBlood(`v${index}`, 9)).filter((blood) => blood != null)
    expect(late.some((blood) => blood?.main?.level === 2)).toBe(true)
  })

  it('give the founding couple the house line, and let a noble found on his own', () => {
    const roster = [person('arn', 'male', { spouseId: 'bea' }), person('bea', 'female', { spouseId: 'arn' })]
    const founded = reduce(village(fameFor(4), roster), { type: 'foundHouse', heroId: 'arn', crest: { color: 0, pattern: 'lion' }, bloodline: 'hawk', now: 0 })
    expect(founded.roster.map((hero) => hero.blood?.main)).toEqual([line('hawk', 1), line('hawk', 1)])
    const noble = [person('arn', 'male', { spouseId: 'bea', blood: { main: line('dragon', 2) } }), person('bea', 'female', { spouseId: 'arn', blood: { main: line('melody', 1) } })]
    expect(reduce(village(fameFor(4), noble), { type: 'foundHouse', heroId: 'arn', crest: { color: 0, pattern: 'lion' }, bloodline: 'hawk', now: 0 }).notice).toBe('missing')
    const dragon = reduce(village(fameFor(4), noble), { type: 'foundHouse', heroId: 'arn', crest: { color: 0, pattern: 'lion' }, bloodline: 'dragon', now: 0 })
    expect(dragon.notice).toBeNull()
    expect(dragon.roster.map((hero) => hero.blood?.main)).toEqual([line('dragon', 2), line('melody', 1)])
  })

  it('let the player matchmake two singles for gold until they propose', () => {
    const roster = [person('arn', 'male'), person('bea', 'female')]
    let state = reduce(village(fameFor(4), roster), { type: 'matchmake', a: 'arn', b: 'bea', now: 0 })
    expect(state.gold).toBe(10_000 - bloodRules.match.gold)
    expect(state.proposals).toHaveLength(0)
    state = reduce(state, { type: 'matchmake', a: 'arn', b: 'bea', now: 1 })
    expect(state.proposals).toEqual([{ a: 'arn', b: 'bea', at: 1 }])
    // Not again while proposing, not kin, not without gold.
    expect(reduce(state, { type: 'matchmake', a: 'arn', b: 'bea', now: 2 }).notice).toBe('missing')
    const kin = [person('arn', 'male', { family: 'x' }), person('bea', 'female', { family: 'x' })]
    expect(reduce(village(fameFor(4), kin), { type: 'matchmake', a: 'arn', b: 'bea', now: 0 }).notice).toBe('missing')
    expect(reduce({ ...village(fameFor(4), roster), gold: 0 }, { type: 'matchmake', a: 'arn', b: 'bea', now: 0 }).notice).toBe('poor')
  })

  it('forecast a couple child: blood and potential range', () => {
    const father = person('arn', 'male', { potential: 70, blood: { main: line('steel', 1) } })
    const mother = person('bea', 'female', { potential: 60, blood: { main: line('steel', 1) } })
    const forecast = forecastChild(village(fameFor(4), [father, mother]), mother, father)
    expect(forecast.blood).toMatchObject({ main: line('steel', 1), raise: 1 })
    const mid = 70 * familyRules.potentialHigh + 60 * (1 - familyRules.potentialHigh)
    expect(forecast.potential).toEqual([Math.round(mid - familyRules.potentialSpread), Math.round(mid + familyRules.potentialSpread)])
  })
})
