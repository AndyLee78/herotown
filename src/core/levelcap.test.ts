import { describe, expect, it } from 'vitest'
import { classById, progression } from './data'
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

describe('passing on experience at the cap', () => {
  it('gives half a capped hero’s trip experience to the party members who can still grow', async () => {
    const { reduce } = await import('./game')
    const { progression } = await import('./data')
    const now = 1_700_000_000_000
    const base = freshState(4, now)
    const capped = { ...hero(levelLimit(50), 50), id: 'v', name: 'v' }
    const rookie = { ...createHero({ id: 'r', name: 'r', gender: 'male', classId: 'cleric', age: 20, potentials: { str: 20, agi: 18, vit: 20, int: 18, wil: 18, wis: 20 }, level: 30, training: 29, personality: 'gentle' }), potential: 90 }
    let state = { ...base, roster: [capped, rookie], dungeonId: 'hill_cave', cleared: ['hill_cave'] }
    for (const id of ['v', 'r']) state = reduce(state, { type: 'add', id })
    const sent = reduce(state, { type: 'depart', presetId: state.presetId, confirm: true, now })
    const trip = sent.expeditions[0]!
    const alone = { ...sent, expeditions: [{ ...trip, heroIds: ['r'], report: { ...trip.report, conditions: trip.report.conditions.filter((entry) => entry.id === 'r') } }] }
    const withMentor = reduce(sent, { type: 'catchUp', now: trip.returnAt + 1 })
    const without = reduce(alone, { type: 'catchUp', now: trip.returnAt + 1 })
    const xp = (s: typeof sent) => { const r = s.roster.find((entry) => entry.id === 'r')!; return r.level * 100000 + r.xp }
    expect(xp(withMentor)).toBeGreaterThan(xp(without))
    expect(withMentor.roster.find((entry) => entry.id === 'v')!.level).toBe(levelLimit(50))
    expect((progression as { mentorShare?: number }).mentorShare).toBe(0.5)
  })
})

describe('valor from experience nobody can take', () => {
  it('turns a capped party’s trip experience into valor, carrying the rest', async () => {
    const { reduce } = await import('./game')
    const { progression } = await import('./data')
    const now = 1_700_000_000_000
    const base = freshState(4, now)
    const a = { ...hero(levelLimit(50), 50), id: 'a', name: 'a' }
    const b = { ...hero(levelLimit(50), 50), id: 'b', name: 'b' }
    let state = { ...base, roster: [a, b], dungeonId: 'hill_cave', cleared: ['hill_cave'] }
    for (const id of ['a', 'b']) state = reduce(state, { type: 'add', id })
    const sent = reduce(state, { type: 'depart', presetId: state.presetId, confirm: true, now })
    const trip = sent.expeditions[0]!
    // Enough stored experience that this trip crosses a medal.
    const rate = (progression as { valorXp?: number }).valorXp!
    const primed = { ...sent, mentorXp: rate - 1 }
    const home = reduce(primed, { type: 'catchUp', now: trip.returnAt + 1 })
    expect(home.vault.valor).toBeGreaterThanOrEqual(primed.vault.valor + 1)
    expect(home.mentorXp ?? 0).toBeLessThan(rate)
    expect(home.history[0]?.gained?.vault?.valor).toBeGreaterThanOrEqual(1)
  })
})

describe('stat cap', () => {
  it('stops each stat at the cap and spreads the excess over the others', async () => {
    const { capStats } = await import('./hero')
    const cap = progression.statCap
    const capped = capStats({ str: cap + 30, agi: cap - 5, vit: 60, int: 40, wil: 50, wis: 45 })
    expect(capped.str).toBe(cap)
    expect(Math.max(...Object.values(capped))).toBe(cap)
    const total = (s: Record<string, number>) => Object.values(s).reduce((sum, value) => sum + value, 0)
    expect(total(capped)).toBe(cap + 30 + cap - 5 + 60 + 40 + 50 + 45)
    expect(capped.agi).toBe(cap)
    const over = cap * 2
    expect(capStats({ str: over, agi: over, vit: over, int: over, wil: over, wis: over })).toEqual({ str: cap, agi: cap, vit: cap, int: cap, wil: cap, wis: cap })
  })

  it('caps the stats of a save 35 hero when it opens', () => {
    const base = freshState(3, 1_700_000_000_000)
    const strong = { ...hero(40, 50), stats: { str: 140, agi: 50, vit: 50, int: 20, wil: 20, wis: 20 }, potentials: { str: 120, agi: 30, vit: 30, int: 5, wil: 5, wis: 5 } }
    const state = migrate(JSON.parse(JSON.stringify({ ...base, version: 35, roster: [strong] })), 1_700_000_000_000)
    expect(Math.max(...Object.values(state.roster[0]!.stats))).toBeLessThanOrEqual(progression.statCap)
  })
})
