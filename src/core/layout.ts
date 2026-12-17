import layoutFile from '../data/layout.json'
import type { BuildingId, GameState } from './game'

// The village on a grid (Docs/layout.md 3, stages L1-L2). Every function
// building has a spot from the start, built or not; the player may later move
// and turn them for free. Roads join doors to the gate; lodges beside the main
// house add beds. One cell is one world unit.

export type Rot = 0 | 1 | 2 | 3
export type Placement = { x: number; z: number; rot: Rot }
export type LodgeKind = keyof typeof layoutFile.lodges.kinds
export type Lodge = Placement & { id: string; kind: LodgeKind; built: boolean }
export type Cell = [number, number]
export type DecorKind = keyof typeof layoutFile.decor.kinds
export type Decor = { id: string; kind: DecorKind; x: number; z: number }
// How many strips of land have been cleared on each side (Docs/layout.md L6).
export type LandSide = 'west' | 'north' | 'east'
// 'district': the free east strip given when the family district opens (L9).
export type Land = Record<LandSide, number> & { district?: true }
// A house's estate on the grid, keyed by the house (Docs/layout.md L9).
export type Estate = Placement & { houseId: string }
export type Layout = { buildings: Record<BuildingId, Placement>; roads: Cell[]; lodges: Lodge[]; decor: Decor[]; land: Land; estates: Estate[] }
export type Rect = { x: number; z: number; w: number; d: number }
export type SpotProblem = 'outside' | 'reserved' | 'taken'

export const layoutRules = layoutFile
export const LAYOUT_BUILDINGS = Object.keys(layoutFile.footprints) as BuildingId[]
export const LODGE_KINDS = Object.keys(layoutFile.lodges.kinds) as LodgeKind[]
export const DECOR_KINDS = Object.keys(layoutFile.decor.kinds) as DecorKind[]
// The park is open ground: people walk across it like a road (Docs/layout.md 3.3).
const PARK: BuildingId = 'fountain'

const key = (x: number, z: number) => `${x},${z}`

// Every building but the park has a porch: one row on its door side, part of
// its spot. Only the doorstep in the middle of it is paved; the road must
// reach the cell just past the doorstep (Docs/layout.md L4b). The rest of
// the porch is grass and shrubs.
const PORCH = layoutFile.porch

function turned(w: number, d: number, rot: Rot): { w: number; d: number } {
  return rot % 2 === 0 ? { w, d } : { w: d, d: w }
}

// A building's size on the grid with its porch, when turned: odd turns swap width and depth.
export function footprintOf(id: BuildingId, rot: Rot): { w: number; d: number } {
  const base = layoutFile.footprints[id]
  return turned(base.w, base.d + (id === PARK ? 0 : PORCH), rot)
}

export function lodgeFootprint(kind: LodgeKind, rot: Rot): { w: number; d: number } {
  const base = layoutFile.lodges.kinds[kind]
  return turned(base.w, base.d + PORCH, rot)
}

// Splits a spot into the house itself and the porch on its door side
// (south at rot 0, then west, north, east).
export function splitPorch(rect: Rect, rot: Rot): { body: Rect; porch: Rect } {
  const { x, z, w, d } = rect
  if (rot === 0) return { body: { x, z, w, d: d - PORCH }, porch: { x, z: z + d - PORCH, w, d: PORCH } }
  if (rot === 1) return { body: { x: x + PORCH, z, w: w - PORCH, d }, porch: { x, z, w: PORCH, d } }
  if (rot === 2) return { body: { x, z: z + PORCH, w, d: d - PORCH }, porch: { x, z, w, d: PORCH } }
  return { body: { x, z, w: w - PORCH, d }, porch: { x: x + w - PORCH, z, w: PORCH, d } }
}

// The house part of a building's spot (the whole spot for the park).
export function bodyOf(id: BuildingId, spot: Placement): Rect {
  const rect = rectOf(id, spot)
  return id === PARK ? rect : splitPorch(rect, spot.rot).body
}

export function porchOf(id: BuildingId, spot: Placement): Rect | null {
  return id === PARK ? null : splitPorch(rectOf(id, spot), spot.rot).porch
}

// The doorstep: the middle cell of the porch row, or the middle two when the
// building is an even number of cells wide (the door then sits between them).
export function doorstepOf(rect: Rect, rot: Rot): Cell[] {
  const porch = splitPorch(rect, rot).porch
  const across = rot % 2 === 0 ? porch.w : porch.d
  const middle = across % 2 === 1 ? [(across - 1) / 2] : [across / 2 - 1, across / 2]
  return middle.map((i): Cell => (rot % 2 === 0 ? [porch.x + i, porch.z] : [porch.x, porch.z + i]))
}

export function rectOf(id: BuildingId, spot: Placement): Rect {
  return { x: spot.x, z: spot.z, ...footprintOf(id, spot.rot) }
}

