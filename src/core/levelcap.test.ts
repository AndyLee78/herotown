import { describe, expect, it } from 'vitest'
import { classById } from './data'
import { gainXp } from './dungeon'
import { freshState, migrate } from './game'
import { atLevelCap, levelLimit, oldLevelLimit, rollPotential } from './growth'
import { createHero } from './hero'
import { createRng } from './rng'
import type { Hero } from './types'

// Levels stop at what the potential reaches, about 40 on average (2026-12-01).

function hero(level: number, potential: number, awakened = 0): Hero {
  const starter = classById('warrior').skills[0]!.id
  return { ...createHero({ id: 'w', name: 'w', gender: 'female', classId: 'warrior', age: 25, potentials: { str: 20, agi: 18, vit: 20, int: 18, wil: 18, wis: 20 }, level, training: Math.min(40, level - 1), learned: [starter], personality: 'gentle' }), potential, awakened }
}

describe('level cap', () => {
  it('averages about 40 over the potentials visitors come with', () => {
    const rng = createRng(7)
    const caps = Array.from({ length: 4000 }, () => levelLimit(rollPotential(rng)))
    const mean = caps.reduce((sum, cap) => sum + cap, 0) / caps.length
    expect(mean).toBeGreaterThan(38)
    expect(mean).toBeLessThan(42)
    expect(Math.min(...caps)).toBeGreaterThanOrEqual(31)
  })

  it('stops levelling at the cap and keeps no spare experience', () => {
    const cap = levelLimit(50)
    const grown = gainXp(hero(cap - 1, 50), 1_000_000)
    expect(grown.level).toBe(cap)
    expect(grown.xp).toBe(0)
    expect(atLevelCap(grown)).toBe(true)
    expect(gainXp(grown, 5_000).level).toBe(cap)
  })

  it('brings save 34 heroes down to their cap and awakens them up to it', () => {
    const base = freshState(3, 1_700_000_000_000)
    const old = hero(60, 50, 5)
    const record = { ...base, version: 34, roster: [old] }
    const state = migrate(JSON.parse(JSON.stringify(record)), 1_700_000_000_000)
    const after = state.roster[0]!
    expect(after.level).toBe(levelLimit(50))
    expect(after.awakened).toBeGreaterThan(5)
    expect(levelLimit(50)).toBeGreaterThan(oldLevelLimit(50))
  })
})
