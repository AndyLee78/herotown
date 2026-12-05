import layoutFile from '../data/layout.json'
import type { BuildingId, GameState } from './game'

// The village on a grid (Docs/layout.md 3, stage L1). Every function building
// has a spot from the start, built or not; the player may later move and turn
// them. Moving is free. One cell is one world unit.

export type Rot = 0 | 1 | 2 | 3
export type Placement = { x: number; z: number; rot: Rot }
export type Layout = { buildings: Record<BuildingId, Placement> }
export type Rect = { x: number; z: number; w: number; d: number }
export type SpotProblem = 'outside' | 'reserved' | 'taken'

export const layoutRules = layoutFile
export const LAYOUT_BUILDINGS = Object.keys(layoutFile.footprints) as BuildingId[]

export function defaultLayout(): Layout {
  const buildings = {} as Record<BuildingId, Placement>
  for (const id of LAYOUT_BUILDINGS) {
    const start = layoutFile.start[id]
    buildings[id] = { x: start.x, z: start.z, rot: start.rot as Rot }
  }
  return { buildings }
}

// A building's size on the grid when turned: odd turns swap width and depth.
export function footprintOf(id: BuildingId, rot: Rot): { w: number; d: number } {
  const base = layoutFile.footprints[id]
  return rot % 2 === 0 ? { w: base.w, d: base.d } : { w: base.d, d: base.w }
}

export function rectOf(id: BuildingId, spot: Placement): Rect {
  return { x: spot.x, z: spot.z, ...footprintOf(id, spot.rot) }
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.z < b.z + b.d && b.z < a.z + a.d
}

function onLand(rect: Rect): boolean {
  const land = layoutFile.land
  return rect.x >= land.minX && rect.z >= land.minZ && rect.x + rect.w <= land.maxX && rect.z + rect.d <= land.maxZ
}

// Why a building cannot stand at a spot, or null if it can. Its own current
// spot does not count against it.
export function spotProblem(layout: Layout, id: BuildingId, spot: Placement): SpotProblem | null {
  const rect = rectOf(id, spot)
  if (!onLand(rect)) return 'outside'
  if (layoutFile.reserved.some((area) => overlaps(rect, area))) return 'reserved'
  for (const other of LAYOUT_BUILDINGS) {
    if (other !== id && overlaps(rect, rectOf(other, layout.buildings[other]))) return 'taken'
  }
  return null
}

export function layoutValid(layout: Layout): boolean {
  return LAYOUT_BUILDINGS.every((id) => spotProblem(layout, id, layout.buildings[id]) == null)
}

function readPlacement(raw: unknown): Placement | null {
  if (!raw || typeof raw !== 'object') return null
  const { x, z, rot } = raw as Record<string, unknown>
  if (!Number.isInteger(x) || !Number.isInteger(z) || !(rot === 0 || rot === 1 || rot === 2 || rot === 3)) return null
  return { x: x as number, z: z as number, rot }
}

// Reads a saved layout. A missing or broken spot takes its starting place;
// if that leaves the town overlapping, the whole town goes back to the start.
export function readLayout(raw: unknown): Layout {
  const saved = raw && typeof raw === 'object' ? (raw as Record<string, unknown>).buildings : null
  const fallback = defaultLayout()
  if (!saved || typeof saved !== 'object') return fallback
  const buildings = { ...fallback.buildings }
  for (const id of LAYOUT_BUILDINGS) {
    const spot = readPlacement((saved as Record<string, unknown>)[id])
    if (spot) buildings[id] = spot
  }
  const layout = { buildings }
  return layoutValid(layout) ? layout : fallback
}

// Moves (and turns) a building. Free; refused with 'badSpot' where it cannot stand.
export function moveBuilding(state: GameState, id: BuildingId, spot: Placement): GameState {
  if (!LAYOUT_BUILDINGS.includes(id) || readPlacement(spot) == null) {
    return { ...state, notice: 'badSpot' }
  }
  if (spotProblem(state.layout, id, spot) != null) {
    return { ...state, notice: 'badSpot' }
  }
  return { ...state, notice: null, layout: { buildings: { ...state.layout.buildings, [id]: { x: spot.x, z: spot.z, rot: spot.rot } } } }
}