export function lodgeRect(lodge: Pick<Lodge, 'kind' | 'x' | 'z' | 'rot'>): Rect {
  return { x: lodge.x, z: lodge.z, ...lodgeFootprint(lodge.kind, lodge.rot) }
}

export function estateFootprint(rot: Rot): { w: number; d: number } {
  return turned(layoutFile.estate.w, layoutFile.estate.d + PORCH, rot)
}

export function estateRect(estate: Placement): Rect {
  return { x: estate.x, z: estate.z, ...estateFootprint(estate.rot) }
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.z < b.z + b.d && b.z < a.z + a.d
}

function inside(rect: Rect, x: number, z: number): boolean {
  return x >= rect.x && x < rect.x + rect.w && z >= rect.z && z < rect.z + rect.d
}

export const LAND_SIDES: LandSide[] = ['west', 'north', 'east']
export const NO_LAND: Land = { west: 0, north: 0, east: 0 }

// The town's ground: the starting square and every strip cleared since.
// The south side keeps the gate and never grows.
export function landRect(cleared: Land = NO_LAND): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const base = layoutFile.land
  const size = layoutFile.expand.size
  const east = cleared.east + (cleared.district ? 1 : 0)
  return { minX: base.minX - cleared.west * size, maxX: base.maxX + east * size, minZ: base.minZ - cleared.north * size, maxZ: base.maxZ }
}

// The strip a side would clear next.
export function landStrip(cleared: Land, side: LandSide): Rect {
  const land = landRect(cleared)
  const size = layoutFile.expand.size
  if (side === 'west') return { x: land.minX - size, z: land.minZ, w: size, d: land.maxZ - land.minZ }
  if (side === 'east') return { x: land.maxX, z: land.minZ, w: size, d: land.maxZ - land.minZ }
  return { x: land.minX, z: land.minZ - size, w: land.maxX - land.minX, d: size }
}

export function landCount(cleared: Land): number {
  return cleared.west + cleared.north + cleared.east
}

function onLand(layout: { land?: Land }, rect: Rect): boolean {
  const land = landRect(layout.land)
  return rect.x >= land.minX && rect.z >= land.minZ && rect.x + rect.w <= land.maxX && rect.z + rect.d <= land.maxZ
}

type Ground = Pick<Layout, 'buildings' | 'lodges'> & Partial<Pick<Layout, 'decor' | 'land' | 'estates'>>

// The town wall runs one cell in from the land's edge, so no road goes on the
// outer two cells: a road there had the wall down its middle (2026-12-18).
const ROAD_EDGE = 2
function onRoadEdge(layout: { land?: Land }, x: number, z: number): boolean {
  const land = landRect(layout.land)
  return x < land.minX + ROAD_EDGE || x >= land.maxX - ROAD_EDGE || z < land.minZ + ROAD_EDGE || z >= land.maxZ - ROAD_EDGE
}
function roadProblem(layout: Ground, x: number, z: number): SpotProblem | null {
  return rectProblem(layout, '', { x, z, w: 1, d: 1 }) ?? (onRoadEdge(layout, x, z) ? 'outside' : null)
}

// Everything that takes ground, keyed so a thing can skip itself.
function solids(layout: Ground): { key: string; rect: Rect }[] {
  return [
    ...LAYOUT_BUILDINGS.map((id) => ({ key: `b:${id}`, rect: rectOf(id, layout.buildings[id]) })),
    ...layout.lodges.map((lodge) => ({ key: `l:${lodge.id}`, rect: lodgeRect(lodge) })),
    ...(layout.estates ?? []).map((estate) => ({ key: `e:${estate.houseId}`, rect: estateRect(estate) })),
  ]
}

function rectProblem(layout: Ground, self: string, rect: Rect): SpotProblem | null {
  if (!onLand(layout, rect)) return 'outside'
  if (layoutFile.reserved.some((area) => overlaps(rect, area))) return 'reserved'
  if (solids(layout).some((other) => other.key !== self && overlaps(rect, other.rect))) return 'taken'
  // Decor stands in the way too, except on the park floor (L5); the park
  // itself may go over decor only where its floor is open (L10).
  const decor = layout.decor ?? []
  if (self === `b:${PARK}`) {
    if (decor.some((item) => parkKept(rect, item.x, item.z))) return 'taken'
  } else if (decor.some((item) => `d:${item.id}` !== self && inside(rect, item.x, item.z))) return 'taken'
  return null
}

// Why a building cannot stand at a spot, or null if it can. Its own current
// spot does not count against it. Roads under it are simply taken up.
export function spotProblem(layout: Layout, id: BuildingId, spot: Placement): SpotProblem | null {
  return rectProblem(layout, `b:${id}`, rectOf(id, spot))
}

