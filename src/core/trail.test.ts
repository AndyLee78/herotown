import { describe, expect, it } from 'vitest'
import { classById } from './data'
import { freshState, reduce, type GameState } from './game'
import { createHero } from './hero'
import { defaultOption, settleTrail, trailEvent, trailRules } from './trail'
import type { ClassId, Hero } from './types'

// Something on the road (Docs/trail.md, 2026-12-02).

const now = 1_700_000_000_000
const stats = { str: 18, agi: 16, vit: 18, int: 16, wil: 16, wis: 18 }

function hero(id: string, classId: ClassId, level = 6): Hero {
  const starter = classById(classId).skills[0]!.id
  return createHero({ id, name: id, gender: 'female', classId, age: 25, potentials: stats, level, training: level - 1, learned: [starter], personality: 'gentle' })
}

function village(classes: ClassId[] = ['warrior', 'cleric', 'mage']): GameState {
  const base = freshState(5, now)
  const roster = classes.map((classId, index) => hero(`h${index}`, classId))
  const presets = base.presets.map((preset, index) => (index === 0 ? { ...preset, slots: roster.map((entry, at) => ({ id: entry.id, row: at === 0 ? ('front' as const) : ('back' as const) })) } : preset))
  return { ...base, gold: 500, roster, presets, presetId: presets[0]!.id, dungeonId: 'hill_cave', cleared: ['hill_cave'], tried: ['guild'] }
}

const send = (state: GameState) => reduce(state, { type: 'depart', presetId: state.presetId, confirm: true, now })

describe('events on the road', () => {
  it('always meets something on the first trips sent by hand, shown a few seconds out', () => {
    const trip = send(village()).expeditions[0]!
    expect(trip.trail).toBeDefined()
    expect(trip.trail!.appearAt).toBe(now + trailRules.appearMs)
    expect(trailEvent(trip.trail!.event)).toBeDefined()
  })

  it('every event has a safe default', () => {
    for (const event of trailRules.events) {
      const option = defaultOption(event)!
      expect(option.cost ?? 0).toBe(0)
      expect(option.bad ?? []).toEqual([])
    }
  })

  it('takes a pick only after it shows and before the party is home', () => {
    const sent = send(village())
    const trip = sent.expeditions[0]!
    const option = trailEvent(trip.trail!.event)!.options[0]!.id
    expect(reduce(sent, { type: 'trailChoice', tripId: trip.id, option, now }).notice).toBe('missing')
    const picked = reduce(sent, { type: 'trailChoice', tripId: trip.id, option, now: trip.trail!.appearAt })
    expect(picked.notice).toBeNull()
    expect(picked.expeditions[0]!.trail!.choice).toBe(option)
    expect(reduce(picked, { type: 'trailChoice', tripId: trip.id, option, now: trip.trail!.appearAt + 1 }).notice).toBe('missing')
  })

  it('opens the chest safely with a rogue and lands the haul on the report', () => {
    const sent = send(village(['warrior', 'rogue', 'cleric']))
    const trip = { ...sent.expeditions[0]!, trail: { event: 'chest', appearAt: now, choice: 'open' } }
    const state = { ...sent, expeditions: [trip] }
    const home = reduce(state, { type: 'catchUp', now: trip.returnAt + 1 })
    const record = home.history[0]!
    expect(record.trail).toMatchObject({ event: 'chest', option: 'open', result: 'good', chosen: true })
    expect(record.trail!.effects.some((effect) => effect.kind === 'gold')).toBe(true)
  })

  it('passes by when nothing was picked', () => {
    const sent = send(village())
    const trip = { ...sent.expeditions[0]!, trail: { event: 'chest', appearAt: now } }
    const home = reduce({ ...sent, expeditions: [trip] }, { type: 'catchUp', now: trip.returnAt + 1 })
    expect(home.history[0]!.trail).toMatchObject({ option: 'pass', result: 'none', chosen: false })
  })

  it('pays the merchant when picked and brings the potions home', () => {
    const sent = send(village())
    const trip = { ...sent.expeditions[0]!, trail: { event: 'merchant', appearAt: now } }
    const state = { ...sent, expeditions: [trip] }
    const paid = reduce(state, { type: 'trailChoice', tripId: trip.id, option: 'buy', now })
    expect(paid.gold).toBeLessThan(state.gold)
    const home = reduce(paid, { type: 'catchUp', now: trip.returnAt + 1 })
    expect(home.potions.heal ?? 0).toBeGreaterThanOrEqual(2)
    expect(reduce({ ...state, gold: 0 }, { type: 'trailChoice', tripId: trip.id, option: 'buy', now }).notice).toBe('poor')
  })

  it('hurts one hero when a trap goes off', () => {
    const state = village()
    const trip = { ...send(state).expeditions[0]!, trail: { event: 'chest', appearAt: now, choice: 'open' } }
    // Without a rogue the chest is a gamble: find a seed where it bites.
    for (let seed = 1; seed < 60; seed += 1) {
      const { outcome, state: after } = settleTrail(state, { ...trip, seed }, trip.report)
      if (outcome?.result === 'bad') {
        expect(after.roster.filter((entry) => entry.condition === 'injured')).toHaveLength(1)
        return
      }
    }
    throw new Error('no trap in 60 seeds')
  })

  it('stops road affinity at friends, like any trip (2026-12-10)', () => {
    const base = village(['warrior', 'bard', 'cleric'])
    const state = { ...base, bonds: [{ a: 'h0', b: 'h1', affinity: 39 }, { a: 'h0', b: 'h2', affinity: 60 }] }
    const trip = { ...send(state).expeditions[0]!, trail: { event: 'bard', appearAt: now, choice: 'listen' } }
    const { state: after } = settleTrail(state, trip, trip.report)
    const bond = (a: string, b: string) => after.bonds.find((entry) => entry.a === a && entry.b === b)?.affinity ?? 0
    expect(bond('h0', 'h1')).toBe(40)
    expect(bond('h0', 'h2')).toBe(60)
    expect(bond('h1', 'h2')).toBe(3)
  })

  it('meets something on part of the later trips', () => {
    const state = { ...village(), expeditionNonce: 99 }
    let met = 0
    for (let nonce = 0; nonce < 40; nonce += 1) met += send({ ...state, expeditionNonce: 99 + nonce, day: nonce }).expeditions[0]?.trail ? 1 : 0
    expect(met).toBeGreaterThan(5)
    expect(met).toBeLessThan(35)
  })
})
