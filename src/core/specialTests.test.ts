import { describe, expect, it } from 'vitest'
import { createHeroUnit, simulateFloor } from './combat'
import { dungeonById, endgameRules, monsterById, specialDungeons, withBossTests } from './data'
import { DEFAULT_TACTICS } from './dungeon'
import { freshState } from './game'
import { createHero } from './hero'
import { dungeonThreats, testThreats } from './intel'
import { invasionTest } from './invasion'
import { plannedFloors } from './plan'
import { createRng } from './rng'
import { abyssFloors } from './trials'
import type { BossTests, ClassId, LogEntry, PartyMember } from './types'

// Special fights put tests of their own (Docs/combat-depth.md 5): trials teach
// one at a time, each season has its own, the abyss's boss floors and raid
// phases change them, and the raiders' leader is told ahead.

const now = 1_800_000_000_000
const stats = { str: 14, agi: 12, vit: 14, int: 12, wil: 12, wis: 14 }
const member = (id: string, classId: ClassId, row: 'front' | 'back'): PartyMember =>
  ({ row, hero: createHero({ id, name: id, gender: 'male', classId, age: 25, potentials: stats, level: 16, training: 15 }) })
const bossTestsOf = (id: string) => dungeonById(id).floors.at(-1)!.bossTests

describe('special fights’ boss tests', () => {
  it('put a special fight’s tests on its boss in place of its own, and leave others alone', () => {
    const chief = monsterById('bandit_chief')
    expect(chief.markEvery).toBeGreaterThan(0)
    const shelled = withBossTests(chief, { shell: 0.4 })
    expect(shelled.shell).toBe(0.4)
    expect(shelled.markEvery).toBeUndefined()
    expect(shelled.aoeEvery).toBe(chief.aoeEvery)
    expect(withBossTests(monsterById('cutthroat'), { shell: 0.4 }).shell).toBeUndefined()
    const lineup = [member('w', 'warrior', 'front'), member('m', 'mage', 'back'), member('c', 'cleric', 'back')]
    const fight = (tests?: BossTests) => {
      const log: LogEntry[] = []
      simulateFloor(lineup.map((entry, index) => createHeroUnit(entry, index)), ['bandit_chief'], DEFAULT_TACTICS, createRng(3), log, 1, undefined, 1, undefined, 0, [], undefined, 0, undefined, tests)
      return log
    }
    expect(fight().some((entry) => entry.key === 'log.mark')).toBe(true)
    expect(fight({ curseEvery: 2 }).some((entry) => entry.key === 'log.mark')).toBe(false)
    expect(fight({ curseEvery: 2 }).some((entry) => entry.key === 'log.curse')).toBe(true)
  })

  it('teach a shell, then fury, then both in the weekday trials', () => {
    for (const element of ['flame', 'frost', 'light']) {
      expect(testThreats(bossTestsOf(`trial_${element}_1`)!)).toEqual(['shell'])
      expect(testThreats(bossTestsOf(`trial_${element}_2`)!)).toEqual(['enrage'])
      expect(testThreats(bossTestsOf(`trial_${element}_3`)!)).toEqual(['shell', 'enrage'])
    }
    expect(dungeonThreats('trial_flame_1').map((threat) => threat.id)).toContain('shell')
    expect(dungeonThreats('trial_flame_1').map((threat) => threat.id)).not.toContain('mark')
  })

  it('give each season its own test', () => {
    expect(testThreats(bossTestsOf('event_spring')!)).toEqual(['regen'])
    expect(testThreats(bossTestsOf('event_summer')!)).toEqual(['enrage'])
    expect(dungeonThreats('event_autumn').map((threat) => threat.id)).toContain('summon')
    expect(testThreats(bossTestsOf('event_winter')!)).toEqual(['shell'])
    expect(specialDungeons.filter((entry) => entry.special === 'event' || entry.special === 'weekday').every((entry) => entry.floors.at(-1)!.bossTests)).toBe(true)
  })

  it('set one test on every abyss boss floor, the same each run', () => {
    const floors = abyssFloors(0)
    expect(floors[4]!.bossTests).toBeDefined()
    expect(floors.slice(0, 4).every((floor) => !floor.bossTests)).toBe(true)
    expect(abyssFloors(0)[4]!.bossTests).toEqual(floors[4]!.bossTests)
    expect(testThreats(floors[4]!.bossTests!)).toHaveLength(1)
  })

  it('change a raid boss’s tests at each phase, and show this week’s in the scouting report', () => {
    for (const boss of endgameRules.raid.bosses) {
      const tests = boss.tests as BossTests
      expect(tests.phases).toHaveLength(2)
      expect(tests.phases!.every((phase) => phase.tests)).toBe(true)
    }
    const state = { ...freshState(4, now), fame: 999_999, promoted: 10 }
    const planned = plannedFloors(state, 'raid', now)!
    expect(planned.at(-1)!.bossTests).toBeDefined()
    const threats = dungeonThreats('raid', planned).map((threat) => threat.id)
    expect(threats.filter((id) => ['mark', 'curse', 'charm', 'shell'].includes(id)).length).toBeGreaterThanOrEqual(2)
  })

  it('tell the raiders’ leader’s test ahead, a different one each time', () => {
    const tests = endgameRules.invasion.tests as BossTests[]
    expect(testThreats(invasionTest(0))).toEqual(testThreats(tests[0]!))
    expect(testThreats(invasionTest(1))).not.toEqual(testThreats(invasionTest(0)))
    expect(invasionTest(tests.length)).toEqual(invasionTest(0))
  })
})
