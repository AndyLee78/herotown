import { describe, expect, it } from 'vitest'
import { dungeonById } from './data'
import { freshState, migrate, reduce, type GameState } from './game'
import { createHero } from './hero'
import { monsterStage } from './intel'
import { awardStars, masteryRules, mockCost, mockFight, starsOf } from './mastery'
import { DEFAULT_TACTICS } from './dungeon'
import { addTrials, seasonedOf, testsMet, veteranCap } from './veteran'
import { achievementProgress, starTotal } from './codex'
import { recordTripTitles } from './titles'
import type { ClassId, DungeonReport, Hero } from './types'

// Research content (Docs/combat-depth.md 8-3 to 8-5): the war room, what
// heroes learn from tests, and dungeon mastery stars.

const now = 1_800_000_000_000
const stats = { str: 14, agi: 12, vit: 14, int: 12, wil: 12, wis: 14 }
const hero = (id: string, classId: ClassId, level = 16): Hero => createHero({ id, name: id, gender: 'male', classId, age: 30, potentials: stats, level, training: level - 1 })

describe('mastery stars', () => {
  const party = [hero('a', 'warrior'), hero('b', 'cleric'), hero('c', 'mage')]
  const won = { victory: true, party: party.map(({ id, classId }) => ({ id, classId })), log: [] } as unknown as DungeonReport

  it('gives one star for a clear, two with nobody falling, three under the rule', () => {
    expect(starsOf({ ...won, victory: false }, 'bandit_fort', party)).toEqual([])
    const fell = { ...won, log: [{ tick: 3, key: 'log.down', params: { actorId: 'b' } }] } as DungeonReport
    expect(starsOf(fell, 'bandit_fort', party)).toEqual([1])
    // The haunted citadel's third star wants a party of three or fewer.
    expect(starsOf(won, 'haunted_citadel', party)).toEqual([1, 2, 3])
    expect(starsOf(won, 'haunted_citadel', [...party, hero('d', 'archer')])).toEqual([1, 2])
  })

  it('pays each star once', () => {
    const first = awardStars(undefined, 'bandit_fort', [1, 2])
    expect(first.fresh).toEqual([1, 2])
    expect(first.fame).toBe(masteryRules.stars.fame[0]! + masteryRules.stars.fame[1]!)
    const again = awardStars(first.mastery, 'bandit_fort', [1, 2, 3])
    expect(again.fresh).toEqual([3])
    expect(again.mastery?.bandit_fort).toEqual([1, 2, 3])
  })

  it('starts an older save with a star at each dungeon it cleared', () => {
    const { mastery: _mastery, ...older } = { ...freshState(2, now), cleared: ['hill_cave', 'moss_path'] }
    expect(migrate(older, now).mastery).toEqual({ hill_cave: [1], moss_path: [1] })
  })
})

describe('test veterans', () => {
  it('reads the tests a trip met and takes a capped share off them', () => {
    const report = { log: [{ tick: 1, key: 'log.mark', params: {} }, { tick: 2, key: 'log.curse', params: {} }], floors: [] } as unknown as DungeonReport
    expect(testsMet(report)).toEqual(['mark', 'curse'])
    let veteran = hero('v', 'warrior')
    for (let trip = 0; trip < veteranCap() + 3; trip += 1) veteran = addTrials(veteran, ['mark'])
    expect(veteran.trials?.mark).toBe(veteranCap() + 3)
    expect(seasonedOf(veteran).mark).toBe(masteryRules.veteran.cap)
    expect(seasonedOf(addTrials(hero('n', 'mage'), ['curse'])).curse).toBe(masteryRules.veteran.per)
  })
})

