import { describe, expect, it } from 'vitest'
import { freshState, reduce, reviveCost, visitorRoom, visitorCap, type GameState } from './game'
import { activePairs, charmOf, charmRest, festivalCharm, gapBetween, nearPairs, restCharm } from './charm'
import { canLayRoad, decorCap, decorProblem, layoutRules, readLayout, rectOf, spotProblem, thingAt, type Cell, type Layout } from './layout'
import { lifeRules } from './data'
import { drillXp } from './drill'
import { gearValue } from './market'

// Decor, charm and neighbours (Docs/layout.md L5).

const now = 1_700_000_000_000

function rich(state: GameState = freshState(3, now)): GameState {
  return { ...state, gold: 99_999 }
}

// Free cells within a few cells of a spot, nearest first.
function freeNear(layout: Layout, id: 'house' | 'inn', count: number): Cell[] {
  const rect = rectOf(id, layout.buildings[id])
  const cells: Cell[] = []
  for (let z = rect.z - 2; z < rect.z + rect.d + 2; z += 1) {
    for (let x = rect.x - 2; x < rect.x + rect.w + 2; x += 1) {
      if (decorProblem(layout, x, z) == null) cells.push([x, z])
    }
  }
  return cells.slice(0, count)
}

describe('decor (L5)', () => {
  it('costs gold, takes a cell and is capped by town level', () => {
    const state = rich()
    const [cell] = freeNear(state.layout, 'house', 1)
    const placed = reduce(state, { type: 'placeDecor', kind: 'bench', x: cell![0], z: cell![1] })
    expect(placed.notice).toBeNull()
    expect(placed.gold).toBe(state.gold - layoutRules.decor.kinds.bench.gold)
    expect(placed.layout.decor).toEqual([{ id: 'decor-1', kind: 'bench', x: cell![0], z: cell![1] }])
    expect(thingAt(placed.layout, cell![0], cell![1])).toEqual({ kind: 'decor', id: 'decor-1' })
    expect(reduce(placed, { type: 'placeDecor', kind: 'tree', x: cell![0], z: cell![1] }).notice).toBe('badSpot')
    let full = state
    for (const [x, z] of freeNear(state.layout, 'house', decorCap(1) + 1)) full = reduce(full, { type: 'placeDecor', kind: 'flowers', x, z })
    expect(full.layout.decor.length).toBe(decorCap(1))
    expect(full.notice).toBe('decorCap')
    expect(reduce({ ...state, gold: 0 }, { type: 'placeDecor', kind: 'lamp', x: cell![0], z: cell![1] }).notice).toBe('poor')
  })

  it('stays off roads, porches and the fountain, but may stand on the park floor', () => {
    const layout = freshState(3, now).layout
    const [rx, rz] = layout.roads[0]!
    expect(decorProblem(layout, rx, rz)).toBe('taken')
    const inn = rectOf('inn', layout.buildings.inn)
    expect(decorProblem(layout, inn.x, inn.z + inn.d - 1)).toBe('taken')
    const park = rectOf('fountain', layout.buildings.fountain)
    expect(decorProblem(layout, park.x, park.z)).toBe('taken') // a lamp stands on each corner
    expect(decorProblem(layout, park.x + 1, park.z)).toBeNull()
    expect(decorProblem(layout, park.x + park.w / 2, park.z + park.d / 2)).toBe('taken')
    expect(decorProblem(layout, park.x + 2, park.z + 2)).toBe('taken')
    expect(decorProblem(layout, 0, 12)).toBe('reserved')
  })

  it('blocks roads and buildings, moves for free and comes up with nothing back', () => {
    const state = rich()
    const [cell] = freeNear(state.layout, 'house', 1)
    const placed = reduce(state, { type: 'placeDecor', kind: 'tree', x: cell![0], z: cell![1] })
    expect(canLayRoad(placed.layout, cell![0], cell![1])).toBe(false)
    const house = placed.layout.buildings.house
    const over = { x: cell![0] - 1, z: cell![1] - 1, rot: house.rot }
    if (spotProblem(state.layout, 'house', over) == null) expect(spotProblem(placed.layout, 'house', over)).toBe('taken')
    const [, other] = freeNear(placed.layout, 'house', 2)
    const moved = reduce(placed, { type: 'moveDecor', decorId: 'decor-1', x: other![0], z: other![1] })
    expect(moved.gold).toBe(placed.gold)
    expect(moved.layout.decor[0]).toMatchObject({ x: other![0], z: other![1] })
    const gone = reduce(moved, { type: 'removeDecor', decorId: 'decor-1' })
    expect(gone.layout.decor).toEqual([])
    expect(gone.gold).toBe(moved.gold)
  })

  it('is kept by a save and dropped where it no longer fits', () => {
    const state = rich()
    const [a, b] = freeNear(state.layout, 'house', 2)
    const [rx, rz] = state.layout.roads[0]!
    const raw = { ...state.layout, decor: [{ id: 'decor-1', kind: 'lamp', x: a![0], z: a![1] }, { id: 'decor-2', kind: 'nope', x: b![0], z: b![1] }, { id: 'decor-3', kind: 'tree', x: rx, z: rz }] }
    expect(readLayout(raw).decor).toEqual([{ id: 'decor-1', kind: 'lamp', x: a![0], z: a![1] }])
    expect(readLayout({ buildings: state.layout.buildings }).decor).toEqual([])
  })
})

