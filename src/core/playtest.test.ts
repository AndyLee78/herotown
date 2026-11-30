import { describe, expect, it } from 'vitest'
import { adRules, classById } from './data'
import { drillGold } from './drill'
import { freshState, reduce, type GameState } from './game'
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
