import { describe, expect, it } from 'vitest'
import { freshState, migrate, reduce, SAVE_VERSION, type GameState } from './game'
import { bodyOf, buildingOnRoad, canLayRoad, defaultLayout, footprintOf, layoutRules, layoutValid, LAYOUT_BUILDINGS, lodgeOnRoad, lodgeSpotProblem, porchOf, readLayout, roadless, spotProblem, thingAt, type Layout, type LodgeKind, type Rot } from './layout'
import { housing } from './houses'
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
    // The smith is 3x3 with a porch row in front: 3x4.
    expect(footprintOf('smith', 0)).toEqual({ w: 3, d: 4 })
    expect(footprintOf('smith', 1)).toEqual({ w: 4, d: 3 })
    expect(footprintOf('smith', 2)).toEqual({ w: 3, d: 4 })
  })

  it('keeps a porch on the door side (L4b)', () => {
    const at = { x: 0, z: 0 }
    expect(porchOf('smith', { ...at, rot: 0 })).toEqual({ x: 0, z: 3, w: 3, d: 1 })
    expect(bodyOf('smith', { ...at, rot: 0 })).toEqual({ x: 0, z: 0, w: 3, d: 3 })
    expect(porchOf('smith', { ...at, rot: 1 })).toEqual({ x: 0, z: 0, w: 1, d: 3 })
    expect(porchOf('smith', { ...at, rot: 2 })).toEqual({ x: 0, z: 0, w: 3, d: 1 })
    expect(porchOf('smith', { ...at, rot: 3 })).toEqual({ x: 3, z: 0, w: 1, d: 3 })
    expect(porchOf('fountain', { ...at, rot: 0 })).toBeNull()
    // In the starting town every road stops at a porch, never on one.
    const layout = defaultLayout()
    for (const id of LAYOUT_BUILDINGS) {
      const porch = porchOf(id, layout.buildings[id])
      if (porch) expect(layout.roads.filter(([x, z]) => x >= porch.x && x < porch.x + porch.w && z >= porch.z && z < porch.z + porch.d)).toEqual([])
    }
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
    expect(readLayout({ ...moved, roads: start.roads }).buildings.guild).toEqual({ x: 11, z: 6, rot: 1 })
    // A broken spot takes its starting place.
    expect(readLayout({ buildings: { ...start.buildings, guild: { x: 'a', z: 6, rot: 0 } } }).buildings.guild).toEqual(start.buildings.guild)
    // Overlapping buildings send the whole town back to the start.
    expect(readLayout({ buildings: { ...start.buildings, guild: start.buildings.smith }, roads: start.roads })).toEqual(start)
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

const fameFor = (level: number) => villageRules.levels.find((entry) => entry.level === level)!.fame

// The first free spot for a lodge whose door meets a road.
function lodgeSpot(layout: Layout, kind: LodgeKind): { x: number; z: number; rot: Rot } {
  for (let z = -15; z < 15; z += 1) {
    for (let x = -15; x < 15; x += 1) {
      const spot = { x, z, rot: 0 as Rot }
      if (lodgeSpotProblem(layout, kind, spot) == null && lodgeOnRoad(layout, { kind, ...spot })) return spot
    }
  }
  throw new Error('no spot')
}

describe('roads (L2)', () => {
  it('join every building to the gate in a new town', () => {
    const layout = defaultLayout()
    expect(LAYOUT_BUILDINGS.filter((id) => !buildingOnRoad(layout, id))).toEqual([])
    expect(roadless(freshState(3, now))).toEqual([])
  })

  it('cost gold for each new cell and cannot go under a building', () => {
    const state = { ...freshState(3, now), gold: 100 }
    const laid = reduce(state, { type: 'placeRoad', cells: [[12, 11], [12, 12], [12, 11]] })
    expect(laid.notice).toBeNull()
    expect(laid.gold).toBe(100 - 2 * layoutRules.roads.gold)
    expect(laid.layout.roads.length).toBe(state.layout.roads.length + 2)
    expect(reduce(state, { type: 'placeRoad', cells: [[0, 0]] }).notice).toBe('badSpot')
    expect(reduce(state, { type: 'placeRoad', cells: [[14, 0]] }).notice).toBe('badSpot')
    const taken = reduce(laid, { type: 'removeRoad', cells: [[12, 11]] })
    expect(taken.layout.roads.length).toBe(laid.layout.roads.length - 1)
    expect(taken.gold).toBe(laid.gold)
  })

  it('must reach a door before builders will work there', () => {
    const base = { ...freshState(3, now), gold: 9999, materials: { ...freshState(3, now).materials, wood: 999, stone: 999, iron: 999 } }
    const cut: GameState = { ...base, layout: { ...base.layout, roads: [] } }
    expect(reduce(cut, { type: 'build', id: 'hall', now }).notice).toBe('noRoad')
    expect(roadless(cut)).toContain('hall')
    expect(reduce(base, { type: 'build', id: 'hall', now }).construction?.id).toBe('hall')
  })

  it('are taken up where a building is moved onto them', () => {
    const state = freshState(3, now)
    const [x, z] = state.layout.roads.find(([rx, rz]) => spotProblem(state.layout, 'smith', { x: rx, z: rz, rot: 0 }) == null)!
    const moved = reduce(state, { type: 'moveBuilding', id: 'smith', x, z, rot: 0 })
    expect(moved.notice).toBeNull()
    expect(moved.layout.roads.some(([rx, rz]) => rx === x && rz === z)).toBe(false)
  })
})

describe('lodges (L2)', () => {
  const rich = (fame: number): GameState => {
    const base = freshState(3, now)
    return { ...base, fame, gold: 99999, materials: { ...base.materials, wood: 9999, stone: 9999, iron: 9999 } }
  }

  it('wait for the town to grow', () => {
    const state = rich(0)
    const spot = lodgeSpot(state.layout, 'cottage')
    expect(reduce(state, { type: 'buildLodge', kind: 'cottage', ...spot, now }).notice).toBe('locked')
  })

  it('go up on the work slot and add their beds when done', () => {
    const state = rich(fameFor(2))
    const before = housing(state).common.total
    const spot = lodgeSpot(state.layout, 'cottage')
    const started = reduce(state, { type: 'buildLodge', kind: 'cottage', ...spot, now })
    expect(started.notice).toBeNull()
    expect(started.construction?.lodge).toBe('lodge-1')
    expect(started.gold).toBe(state.gold - layoutRules.lodges.kinds.cottage.gold)
    expect(housing(started).common.total).toBe(before)
    const done = reduce(started, { type: 'catchUp', now: now + layoutRules.lodges.kinds.cottage.ms + 1000 })
    expect(done.construction).toBeNull()
    expect(done.layout.lodges[0]?.built).toBe(true)
    expect(done.buildings.house).toBe(state.buildings.house)
    expect(housing(done).common.total).toBe(before + layoutRules.lodges.kinds.cottage.beds)
    // Town 2 allows one lodge.
    const again = reduce(done, { type: 'buildLodge', kind: 'cottage', ...lodgeSpot(done.layout, 'cottage'), now: now + 2 * layoutRules.lodges.kinds.cottage.ms })
    expect(again.notice).toBe('lodgeCap')
  })

  it('need a free spot with a road at the door', () => {
    const state = rich(fameFor(2))
    expect(reduce(state, { type: 'buildLodge', kind: 'cottage', x: 0, z: 0, rot: 0, now }).notice).toBe('badSpot')
    expect(reduce(state, { type: 'buildLodge', kind: 'cottage', x: 12, z: 12, rot: 0, now }).notice).toBe('noRoad')
  })

  it('survive a save and load; a lodge left unbuilt with no work is cleared', () => {
    const state = rich(fameFor(2))
    const started = reduce(state, { type: 'buildLodge', kind: 'cottage', ...lodgeSpot(state.layout, 'cottage'), now })
    const loaded = migrate(JSON.parse(JSON.stringify(started)), now)
    expect(loaded.layout.lodges).toEqual(started.layout.lodges)
    const stray = migrate(JSON.parse(JSON.stringify({ ...started, construction: null })), now)
    expect(stray.layout.lodges).toEqual([])
  })

  it('give an old save without roads roads to every door', () => {
    const old = { ...freshState(3, now), version: 41 } as unknown as Record<string, unknown>
    old.layout = { buildings: defaultLayout().buildings }
    const state = migrate(old, now)
    expect(roadless({ ...state, buildings: Object.fromEntries(LAYOUT_BUILDINGS.map((id) => [id, 1])) as GameState['buildings'] })).toEqual([])
  })
})

describe('placement screen helpers (L3)', () => {
  it('find what stands on a cell, porch included', () => {
    const layout = defaultLayout()
    const smith = layout.buildings.smith
    expect(thingAt(layout, smith.x, smith.z)).toEqual({ kind: 'building', id: 'smith' })
    // The porch row in front of the smith is still the smith's.
    expect(thingAt(layout, smith.x, smith.z + 3)).toEqual({ kind: 'building', id: 'smith' })
    expect(thingAt(layout, 14, 14)).toBeNull()
  })

  it('allow road only on free land off the gate road', () => {
    const layout = defaultLayout()
    expect(canLayRoad(layout, 12, 12)).toBe(true)
    // The two outer cells are left for the town wall (2026-12-18).
    expect(canLayRoad(layout, 13, 12)).toBe(false)
    expect(canLayRoad(layout, 12, 13)).toBe(false)
    expect(canLayRoad(layout, -15, 0)).toBe(false)
    expect(canLayRoad(layout, -14, 0)).toBe(false)
    expect(canLayRoad(layout, 0, 0)).toBe(false)
    expect(canLayRoad(layout, -1, 12)).toBe(false)
    expect(canLayRoad(layout, 15, 0)).toBe(false)
  })
})

describe('cutting roads (L8)', () => {
  it('shows when a lodge over a road leaves built buildings cut off', () => {
    const base = freshState(3, now)
    const state: GameState = { ...base, gold: 9999, fame: 60, materials: { ...base.materials, wood: 999, stone: 999 } }
    // The north avenue (x -1..0) is the only road to the hall and the temple.
    const over = reduce(state, { type: 'buildLodge', kind: 'cottage', x: -1, z: -8, rot: 0, now })
    expect(over.notice).toBeNull()
    expect(roadless(state)).toEqual([])
    expect(roadless(over).length).toBeGreaterThan(0)
  })
})
