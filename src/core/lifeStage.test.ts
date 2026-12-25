import { describe, expect, it } from 'vitest'
import { familyRules, maxAge } from './data'
import { freshState } from './game'
import { createHero, withAge } from './hero'
import { lifeStages, nextStage, peakStage, playUntilStage, stageAt, stageChange } from './lifeStage'
import type { ClassId } from './types'

const hero = (classId: ClassId, age: number) => createHero({ id: 'a', name: 'a', gender: 'male', classId, age, potentials: { str: 40, agi: 40, vit: 40, int: 40, wil: 40, wis: 40 }, level: 20, training: 19 })

describe('life stages', () => {
  it('cover every age once, in order', () => {
    expect(lifeStages[0]!.min).toBe(0)
    expect(lifeStages[lifeStages.length - 1]!.max).toBe(maxAge)
    lifeStages.slice(1).forEach((stage, index) => expect(stage.min).toBe(lifeStages[index]!.max + 1))
    expect([13, 14, 24, 25, 39, 40, 59, 60].map((age) => stageAt(age).id)).toEqual(['child', 'apprentice', 'rising', 'prime', 'mature', 'veteran', 'elder', 'old'])
    expect(nextStage(70)).toBeNull()
  })

  it('puts a fighter at their best sooner than a caster', () => {
    expect(peakStage('warrior').stage.id).toBe('prime')
    expect(peakStage('mage').stage.id).toBe('mature')
  })

  it('foretells the stats the birthday brings', () => {
    const now = hero('warrior', 31)
    const then = withAge(now, 32)
    const change = Object.fromEntries(stageChange(now).map(({ stat, by }) => [stat, by]))
    expect(change.str).toBe(then.stats.str - now.stats.str)
    expect(change.str).toBeLessThan(0)
    expect(change.int ?? 0).toBe(then.stats.int - now.stats.int)
    expect(stageChange(hero('warrior', 55))).toEqual([])
  })

  it('counts the play left', () => {
    const state = { ...freshState(1, 0), aging: { ...freshState(1, 0).aging, ms: 1000 } }
    expect(playUntilStage(state, hero('warrior', 30))).toBe(2 * familyRules.ageEveryMs - 1000)
  })
})