export function lodgeSpotProblem(layout: Layout, kind: LodgeKind, spot: Placement, lodgeId = ''): SpotProblem | null {
  return rectProblem(layout, `l:${lodgeId}`, lodgeRect({ kind, ...spot }))
}

export function estateSpotProblem(layout: Layout, spot: Placement, houseId = ''): SpotProblem | null {
  return rectProblem(layout, `e:${houseId}`, estateRect(spot))
}

export function layoutValid(layout: Layout): boolean {
  return (
    LAYOUT_BUILDINGS.every((id) => spotProblem(layout, id, layout.buildings[id]) == null) &&
    layout.lodges.every((lodge) => lodgeSpotProblem(layout, lodge.kind, lodge, lodge.id) == null) &&
    layout.estates.every((estate) => estateSpotProblem(layout, estate, estate.houseId) == null)
  )
}

// The cells a road must reach: just past the doorstep, on the door side
// (south at rot 0, then west, north and east). The park opens on every side.
function doorCells(rect: Rect, rot: Rot | 'all'): Cell[] {
  if (rot === 'all') return edgeCells(rect, 'all')
  const [dx, dz] = ([[0, 1], [-1, 0], [0, -1], [1, 0]] as const)[rot]
  return doorstepOf(rect, rot).map(([x, z]): Cell => [x + dx, z + dz])
}

function edgeCells(rect: Rect, rot: Rot | 'all'): Cell[] {
  const south: Cell[] = Array.from({ length: rect.w }, (_, i) => [rect.x + i, rect.z + rect.d])
  const north: Cell[] = Array.from({ length: rect.w }, (_, i) => [rect.x + i, rect.z - 1])
  const west: Cell[] = Array.from({ length: rect.d }, (_, i) => [rect.x - 1, rect.z + i])
  const east: Cell[] = Array.from({ length: rect.d }, (_, i) => [rect.x + rect.w, rect.z + i])
  if (rot === 'all') return [...south, ...west, ...north, ...east]
  return [south, west, north, east][rot]!
}

function buildingDoors(layout: Layout, id: BuildingId): Cell[] {
  const spot = layout.buildings[id]
  return doorCells(rectOf(id, spot), id === PARK ? 'all' : spot.rot)
}

function gateCells(): Cell[] {
  return layoutFile.reserved.flatMap((area) => Array.from({ length: area.w * area.d }, (_, i): Cell => [area.x + (i % area.w), area.z + Math.floor(i / area.w)]))
}

// Every road cell joined to the gate, walking over roads, the gate road and the park floor.
export function reachable(layout: Layout): Set<string> {
  const park = rectOf(PARK, layout.buildings[PARK])
  const walk = new Set<string>([...layout.roads.map(([x, z]) => key(x, z)), ...gateCells().map(([x, z]) => key(x, z))])
  for (let x = park.x; x < park.x + park.w; x += 1) for (let z = park.z; z < park.z + park.d; z += 1) walk.add(key(x, z))
  const seen = new Set<string>()
  const queue: Cell[] = gateCells()
  for (const [x, z] of queue) seen.add(key(x, z))
  while (queue.length) {
    const [x, z] = queue.shift()!
    for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]] as Cell[]) {
      const k = key(nx, nz)
      if (walk.has(k) && !seen.has(k)) {
        seen.add(k)
        queue.push([nx, nz])
      }
    }
  }
  return seen
}

export function buildingOnRoad(layout: Layout, id: BuildingId, joined = reachable(layout)): boolean {
  return buildingDoors(layout, id).some(([x, z]) => joined.has(key(x, z)))
}

export function lodgeOnRoad(layout: Layout, lodge: Pick<Lodge, 'kind' | 'x' | 'z' | 'rot'>, joined = reachable(layout)): boolean {
  return doorCells(lodgeRect(lodge), lodge.rot).some(([x, z]) => joined.has(key(x, z)))
}

export function estateOnRoad(layout: Layout, estate: Placement, joined = reachable(layout)): boolean {
  return doorCells(estateRect(estate), estate.rot).some(([x, z]) => joined.has(key(x, z)))
}

// Buildings standing (level 1 or more) whose door no road reaches.
export function roadless(state: Pick<GameState, 'layout' | 'buildings'>): BuildingId[] {
  const joined = reachable(state.layout)
  return LAYOUT_BUILDINGS.filter((id) => (state.buildings[id] ?? 0) > 0 && !buildingOnRoad(state.layout, id, joined))
}

