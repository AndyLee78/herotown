import { describe, expect, it } from 'vitest'
import { adRules, springRules } from './data'
import { exportSave, freshState, importSave, localDateKey, reduce, type GameState } from './game'
import { createHero } from './hero'
import { LAYOUT_BUILDINGS, buildingOnRoad, layoutValid, readLayout, rectOf } from './layout'
import { finishBaths, soakAmount, soakTime, soaksLeft, soaksPerDay } from './spring'
import { heroBusy } from './readiness'
import type { Hero } from './types'
import { upgradePreview } from './upgradePreview'

// Docs/spring.md: the hot spring, its soaks and its place in old towns.

const now = 1_700_000_000_000
const stats = { str: 12, agi: 12, vit: 12, int: 12, wil: 12, wis: 12 }

function hero(id: string, extra: Partial<Hero> = {}): Hero {
  return { ...createHero({ id, name: id, gender: 'female', classId: 'warrior', age: 30, potentials: stats, personality: 'timid' }), ...extra }
}

function town(level: number, roster: Hero[], extra: Partial<GameState> = {}): GameState {
  const base = freshState(3, now)
  return { ...base, roster, gold: 500, materials: { ...base.materials, herb: 50 }, buildings: { ...base.buildings, spring: level }, ...extra }
}

describe('hot spring', () => {
  it('soaks fatigue away for herbs and gold', () => {
    const state = town(1, [hero('a', { fatigue: 70 })])
    const next = reduce(state, { type: 'soak', id: 'a', now })
    expect(next.notice).toBeNull()
    // The hero stays in the water a while; the fatigue goes when the soak ends.
    expect(next.roster[0]!.fatigue).toBe(70)
    expect(heroBusy(next, 'a')).toEqual({ kind: 'soak', until: now + soakTime(next) })
    expect(finishBaths(next, now + soakTime(next) - 1).roster[0]!.fatigue).toBe(70)
    const done = finishBaths(next, now + soakTime(next))
    expect(done.roster[0]!.fatigue).toBe(70 - springRules.soakAmount[0]!)
    expect(done.baths).toEqual([])
    expect(next.gold).toBe(500 - springRules.soakCost.gold)
    expect(next.materials.herb).toBe(50 - springRules.soakCost.herb)
    expect(soaksLeft(next, now)).toBe(springRules.soaksPerDay[0]! - 1)
  })

  it('clears all fatigue at once with a dear rush bath, without a seat or a soak (2026-12-11)', () => {
    const state = town(1, [hero('a', { fatigue: 90, condition: 'fatigued' })], { gold: 2000, materials: { ...freshState(3, now).materials, herb: 100 }, soaks: { day: localDateKey(now), used: springRules.soaksPerDay[0]! } })
    const next = reduce(state, { type: 'rushSoak', id: 'a' })
    expect(next.notice).toBeNull()
    expect(next.roster[0]!.fatigue).toBe(0)
    expect(next.roster[0]!.condition).toBe('healthy')
    expect(next.baths ?? []).toEqual([])
    expect(next.gold).toBe(2000 - springRules.rushCost.gold)
    expect(next.materials.herb).toBe(100 - springRules.rushCost.herb)
    // Short of herbs, or with no spring, nothing happens.
    expect(reduce({ ...state, materials: { ...state.materials, herb: springRules.rushCost.herb - 1 } }, { type: 'rushSoak', id: 'a' }).notice).toBe('resources')
    expect(reduce({ ...state, buildings: { ...state.buildings, spring: 0 } }, { type: 'rushSoak', id: 'a' }).notice).toBe('noSpring')
  })

  it('stops at the day\'s soaks and refills the next day', () => {
    expect(soaksPerDay(town(1, []))).toBe(7)
    expect(soaksPerDay(town(4, []))).toBe(10)
    let state = town(1, [hero('a', { fatigue: 100 }), hero('b', { fatigue: 100 }), hero('c', { fatigue: 100 })], { soaks: { day: localDateKey(now), used: 5 } })
    for (const id of ['a', 'b']) state = reduce(state, { type: 'soak', id, now })
    expect(reduce(state, { type: 'soak', id: 'c', now }).notice).toBe('noSoaks')
    expect(reduce(state, { type: 'soak', id: 'c', now: now + 86_400_000 }).notice).toBeNull()
  })

  // Ten in the water at most, however many soaks an ad gave back (2026-12-10).
  it('lets no more than ten heroes in at once', () => {
    const ids = Array.from({ length: 11 }, (_, index) => `h${index}`)
    let state = town(4, ids.map((id) => hero(id, { fatigue: 100 })), { gold: 5000, materials: { ...freshState(3, now).materials, herb: 500 } })
    for (const id of ids.slice(0, 10)) {
      state = { ...reduce(state, { type: 'soak', id, now }), soaks: { day: localDateKey(now), used: 0 } }
      expect(state.notice).toBeNull()
    }
    expect(state.baths).toHaveLength(springRules.capacity)
    expect(reduce(state, { type: 'soak', id: 'h10', now }).notice).toBe('springFull')
    // One out, one in.
    state = finishBaths({ ...state, baths: state.baths!.map((bath, index) => (index === 0 ? { ...bath, finishAt: now } : bath)) }, now)
    expect(reduce(state, { type: 'soak', id: 'h10', now }).notice).toBeNull()
  })

  // An ad fills the day's soaks again once they are spent, three times a day (2026-12-10).
  it('refills the soaks for an ad, up to the daily cap', () => {
    let state = town(1, [hero('a', { fatigue: 100 })], { soaks: { day: localDateKey(now), used: 3 } })
    expect(reduce(state, { type: 'adReward', placement: 'spring', now }).notice).toBe('missing')
    for (let ad = 0; ad < adRules.spring.daily; ad += 1) {
      state = { ...state, soaks: { day: localDateKey(now), used: 7 } }
      expect(soaksLeft(state, now)).toBe(0)
      state = reduce(state, { type: 'adReward', placement: 'spring', now })
      expect(state.notice).toBeNull()
      expect(soaksLeft(state, now)).toBe(7)
    }
    state = { ...state, soaks: { day: localDateKey(now), used: 7 } }
    expect(reduce(state, { type: 'adReward', placement: 'spring', now }).notice).toBe('adLimit')
  })

  it('needs the spring, a hero at home, and the price', () => {
    expect(reduce(town(0, [hero('a', { fatigue: 50 })]), { type: 'soak', id: 'a', now }).notice).toBe('noSpring')
    expect(reduce(town(1, [hero('a', { fatigue: 0 })]), { type: 'soak', id: 'a', now }).notice).toBe('missing')
    const poor = town(1, [hero('a', { fatigue: 50 })], { gold: 0 })
    expect(reduce(poor, { type: 'soak', id: 'a', now }).notice).toBe('resources')
    const away = town(1, [hero('a', { fatigue: 50 })])
    const trip = { ...away, expeditions: [{ heroIds: ['a'] } as GameState['expeditions'][number]] }
    expect(reduce(trip, { type: 'soak', id: 'a', now }).notice).toBe('missing')
  })

  it('makes a hero kept tired after a wound well once rested out', () => {
    const state = town(4, [hero('a', { fatigue: 30, condition: 'fatigued' })])
    const soaking = reduce(state, { type: 'soak', id: 'a', now })
    expect(finishBaths(soaking, now + soakTime(soaking)).roster[0]!.condition).toBe('healthy')
  })

  it('keeps a soaking hero from another soak, training or a trip, and saves the bath', () => {
    const soaking = reduce(town(1, [hero('a', { fatigue: 90 })]), { type: 'soak', id: 'a', now })
    expect(reduce(soaking, { type: 'soak', id: 'a', now }).notice).toBe('missing')
    expect(reduce({ ...soaking, buildings: { ...soaking.buildings, training: 1 } }, { type: 'drill', heroId: 'a', now }).drills).toEqual([])
    expect(importSave(exportSave(soaking), now).baths).toEqual(soaking.baths)
  })

  it('soaks harder with a retired keeper', () => {
    const state = town(2, [hero('a', { fatigue: 50 })])
    const kept = { ...state, retirees: [{ hero: hero('old', { stats: { str: 1, agi: 1, vit: 35, int: 1, wil: 1, wis: 35 } }), building: 'spring' as const }] } as GameState
    expect(soakAmount(kept)).toBe(Math.round(springRules.soakAmount[1]! * 1.3))
  })

  it('rests heroes in the village faster', () => {
    const tired = (level: number) => {
      const state = town(level, [hero('a', { fatigue: 80 })], { lastTickAt: now })
      return reduce(state, { type: 'catchUp', now: now + 3_600_000 }).roster[0]!.fatigue
    }
    expect(tired(2)).toBeLessThan(tired(0))
  })

  it('shows its gains in the upgrade preview', () => {
    expect(upgradePreview('spring', 1).lines).toContainEqual({ key: 'soaks', from: 7, to: 8 })
  })
})

