import { describe, expect, it } from 'vitest'
import { adRules, classById, villageRules } from './data'
import { guideStatus, guideSteps } from './guide'
import { drillGold } from './drill'
import { passOnXp, totalXp } from './mentor'
import { autoStatus, freshState, migrate, reduce, type GameState } from './game'
import { createHero } from './hero'
import type { ClassId, Hero } from './types'

// Fixes from the 2026-11-30 playtest list.

const now = 1_700_000_000_000
const stats = { str: 14, agi: 12, vit: 14, int: 12, wil: 12, wis: 12 }

function hero(id: string, classId: ClassId = 'warrior', level = 3): Hero {
  const starter = classById(classId).skills[0]!.id
  return createHero({ id, name: id, gender: 'female', classId, age: 22, potentials: stats, level, training: level - 1, learned: [starter], personality: 'loner' })
}

function village(extra: Partial<GameState> = {}): GameState {
  const base = freshState(5, now)
  return { ...base, gold: 1000, lastTickAt: now, buildings: { ...base.buildings, training: 2 }, roster: [hero('a', 'warrior', 2), hero('b', 'mage', 9), hero('c', 'cleric', 9)], ...extra }
}

describe('training', () => {
  it('can be cancelled for a full refund', () => {
    const state = village()
    const started = reduce(state, { type: 'drill', heroId: 'a', now })
    expect(started.drills).toHaveLength(1)
    const cancelled = reduce(started, { type: 'cancelDrill', heroId: 'a' })
    expect(cancelled.drills).toHaveLength(0)
    expect(cancelled.gold).toBe(state.gold)
    expect(cancelled.gold - started.gold).toBe(drillGold(state.roster[0]!))
    expect(reduce(cancelled, { type: 'cancelDrill', heroId: 'a' }).notice).toBe('missing')
  })

  it('is shortened by an ad, and finishes when the cut covers what is left', () => {
    const started = reduce(village(), { type: 'drill', heroId: 'a', now })
    const before = started.drills[0]!.finishAt
    const cut = reduce(started, { type: 'adReward', placement: 'training', now, heroId: 'a' })
    const left = before - now
    expect(cut.drills[0]!.finishAt).toBe(before - Math.round(Math.max(left * adRules.training.shortenRatio, adRules.training.shortenMinMs)))
    expect(cut.ads.counts.training).toBe(1)
    const late = reduce(started, { type: 'adReward', placement: 'training', now: before - 1000, heroId: 'a' })
    expect(late.drills).toHaveLength(0)
    expect(late.roster.find((entry) => entry.id === 'a')!.xp + late.roster.find((entry) => entry.id === 'a')!.level).toBeGreaterThan(started.roster[0]!.xp + started.roster[0]!.level)
    expect(reduce(started, { type: 'adReward', placement: 'training', now, heroId: 'b' }).notice).toBe('missing')
  })
})

describe('auto runs per party', () => {
  function guildTown(): GameState {
    const roster = ['w1', 'c1', 'w2', 'c2'].map((id, index) => ({ ...hero(id, index % 2 ? 'cleric' : 'warrior', 9) }))
    const base = village({ roster, buildings: { ...freshState(5, now).buildings, guild: 5 } })
    return {
      ...base,
      cleared: ['hill_cave', 'moss_path'],
      presets: base.presets.map((preset, index) =>
        index === 0 ? { ...preset, slots: [{ id: 'w1', row: 'front' as const }, { id: 'c1', row: 'back' as const }] } : index === 1 ? { ...preset, slots: [{ id: 'w2', row: 'front' as const }, { id: 'c2', row: 'back' as const }] } : preset,
      ),
      auto: { ...base.auto, enabled: true, dungeonId: 'hill_cave' },
    }
  }

  it('sends only the chosen parties, each to its own dungeon', () => {
    let state = guildTown()
    const second = state.presets[1]!.id
    state = reduce(state, { type: 'autoPreset', presetId: second, enabled: true })
    state = reduce(state, { type: 'autoTarget', presetId: second, dungeonId: 'moss_path' })
    expect(state.auto.presets).toEqual([second])
    const status = autoStatus(state)
    expect(status.statuses.map((entry) => entry.presetId)).toEqual([second])
    expect(status.statuses[0]).toMatchObject({ dungeonId: 'moss_path', state: 'ready' })
    const later = reduce(state, { type: 'catchUp', now: now + 3 * 1_200_000 })
    const xp = (target: GameState, id: string) => {
      const entry = target.roster.find((member) => member.id === id)!
      return entry.level * 1000 + entry.xp
    }
    expect(xp(later, 'w2')).toBeGreaterThan(xp(state, 'w2'))
    expect(xp(later, 'w1')).toBe(xp(state, 'w1'))
  })

  it('refuses a dungeon not cleared, and says why a party waits', () => {
    let state = guildTown()
    const first = state.presets[0]!.id
    expect(reduce(state, { type: 'autoTarget', presetId: first, dungeonId: 'dragon_nest' }).notice).toBe('autoLocked')
    state = { ...state, roster: state.roster.map((entry) => (entry.id === 'w1' || entry.id === 'c1' ? { ...entry, fatigue: 90 } : entry)) }
    const status = autoStatus(state).statuses.find((entry) => entry.presetId === first)!
    expect(status.state).toBe('tired')
    expect(status.waiting.sort()).toEqual(['c1', 'w1'])
    expect(autoStatus(state).nextRunMs).toBeGreaterThan(0)
  })

  it('reads the choice from a save and drops junk', () => {
    const state = guildTown()
    const saved = JSON.parse(JSON.stringify({ ...state, auto: { ...state.auto, presets: ['p2', 7, 'p2'], targets: { p2: 'moss_path', p3: 5 } } }))
    const loaded = migrate(saved, now)
    expect(loaded.auto.presets).toEqual(['p2'])
    expect(loaded.auto.targets).toEqual({ p2: 'moss_path' })
  })
})

