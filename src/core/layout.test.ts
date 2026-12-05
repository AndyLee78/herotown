import { describe, expect, it } from 'vitest'
import { freshState, migrate, reduce, SAVE_VERSION } from './game'
import { defaultLayout, footprintOf, layoutValid, LAYOUT_BUILDINGS, readLayout, spotProblem } from './layout'
import { villageRules } from './data'

// The village on a grid (Docs/layout.md L1).

const now = 1_700_000_000_000

describe('village grid', () => {
  it('starts every building on its old spot, with nothing overlapping', () => {
    const layout = defaultLayout()
    expect(layoutValid(layout)).toBe(true)
    // Every building in the game has a spot.
    expect([...LAYOUT_BUILDINGS].sort()).toEqual(villageRules.buildings.map((building) => building.id).sort())
    // The park is 8x8 around the old plaza.
    expect(footprintOf('fountain', 0)).toEqual({ w: 8, d: 8 })
  })

  it('swaps width and depth on a quarter turn', () => {
    expect(footprintOf('hall', 1)).toEqual({ w: 4, d: 5 })
    expect(footprintOf('hall', 2)).toEqual({ w: 5, d: 4 })
  })

  it('says why a spot is refused', () => {
    const layout = defaultLayout()
    expect(spotProblem(layout, 'smith', { x: 14, z: 0, rot: 0 })).toBe('outside')
    expect(spotProblem(layout, 'smith', { x: -1, z: 10, rot: 0 })).toBe('reserved')
    expect(spotProblem(layout, 'smith', { x: 0, z: 0, rot: 0 })).toBe('taken')
    // Its own spot, turned in place, does not count against it.
    expect(spotProblem(layout, 'smith', { x: 4, z: 8, rot: 2 })).toBeNull()
  })

  it('moves and turns a building for free, and refuses a bad spot', () => {
    const state = freshState(3, now)
    const moved = reduce(state, { type: 'moveBuilding', id: 'smith', x: 9, z: 8, rot: 1 })
    expect(moved.notice).toBeNull()
    expect(moved.layout.buildings.smith).toEqual({ x: 9, z: 8, rot: 1 })
    expect(moved.gold).toBe(state.gold)
    const refused = reduce(state, { type: 'moveBuilding', id: 'smith', x: 0, z: 0, rot: 0 })
    expect(refused.notice).toBe('badSpot')
    expect(refused.layout).toEqual(state.layout)
    const odd = reduce(state, { type: 'moveBuilding', id: 'smith', x: 9.5, z: 8, rot: 0 })
    expect(odd.notice).toBe('badSpot')
  })

  it('reads a saved layout and falls back on broken spots', () => {
    const start = defaultLayout()
    const moved = { buildings: { ...start.buildings, guild: { x: 11, z: 6, rot: 1 } } }
    expect(readLayout(moved).buildings.guild).toEqual({ x: 11, z: 6, rot: 1 })
    // A broken spot takes its starting place.
    expect(readLayout({ buildings: { ...start.buildings, guild: { x: 'a', z: 6, rot: 0 } } }).buildings.guild).toEqual(start.buildings.guild)
    // Overlapping buildings send the whole town back to the start.
    expect(readLayout({ buildings: { ...start.buildings, guild: start.buildings.smith } })).toEqual(start)
    expect(readLayout(undefined)).toEqual(start)
  })
})

describe('older saves (save 41)', () => {
  it('put the town where it always stood', () => {
    const old = { ...freshState(3, now), version: 40 } as unknown as Record<string, unknown>
    delete old.layout
    const state = migrate(old, now)
    expect(state.version).toBe(SAVE_VERSION)
    expect(state.layout).toEqual(defaultLayout())
  })

  it('keep a moved building through a save and load', () => {
    const moved = reduce(freshState(3, now), { type: 'moveBuilding', id: 'smith', x: 9, z: 8, rot: 1 })
    const loaded = migrate(JSON.parse(JSON.stringify(moved)), now)
    expect(loaded.layout.buildings.smith).toEqual({ x: 9, z: 8, rot: 1 })
  })
})
