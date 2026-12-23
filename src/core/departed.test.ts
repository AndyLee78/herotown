import { describe, expect, it } from 'vitest'
import { absentKin } from './departed'
import { achievementProgress } from './codex'
import { ancestorsOf, legendBonus } from './family'
import { freshState, migrate, reduce, type GameState } from './game'
import { isHeir } from './heirloom'
import { createHero } from './hero'
import type { Hero } from './types'

// Docs/generations.md: whoever leaves town stays on the family tree.

const now = 1_700_000_000_000
const potentials = { str: 12, agi: 12, vit: 12, int: 12, wil: 12, wis: 12 }

function hero(id: string, extra: Partial<Hero> = {}): Hero {
  return { ...createHero({ id, name: id, gender: 'male', classId: 'warrior', age: 30, potentials, personality: 'timid' }), ...extra }
}

function town(): GameState {
  const base = freshState(5, now)
  return {
    ...base,
    roster: [
      hero('father', { spouseId: 'mother', family: 'Stone' }),
      hero('child', { parents: ['mother', 'father'], family: 'Stone' }),
      hero('grandchild', { parents: ['x', 'child'], family: 'Stone' }),
      hero('stranger'),
    ],
    retirees: [{ hero: hero('mother', { spouseId: 'father', level: 60, family: 'Stone' }), retiredYear: 1, building: null }],
    buildings: { ...base.buildings, retreat: 1 },
  }
}

describe('family who left town', () => {
  it('keeps a retiree on the tree, without the bonus of a buried legend', () => {
    const before = town()
    const after = reduce(before, { type: 'sendOff', id: 'mother' })
    expect(after.retirees).toEqual([])
    expect(after.departed).toMatchObject([{ id: 'mother', name: 'mother', spouseId: 'father', family: 'Stone' }])
    expect(after.graveyard).toEqual([])
    expect(legendBonus(after, 'Stone')).toBe(0)
    expect(ancestorsOf(after, 'grandchild').map(({ id, living }) => [id, living])).toEqual([['child', true], ['mother', false], ['father', true]])
    expect(absentKin(after, after.roster.find(({ id }) => id === 'child')!).parents).toMatchObject([{ id: 'mother', left: true }])
  })

  it('keeps the line whole when the one in the middle is dismissed', () => {
    const after = reduce(town(), { type: 'dismiss', id: 'child' })
    expect(after.departed?.map(({ id }) => id)).toEqual(['child'])
    expect(isHeir(after, 'grandchild', 'mother')).toBe(true)
    expect(absentKin(after, after.roster.find(({ id }) => id === 'father')!).children).toMatchObject([{ id: 'child', left: true }])
    const line = (state: GameState) => achievementProgress(state, 1).filter(({ kind }) => kind === 'generations').map(({ current }) => current)
    expect(line(after).length).toBeGreaterThan(0)
    expect(line(after)).toEqual(line(town()))
  })

  it('does not list a hero with no family', () => {
    expect(reduce(town(), { type: 'dismiss', id: 'stranger' }).departed).toBeUndefined()
  })

  it('survives saving, and drops broken entries', () => {
    const after = reduce(town(), { type: 'sendOff', id: 'mother' })
    const saved = JSON.parse(JSON.stringify(after)) as Record<string, unknown>
    expect(migrate(saved, now).departed).toEqual(after.departed)
    expect(migrate({ ...saved, departed: [null, { id: 3 }] }, now).departed).toBeUndefined()
  })
})