describe('passing on experience', () => {
  it('hands half of a dismissed hero\'s experience to the heir', () => {
    const veteran = hero('v', 'warrior', 12)
    const rookie = hero('r', 'mage', 2)
    const state = village({ roster: [veteran, rookie, hero('x', 'cleric', 5)] })
    const amount = passOnXp(veteran)
    expect(amount).toBe(Math.round(totalXp(veteran) * 0.5))
    const after = reduce(state, { type: 'dismiss', id: 'v', heirId: 'r' })
    expect(after.roster.some((entry) => entry.id === 'v')).toBe(false)
    expect(totalXp(after.roster.find((entry) => entry.id === 'r')!)).toBe(totalXp(rookie) + amount)
    const plain = reduce(state, { type: 'dismiss', id: 'v' })
    expect(totalXp(plain.roster.find((entry) => entry.id === 'r')!)).toBe(totalXp(rookie))
  })

  it('passes on when retiring, and nothing when the retirement is refused', () => {
    const elder = { ...hero('e', 'warrior', 15), age: 45 }
    const young = { ...hero('y', 'archer', 3), age: 20 }
    const state = village({ roster: [elder, young] })
    const retired = reduce(state, { type: 'retire', id: 'e', heirId: 'y' })
    expect(retired.retirees.some(({ hero: entry }) => entry.id === 'e')).toBe(true)
    expect(totalXp(retired.roster.find((entry) => entry.id === 'y')!)).toBe(totalXp(young) + passOnXp(elder))
    const tooYoung = reduce(state, { type: 'retire', id: 'y', heirId: 'e' })
    expect(tooYoung.notice).not.toBeNull()
    expect(totalXp(tooYoung.roster.find((entry) => entry.id === 'e')!)).toBe(totalXp(elder))
  })
})

describe('early resources and the longer guide', () => {
  it('pays wood, stone and iron from deeper dungeons too', () => {
    for (const id of ['barrow', 'sunken_crypt', 'venom_marsh', 'bandit_fort']) {
      const drop = villageRules.drops[id as keyof typeof villageRules.drops] as Record<string, unknown>
      expect(['wood', 'stone', 'iron'].some((key) => typeof drop[key] === 'number' || drop.material === key)).toBe(true)
    }
  })

  it('tracks the new goals: gear, a skill, a contract and a hero level', () => {
    const steps = Object.fromEntries(guideSteps.map((step, index) => [step.id, index]))
    expect(guideSteps.length).toBeGreaterThanOrEqual(20)
    const base = village()
    const at = (id: string, state: GameState) => guideStatus({ ...state, guideStep: steps[id]! })
    expect(at('equip', base).done).toBe(false)
    const geared = { ...base, roster: base.roster.map((entry, index) => (index === 0 ? { ...entry, gear: [{ id: 'g', recipeId: 'iron.blade', slot: 'weapon' as const, grade: 'common' as const, enhance: 0 }] } : entry)) }
    expect(at('equip', geared).done).toBe(true)
    const skilled = { ...base, roster: base.roster.map((entry, index) => (index === 0 ? { ...entry, learned: [...entry.learned, 'x'] } : entry)) }
    expect(at('skill', skilled).done).toBe(true)
    expect(at('contract', { ...base, guild: { season: '', seasonal: [], repeat: null, record: 1, repeatNonce: 0 } }).done).toBe(true)
    expect(at('level10', base).current).toBe(9)
  })
})

describe('the first half hour', () => {
  it('always has a gifted visitor in a new village', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      expect(freshState(seed, now).visitors.some((visitor) => visitor.gift)).toBe(true)
    }
  })

  it('marks the first hero for a welcome, once', () => {
    let state = { ...freshState(3, now), gold: 1000 }
    const [first, second] = state.visitors
    state = reduce(state, { type: 'hire', id: first!.id, now })
    expect(state.firstHero).toBe(first!.id)
    state = reduce(state, { type: 'seenFirstHero' })
    expect(state.firstHero).toBeNull()
    state = reduce(state, { type: 'hire', id: second!.id, now })
    expect(state.firstHero).toBeNull()
  })

  it('brings the first incident ten minutes after two heroes, and makes it gentle', () => {
    let state = { ...freshState(3, now), gold: 1000 }
    const [first, second] = state.visitors
    state = reduce(state, { type: 'hire', id: first!.id, now })
    const late = state.nextIncidentAt
    state = reduce(state, { type: 'hire', id: second!.id, now })
    expect(state.nextIncidentAt).toBe(Math.min(late, now + 600_000))
    const later = reduce(state, { type: 'catchUp', now: now + 600_001 })
    expect(later.incident?.id).toBe('oldTraveler')
  })
})