describe('hot spring in an old town', () => {
  it('finds free ground on a road without moving anything else', () => {
    const old = freshState(3, now)
    const { spring: _gone, ...buildings } = old.layout.buildings
    // The player put a road where the spring would usually stand.
    const usual = rectOf('spring', old.layout.buildings.spring)
    const roads = [...old.layout.roads, [usual.x + 1, usual.z + 1] as [number, number]]
    const layout = readLayout({ ...old.layout, buildings, roads })
    expect(layoutValid(layout)).toBe(true)
    for (const id of LAYOUT_BUILDINGS) if (id !== 'spring') expect(layout.buildings[id]).toEqual(old.layout.buildings[id])
    expect(layout.roads).toContainEqual([usual.x + 1, usual.z + 1])
    expect(buildingOnRoad(layout, 'spring')).toBe(true)
  })

  it('loads a save from before the spring with it unbuilt', () => {
    const old = freshState(3, now)
    const { spring: _level, ...levels } = old.buildings
    const { spring: _spot, ...spots } = old.layout.buildings
    const text = exportSave({ ...old, buildings: levels as GameState['buildings'], layout: { ...old.layout, buildings: spots as GameState['layout']['buildings'] } })
    const loaded = importSave(text, now)
    expect(loaded.buildings.spring).toBe(0)
    expect(layoutValid(loaded.layout)).toBe(true)
  })
})
