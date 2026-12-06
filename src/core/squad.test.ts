import { describe, expect, it } from 'vitest'
import { classById } from './data'
import { freshState, reduce, type GameState } from './game'
import { createHero } from './hero'
import { meetsRule, refreshSquad, squadRules } from './squad'
import type { ClassId, Hero } from './types'

// Content that needs more than one party (Docs/squad.md).

const now = 1_700_000_000_000
const stats = { str: 18, agi: 14, vit: 18, int: 12, wil: 12, wis: 16 }

function hero(id: string, classId: ClassId, level = 20, extra: Partial<Hero> = {}): Hero {
  const starter = classById(classId).skills[0]!.id
  return { ...createHero({ id, name: id, gender: 'female', classId, age: 24, potentials: stats, level, training: level - 1, learned: [starter], personality: 'loner' }), ...extra }
}

function town(): GameState {
  const base = freshState(5, now)
  const roster = [hero('w1', 'warrior'), hero('c1', 'cleric'), hero('w2', 'warrior'), hero('c2', 'cleric'), hero('m1', 'mage')]
  return {
    ...base,
    roster,
    buildings: { ...base.buildings, guild: 3 },
    cleared: ['hill_cave', 'moss_path', 'abandoned_mine', 'deep_shaft'],
    clears: { hill_cave: 3, abandoned_mine: 3 },
    presets: base.presets.map((preset, index) =>
      index === 0 ? { ...preset, slots: [{ id: 'w1', row: 'front' as const }, { id: 'c1', row: 'back' as const }] } : index === 1 ? { ...preset, slots: [{ id: 'w2', row: 'front' as const }, { id: 'c2', row: 'back' as const }] } : preset,
    ),
  }
}

describe('the week\'s joint expedition and challenges', () => {
  it('draws one joint expedition of two cleared dungeons and three challenges, once a week', () => {
    const state = refreshSquad(town(), now, 3)
    expect(state.squad?.joint?.dungeons).toHaveLength(2)
    expect(new Set(state.squad!.joint!.dungeons).size).toBe(2)
    expect(state.squad!.challenges).toHaveLength(squadRules.challenge.count)
    expect(refreshSquad(state, now + 1000, 3)).toBe(state)
  })

  it('pays when both parties win, and only once', () => {
    let state = refreshSquad(town(), now, 3)
    const [a, b] = state.presets
    state = reduce(state, { type: 'jointDepart', presetIds: [a!.id, b!.id], now })
    expect(state.expeditions).toHaveLength(2)
    expect(state.expeditions.every((trip) => trip.joint === state.squad!.week)).toBe(true)
    const valor = state.vault.valor
    const back = reduce(state, { type: 'catchUp', now: Math.max(...state.expeditions.map((trip) => trip.returnAt)) + 1000 })
    expect(back.squad?.joint?.done).toBe(true)
    expect(back.vault.valor).toBe(valor + squadRules.joint.valor)
    expect(reduce(back, { type: 'jointDepart', presetIds: [a!.id, b!.id], now }).notice).toBe('missing')
  })

  it('refuses parties that share a hero', () => {
    const state = refreshSquad(town(), now, 3)
    const shared = { ...state, presets: state.presets.map((preset, index) => (index === 1 ? { ...preset, slots: [{ id: 'w1', row: 'front' as const }] } : preset)) }
    expect(reduce(shared, { type: 'jointDepart', presetIds: [shared.presets[0]!.id, shared.presets[1]!.id], now }).notice).toBe('busyHero')
  })

  it('checks a challenge\'s rule as the party leaves', () => {
    const party = [hero('a', 'warrior'), hero('b', 'cleric')]
    expect(meetsRule({ id: 'x', dungeonId: 'hill_cave', rule: 'noHealer' }, party)).toBe(false)
    expect(meetsRule({ id: 'x', dungeonId: 'hill_cave', rule: 'small' }, party)).toBe(true)
    expect(meetsRule({ id: 'x', dungeonId: 'hill_cave', rule: 'twoOfClass', classId: 'warrior' }, [...party, hero('c', 'warrior')])).toBe(true)
    expect(meetsRule({ id: 'x', dungeonId: 'hill_cave', rule: 'young' }, [hero('d', 'mage', 5, { age: 30 })])).toBe(false)
    expect(meetsRule({ id: 'x', dungeonId: 'hill_cave', rule: 'underLevel' }, [hero('e', 'mage', 1)])).toBe(true)
    let state = refreshSquad(town(), now, 3)
    state = { ...state, squad: { ...state.squad!, challenges: [{ id: 'c1', dungeonId: 'hill_cave', rule: 'noHealer' }] } }
    expect(reduce(state, { type: 'challengeDepart', challengeId: 'c1', presetId: state.presets[0]!.id, now }).notice).toBe('challengeRule')
    const solo = { ...state, presets: state.presets.map((preset, index) => (index === 2 ? { ...preset, slots: [{ id: 'w2', row: 'front' as const }] } : preset)) }
    const sent = reduce(solo, { type: 'challengeDepart', challengeId: 'c1', presetId: solo.presets[2]!.id, now })
    expect(sent.expeditions.at(-1)?.challenge).toBe('c1')
    const back = reduce(sent, { type: 'catchUp', now: sent.expeditions.at(-1)!.returnAt + 1000 })
    if (back.history[0]?.victory) {
      expect(back.squad?.challenges[0]?.done).toBe(true)
    }
  })
})
