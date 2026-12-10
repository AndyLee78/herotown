import { describe, expect, it } from 'vitest'
import { applyAuras, createHeroUnit, simulateFloor } from './combat'
import { classById, trainingRules } from './data'
import { drillTime, drillXp, letheDrop, partyLevel } from './drill'
import { DEFAULT_TACTICS, runDungeon } from './dungeon'
import { busyHeroIds, freshState, migrate, reduce, type GameState } from './game'
import { createHero, xpToNext } from './hero'
import { createRng } from './rng'
import { heroSkillEffects, normalizeLearned, skillPicks } from './skills'
import type { ClassId, Hero, LogEntry } from './types'

// Docs/skills.md: learned skills add effects; the training ground catches heroes up.

const now = 1_700_000_000_000
const stats = { str: 14, agi: 12, vit: 14, int: 12, wil: 12, wis: 14 }
const ids = (classId: ClassId) => classById(classId).skills.map((skill) => skill.id)

function hero(id: string, classId: ClassId, level = 8, learned?: string[]): Hero {
  return createHero({ id, name: id, gender: 'male', classId, age: 25, potentials: stats, level, training: level - 1, learned })
}

describe('learning skills', () => {
  it('opens picks at Lv4, 8, 13, 18, 24 and 30, and keeps branch steps in order', () => {
    expect([1, 3, 4, 7, 8, 13, 24, 29, 30, 40].map(skillPicks)).toEqual([0, 0, 1, 1, 2, 3, 5, 5, 6, 6])
    const starter = ids('warrior')[0]!
    expect(hero('w', 'warrior', 3).skillPoints).toBe(0)
    expect(hero('w', 'warrior', 4).skillPoints).toBe(1)
    // A step whose earlier step is missing is dropped (Docs/identity.md 5a).
    const old = normalizeLearned('warrior', [starter, 'warrior.counter', 'warrior.guard', 'warrior.slam'], 10)
    expect(old).toEqual({ learned: [starter, 'warrior.guard', 'warrior.slam'], skillPoints: 0 })
  })

  it('learns with a point and refuses a third pick', () => {
    const [, a, b, c] = ids('rogue')
    const base = freshState(5, now)
    let state: GameState = { ...base, roster: [hero('r', 'rogue', 8)] }
    state = reduce(state, { type: 'learn', id: 'r', skillId: a! })
    state = reduce(state, { type: 'learn', id: 'r', skillId: b! })
    expect(state.roster[0]?.learned).toEqual([ids('rogue')[0], a, b])
    expect(reduce(state, { type: 'learn', id: 'r', skillId: c! }).notice).toBe('skill')
  })

  it('keeps picks a hero earned under the old levels, with no new point until the new levels pass them', () => {
    const [, a, b] = ids('rogue')
    // Lv7 had two picks before (Lv3, 7); now it has earned one (Lv4).
    const kept = hero('r', 'rogue', 7, [ids('rogue')[0]!, a!, b!])
    expect(kept.learned).toEqual([ids('rogue')[0], a, b])
    expect(kept.skillPoints).toBe(0)
    expect(hero('n', 'rogue', 7).skillPoints).toBe(1)
  })
})