// Lays a road from a door to the nearest road joined to the gate, over free ground.
function joinToRoad(layout: Layout, doors: Cell[]): Layout {
  const joined = reachable(layout)
  if (doors.some(([x, z]) => joined.has(key(x, z)))) return layout
  const things = solids(layout)
  const blocked = (x: number, z: number) => !onLand(layout, { x, z, w: 1, d: 1 }) || onRoadEdge(layout, x, z) || things.some((thing) => inside(thing.rect, x, z)) || layout.decor.some((item) => item.x === x && item.z === z)
  const from = new Map<string, string | null>()
  const queue: Cell[] = []
  for (const [x, z] of doors) {
    if (!blocked(x, z) && !from.has(key(x, z))) {
      from.set(key(x, z), null)
      queue.push([x, z])
    }
  }
  while (queue.length) {
    const [x, z] = queue.shift()!
    for (const [nx, nz] of [[x, z + 1], [x + 1, z], [x - 1, z], [x, z - 1]] as Cell[]) {
      const k = key(nx, nz)
      if (from.has(k)) continue
      if (joined.has(k)) {
        // Walk back from the cell next to the joined road.
        const path: Cell[] = []
        let at: string | null = key(x, z)
        while (at) {
          const [px, pz] = at.split(',').map(Number) as Cell
          path.push([px, pz])
          at = from.get(at) ?? null
        }
        return { ...layout, roads: [...layout.roads, ...path.filter(([px, pz]) => !layout.roads.some(([rx, rz]) => rx === px && rz === pz))] }
      }
      if (blocked(nx, nz)) continue
      from.set(k, key(x, z))
      queue.push([nx, nz])
    }
  }
  return layout
}

// Roads that join every building to the gate: the hand-drawn streets, then
// a path for the park and each building they miss. Used for new towns and for saves from before roads.
export function defaultRoads(layout: Omit<Layout, 'roads'>): Cell[] {
  // The hand-drawn streets first, wherever the ground is free, then a path to any door they miss.
  const things = solids(layout)
  const streets = (layoutFile.startRoads as Cell[]).filter(([x, z]) => !things.some((thing) => inside(thing.rect, x, z)) && !onRoadEdge(layout, x, z))
  let next: Layout = { ...layout, roads: streets.map(([x, z]): Cell => [x, z]) }
  next = joinToRoad(next, buildingDoors(next, PARK))
  for (const id of LAYOUT_BUILDINGS) {
    if (id !== PARK) next = joinToRoad(next, buildingDoors(next, id))
  }
  for (const lodge of layout.lodges) next = joinToRoad(next, doorCells(lodgeRect(lodge), lodge.rot))
  for (const estate of layout.estates) next = joinToRoad(next, doorCells(estateRect(estate), estate.rot))
  return next.roads
}

// The starting town never changes, so its roads are worked out once.
let startLayout: Layout | null = null

export function defaultLayout(): Layout {
  if (!startLayout) {
    const buildings = {} as Record<BuildingId, Placement>
    for (const id of LAYOUT_BUILDINGS) {
      const start = layoutFile.start[id]
      buildings[id] = { x: start.x, z: start.z, rot: start.rot as Rot }
    }
    startLayout = { buildings, lodges: [], decor: [], land: { ...NO_LAND }, estates: [], roads: defaultRoads({ buildings, lodges: [], decor: [], land: { ...NO_LAND }, estates: [] }) }
  }
  return { buildings: { ...startLayout.buildings }, lodges: [], decor: [], land: { ...NO_LAND }, estates: [], roads: startLayout.roads.map(([x, z]): Cell => [x, z]) }
}

function readPlacement(raw: unknown): Placement | null {
  if (!raw || typeof raw !== 'object') return null
  const { x, z, rot } = raw as Record<string, unknown>
  if (!Number.isInteger(x) || !Number.isInteger(z) || !(rot === 0 || rot === 1 || rot === 2 || rot === 3)) return null
  return { x: x as number, z: z as number, rot }
}

function readLodge(raw: unknown): Lodge | null {
  const spot = readPlacement(raw)
  if (!spot) return null
  const { id, kind, built } = raw as Record<string, unknown>
  if (typeof id !== 'string' || typeof kind !== 'string' || !LODGE_KINDS.includes(kind as LodgeKind)) return null
  return { ...spot, id, kind: kind as LodgeKind, built: built === true }
}

