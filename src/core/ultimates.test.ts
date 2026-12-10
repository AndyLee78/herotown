import { describe, expect, it } from 'vitest'
import { createHeroUnit, simulateFloor } from './combat'
import { classById, classList, trainingRules, ultimateRules } from './data'
import { DEFAULT_TACTICS } from './dungeon'
import { finishDrills, lessonGold, lessonTime } from './drill'
import { freshState, reduce, type GameState } from './game'
import { createHero } from './hero'
import { createRng } from './rng'
import { canForget } from './skills'
import type { ClassId, Hero, LogEntry, PartyMember } from './types'
import { canLearnUltimate, heroUltimate, ultimatesOf } from './ultimates'

// Docs/ultimates.md: one ultimate a branch, one a hero, once a floor.

const stats = { str: 14, agi: 12, vit: 14, int: 12, wil: 12, wis: 14 }
const branchSkills = (classId: ClassId, branch: number) => classById(classId).skills.filter((skill) => skill.branch === branch).map((skill) => skill.id)

function hero(classId: ClassId, level: number, branch = 0, extra: Partial<Hero> = {}): Hero {
  return createHero({ id: `h-${classId}`, name: classId, gender: 'female', classId, age: 25, potentials: stats, level, training: Math.min(level - 1, 20), learned: branchSkills(classId, branch), ...extra })
}

const now = 1_700_000_000_000

function town(roster: Hero[], training = 1): GameState {
  const base = freshState(4, now)
  return { ...base, roster, gold: 500, buildings: { ...base.buildings, training } }
}

describe('ultimates', () => {
  it('gives every class one for each branch', () => {
    for (const klass of classList) expect(ultimatesOf(klass.id).map((entry) => entry.branch)).toEqual([0, 1, 2])
  })

  it('opens at the level with the branch finished, one a hero', () => {
    const [first, second] = ultimatesOf('warrior')
    expect(canLearnUltimate(hero('warrior', ultimateRules.level - 1), first!.id)).toBe(false)
    expect(canLearnUltimate(hero('warrior', ultimateRules.level), first!.id)).toBe(true)
    expect(canLearnUltimate(hero('warrior', ultimateRules.level), second!.id)).toBe(false)
    const state = town([hero('warrior', ultimateRules.level)])
    const learned = finishDrills(reduce(state, { type: 'learnUltimate', heroId: 'h-warrior', ultimateId: first!.id, now }), now + lessonTime(state))
    expect(learned.roster[0]!.ultimate).toBe(first!.id)
    // A second one is refused.
    const both = { ...learned, roster: [{ ...learned.roster[0]!, learned: [...learned.roster[0]!.learned, ...branchSkills('warrior', 1)] }] }
    expect(reduce(both, { type: 'learnUltimate', heroId: 'h-warrior', ultimateId: second!.id, now }).notice).toBe('skill')
  })

  it('is learned over a lesson at the training ground', () => {
    const [first] = ultimatesOf('warrior')
    expect(reduce(town([hero('warrior', ultimateRules.level)], 0), { type: 'learnUltimate', heroId: 'h-warrior', ultimateId: first!.id, now }).notice).toBe('noTraining')
    const state = town([hero('warrior', ultimateRules.level)])
    const started = reduce(state, { type: 'learnUltimate', heroId: 'h-warrior', ultimateId: first!.id, now })
    expect(started.notice).toBeNull()
    expect(started.gold).toBe(state.gold - lessonGold())
    expect(started.drills).toEqual([{ heroId: 'h-warrior', finishAt: now + lessonTime(state), xp: 0, ultimate: first!.id, gold: lessonGold() }])
    // Not yet: the hero is still training and cannot set out.
    expect(finishDrills(started, now + lessonTime(state) - 1).roster[0]!.ultimate).toBeUndefined()
    // The lesson takes the slot: a second lesson or a drill must wait.
    expect(reduce(started, { type: 'drill', heroId: 'h-warrior', now }).notice).toBe('busyHero')
    // Calling it off gives the gold back.
    const cancelled = reduce(started, { type: 'cancelDrill', heroId: 'h-warrior' })
    expect(cancelled.gold).toBe(state.gold)
    expect(cancelled.roster[0]!.ultimate).toBeUndefined()
  })

  it('keeps the branch\'s last step while the ultimate is held, and can be let go', () => {
    const [first] = ultimatesOf('warrior')
    const held = hero('warrior', ultimateRules.level, 0, { ultimate: first!.id })
    expect(held.ultimate).toBe(first!.id)
    expect(canForget(held, branchSkills('warrior', 0).at(-1)!)).toBe(false)
    const state = { ...town([held]), buildings: { ...town([held]).buildings, training: 1 } }
    const freed = reduce(state, { type: 'forgetUltimate', heroId: held.id })
    expect(freed.roster[0]!.ultimate).toBeUndefined()
    expect(freed.gold).toBeLessThan(state.gold)
    // Unlearning everything takes the ultimate too, and counts it.
    const rich = { ...state, gold: 9999, vault: { ...state.vault, lethe: 99 } }
    const reset = reduce(rich, { type: 'resetSkills', heroId: held.id })
    expect(reset.roster[0]!.ultimate).toBeUndefined()
    expect(reset.roster[0]!.learned).toHaveLength(1)
    expect(rich.vault.lethe - reset.vault.lethe).toBe((held.learned.length - 1 + 1) * trainingRules.reset.lethe)
  })

  it('drops an ultimate that no longer fits when a hero is read', () => {
    const [first] = ultimatesOf('warrior')
    expect(hero('warrior', 10, 0, { ultimate: first!.id }).ultimate).toBeUndefined()
    expect(heroUltimate(hero('warrior', ultimateRules.level, 1, { ultimate: first!.id }))).toBeUndefined()
  })

  it('fires once a floor in a fight', () => {
    const lineup = (ultimate?: string): PartyMember[] => [
      { row: 'front', hero: hero('warrior', ultimateRules.level, 2, ultimate ? { ultimate } : {}) },
      { row: 'back', hero: hero('mage', ultimateRules.level, 0) },
      { row: 'back', hero: hero('cleric', ultimateRules.level, 0) },
    ]
    const cleave = ultimatesOf('warrior')[2]!.id
    const run = (members: PartyMember[]) => {
      const heroes = members.map((entry, index) => createHeroUnit(entry, index))
      const log: LogEntry[] = []
      simulateFloor(heroes, ['bandit_chief', 'bandit_thug', 'bandit_thug'], DEFAULT_TACTICS, createRng(5), log, 1)
      return log
    }
    const used = run(lineup(cleave)).filter((entry) => entry.key === 'log.ultimate')
    expect(used).toHaveLength(1)
    expect(used[0]!.params.ultimate).toBe(cleave)
    expect(run(lineup()).some((entry) => entry.key === 'log.ultimate')).toBe(false)
  })
})