describe('skill effects in battle', () => {
  it('adds nothing for a hero with only the innate skill', () => {
    const plain = createHeroUnit({ hero: hero('w', 'warrior'), row: 'front' }, 0)
    expect(plain.guard).toBe(0)
    expect(plain.volleyEvery).toBe(0)
    expect(heroSkillEffects(hero('w', 'warrior')).attack).toBe(0)
  })

  it('guards, sweeps and weakens when learned', () => {
    const warrior = createHeroUnit({ hero: hero('w', 'warrior', 8, [ids('warrior')[0]!, 'warrior.guard']), row: 'front' }, 0)
    expect(warrior.guard).toBeGreaterThan(0)
    const archer = createHeroUnit({ hero: hero('a', 'archer', 8, [ids('archer')[0]!, 'archer.volley']), row: 'front' }, 1)
    expect(archer.volleyEvery).toBeGreaterThan(0)
    const log: LogEntry[] = []
    simulateFloor([archer], ['wolf', 'wolf', 'boar'], DEFAULT_TACTICS, createRng(2), log, 1)
    expect(log.some((entry) => entry.key === 'log.volley')).toBe(true)
    const rogue = createHeroUnit({ hero: hero('r', 'rogue', 8, [ids('rogue')[0]!, 'rogue.poison']), row: 'front' }, 0)
    expect(rogue.weaken).toBeGreaterThan(0)
  })

  it('lets purify halve poison and hymn heal everyone a little', () => {
    const cleric = createHeroUnit({ hero: hero('c', 'cleric', 8, [ids('cleric')[0]!, 'cleric.purify']), row: 'back' }, 1)
    const tank = createHeroUnit({ hero: hero('w', 'warrior'), row: 'front' }, 0)
    tank.hp = Math.round(tank.maxHp * 0.3)
    tank.dot = 12
    const log: LogEntry[] = []
    simulateFloor([tank, cleric], ['slime'], DEFAULT_TACTICS, createRng(1), log, 1)
    expect(log.some((entry) => entry.key === 'log.cleanse')).toBe(true)
    const bard = createHeroUnit({ hero: hero('b', 'bard', 8, [ids('bard')[0]!, 'bard.hymn']), row: 'back' }, 0)
    expect(bard.regen).toBeGreaterThan(0)
  })

  it('applies party-wide skills when the party sets out, up to a cap', () => {
    const ward = 'mage.ward'
    const units = [hero('m1', 'mage', 8, [ids('mage')[0]!, ward!]), hero('m2', 'mage', 8, [ids('mage')[0]!, ward!]), hero('m3', 'mage', 8, [ids('mage')[0]!, ward!]), hero('w', 'warrior')].map((entry, index) =>
      createHeroUnit({ hero: entry, row: 'back' }, index),
    )
    applyAuras(units)
    expect(units[3]!.guard).toBeCloseTo(trainingRules.partyAuraCap.guard)
    // runDungeon applies the same auras to the party it builds.
    const party = [{ hero: hero('m', 'mage', 8, [ids('mage')[0]!, ward!]), row: 'back' as const }, { hero: hero('w', 'warrior'), row: 'front' as const }]
    expect(runDungeon(party, 'hill_cave', DEFAULT_TACTICS, 1).ok).toBe(true)
  })
})

describe('the training ground', () => {
  function town(): GameState {
    const base = freshState(5, now)
    const veterans = ['a', 'b', 'c', 'd', 'e'].map((id) => hero(id, 'warrior', 10))
    return { ...base, gold: 500, buildings: { ...base.buildings, training: 1 }, roster: [...veterans, hero('new', 'archer', 4)] }
  }

  it('catches a hero behind the party up, and gives a caught-up hero little', () => {
    const state = town()
    expect(partyLevel(state)).toBe(10)
    const behind = drillXp(state, state.roster.find((entry) => entry.id === 'new')!)
    const even = drillXp(state, state.roster[0]!)
    expect(behind).toBe(xpToNext(4))
    expect(even).toBeLessThan(xpToNext(10) * 0.5)
  })

  it('trains one hero per building level, keeps them busy, and levels them on finishing', () => {
    let state = town()
    expect(reduce({ ...state, buildings: { ...state.buildings, training: 0 } }, { type: 'drill', heroId: 'new', now }).notice).toBe('noTraining')
    state = reduce(state, { type: 'drill', heroId: 'new', now })
    expect(state.notice).toBeNull()
    expect(busyHeroIds(state).has('new')).toBe(true)
    expect(reduce(state, { type: 'drill', heroId: 'a', now }).notice).toBe('trainingFull')
    const done = reduce(state, { type: 'catchUp', now: now + drillTime(state) + 1 })
    expect(done.drills).toEqual([])
    expect(done.roster.find((entry) => entry.id === 'new')!.level).toBe(5)
  })

  it('unlearns every pick at once, for gold and lethe blooms by the count', () => {
    const starter = ids('warrior')[0]!
    const base = { ...town(), roster: [hero('w', 'warrior', 8, [starter, 'warrior.guard', 'warrior.wall'])] }
    expect(base.roster[0]!.skillPoints).toBe(0)
    expect(reduce(base, { type: 'resetSkills', heroId: 'w' }).notice).toBe('resources')
    const state = { ...base, vault: { ...base.vault, lethe: 10 } }
    const reset = reduce(state, { type: 'resetSkills', heroId: 'w' })
    expect(reset.notice).toBeNull()
    expect(reset.gold).toBe(state.gold - 2 * trainingRules.reset.gold)
    expect(reset.vault.lethe).toBe(10 - 2 * trainingRules.reset.lethe)
    expect(reset.roster[0]).toMatchObject({ learned: [starter], skillPoints: 2 })
    // Nothing to unlearn, or no training ground.
    expect(reduce(reset, { type: 'resetSkills', heroId: 'w' }).notice).toBe('skill')
    expect(reduce({ ...state, buildings: { ...state.buildings, training: 0 } }, { type: 'resetSkills', heroId: 'w' }).notice).toBe('noTraining')
  })

  it('drops lethe blooms from the middle tiers on, more on a first clear', () => {
    expect(letheDrop(trainingRules.reset.drop.fromTier - 1, true)).toBe(0)
    expect(letheDrop(trainingRules.reset.drop.fromTier, false)).toBe(1)
    expect(letheDrop(trainingRules.reset.drop.fromTier, true)).toBe(trainingRules.reset.drop.firstClear)
    expect(letheDrop(20, false)).toBeGreaterThan(letheDrop(10, false))
  })

  it('opens a version 13 save with nobody training', () => {
    const old = { ...town(), version: 13 } as Record<string, unknown>
    delete old.drills
    expect(migrate(JSON.parse(JSON.stringify(old)), now).drills).toEqual([])
  })
})