// Reads a saved layout. A missing or broken spot takes its starting place;
// if that leaves the town overlapping, the buildings go back to the start.
// Roads off the land or under something are dropped; a save from before
// roads gets roads joining every door.
export function readLayout(raw: unknown): Layout {
  const record = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const fallback = defaultLayout()
  const saved = record.buildings && typeof record.buildings === 'object' ? (record.buildings as Record<string, unknown>) : {}
  const buildings = { ...fallback.buildings }
  for (const id of LAYOUT_BUILDINGS) {
    const spot = readPlacement(saved[id])
    if (spot) buildings[id] = spot
  }
  const seen = new Set<string>()
  const lodges = (Array.isArray(record.lodges) ? record.lodges : []).map(readLodge).filter((lodge): lodge is Lodge => lodge != null && !seen.has(lodge.id) && (seen.add(lodge.id), true))
  const land = readLand(record.land)
  let layout: Layout = { buildings, lodges, decor: [], land, estates: [], roads: [] }
  // A building added after the town was laid out (the hot spring, 2026-12-08)
  // finds free ground near its usual spot instead of upsetting the town.
  const added = Object.keys(saved).length > 0 ? LAYOUT_BUILDINGS.filter((id) => readPlacement(saved[id]) == null) : []
  for (const id of added) layout = fitAdded(layout, id, record)
  if (!layoutValid(layout)) {
    // Keep the lodges that still fit beside the starting town.
    const start: Layout = { buildings: fallback.buildings, lodges: [], decor: [], land, estates: [], roads: [] }
    for (const lodge of lodges) if (lodgeSpotProblem(start, lodge.kind, lodge, lodge.id) == null) start.lodges.push(lodge)
    layout = start
  }
  // Estates that no longer fit are dropped; the house gets a new spot (L9).
  for (const entry of Array.isArray(record.estates) ? record.estates : []) {
    const estate = readEstate(entry)
    if (!estate || layout.estates.some((other) => other.houseId === estate.houseId) || estateSpotProblem(layout, estate, estate.houseId) != null) continue
    layout = { ...layout, estates: [...layout.estates, estate] }
  }
  layout = { ...layout, roads: Array.isArray(record.roads) ? readRoads(layout, record.roads) : defaultRoads(layout) }
  for (const id of added) layout = joinToRoad(layout, buildingDoors(layout, id))
  // Decor that no longer has room is dropped (a save from before L5 has none).
  const decorSeen = new Set<string>()
  for (const entry of Array.isArray(record.decor) ? record.decor : []) {
    const item = readDecor(entry)
    if (!item || decorSeen.has(item.id) || decorProblem(layout, item.x, item.z, '', true) != null) continue
    decorSeen.add(item.id)
    layout = { ...layout, decor: [...layout.decor, item] }
  }
  return layout
}

// The nearest free spot to the building's usual one that keeps clear of the
// saved roads, decor and estates, so nothing the player laid is lost.
function fitAdded(layout: Layout, id: BuildingId, record: Record<string, unknown>): Layout {
  const cells = new Set<string>()
  for (const cell of Array.isArray(record.roads) ? record.roads : []) {
    if (Array.isArray(cell)) cells.add(key(cell[0] as number, cell[1] as number))
  }
  for (const entry of Array.isArray(record.decor) ? record.decor : []) {
    const item = readDecor(entry)
    if (item) cells.add(key(item.x, item.z))
  }
  const estates = (Array.isArray(record.estates) ? record.estates : []).map(readEstate).filter((estate): estate is Estate => estate != null)
  const home = layout.buildings[id]
  const land = landRect(layout.land)
  const spots: Placement[] = [home]
  for (let x = land.minX; x < land.maxX; x += 1) for (let z = land.minZ; z < land.maxZ; z += 1) for (const rot of [0, 1, 2, 3] as const) spots.push({ x, z, rot })
  const far = (spot: Placement) => Math.hypot(spot.x - home.x, spot.z - home.z)
  spots.sort((a, b) => far(a) - far(b))
  for (const spot of spots) {
    const rect = rectOf(id, spot)
    if (spotProblem(layout, id, spot) != null) continue
    if (estates.some((estate) => overlaps(rect, estateRect(estate)))) continue
    let clear = true
    for (let x = rect.x; x < rect.x + rect.w && clear; x += 1) for (let z = rect.z; z < rect.z + rect.d; z += 1) if (cells.has(key(x, z))) clear = false
    if (clear) return { ...layout, buildings: { ...layout.buildings, [id]: spot } }
  }
  return layout
}

function readEstate(raw: unknown): Estate | null {
  const spot = readPlacement(raw)
  const houseId = raw && typeof raw === 'object' ? (raw as Record<string, unknown>).houseId : null
  return spot && typeof houseId === 'string' ? { ...spot, houseId } : null
}

// Roads off the land, on the gate road, under something or under the wall are dropped.
function readRoads(layout: Layout, raw: unknown[]): Cell[] {
  const roads: Cell[] = []
  const laid = new Set<string>()
  for (const cell of raw) {
    if (!Array.isArray(cell) || !Number.isInteger(cell[0]) || !Number.isInteger(cell[1])) continue
    const [x, z] = cell as Cell
    if (laid.has(key(x, z)) || roadProblem(layout, x, z) != null) continue
    laid.add(key(x, z))
    roads.push([x, z])
  }
  return roads
}

// Cleared strips, each side 0..perSide (a save from before L6 has none).
function readLand(raw: unknown): Land {
  const record = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const land = { ...NO_LAND }
  for (const side of LAND_SIDES) {
    const value = record[side]
    land[side] = Number.isInteger(value) ? Math.max(0, Math.min(layoutFile.expand.perSide, value as number)) : 0
  }
  return record.district === true ? { ...land, district: true } : land
}

