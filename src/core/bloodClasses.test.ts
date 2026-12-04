import { describe, expect, it } from 'vitest'
import { bloodRules } from './blood'
import { createHeroUnit } from './combat'
import { classById, classList } from './data'
import { forecastChild, makeChild } from './family'
import { freshState, reduce } from './game'
import { BASE_CLASSES, createHero, generateVisitors, openClasses } from './hero'
import { createRng } from './rng'
import type { BloodlineId, ClassId, Hero } from './types'

// Bloodline classes (Docs/bloodline.md 8, stage G5).

const stats = { str: 12, agi: 12, vit: 12, int: 12, wil: 12, wis: 12 }
const person = (id: string, gender: 'male' | 'female', classId: ClassId, extra: Partial<Hero> = {}): Hero =>
  ({ ...createHero({ id, name: id, gender, classId, age: 25, potentials: stats, potential: 50 }), ...extra })
const line = (id: BloodlineId, level: number) => ({ main: { id, level } })
const share = (count: number, mother: Hero, father: Hero, classId: ClassId) =>
  Array.from({ length: count }, (_, index) => makeChild(createRng(index), `c${index}`, mother, father)).filter((child) => child.classId === classId).length / count
const blooded = classList.filter((klass) => klass.bloodline)

describe('bloodline classes', () => {
  it('are eight, one per line, with the planned roles', () => {
    expect(blooded).toHaveLength(8)
    expect(new Set(blooded.map((klass) => klass.bloodline!.line)).size).toBe(8)
    const roles = blooded.reduce<Record<string, number>>((count, klass) => ({ ...count, [klass.role]: (count[klass.role] ?? 0) + 1 }), {})
    expect(roles).toEqual({ tank: 2, dps: 3, healer: 2, support: 1 })
    expect(classById('spellblade').spell).toBe(true)
  })

  it('never come to the inn', () => {
    const open = openClasses({ chapter: 99, buildings: { alchemy: 9 } })
    expect(open.some((id) => classById(id).bloodline)).toBe(false)
    expect(BASE_CLASSES.some((id) => classById(id).bloodline)).toBe(false)
    const visitors = generateVisitors(7, 300, 0, 0.5, [], 0, false, 1, open)
    expect(visitors.some((hero) => classById(hero.classId).bloodline)).toBe(false)
  })

  it('are born about one time in four from a strong line and the right parents', () => {
    const father = person('f', 'male', 'warrior', { blood: line('steel', 2) })
    const rate = share(2000, person('m', 'female', 'paladin'), father, 'guardian')
    expect(rate).toBeGreaterThan(bloodRules.classChance - 0.04)
    expect(rate).toBeLessThan(bloodRules.classChance + 0.04)
    // Wrong parents, or a weak line: never.
    expect(share(500, person('m', 'female', 'cleric'), father, 'guardian')).toBe(0)
    expect(share(500, person('m', 'female', 'paladin'), person('f', 'male', 'warrior', { blood: line('steel', 1) }), 'guardian')).toBe(0)
    // Dragon blood takes any second parent.
    expect(share(1000, person('m', 'female', 'bard'), person('f', 'male', 'warrior', { blood: line('dragon', 2) }), 'dragoon')).toBeGreaterThan(0.15)
  })

  it('pass down only with their line', () => {
    const withLine = person('f', 'male', 'guardian', { blood: line('steel', 2) })
    const without = person('f', 'male', 'guardian')
    const mother = person('m', 'female', 'cleric')
    expect(share(400, mother, withLine, 'guardian')).toBeGreaterThan(0.3)
    expect(share(400, mother, without, 'guardian')).toBe(0)
    expect(share(400, mother, without, 'warrior')).toBeGreaterThan(0.3)
  })

  it('cannot be chosen as a school career', () => {
    const base = freshState(1, 0)
    const child = person('kid', 'male', 'warrior', { age: 8 })
    const state = { ...base, roster: [child], buildings: { ...base.buildings, school: 1 }, gold: 9999 }
    expect(reduce(state, { type: 'enroll', heroId: 'kid', focus: null, career: 'guardian' } as never).notice).toBe('career')
  })

  it('show in the matchmaking forecast', () => {
    const father = person('arn', 'male', 'warrior', { blood: line('steel', 2) })
    const mother = person('bea', 'female', 'paladin')
    const forecast = forecastChild({ ...freshState(1, 0), roster: [father, mother] }, mother, father)
    expect(forecast.bloodClass).toEqual({ classId: 'guardian', chance: bloodRules.classChance })
  })

  it('fight with every skill learned', () => {
    for (const klass of blooded) {
      const hero = person(klass.id, 'male', klass.id, { level: 30, learned: klass.skills.map((skill) => skill.id) })
      const unit = createHeroUnit({ hero, row: 'front' }, 0)
      expect(Number.isFinite(unit.attack) && unit.attack > 0).toBe(true)
      expect(unit.maxHp).toBeGreaterThan(0)
    }
  })
})
