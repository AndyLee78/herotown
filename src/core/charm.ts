import type { BuildingId, GameState } from './game'
import { layoutRules, lodgeRect, rectOf, type Layout, type Rect } from './layout'

// Charm and neighbours (Docs/layout.md 3.4 and 3.6, stage L5). Nothing here
// is stored: every number comes straight from the layout, so it changes only
// when something is placed, moved or taken up.

export type NeighbourEffect = 'gearSell' | 'heal' | 'visitors' | 'drillXp'
export type NeighbourPair = { a: BuildingId; b: BuildingId; effect: NeighbourEffect; value: number }

type Source = { rect: Rect; value: number; reach: number }

const PAIRS = layoutRules.neighbours.pairs as NeighbourPair[]

// Whole cells between two spots on the grid, 0 when they touch or overlap.
export function gapBetween(a: Rect, b: Rect): number {
  const dx = Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w))
  const dz = Math.max(0, a.z - (b.z + b.d), b.z - (a.z + a.d))
  return Math.max(dx, dz)
}

function parkValue(fountainLevel: number): number {
  const park = layoutRules.charm.park
  return fountainLevel < 1 ? 0 : park.base + park.perLevel * fountainLevel
}

function sources(layout: Layout, fountainLevel: number): Source[] {
  const kinds = layoutRules.decor.kinds
  const list: Source[] = layout.decor.map((item) => ({ rect: { x: item.x, z: item.z, w: 1, d: 1 }, value: kinds[item.kind].charm, reach: layoutRules.decor.reach }))
  const value = parkValue(fountainLevel)
  if (value > 0) list.push({ rect: rectOf('fountain', layout.buildings.fountain), value, reach: layoutRules.charm.park.reach })
  return list
}

// The charm round a spot: every source that reaches any of its cells.
export function charmOf(layout: Layout, rect: Rect, fountainLevel: number): number {
  return sources(layout, fountainLevel).reduce((sum, source) => sum + (gapBetween(rect, source.rect) <= source.reach ? source.value : 0), 0)
}

// The town's whole charm: all decor plus the park.
export function townCharm(layout: Layout, fountainLevel: number): number {
  return sources(layout, fountainLevel).reduce((sum, source) => sum + source.value, 0)
}

// Where heroes sleep: the main house and the built lodges.
function restRects(layout: Layout): Rect[] {
  return [rectOf('house', layout.buildings.house), ...layout.lodges.filter((lodge) => lodge.built).map(lodgeRect)]
}

// The average charm round the beds.
export function restCharm(layout: Layout, fountainLevel: number): number {
  const rects = restRects(layout)
  return rects.reduce((sum, rect) => sum + charmOf(layout, rect, fountainLevel), 0) / rects.length
}

type CharmState = Pick<GameState, 'layout' | 'buildings'>

// Faster fatigue recovery from a charming place to sleep, 0..restMax.
export function charmRest(state: CharmState): number {
  if (state.buildings.house < 1) return 0
  const rules = layoutRules.charm
  return Math.min(rules.restMax, restCharm(state.layout, state.buildings.fountain) * rules.restPerCharm)
}

// A bigger festival in a well-kept town, 0..festivalMax: decor only, since
// every town has its park.
export function festivalCharm(state: CharmState): number {
  const rules = layoutRules.charm
  return Math.min(rules.festivalMax, townCharm(state.layout, 0) * rules.festivalPerCharm)
}

// The pairs that are near enough, whether or not both stand yet.
export function nearPairs(layout: Layout): NeighbourPair[] {
  const gap = layoutRules.neighbours.gap
  return PAIRS.filter((pair) => gapBetween(rectOf(pair.a, layout.buildings[pair.a]), rectOf(pair.b, layout.buildings[pair.b])) <= gap)
}

// The pairs working now: near each other and both built.
export function activePairs(state: CharmState): NeighbourPair[] {
  return nearPairs(state.layout).filter((pair) => state.buildings[pair.a] >= 1 && state.buildings[pair.b] >= 1)
}

export function neighbourBonus(state: CharmState, effect: NeighbourEffect): number {
  return activePairs(state).reduce((sum, pair) => sum + (pair.effect === effect ? pair.value : 0), 0)
}

export const NEIGHBOUR_PAIRS = PAIRS
