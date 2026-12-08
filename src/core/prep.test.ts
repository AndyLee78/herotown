import { describe, expect, it } from 'vitest'
import { classById } from './data'
import { freshState, type GameState } from './game'
import { createHero } from './hero'
import { dungeonPrep, prepScore } from './prep'
import type { ClassId, Hero } from './types'
import { openAll } from './unlocks'

// Readiness for regular dungeons (Docs/dungeons.md "준비도", 2026-12-08).

const now = 1_700_000_000_000
const stats = { str: 16, agi: 14, vit: 16, int: 14, wil: 14, wis: 16 }

function hero(id: string, classId: ClassId, level = 5): Hero {
  return createHero({ id, name: id, gender: 'female', classId, age: 25, potentials: stats, level, training: level - 1, learned: [classById(classId).skills[0]!.id] })
}

function village(heroes: Hero[], extra: Partial<GameState> = {}): GameState {
  const base = openAll(freshState(5, now))
  const presets = base.presets.map((preset, index) => (index === 0 ? { ...preset, slots: heroes.map((entry, at) => ({ id: entry.id, row: at === 0 ? 'front' as const : 'back' as const })) } : preset))
  return { ...base, roster: heroes, presets, ...extra }
}

const ids = (items: ReturnType<typeof dungeonPrep>) => items.map((item) => item.id)

describe('dungeon readiness', () => {
  it('starts small on the first tiers', () => {
    const party = [hero('w', 'warrior'), hero('c', 'cleric'), hero('m', 'mage')]
    const items = dungeonPrep(village(party), 'hill_cave', party, village(party).presets[0])
    expect(ids(items)).toEqual(['level', 'roles'])
    expect(prepScore(items)).toEqual({ done: 2, total: 2 })
  })

  it('names a missing healer and a low level', () => {
    const party = [hero('w', 'warrior'), hero('m', 'mage'), hero('a', 'archer')]
    const items = dungeonPrep(village(party), 'barrow', party)
    expect(items.find((item) => item.id === 'roles')).toMatchObject({ done: false, have: 1, need: 2, screen: 'editor' })
    expect(items.find((item) => item.id === 'level')).toMatchObject({ done: false, have: 5, need: 7, screen: 'training' })
  })

  it('asks for gear from tier 4 and potions once alchemy stands', () => {
    const party = [hero('w', 'warrior', 12), hero('c', 'cleric', 12), hero('m', 'mage', 12)]
    const state = village(party, { buildings: { ...village(party).buildings, alchemy: 1 } })
    const items = dungeonPrep(state, 'venom_marsh', party, state.presets[0])
    expect(items.find((item) => item.id === 'gear')).toMatchObject({ done: false, grade: 'fine', screen: 'smith' })
    expect(items.find((item) => item.id === 'potion')).toMatchObject({ done: false, screen: 'alchemy' })
    const stocked = { ...state, potions: { heal: 3 }, presets: state.presets.map((preset, index) => index === 0 ? { ...preset, supplies: { heal: 2 } } : preset) }
    expect(dungeonPrep(stocked, 'venom_marsh', party, stocked.presets[0]).find((item) => item.id === 'potion')).toMatchObject({ done: true, have: 2 })
  })

  it('puts bloodline trials first and keeps at most five', () => {
    const party = [hero('w', 'warrior', 44), hero('c', 'cleric', 44), hero('m', 'mage', 44)]
    const state = village(party, { buildings: { ...village(party).buildings, alchemy: 1 } })
    const items = dungeonPrep(state, 'sunken_capital', party, state.presets[0])
    expect(items[0]).toMatchObject({ id: 'ordeals', done: false, need: 2, screen: 'houses' })
    expect(items.length).toBeLessThanOrEqual(5)
  })

  it('asks for family potential past what inn heroes reach', () => {
    const party = [hero('w', 'warrior', 48), hero('c', 'cleric', 48), hero('m', 'mage', 48)].map((entry, index) => ({ ...entry, potential: index === 0 ? 120 : 75 }))
    const state = village(party)
    expect(dungeonPrep(state, 'sunken_capital', party).some((item) => item.id === 'potential')).toBe(false)
    expect(dungeonPrep(state, 'oath_hall', party).find((item) => item.id === 'potential')).toMatchObject({ done: false, have: 1, need: 3, screen: 'houses' })
  })

  it('says nothing for special dungeons or an empty party', () => {
    const party = [hero('w', 'warrior')]
    expect(dungeonPrep(village(party), 'trial_flame_1', party)).toEqual([])
    expect(dungeonPrep(village(party), 'hill_cave', [])).toEqual([])
  })
})
