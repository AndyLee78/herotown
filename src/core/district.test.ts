import { describe, expect, it } from 'vitest'
import { freshState, migrate, reduce, SAVE_VERSION, type GameState } from './game'
import { createHero } from './hero'
import { settleDistrict } from './houses'
import { estateOnRoad, estateRect, estateSpotProblem, landRect, layoutRules, readLayout, roadless, thingAt } from './layout'
import type { Hero } from './types'
import { openAll } from './unlocks'
import { villageRules } from './data'

// The family district as land on the grid (Docs/layout.md L9).

const fameFor = (level: number) => villageRules.levels.find((entry) => entry.level === level)!.fame
const stats = { str: 12, agi: 12, vit: 12, int: 12, wil: 12, wis: 12 }
const person = (id: string, gender: 'male' | 'female', extra: Partial<Hero> = {}): Hero =>
  ({ ...createHero({ id, name: id, gender, classId: 'warrior', age: 25, potentials: stats, potential: 50 }), ...extra })
const couple = (a: string, b: string) => [person(a, 'male', { spouseId: b }), person(b, 'female', { spouseId: a })]

function village(fame: number, roster: Hero[]): GameState {
  const base = openAll(freshState(1, 0))
  return { ...base, fame, gold: 100_000, roster, materials: { wood: 99_999, stone: 99_999, iron: 99_999, bone: 99_999, herb: 99_999, crystal: 99_999 }, visitors: [] }
}

const found = (state: GameState, heroId: string) => reduce(state, { type: 'foundHouse', heroId, crest: { color: 0, pattern: 'lion' }, bloodline: 'steel', now: 0 })

describe('family district on the grid (L9)', () => {
  it('clears a free east strip when the district opens, not counted in the price', () => {
    const shut = settleDistrict(village(fameFor(3), []))
    expect(shut.layout.land.district).toBeUndefined()
    const open = reduce(village(fameFor(4), []), { type: 'seenAdults' })
    expect(open.layout.land.district).toBe(true)
    expect(landRect(open.layout.land).maxX).toBe(layoutRules.land.maxX + layoutRules.expand.size)
    // The first paid clearing still costs the first price.
    const paid = reduce(open, { type: 'expandLand', side: 'east' })
    expect(paid.gold).toBe(open.gold - layoutRules.expand.steps[0]!.gold)
    expect(landRect(paid.layout.land).maxX).toBe(layoutRules.land.maxX + 2 * layoutRules.expand.size)
  })

  it('stands a new estate on the district strip, joined to the road', () => {
    const state = found(village(fameFor(4), couple('arn', 'bea')), 'arn')
    expect(state.notice).toBeNull()
    const house = state.houses[0]!
    const estate = state.layout.estates.find((entry) => entry.houseId === house.id)!
    expect(estate).toBeDefined()
    expect(estateRect(estate).x).toBeGreaterThanOrEqual(layoutRules.land.maxX)
    expect(estateOnRoad(state.layout, estate)).toBe(true)
    expect(thingAt(state.layout, estate.x, estate.z)).toEqual({ kind: 'estate', id: house.id })
    expect(roadless(state)).toEqual([])
  })

  it('moves like a lodge and needs a road to build', () => {
    const state = found(village(fameFor(4), couple('arn', 'bea')), 'arn')
    const id = state.houses[0]!.id
    // The free spot furthest west: somewhere back in the old town.
    let spot = { x: 0, z: 0, rot: 0 as const }
    search: for (let x = layoutRules.land.minX; x < layoutRules.land.maxX; x += 1) {
      for (let z = layoutRules.land.minZ; z < layoutRules.land.maxZ; z += 1) {
        if (estateSpotProblem(state.layout, { x, z, rot: 0 }, id) == null) {
          spot = { x, z, rot: 0 }
          break search
        }
      }
    }
    const moved = reduce(state, { type: 'moveEstate', houseId: id, ...spot })
    expect(moved.notice).toBeNull()
    expect(moved.layout.estates[0]).toMatchObject(spot)
    expect(reduce(state, { type: 'moveEstate', houseId: id, x: 0, z: 0, rot: 0 }).notice).toBe('badSpot')
    if (!estateOnRoad(moved.layout, moved.layout.estates[0]!)) {
      expect(reduce(moved, { type: 'buildEstate', houseId: id, now: 0 }).notice).toBe('noRoad')
    }
    expect(reduce(state, { type: 'buildEstate', houseId: id, now: 0 }).estateWork).toMatchObject({ houseId: id })
  })

  it('gives every house of an older save its estate and keeps it in the save', () => {
    const two = found(found({ ...village(fameFor(10), [...couple('arn', 'bea'), ...couple('cal', 'dee')]), promoted: 99 }, 'arn'), 'cal')
    expect(two.layout.estates).toHaveLength(2)
    const [a, b] = two.layout.estates.map(estateRect)
    expect(a!.x + a!.w <= b!.x || b!.x + b!.w <= a!.x || a!.z + a!.d <= b!.z || b!.z + b!.d <= a!.z).toBe(true)
    // A save from before L9: no strip, no estates.
    const old = { ...two, layout: { ...two.layout, land: { west: 0, north: 0, east: 0 }, estates: [] } }
    const read = migrate(JSON.parse(JSON.stringify({ ...old, version: SAVE_VERSION })), 0)
    expect(read.layout.land.district).toBe(true)
    expect(read.layout.estates.map((estate) => estate.houseId).sort()).toEqual(two.houses.map((house) => house.id).sort())
    expect(readLayout(JSON.parse(JSON.stringify(two.layout))).estates).toEqual(two.layout.estates)
  })
})
