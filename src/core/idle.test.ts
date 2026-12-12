import { describe, expect, it } from 'vitest'
import { classById, villageRules } from './data'
import { autoStatus, freshState, reduce, type GameState } from './game'
import { createHero } from './hero'
import type { ClassId, Hero } from './types'

// Docs/idle.md: idle mode sends what the auto rules would, as a trip to watch,
// and it settles like an auto run.

const now = 1_700_000_000_000

function hero(id: string, classId: ClassId, level = 30): Hero {
  const starter = classById(classId).skills[0]!.id
  return createHero({ id, name: id, gender: 'female', classId, age: 25, potentials: { str: 20, agi: 18, vit: 20, int: 18, wil: 18, wis: 20 }, level, training: level - 1, learned: [starter], personality: 'gentle' })
}

function village(): GameState {
  const base = freshState(8, now)
  const roster = [hero('t', 'warrior'), hero('h', 'cleric'), hero('m', 'mage')]
  let state: GameState = { ...base, roster, buildings: { ...base.buildings, guild: 1 }, cleared: ['hill_cave'], auto: { ...base.auto, enabled: false, dungeonId: 'hill_cave', policy: 'safe' } }
  for (const member of roster) state = reduce(state, { type: 'add', id: member.id })
  return state
}

describe('idle mode', () => {
  it('sends a ready party as a trip tagged idle, even with auto runs off', () => {
    const state = village()
    expect(autoStatus(state).statuses[0]?.state).toBe('ready')
    const sent = reduce(state, { type: 'idleDepart', presetId: state.presetId, now })
    expect(sent.notice).toBeNull()
    expect(sent.expeditions).toHaveLength(1)
    expect(sent.expeditions[0]).toMatchObject({ idle: true, dungeonId: 'hill_cave' })
    // The party is out: nothing more to send.
    expect(reduce(sent, { type: 'idleDepart', presetId: state.presetId, now }).notice).toBe('missing')
  })

  it('settles like an auto run: the auto share of the reward and no reward to pick', () => {
    const state = village()
    const sent = reduce(state, { type: 'idleDepart', presetId: state.presetId, now })
    const trip = sent.expeditions[0]!
    const home = reduce(sent, { type: 'catchUp', now: trip.returnAt + 1 })
    expect(home.expeditions).toHaveLength(0)
    expect(home.rewardChoices ?? []).toHaveLength(0)
    const expected = Math.floor(trip.report.gold * villageRules.repeatReward * villageRules.auto.rewardScale)
    expect(home.history[0]?.gained?.gold).toBeGreaterThanOrEqual(expected)
    expect(home.history[0]?.gained?.gold).toBeLessThan(Math.floor(trip.report.gold * villageRules.repeatReward))
    expect(home.roster.every((member) => member.condition !== 'dead')).toBe(true)
  })

  it('teaches less than a trip sent by hand (2026-12-12)', () => {
    const state = village()
    const trip = reduce(state, { type: 'idleDepart', presetId: state.presetId, now }).expeditions[0]!
    const idle = reduce(reduce(state, { type: 'idleDepart', presetId: state.presetId, now }), { type: 'catchUp', now: trip.returnAt + 1 })
    const byHand = reduce({ ...state, expeditions: [{ ...trip, idle: undefined }] }, { type: 'catchUp', now: trip.returnAt + 1 })
    const learned = (after: typeof state) => after.roster.reduce((sum, hero) => sum + hero.xp + hero.level * 10_000, 0)
    expect(villageRules.auto.xpScale).toBeLessThan(1)
    expect(learned(idle)).toBeLessThan(learned(byHand))
  })
})