// What clearing the next strip costs: the price rises with every strip,
// whichever side it is on.
export function expandStep(cleared: Land): (typeof layoutFile.expand.steps)[number] | null {
  return layoutFile.expand.steps[landCount(cleared)] ?? null
}

function readDecor(raw: unknown): Decor | null {
  if (!raw || typeof raw !== 'object') return null
  const { id, kind, x, z } = raw as Record<string, unknown>
  if (typeof id !== 'string' || typeof kind !== 'string' || !DECOR_KINDS.includes(kind as DecorKind) || !Number.isInteger(x) || !Number.isInteger(z)) return null
  return { id, kind: kind as DecorKind, x: x as number, z: z as number }
}

// The park's middle, kept clear round the fountain: the 2x2 in the centre
// and a ring 'parkClear' wide.
function middleOf(park: Rect): Rect {
  const ring = layoutFile.decor.parkClear
  return { x: park.x + park.w / 2 - 1 - ring, z: park.z + park.d / 2 - 1 - ring, w: 2 + ring * 2, d: 2 + ring * 2 }
}

// Cells of a park spot decor may not take: its middle and the lamp on each
// corner, which moves with the park (Docs/layout.md L10).
function parkKept(park: Rect, x: number, z: number): boolean {
  const corner = (x === park.x || x === park.x + park.w - 1) && (z === park.z || z === park.z + park.d - 1)
  return corner || inside(middleOf(park), x, z)
}

// Whether any building, lodge, estate or the park reaches within r of a point.
export function groundTaken(layout: Ground, x: number, z: number, r: number): boolean {
  return solids(layout).some(({ rect }) => x + r > rect.x && x - r < rect.x + rect.w && z + r > rect.z && z - r < rect.z + rect.d)
}

// A spot with the room round it that old trees and the like must leave: a
// step on every side and one more before the door.
function elbowRoom(rect: Rect, rot: Rot): Rect {
  const { side, door } = layoutFile.sceneryRoom
  const [south, west, north, east] = [0, 1, 2, 3].map((face) => side + (face === rot ? door : 0)) as [number, number, number, number]
  return { x: rect.x - west, z: rect.z - north, w: rect.w + west + east, d: rect.d + north + south }
}

export type Scenery = (typeof layoutFile.scenery)[number]

// The village's own trees, lamps, well and table that still stand: a piece goes
// when something is built, paved or set down on its ground (2026-12-12).
export function standingScenery(layout: Ground & Partial<Pick<Layout, 'roads'>>): Scenery[] {
  const used = new Set([...(layout.roads ?? []).map(([x, z]) => key(x, z)), ...(layout.decor ?? []).map((item) => key(item.x, item.z))])
  // The scenery was set round the starting spots, so only what came or moved later asks for room.
  const first = defaultLayout().buildings
  const moved = (id: BuildingId) => JSON.stringify(rectOf(id, layout.buildings[id])) !== JSON.stringify(rectOf(id, first[id])) || layout.buildings[id].rot !== first[id].rot
  const rooms = [
    ...LAYOUT_BUILDINGS.filter((id) => id !== PARK && moved(id)).map((id) => elbowRoom(rectOf(id, layout.buildings[id]), layout.buildings[id].rot)),
    ...layout.lodges.map((lodge) => elbowRoom(lodgeRect(lodge), lodge.rot)),
    ...(layout.estates ?? []).map((estate) => elbowRoom(estateRect(estate), estate.rot)),
  ]
  // A lamp is slim and lights a door well; the rest needs the room.
  const crowded = (item: Scenery) => item.kind !== 'lamp' && rooms.some((rect) => item.x + item.r > rect.x && item.x - item.r < rect.x + rect.w && item.z + item.r > rect.z && item.z - item.r < rect.z + rect.d)
  return layoutFile.scenery.filter((item) => !groundTaken(layout, item.x, item.z, item.r) && !crowded(item) && !item.cells.some(([x, z]) => used.has(key(x!, z!))))
}

// Why a piece of decor cannot go on a cell, or null if it can: on open ground
// off the roads, or on the park floor away from the fountain (L5).
export function decorProblem(layout: Layout, x: number, z: number, decorId = '', saved = false): SpotProblem | null {
  const cell = { x, z, w: 1, d: 1 }
  if (!onLand(layout, cell)) return 'outside'
  if (layoutFile.reserved.some((area) => overlaps(cell, area))) return 'reserved'
  if (layout.decor.some((item) => item.id !== decorId && item.x === x && item.z === z)) return 'taken'
  if (layout.roads.some(([rx, rz]) => rx === x && rz === z)) return 'taken'
  // A saved piece may stand where a tree once did.
  if (!saved && standingScenery({ ...layout, decor: layout.decor.filter((item) => item.id !== decorId) }).some((item) => item.cells.some(([sx, sz]) => sx === x && sz === z))) return 'taken'
  const park = rectOf(PARK, layout.buildings[PARK])
  if (inside(park, x, z)) return parkKept(park, x, z) ? 'taken' : null
  if (solids(layout).some((other) => inside(other.rect, x, z))) return 'taken'
  return null
}

