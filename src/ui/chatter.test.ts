import { describe, expect, it } from 'vitest'
import { freshState, type GameState } from '../core/game'
import { createHero } from '../core/hero'
import { createRng } from '../core/rng'
import type { Hero } from '../core/types'
import en from '../locales/en.json'
import ko from '../locales/ko.json'
import { LINE_COUNTS, pickLine } from './chatter'

const now = 1_700_000_000_000

function hero(id: string, extra: Partial<Hero> = {}): Hero {
  return { ...createHero({ id, name: id, gender: 'female', classId: 'warrior', age: 22, potentials: { str: 14, agi: 12, vit: 14, int: 10, wil: 10, wis: 10 }, level: 4, training: 3, personality: 'gentle' }), ...extra }
}

function keys(state: GameState, id: string, times = 300): Set<string> {
  const rng = createRng(7)
  const seen = new Set<string>()
  for (let index = 0; index < times; index += 1) {
    const line = pickLine(state, id, now, () => rng.next())
    if (line) seen.add(line.key.split('.')[0]!)
  }
  return seen
}

describe('hero chatter', () => {
  const base = { ...freshState(3, now), visitors: [] }

  it('has every line in both languages', () => {
    for (const [key, count] of Object.entries(LINE_COUNTS)) {
      for (let index = 0; index < count; index += 1) {
        expect((ko.chatter as unknown as Record<string, Record<string, string>>)[key]?.[index], `ko ${key}.${index}`).toBeTruthy()
        expect((en.chatter as unknown as Record<string, Record<string, string>>)[key]?.[index], `en ${key}.${index}`).toBeTruthy()
      }
    }
  })

  it('talks in character and of the season', () => {
    const state = { ...base, roster: [hero('a')] }
    const seen = keys(state, 'a')
    expect(seen).toContain('gentle')
    expect(seen).toContain(state.calendar.season)
    expect(seen).not.toContain('hotheaded')
  })

  it('brings up a wound or what just happened most of the time', () => {
    const hurt = { ...base, roster: [hero('a', { condition: 'injured' })] }
    const rng = createRng(3)
    const lines = Array.from({ length: 200 }, () => pickLine(hurt, 'a', now, () => rng.next())!.key.split('.')[0])
    expect(lines.filter((key) => key === 'hurt').length).toBeGreaterThan(120)
    const leveled = { ...base, roster: [hero('b', { chronicle: [{ at: now - 3_600_000, kind: 'level', params: { level: 10 } }] })] }
    const line = Array.from({ length: 50 }, () => pickLine(leveled, 'b', now, () => rng.next())!).find((entry) => entry.key.startsWith('levelUp'))
    expect(line?.params).toEqual({ level: 10 })
    const old = { ...base, roster: [hero('c', { chronicle: [{ at: now - 3 * 86_400_000, kind: 'level', params: { level: 10 } }] })] }
    expect(keys(old, 'c')).not.toContain('levelUp')
  })

  it('names a spouse and a friend', () => {
    const a = hero('a', { spouseId: 'b' })
    const b = hero('b', { spouseId: 'a', name: 'Bram' })
    const c = hero('c', { name: 'Cora' })
    const state = { ...base, roster: [a, b, c], bonds: [{ a: 'a', b: 'c', affinity: 60 }] }
    const rng = createRng(11)
    const lines = Array.from({ length: 300 }, () => pickLine(state, 'a', now, () => rng.next())!)
    expect(lines.find((line) => line.key.startsWith('spouse'))?.params).toEqual({ name: 'Bram' })
    expect(lines.find((line) => line.key.startsWith('friend'))?.params).toEqual({ name: 'Cora' })
  })

  it('warns of a coming invasion, and lets visitors and children talk their own way', () => {
    const warned = { ...base, roster: [hero('a')], invasion: { nextAt: now + 3_600_000, defenders: [], count: 0, wins: 0 } }
    expect(keys(warned, 'a')).toContain('invasion')
    const visiting = { ...base, visitors: [hero('v'), hero('p', { prospect: true, age: 16 })] }
    expect(keys(visiting, 'v')).toEqual(new Set(['visitor']))
    expect(keys(visiting, 'p')).toEqual(new Set(['prospect']))
    const family = { ...base, roster: [hero('k', { age: 6 })] }
    expect(keys(family, 'k')).toEqual(new Set(['kid']))
    expect(pickLine(base, 'nobody', now, Math.random)).toBeNull()
  })
})
