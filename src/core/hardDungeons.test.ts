import { describe, expect, it } from 'vitest'
import en from '../locales/en.json'
import ko from '../locales/ko.json'
import { createHeroUnit, simulateFloor } from './combat'
import { dungeonById, dungeons, monsterById, testsOf, villageRules } from './data'
import { DEFAULT_TACTICS } from './dungeon'
import { dungeonUnlocked, freshState, type GameState } from './game'
import { createHero } from './hero'
import { dungeonThreats } from './intel'
import { STORY_DUNGEONS } from './lore'
import { createRng } from './rng'
import type { ClassId, LogEntry, PartyMember } from './types'
import { hasTest } from './veteran'

// Late dungeons (Docs/combat-depth.md 4): tiers 12-14, a main dungeon and a
// side one each, every boss putting two tests or more.

const now = 1_800_000_000_000
const late = dungeons.filter((entry) => entry.tier >= 12 && !entry.special)
const stats = { str: 18, agi: 16, vit: 18, int: 16, wil: 16, wis: 18 }
const member = (id: string, classId: ClassId, row: 'front' | 'back', level: number): PartyMember =>
  ({ row, hero: createHero({ id, name: id, gender: 'male', classId, age: 25, potentials: stats, level, training: level - 1 }) })

describe('late dungeons', () => {
  it('adds a main and a side dungeon on each of tiers 12 to 20', () => {
    // Tiers 15-20 came with the generations (Docs/tiers-20.md).
    expect(late.map((entry) => [entry.tier, Boolean(entry.side)])).toEqual([12, 13, 14, 15, 16, 17, 18, 19, 20].flatMap((tier) => [[tier, false], [tier, true]]))
    expect(late.map((entry) => entry.recommendedLevel)).toEqual([44, 47, 50, 53, 55, 57, 59, 62, 65].flatMap((level) => [level, level]))
    for (const dungeon of late) {
      expect(dungeon.unlockTown).toBe(10)
      expect(villageRules.drops[dungeon.id as keyof typeof villageRules.drops], dungeon.id).toBeDefined()
      for (const locale of [ko, en]) {
        const text = (locale.dungeon as Record<string, { name?: string; hint?: string }>)[dungeon.id]
        expect(text?.name && text.hint, dungeon.id).toBeTruthy()
      }
      for (const id of dungeon.floors.flatMap((floor) => floor.monsters)) {
        expect(monsterById(id).tier).toBe(dungeon.tier)
        for (const locale of [ko, en]) expect((locale.enemy as Record<string, string>)[id], id).toBeTruthy()
      }
    }
  })

  it('gives every boss two tests or more', () => {
    for (const dungeon of late) {
      const boss = dungeon.floors.flatMap((floor) => floor.monsters).map(monsterById).find((monster) => monster.boss)!
      const tests = testsOf(boss)
      const count = [tests.regen, tests.shell, tests.markEvery, tests.curseEvery, tests.charmEvery, boss.enrage, boss.traits?.includes('thorns') || undefined,
        (boss.phases ?? []).some((phase) => phase.summon?.length) || undefined,
        (boss.dot > 0 || (boss.paralyze ?? 0) > 0 || (boss.silence ?? 0) > 0) || undefined].filter(Boolean).length
      expect(hasTest(boss), boss.id).toBe(true)
      expect(count, boss.id).toBeGreaterThanOrEqual(2)
    }
  })

  it('opens tier 12 with the demon throne cleared at town level 10', () => {
    const base = freshState(3, now)
    const before = dungeons.filter((entry) => entry.tier <= 11 && !entry.side && !entry.special).map((entry) => entry.id)
    const fame10 = villageRules.levels.find((entry) => entry.level === 10)!.fame
    const ready: GameState = { ...base, cleared: before, fame: fame10, promoted: 10 }
    expect(dungeonUnlocked(ready, 'sunken_capital')).toBe(true)
    expect(dungeonUnlocked(ready, 'coral_prison')).toBe(true)
    expect(dungeonUnlocked({ ...ready, promoted: 9 }, 'sunken_capital')).toBe(false)
    expect(dungeonUnlocked({ ...ready, cleared: before.filter((id) => id !== 'demon_throne') }, 'sunken_capital')).toBe(false)
    expect(dungeonUnlocked(ready, 'starfall_forest')).toBe(false)
    expect(dungeonUnlocked({ ...ready, cleared: [...before, 'sunken_capital'] }, 'starfall_forest')).toBe(true)
  })

  it('carries the story on through the main dungeons', () => {
    const late = ['sunken_capital', 'starfall_forest', 'world_root', 'oath_hall', 'glass_desert', 'ancestor_crypt', 'dragon_grave', 'hollow_gate', 'hollow_throne']
    expect(STORY_DUNGEONS.slice(-late.length)).toEqual(late)
    for (const id of late) {
      for (const locale of [ko, en]) expect((locale.lore.clear as Record<string, { title?: string }>)[id]?.title, id).toBeTruthy()
    }
  })
})

describe('a boss that changes its tests by phase', () => {
  it('lists every phase’s tests among the dungeon’s threats', () => {
    const tests = testsOf(monsterById('world_heart'))
    expect(tests.regen).toBeGreaterThan(0)
    expect(tests.shell).toBeGreaterThan(0)
    expect(tests.markEvery).toBeGreaterThan(0)
    expect(tests.charmEvery).toBeGreaterThan(0)
    const threats = dungeonThreats('world_root').map((threat) => threat.id)
    expect(threats).toEqual(expect.arrayContaining(['regen', 'curse', 'shell', 'mark', 'charm']))
  })

  it('mends before its first phase line and marks only after it', () => {
    const lineup = [member('w', 'warrior', 'front', 52), member('r', 'rogue', 'front', 52), member('m', 'mage', 'back', 52), member('c', 'cleric', 'back', 52), member('a', 'archer', 'back', 52)]
    const heroes = lineup.map((entry, index) => createHeroUnit(entry, index))
    const log: LogEntry[] = []
    simulateFloor(heroes, ['world_heart'], DEFAULT_TACTICS, createRng(5), log, 1, undefined, (dungeonById('world_root').monsterScale ?? 1) * 0.4)
    const phase = log.findIndex((entry) => entry.key === 'log.phase')
    expect(phase).toBeGreaterThan(0)
    expect(log.slice(0, phase).some((entry) => entry.key === 'log.regen')).toBe(true)
    expect(log.slice(0, phase).some((entry) => entry.key === 'log.mark')).toBe(false)
    const second = log.findIndex((entry, index) => index > phase && entry.key === 'log.phase')
    const middle = log.slice(phase, second < 0 ? undefined : second)
    expect(middle.some((entry) => entry.key === 'log.regen')).toBe(false)
  })
})