export function decorCap(townLevel: number): number {
  const cap = layoutFile.decor.cap
  return cap[Math.max(0, Math.min(cap.length - 1, townLevel - 1))] ?? 0
}

export function nextDecorId(layout: Pick<Layout, 'decor'>): string {
  const top = layout.decor.reduce((max, item) => Math.max(max, Number(item.id.replace(/^decor-/, '')) || 0), 0)
  return `decor-${top + 1}`
}

// Moving decor is free; taking it up gives nothing back.
export function moveDecor(state: GameState, decorId: string, x: number, z: number): GameState {
  const item = state.layout.decor.find((entry) => entry.id === decorId)
  if (!item || !Number.isInteger(x) || !Number.isInteger(z) || decorProblem(state.layout, x, z, decorId) != null) {
    return { ...state, notice: 'badSpot' }
  }
  return { ...state, notice: null, layout: { ...state.layout, decor: state.layout.decor.map((entry) => (entry.id === decorId ? { ...entry, x, z } : entry)) } }
}

export function removeDecor(state: GameState, decorId: string): GameState {
  if (!state.layout.decor.some((entry) => entry.id === decorId)) return { ...state, notice: 'missing' }
  return { ...state, notice: null, layout: { ...state.layout, decor: state.layout.decor.filter((entry) => entry.id !== decorId) } }
}

// Whether a road may go on a cell: on the land, off the gate road, and not under anything.
export function canLayRoad(layout: Layout, x: number, z: number): boolean {
  return roadProblem(layout, x, z) == null
}

// What stands on a cell (its porch included), for picking on the placement screen.
export type Thing = { kind: 'building'; id: BuildingId } | { kind: 'lodge'; id: string } | { kind: 'decor'; id: string } | { kind: 'estate'; id: string }

export function thingAt(layout: Layout, x: number, z: number): Thing | null {
  // Decor first: it may stand on the park floor.
  for (const item of layout.decor) if (item.x === x && item.z === z) return { kind: 'decor', id: item.id }
  for (const id of LAYOUT_BUILDINGS) if (inside(rectOf(id, layout.buildings[id]), x, z)) return { kind: 'building', id }
  for (const lodge of layout.lodges) if (inside(lodgeRect(lodge), x, z)) return { kind: 'lodge', id: lodge.id }
  for (const estate of layout.estates) if (inside(estateRect(estate), x, z)) return { kind: 'estate', id: estate.houseId }
  return null
}

// Takes up road cells a thing now stands on.
export function clearRoads(roads: Cell[], rect: Rect): Cell[] {
  return roads.filter(([x, z]) => !inside(rect, x, z))
}

// Moves (and turns) a building. Free; refused with 'badSpot' where it cannot stand.
export function moveBuilding(state: GameState, id: BuildingId, spot: Placement): GameState {
  if (!LAYOUT_BUILDINGS.includes(id) || readPlacement(spot) == null || spotProblem(state.layout, id, spot) != null) {
    return { ...state, notice: 'badSpot' }
  }
  const placed = { x: spot.x, z: spot.z, rot: spot.rot }
  const layout = { ...state.layout, buildings: { ...state.layout.buildings, [id]: placed }, roads: clearRoads(state.layout.roads, rectOf(id, placed)) }
  // The old park floor was a road for the buildings round it: it stays as
  // road, free, wherever the ground is open (Docs/layout.md L10).
  if (id === PARK) {
    const old = rectOf(PARK, state.layout.buildings[PARK])
    const laid = new Set(layout.roads.map(([x, z]) => key(x, z)))
    const kept: Cell[] = []
    for (let x = old.x; x < old.x + old.w; x += 1) {
      for (let z = old.z; z < old.z + old.d; z += 1) {
        if (!laid.has(key(x, z)) && rectProblem(layout, '', { x, z, w: 1, d: 1 }) == null) kept.push([x, z])
      }
    }
    return { ...state, notice: null, layout: { ...layout, roads: [...layout.roads, ...kept] } }
  }
  return { ...state, notice: null, layout }
}

