import { describe, expect, it } from 'vitest'
import { classById } from './data'
import { freshState, reduce, type GameState } from './game'
import { createHero } from './hero'
import type { ClassId, Hero } from './types'

// A trip sent by hand comes home with a report of how each hero grew
// (2026-12-01); idle trips do not ask to be read.

const now = 1_700_000_000_000

function hero(id: string, classId: ClassId, level = 30): Hero {
  const starter = classById(classId).skills[0]!.id
  return createHero({ id, name: id, gender: 'female', classId, age: 25, potentials: { str: 20, agi: 18, vit: 20, int: 18, wil: 18, wis: 20 }, level, training: level - 1, learned: [starter], personality: 'gentle' })
}

function village(): GameState {
  const base = freshState(8, now)
  const roster = [hero('t', 'warrior'), hero('h', 'cleric'), hero('m', 'mage')]
  let state: GameState = { ...base, roster, buildings: { ...base.buildings, guild: 1 }, cleared: ['hill_cave'], dungeonId: 'hill_cave', auto: { ...base.auto, dungeonId: 'hill_cave', policy: 'safe' } }
  for (const member of roster) state = reduce(state, { type: 'add', id: member.id })
  return state
}

describe('return report', () => {
  it('records each hero’s growth and waits to be read', () => {
    const state = village()
    const sent = reduce(state, { type: 'depart', presetId: state.presetId, confirm: true, now })
    const trip = sent.expeditions[0]!
    const home = reduce(sent, { type: 'catchUp', now: trip.returnAt + 1 })
    expect(home.returns).toEqual([trip.id])
    const record = home.history.find((entry) => entry.tripId === trip.id)!
    expect(record.growth?.map(({ id }) => id).sort()).toEqual(['h', 'm', 't'])
    const growth = record.growth!.find(({ id }) => id === 't')!
    expect(growth.levelFrom).toBe(30)
    expect(growth.levelTo).toBeGreaterThanOrEqual(30)
    expect(reduce(home, { type: 'dismissReturn', tripId: trip.id }).returns).toEqual([])
    expect(reduce(home, { type: 'dismissAbsence' }).returns).toEqual([])
  })

  it('does not ask to read an idle trip', () => {
    const state = village()
    const sent = reduce(state, { type: 'idleDepart', presetId: state.presetId, now })
    const trip = sent.expeditions[0]!
    const home = reduce(sent, { type: 'catchUp', now: trip.returnAt + 1 })
    expect(home.returns ?? []).toEqual([])
    expect(home.history[0]?.growth).toHaveLength(3)
  })
})
