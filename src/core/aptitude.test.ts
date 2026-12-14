import { describe, expect, it } from 'vitest'
import { freshState, migrate } from './game'
import { makeChild } from './family'
import { aptitudeFor, aptitudeGrade, createHero, EVEN_APTITUDE, keyStats, normalizeHero, train } from './hero'
import { growthRules } from './growth'
import { createRng } from './rng'
import { STAT_KEYS, type Hero, type Stats } from './types'

// Aptitude (Docs/growth.md, 2026-12-09): heroes of one class and level differ.
const stats: Stats = { str: 14, agi: 8, vit: 14, int: 4, wil: 7, wis: 4 }
const warrior = (id: string, extra: Partial<Hero> = {}) =>
  createHero({ id, name: id, gender: 'male', classId: 'warrior', age: 25, potentials: stats, level: 41, training: 40, ...extra })

describe('aptitude', () => {
  it('grows each stat at its own rate', () => {
    const strong = warrior('a', { aptitude: { ...EVEN_APTITUDE, str: 1.5 } })
    const weak = warrior('b', { aptitude: { ...EVEN_APTITUDE, str: 0.7 } })
    expect(strong.stats.str - weak.stats.str).toBe(Math.round(40 * 0.8))
    expect(strong.stats.vit).toBe(weak.stats.vit)
    expect(train(strong).stats.str - strong.stats.str).toBeGreaterThan(train(weak).stats.str - weak.stats.str)
  })

  it('is drawn from the id, near one a point, better with more potential', () => {
    expect(aptitudeFor('x', 50)).toEqual(aptitudeFor('x', 50))
    const mean = (potential: number) => {
      let sum = 0
      for (let index = 0; index < 400; index += 1) for (const key of STAT_KEYS) sum += aptitudeFor(`h${index}`, potential)[key]
      return sum / (400 * STAT_KEYS.length)
    }
    expect(mean(growthRules.aptitude.meanAt)).toBeCloseTo(1, 1)
    expect(mean(75)).toBeGreaterThan(mean(30))
    expect(aptitudeGrade(1.4)).toBe('S')
    expect(aptitudeGrade(1)).toBe('B')
    expect(aptitudeGrade(0.5)).toBe('C')
  })

  it('keeps an old save hero\'s stats, then grows at the aptitude', () => {
    const old = warrior('old', { aptitude: { ...EVEN_APTITUDE, str: 1.6 } })
    const { aptitude: _a, ...bare } = old
    const flat = createHero({ ...bare, aptitude: EVEN_APTITUDE })
    const loaded = normalizeHero(bare as Hero)
    expect(loaded.aptFrom).toBe(40)
    expect(loaded.stats).toEqual(flat.stats)
    // Kept through the next save.
    expect(normalizeHero(JSON.parse(JSON.stringify(loaded))).stats).toEqual(loaded.stats)
  })

  it('weighs on old heroes, not the young', () => {
    const at = (age: number) => warrior('w', { age, aptitude: EVEN_APTITUDE }).stats.str
    expect(at(20)).toBeLessThan(at(28))
    expect(at(45)).toBeLessThan(at(28) - 5)
    expect(at(55)).toBeLessThan(at(45) - 3)
    const young = warrior('w', { age: 20, aptitude: EVEN_APTITUDE })
    // Under the age the training is untouched: only the inborn part is lower.
    expect(young.stats.str).toBe(Math.round(stats.str * 0.8 + 40))
  })

  it('refreshes every hero when a save opens, so a new age table never waits for a level', () => {
    const base = freshState(1, 0)
    const stale = { ...base, visitors: base.visitors.map((hero) => ({ ...hero, stats: { ...hero.stats, str: 99 } })) }
    expect(migrate(JSON.parse(JSON.stringify(stale)), 0).visitors.map((hero) => hero.stats)).toEqual(base.visitors.map((hero) => hero.stats))
  })

  it('runs in families', () => {
    const gifted = { ...EVEN_APTITUDE, str: 1.8, vit: 1.8 }
    const mother = createHero({ id: 'm', name: 'M', gender: 'female', classId: 'warrior', age: 25, potentials: stats, aptitude: gifted })
    const father = createHero({ id: 'f', name: 'F', gender: 'male', classId: 'warrior', age: 25, potentials: stats, aptitude: gifted })
    let sum = 0
    for (let index = 0; index < 20; index += 1) sum += makeChild(createRng(index), `k${index}`, mother, father).aptitude!.str
    expect(sum / 20).toBeGreaterThan(1.3)
  })

  it('names the stats a class fights with', () => {
    expect(keyStats('warrior')).toEqual(['str', 'vit'])
    expect(keyStats('cleric')[1]).toBe('wis')
  })
})