export function moveLodge(state: GameState, lodgeId: string, spot: Placement): GameState {
  const lodge = state.layout.lodges.find((entry) => entry.id === lodgeId)
  if (!lodge || readPlacement(spot) == null || lodgeSpotProblem(state.layout, lodge.kind, spot, lodge.id) != null) {
    return { ...state, notice: 'badSpot' }
  }
  const moved = { ...lodge, x: spot.x, z: spot.z, rot: spot.rot }
  return {
    ...state,
    notice: null,
    layout: { ...state.layout, lodges: state.layout.lodges.map((entry) => (entry.id === lodgeId ? moved : entry)), roads: clearRoads(state.layout.roads, lodgeRect(moved)) },
  }
}

// Moves (and turns) a house's estate. Free, like a lodge (L9).
export function moveEstate(state: GameState, houseId: string, spot: Placement): GameState {
  const estate = state.layout.estates.find((entry) => entry.houseId === houseId)
  if (!estate || readPlacement(spot) == null || estateSpotProblem(state.layout, spot, houseId) != null) {
    return { ...state, notice: 'badSpot' }
  }
  const moved = { houseId, x: spot.x, z: spot.z, rot: spot.rot }
  return {
    ...state,
    notice: null,
    layout: { ...state.layout, estates: state.layout.estates.map((entry) => (entry.houseId === houseId ? moved : entry)), roads: clearRoads(state.layout.roads, estateRect(moved)) },
  }
}

// A spot for a new house's estate: free ground off the roads, nearest the
// middle of the east edge (the family district strip), with a road laid to
// its door. Null when the town has no room (L9).
export function placeEstate(layout: Layout, houseId: string): Layout | null {
  const land = landRect(layout.land)
  const size = layoutFile.expand.size
  const cx = land.maxX - size / 2
  const spots: Placement[] = []
  for (let x = land.minX; x < land.maxX; x += 1) for (let z = land.minZ; z < land.maxZ; z += 1) for (const rot of [1, 0] as const) spots.push({ x, z, rot })
  const middle = (spot: Placement) => {
    const rect = estateRect(spot)
    return Math.hypot(rect.x + rect.w / 2 - cx, rect.z + rect.d / 2)
  }
  spots.sort((a, b) => middle(a) - middle(b) || a.rot - b.rot)
  const others = layout.estates.filter((estate) => estate.houseId !== houseId)
  const without = { ...layout, estates: others }
  for (const spot of spots) {
    if (estateSpotProblem(without, spot, houseId) != null) continue
    const rect = estateRect(spot)
    if (layout.roads.some(([x, z]) => inside(rect, x, z))) continue
    const placed: Layout = { ...without, estates: [...others, { houseId, ...spot }] }
    const joined = joinToRoad(placed, doorCells(rect, spot.rot))
    if (estateOnRoad(joined, spot)) return joined
  }
  return null
}

// Lays road on free cells for roads.gold each; cells already road are skipped.
export function placeRoad(state: GameState, cells: Cell[]): GameState {
  const laid = new Set(state.layout.roads.map(([x, z]) => key(x, z)))
  const gate = new Set(gateCells().map(([x, z]) => key(x, z)))
  const fresh: Cell[] = []
  for (const cell of cells) {
    if (!Array.isArray(cell) || !Number.isInteger(cell[0]) || !Number.isInteger(cell[1])) return { ...state, notice: 'badSpot' }
    const [x, z] = cell
    const k = key(x, z)
    if (laid.has(k) || gate.has(k)) continue
    if (roadProblem(state.layout, x, z) != null) return { ...state, notice: 'badSpot' }
    laid.add(k)
    fresh.push([x, z])
  }
  const cost = fresh.length * layoutFile.roads.gold
  if (state.gold < cost) return { ...state, notice: 'poor' }
  return { ...state, notice: null, gold: state.gold - cost, layout: { ...state.layout, roads: [...state.layout.roads, ...fresh] } }
}

export function removeRoad(state: GameState, cells: Cell[]): GameState {
  const gone = new Set(cells.filter((cell) => Array.isArray(cell)).map(([x, z]) => key(x, z)))
  return { ...state, notice: null, layout: { ...state.layout, roads: state.layout.roads.filter(([x, z]) => !gone.has(key(x, z))) } }
}

// Beds the built lodges add to the main house's (Docs/layout.md 3.3).
export function lodgeBeds(layout: Pick<Layout, 'lodges'>): number {
  return layout.lodges.filter((lodge) => lodge.built).reduce((sum, lodge) => sum + layoutFile.lodges.kinds[lodge.kind].beds, 0)
}

// How many lodges a town of this level may have.
export function lodgeCap(townLevel: number): number {
  const cap = layoutFile.lodges.cap
  return cap[Math.max(0, Math.min(cap.length - 1, townLevel - 1))] ?? 0
}

export function nextLodgeId(layout: Pick<Layout, 'lodges'>): string {
  const top = layout.lodges.reduce((max, lodge) => Math.max(max, Number(lodge.id.replace(/^lodge-/, '')) || 0), 0)
  return `lodge-${top + 1}`
}
