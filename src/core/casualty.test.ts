import { describe, expect, it } from 'vitest'
import { classById, dungeons, lifeRules } from './data'
import { freshState, reduce, type GameState } from './game'
import { createHero } from './hero'
import type { ClassId, Hero } from './types'
import { upcomingEvents } from './upcomingEvents'

// A hero who falls or comes home badly hurt is shown to the player, and a
// party is not sent out short without asking (2026-12-01).

const now = 1_700_000_000_000

function hero(id: string, classId: ClassId, level = 30): Hero {
  const starter = classById(classId).skills[0]!.id
  return createHero({ id, name: id, gender: 'female', classId, age: 25, potentials: { str: 20, agi: 18, vit: 20, int: 18, wil: 18, wis: 20 }, level, training: level - 1, learned: [starter], personality: 'gentle' })
}

function village(): GameState {
  const base = freshState(8, now)
  const roster = [hero('t', 'warrior'), hero('h', 'cleric'), hero('m', 'mage')]
  let state: GameState = { ...base, roster, buildings: { ...base.buildings, guild: 1, temple: 1 }, cleared: ['hill_cave'], dungeonId: 'hill_cave' }
  for (const member of roster) state = reduce(state, { type: 'add', id: member.id })
  return state
}

// A trip out, with its result rewritten so the given hero comes back so.
function tripWith(condition: 'dead' | 'critical', idle = false): GameState {
  const state = village()
  const sent = idle ? reduce({ ...state, auto: { ...state.auto, dungeonId: 'hill_cave', policy: 'safe' } }, { type: 'idleDepart', presetId: state.presetId, now }) : reduce(state, { type: 'depart', presetId: state.presetId, confirm: true, now })
  const trip = sent.expeditions[0]!
  const deep = dungeons.find((entry) => entry.tier > lifeRules.safeTier && !entry.special)!
  const report = { ...trip.report, conditions: trip.report.conditions.map((entry) => (entry.id === 't' ? { ...entry, condition } : entry)) }
  return { ...sent, expeditions: [{ ...trip, dungeonId: idle ? trip.dungeonId : deep.id, report }] }
}

describe('casualty alert', () => {
  it('records a hero who fell on a trip until the player looks', () => {
    const out = tripWith('dead')
    expect(upcomingEvents(out)[0]?.kind).toBe('casualty')
    const home = reduce(out, { type: 'catchUp', now: out.expeditions[0]!.returnAt + 1 })
    expect(home.casualties).toEqual([expect.objectContaining({ heroId: 't', kind: 'dead' })])
    expect(reduce(home, { type: 'dismissCasualties' }).casualties).toEqual([])
  })

  it('records a hero badly hurt, even on a trip where nobody dies', () => {
    const out = tripWith('dead', true)
    const home = reduce(out, { type: 'catchUp', now: out.expeditions[0]!.returnAt + 1 })
    expect(home.casualties).toEqual([expect.objectContaining({ heroId: 't', kind: 'critical' })])
  })

  it('leaves a hero who falls in the abyss critical, not dead (2026-12-01)', () => {
    const out = tripWith('dead')
    const abyss = { ...out, expeditions: [{ ...out.expeditions[0]!, dungeonId: 'abyss' }] }
    const home = reduce(abyss, { type: 'catchUp', now: abyss.expeditions[0]!.returnAt + 1 })
    expect(home.roster.find((entry) => entry.id === 't')?.condition).toBe('critical')
    expect(home.casualties).toEqual([expect.objectContaining({ heroId: 't', kind: 'critical' })])
  })

  it('leaves a hero who falls in the raid critical, with no grave (G7, 2026-12-04)', () => {
    const out = tripWith('dead')
    const raid = { ...out, expeditions: [{ ...out.expeditions[0]!, dungeonId: 'raid' }] }
    const home = reduce(raid, { type: 'catchUp', now: raid.expeditions[0]!.returnAt + 1 })
    expect(home.roster.find((entry) => entry.id === 't')).toMatchObject({ condition: 'critical', deaths: 0 })
    expect(home.graveyard).toHaveLength(out.graveyard.length)
    expect(home.casualties).toEqual([expect.objectContaining({ heroId: 't', kind: 'critical' })])
  })

  it('records nothing when everyone comes home well', () => {
    const state = village()
    const sent = reduce(state, { type: 'depart', presetId: state.presetId, confirm: true, now })
    const trip = sent.expeditions[0]!
    const fine = { ...sent, expeditions: [{ ...trip, report: { ...trip.report, conditions: trip.report.conditions.map((entry) => ({ ...entry, condition: 'healthy' as const })) } }] }
    expect(upcomingEvents(fine)[0]?.kind).toBe('expedition')
    const home = reduce(fine, { type: 'catchUp', now: trip.returnAt + 1 })
    expect(home.casualties ?? []).toEqual([])
  })

  it('asks before sending a party with a fallen hero in it', () => {
    const state = village()
    const fallen = { ...state, roster: state.roster.map((entry) => (entry.id === 't' ? { ...entry, condition: 'dead' as const, deaths: 1 } : entry)) }
    expect(reduce(fallen, { type: 'depart', presetId: state.presetId, confirm: false, now }).notice).toBe('fallenInParty')
    const sent = reduce(fallen, { type: 'depart', presetId: state.presetId, confirm: true, now })
    expect(sent.expeditions[0]?.heroIds).not.toContain('t')
  })

  it('asks before sending a party with a hero expecting a child (2026-12-01)', () => {
    const state = village()
    const expecting = { ...state, roster: state.roster.map((entry) => (entry.id === 'h' ? { ...entry, gender: 'female' as const, expecting: { dueAt: now + 3_600_000, child: entry } } : entry)) }
    expect(reduce(expecting, { type: 'depart', presetId: state.presetId, confirm: false, now }).notice).toBe('restingInParty')
    const sent = reduce(expecting, { type: 'depart', presetId: state.presetId, confirm: true, now })
    expect(sent.expeditions[0]?.heroIds).not.toContain('h')
    expect(sent.expeditions[0]?.heroIds).toContain('t')
  })

  it('lets a party go without a member busy elsewhere, after asking (2026-12-01)', () => {
    const state = village()
    const busy = { ...state, buildings: { ...state.buildings, guild: 3 }, drills: [{ heroId: 'm', finishAt: now + 3_600_000 }] } as GameState
    expect(reduce(busy, { type: 'depart', presetId: state.presetId, confirm: false, now }).notice).toBe('busyInParty')
    const sent = reduce(busy, { type: 'depart', presetId: state.presetId, confirm: true, now })
    expect(sent.notice).toBeNull()
    expect(sent.expeditions.at(-1)?.heroIds).not.toContain('m')
    expect(sent.expeditions.at(-1)?.heroIds).toContain('t')
  })
})