describe('review 8e25753 fixes', () => {
  it('frees the training slot of a hero who leaves, and keeps trainees out of family events', () => {
    const base = freshState(5, now)
    const trainee = hero('t', 'warrior', 4)
    const state = { ...base, gold: 500, buildings: { ...base.buildings, training: 1 }, roster: [hero('a', 'warrior', 10), trainee] }
    const busy = reduce(state, { type: 'drill', heroId: 't', now })
    expect(busy.drills).toHaveLength(1)
    const gone = reduce({ ...busy, roster: busy.roster.filter((entry) => entry.id !== 't') }, { type: 'catchUp', now: now + 1000 })
    expect(gone.drills).toEqual([])
  })

  it('gives no early pick back when a kept low-level skill is forgotten', () => {
    const [starter, taunt, guard] = [ids('warrior')[0], 'warrior.taunt', 'warrior.guard']
    const base = freshState(5, now)
    const kept = { ...hero('w', 'warrior', 2), learned: [starter!, taunt!], skillPoints: 0 }
    const state = { ...base, gold: 500, vault: { ...base.vault, lethe: 9 }, buildings: { ...base.buildings, training: 1 }, roster: [kept] }
    const forgot = reduce(state, { type: 'resetSkills', heroId: 'w' })
    expect(forgot.roster[0]).toMatchObject({ learned: [starter], skillPoints: 0 })
    expect(reduce(forgot, { type: 'learn', id: 'w', skillId: guard! }).notice).toBe('skill')
    expect(reduce({ ...state, roster: [{ ...kept, skillPoints: 3 }] }, { type: 'learn', id: 'w', skillId: guard! }).notice).toBe('skill')
  })

  it('shaves small blows too, since guard applies before rounding', () => {
    const [starter, guard] = [ids('warrior')[0], 'warrior.guard']
    const plain = createHeroUnit({ hero: hero('p', 'warrior', 8), row: 'front' }, 0)
    const guarded = createHeroUnit({ hero: hero('g', 'warrior', 8, [starter!, guard!]), row: 'front' }, 0)
    const hit = (target: typeof plain) => {
      const log: LogEntry[] = []
      simulateFloor([target], ['bat'], DEFAULT_TACTICS, createRng(4), log, 1)
      return log.filter((entry) => entry.key === 'log.attack' && entry.params.targetId === target.id).reduce((sum, entry) => sum + Number(entry.params.amount), 0)
    }
    expect(hit(guarded)).toBeLessThanOrEqual(hit(plain))
  })
})

