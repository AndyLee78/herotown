import { describe, expect, it } from 'vitest'
import { freshState, reduce, townLevelOf, type GameState } from './game'
import { decorProblem, expandStep, landRect, landStrip, layoutRules, readLayout, spotProblem, NO_LAND } from './layout'

// Clearing land (Docs/layout.md L6).

const now = 1_700_000_000_000

// A town that can pay for anything, at the given level.
function ready(level: number): GameState {
  const base = freshState(3, now)
  let fame = 0
  while (townLevelOf({ fame, promoted: 99 }).level < level) fame += 10
  return { ...base, fame, promoted: 99, gold: 999_999, materials: { ...base.materials, wood: 99_999, stone: 99_999 } }
}

describe('land (L6)', () => {
  it('starts as the old square and grows a strip at a time, never south', () => {
    expect(landRect()).toEqual(layoutRules.land)
    const size = layoutRules.expand.size
    expect(landRect({ west: 1, north: 2, east: 1 })).toEqual({ minX: layoutRules.land.minX - size, maxX: layoutRules.land.maxX + size, minZ: layoutRules.land.minZ - 2 * size, maxZ: layoutRules.land.maxZ })
    expect(landStrip(NO_LAND, 'west')).toEqual({ x: layoutRules.land.minX - size, z: layoutRules.land.minZ, w: size, d: layoutRules.land.maxZ - layoutRules.land.minZ })
    expect(landStrip({ west: 1, north: 0, east: 0 }, 'north')).toMatchObject({ x: layoutRules.land.minX - size, z: layoutRules.land.minZ - size, d: size })
  })

  it('costs more each time, needs the town level and stops at the cap', () => {
    const first = expandStep(NO_LAND)!
    const early = ready(first.town - 1)
    expect(reduce(early, { type: 'expandLand', side: 'west' }).notice).toBe('locked')
    const state = ready(10)
    const once = reduce(state, { type: 'expandLand', side: 'west' })
    expect(once.notice).toBeNull()
    expect(once.layout.land).toEqual({ west: 1, north: 0, east: 0, district: true })
    expect(once.gold).toBe(state.gold - first.gold)
    expect(once.materials.wood).toBe(state.materials.wood - first.wood)
    const second = expandStep(once.layout.land)!
    expect(second.gold).toBeGreaterThan(first.gold)
    let full = once
    for (let i = 0; i < layoutRules.expand.perSide; i += 1) full = reduce(full, { type: 'expandLand', side: 'west' })
    expect(full.layout.land.west).toBe(layoutRules.expand.perSide)
    expect(full.notice).toBe('landFull')
    expect(reduce({ ...ready(10), gold: 0 }, { type: 'expandLand', side: 'north' }).notice).toBe('resources')
    expect(reduce(state, { type: 'expandLand', side: 'south' as never }).notice).toBe('missing')
  })

  it('opens the new ground to buildings and decor', () => {
    const state = ready(10)
    const spot = { x: layoutRules.land.minX - 6, z: 0, rot: 0 as const }
    expect(spotProblem(state.layout, 'smith', spot)).toBe('outside')
    expect(decorProblem(state.layout, spot.x, spot.z)).toBe('outside')
    const grown = reduce(state, { type: 'expandLand', side: 'west' })
    expect(spotProblem(grown.layout, 'smith', spot)).toBeNull()
    expect(decorProblem(grown.layout, spot.x, spot.z)).toBeNull()
    expect(reduce(grown, { type: 'moveBuilding', id: 'smith', ...spot }).layout.buildings.smith).toEqual(spot)
  })

  it('is kept by a save, read within bounds, and keeps what stands on it', () => {
    const state = ready(10)
    const grown = reduce(reduce(state, { type: 'expandLand', side: 'east' }), { type: 'moveBuilding', id: 'smith', x: layoutRules.land.maxX + 2, z: 0, rot: 0 })
    const read = readLayout(JSON.parse(JSON.stringify(grown.layout)))
    expect(read.land).toEqual({ west: 0, north: 0, east: 1, district: true })
    expect(read.buildings.smith).toEqual(grown.layout.buildings.smith)
    expect(readLayout({ ...grown.layout, land: { west: 9, north: -1, east: 'x' } }).land).toEqual({ west: layoutRules.expand.perSide, north: 0, east: 0 })
    expect(readLayout({ buildings: state.layout.buildings }).land).toEqual(NO_LAND)
  })
})