describe('war room', () => {
  const lineup = () => [
    { hero: hero('w', 'warrior', 18), row: 'front' as const },
    { hero: hero('c', 'cleric', 18), row: 'back' as const },
    { hero: hero('m', 'mage', 18), row: 'back' as const },
    { hero: hero('a', 'archer', 18), row: 'back' as const },
  ]

  it('fights only the boss floor up to its first phase line', () => {
    const result = mockFight(lineup(), 'haunted_citadel', DEFAULT_TACTICS, {}, 7)
    expect('error' in result).toBe(false)
    if ('error' in result) return
    expect(result.bossId).toBe('citadel_lord')
    expect(result.dealt).toBeGreaterThan(0)
    expect(result.dealt).toBeLessThanOrEqual(1)
    if (result.passed) expect(result.dealt).toBeGreaterThanOrEqual(0.29)
  })

  it('needs the guild and a boss met, is free as often as the guild level, then costs gold', () => {
    const members = lineup().map(({ hero: entry }) => entry)
    const base = freshState(2, now)
    const ready: GameState = {
      ...base,
      gold: 10_000,
      cleared: ['hill_cave', 'moss_path', 'abandoned_mine', 'deep_shaft', 'barrow', 'sunken_crypt', 'venom_marsh', 'bandit_fort'],
      roster: members,
      presets: base.presets.map((preset, index) => (index === 0 ? { ...preset, slots: lineup().map(({ hero: entry, row }) => ({ id: entry.id, row })) } : preset)),
      buildings: { ...base.buildings, guild: 1 },
      bestiary: { citadel_lord: { fights: 1, kills: 0 } },
    }
    const presetId = ready.presets[0]!.id
    expect(reduce({ ...ready, buildings: { ...ready.buildings, guild: 0 } }, { type: 'mockBattle', dungeonId: 'haunted_citadel', presetId }).notice).toBe('noGuild')
    expect(reduce({ ...ready, bestiary: {} }, { type: 'mockBattle', dungeonId: 'haunted_citadel', presetId }).notice).toBe('mockLocked')
    expect(monsterStage(ready, 'citadel_lord', 'haunted_citadel')).toBeGreaterThanOrEqual(masteryRules.mock.minStage)
    const first = reduce(ready, { type: 'mockBattle', dungeonId: 'haunted_citadel', presetId })
    expect(first.notice).toBeNull()
    expect(first.gold).toBe(ready.gold)
    expect(first.mock?.last?.dungeonId).toBe('haunted_citadel')
    expect(first.roster).toEqual(ready.roster)
    const second = reduce(first, { type: 'mockBattle', dungeonId: 'haunted_citadel', presetId })
    expect(second.gold).toBe(ready.gold - mockCost('haunted_citadel'))
    expect(mockCost('haunted_citadel')).toBe(Math.round(dungeonById('haunted_citadel').gold * masteryRules.mock.goldShare))
  })
})

describe('star titles and achievements', () => {
  const party = [hero('a', 'warrior'), hero('b', 'cleric')]
  const won = { victory: true, ticks: 1, floorsCleared: 1, gold: 0, xp: 0, conditions: [], units: [], party: party.map(({ id, classId }) => ({ id, classId })), log: [] } as unknown as DungeonReport

  it('names a hero conqueror after three first ★★★ clears', () => {
    let state: GameState = { ...freshState(3, now), roster: party }
    for (let trip = 0; trip < 3; trip += 1) state = recordTripTitles(state, won, ['a'], now + trip, undefined, false, true)
    expect(state.roster[0]?.deeds?.threeStars).toBe(3)
    expect(state.roster[0]?.titles).toContain('conqueror')
    expect(state.roster[1]?.titles).toBeUndefined()
    // A clear without a fresh ★★★ does not count.
    expect(recordTripTitles({ ...freshState(3, now), roster: party }, won, ['a'], now).roster[0]?.deeds?.threeStars).toBeUndefined()
  })

  it('counts the village’s stars toward the star achievements', () => {
    const state = { ...freshState(3, now), mastery: { hill_cave: [1, 2, 3], moss_path: [1, 2, 3], barrow: [1, 2, 3], bandit_fort: [1] } } as GameState
    const stars = achievementProgress(state, 1).filter((entry) => entry.kind === 'stars')
    expect(stars.map((entry) => entry.current)).toEqual([10, 10, 10, 10, 10])
    expect(stars[0]?.ready).toBe(true)
    expect(stars[1]?.ready).toBe(false)
    expect(stars.at(-1)?.target).toBe(starTotal())
    expect(starTotal()).toBe(Object.keys(masteryRules.rules).length * 3)
  })
})