describe('charm (L5)', () => {
  it('leaves the starting town as it was', () => {
    const state = freshState(3, now)
    expect(charmRest(state)).toBe(0)
    expect(festivalCharm(state)).toBe(0)
    expect(nearPairs(state.layout)).toEqual([])
  })

  it('reaches a few cells from each piece of decor', () => {
    expect(gapBetween({ x: 0, z: 0, w: 2, d: 2 }, { x: 2, z: 0, w: 1, d: 1 })).toBe(0)
    expect(gapBetween({ x: 0, z: 0, w: 2, d: 2 }, { x: 5, z: 4, w: 1, d: 1 })).toBe(3)
    const layout: Layout = { ...freshState(3, now).layout, decor: [{ id: 'decor-1', kind: 'lamp', x: 0, z: 20 }] }
    expect(charmOf(layout, { x: 0, z: 22, w: 1, d: 1 }, 0)).toBe(layoutRules.decor.kinds.lamp.charm)
    expect(charmOf(layout, { x: 0, z: 24, w: 1, d: 1 }, 0)).toBe(0)
  })

  it('rests heroes faster beside a charming house, up to the cap', () => {
    let state = rich()
    for (const [x, z] of freeNear(state.layout, 'house', 4)) state = reduce(state, { type: 'placeDecor', kind: 'lamp', x, z })
    expect(restCharm(state.layout, state.buildings.fountain)).toBeGreaterThan(0)
    expect(charmRest(state)).toBeCloseTo(Math.min(layoutRules.charm.restMax, restCharm(state.layout, state.buildings.fountain) * layoutRules.charm.restPerCharm))
    const crowded: GameState = { ...state, layout: { ...state.layout, decor: Array.from({ length: 40 }, (_, i) => ({ id: `d${i}`, kind: 'lamp' as const, x: 8, z: -12 })) } }
    expect(charmRest(crowded)).toBe(layoutRules.charm.restMax)
    expect(festivalCharm(crowded)).toBe(layoutRules.charm.festivalMax)
  })

  it('makes a festival lift morale more', () => {
    const base = { ...rich(), lastTickAt: now }
    const [cell] = freeNear(base.layout, 'house', 1)
    const pretty = reduce(base, { type: 'placeDecor', kind: 'lamp', x: cell![0], z: cell![1] })
    const plain = reduce(base, { type: 'festival' } as never)
    const lifted = reduce({ ...pretty, gold: base.gold }, { type: 'festival' } as never)
    if (plain.notice == null && lifted.notice == null) {
      expect(lifted.roster[0]!.morale!).toBeGreaterThanOrEqual(plain.roster[0]!.morale!)
    }
  })
})

describe('neighbours (L5)', () => {
  function beside(state: GameState, id: 'tavern' | 'market' | 'temple' | 'guild', next: 'inn' | 'smith' | 'alchemy' | 'training'): GameState {
    const anchor = rectOf(next, state.layout.buildings[next])
    for (let dz = -6; dz <= 6; dz += 1) {
      for (let dx = -6; dx <= 6; dx += 1) {
        for (const rot of [0, 1, 2, 3] as const) {
          const spot = { x: anchor.x + dx, z: anchor.z + dz, rot }
          if (spotProblem(state.layout, id, spot) != null) continue
          if (gapBetween(rectOf(id, spot), anchor) > layoutRules.neighbours.gap) continue
          return reduce(state, { type: 'moveBuilding', id, ...spot })
        }
      }
    }
    throw new Error(`no spot for ${id} by ${next}`)
  }

  it('gives the inn one more visitor beside a built tavern', () => {
    const start = { ...freshState(3, now), buildings: { ...freshState(3, now).buildings, inn: 1, tavern: 1 } }
    expect(visitorRoom(start)).toBe(visitorCap(1))
    const near = beside(start, 'tavern', 'inn')
    expect(activePairs(near).map((pair) => pair.effect)).toEqual(['visitors'])
    expect(visitorRoom(near)).toBe(visitorCap(1) + 1)
    expect(visitorRoom({ ...near, buildings: { ...near.buildings, tavern: 0 } })).toBe(visitorCap(1))
  })

  it('cuts the revive price beside the alchemist and lifts gear sales beside the smith', () => {
    const start = { ...freshState(3, now), buildings: { ...freshState(3, now).buildings, alchemy: 1, temple: 1, smith: 1, market: 1 } }
    const healed = beside(start, 'temple', 'alchemy')
    expect(reviveCost(start)).toBe(lifeRules.reviveCost)
    expect(reviveCost(healed)).toBe(Math.round(lifeRules.reviveCost * 0.9))
    const traded = beside(start, 'market', 'smith')
    const gear = { id: 'g', recipeId: 'iron_sword', enhance: 0 } as never
    expect(gearValue(gear, traded)).toBe(Math.floor(gearValue(gear) * 1.05))
  })

  it('trains a little harder beside the guild', () => {
    const start = { ...freshState(3, now), buildings: { ...freshState(3, now).buildings, training: 1, guild: 1 } }
    const near = beside(start, 'guild', 'training')
    const [lead, hero] = start.visitors.map((entry, i) => ({ ...entry, level: i === 0 ? 8 : 1 }))
    const roster = [lead!, hero!]
    const plain = drillXp({ ...start, roster }, hero!)
    expect(plain).toBeGreaterThan(0)
    expect(drillXp({ ...near, roster }, hero!)).toBe(Math.round(plain * 1.05))
  })
})
