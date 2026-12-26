import * as THREE from 'three'
import type { BuildingId } from '../../core'
import { bodyOf, defaultLayout, doorstepOf, estateFootprint, estateRect, groundTaken, landRect, layoutRules, lodgeRect, rectOf, splitPorch, standingScenery, type Cell, type Decor, type Layout, type LodgeKind, type Rect, type Rot, type Scenery } from '../../core/layout'
import { Builder } from './kit'
import { mixHex, seeded } from './look'

// Village layout in world units (one ground tile = 1). Since Docs/layout.md L4a
// the grid (src/data/layout.json) places each building and the dirt: the 8x8
// park around the fountain, the roads and the gate road. Grid cell (x, z) is the
// ground tile from x to x + 1 and z to z + 1.

// x, z: the middle of the house part of the spot. w, d: the drawn size before
// turning; rot turns the drawing (door south at 0, then west, north, east).
export type Lot = { x: number; z: number; w: number; d: number; rot?: Rot }

// The camera looks from the south-east, so a building north-west of a taller
// one hides behind it. Each side keeps its doors (and stepping stones, south
// of each lot) clear of the next lot, and the south road (|x| <= 1) stays open.
export const LOTS: Record<BuildingId, Lot> = {
  // North row.
  // Pushed into the north-west corner (2026-12-01) to make room in front.
  hall: { x: -10, z: -10.2, w: 5, d: 4 },
  temple: { x: -1.5, z: -10.5, w: 4, d: 3.2 },
  // North of the plaza beside the temple; kept clear of the hall of fame
  // (Docs/legends.md). Moved west 2026-12-01 to make room for the house.
  inn: { x: 4.2, z: -8.0, w: 4, d: 3 },
  // North-east corner (2026-12-01): the house grows wings and a yard, so its
  // lot is the whole footprint (drawHome builds the core 2.6 narrower).
  house: { x: 9.75, z: -8.4, w: 5.4, d: 3.9 },
  // In front of the gap between the hall and the temple (2026-12-01); its
  // statue rows face the plaza's north-west corner. Clear of the corner lamp
  // and on a different screen column from the inn (Docs/legends.md).
  legends: { x: -4.6, z: -7.0, w: 3.4, d: 2.8 },
  // West column, north to south.
  alchemy: { x: -10.5, z: -4, w: 3, d: 2.6 },
  magic: { x: -10.5, z: 1, w: 3, d: 2.6 },
  school: { x: -10.5, z: 10.6, w: 3.2, d: 2.6 },
  // East of the square, spaced from the inn and tavern (Docs/market.md).
  // Kept clear of INN_YARD, the guild front, the fountain rim and the south road.
  market: { x: 10.8, z: -2.4, w: 3.2, d: 2.6 },
  // Closer to the plaza than the market so the east side is not one stack
  // (Docs/tavern.md). The yard opens south.
  tavern: { x: 5.5, z: -1.2, w: 3.2, d: 2.8 },
  // West, on the old house plot (2026-12-01): low enough not to hide
  // anything, and it leaves the hall of fame's statue rows room to the south.
  training: { x: -9.6, z: 5.9, w: 3.6, d: 3.2 },
  // East and south-east.
  guild: { x: 9.5, z: 4, w: 3.4, d: 2.8 },
  smith: { x: 5.5, z: 9.5, w: 3, d: 2.6 },
  // The lucky fountain stands in the middle of the square (Docs/fountain.md).
  fountain: { x: 0, z: 0, w: 2.2, d: 2.2 },
  // South-west of the square, its pool facing the south avenue (Docs/spring.md).
  spring: { x: -3.5, z: 6, w: 3.6, d: 2.6 },
  // West, south of the training ground; the door looks north (Docs/retreat.md).
  retreat: { x: -9.5, z: 10.4, w: 3, d: 2.6 },
}

// The house part of each building's grid spot.
const BODIES: Partial<Record<BuildingId, Rect>> = {}

// Lodges beside the main house (Docs/layout.md L2), as the scene draws them.
export type LodgeView = { id: string; kind: LodgeKind; built: boolean; rot: Rot; body: Rect; lot: Lot }
export const LODGE_VIEWS: LodgeView[] = []
// Each house's estate on the grid (Docs/layout.md L9), keyed by the house.
export type EstateSpot = { houseId: string; rot: Rot; body: Rect; lot: Lot }
export const ESTATE_SPOTS: EstateSpot[] = []

// The village's own trees, lamps, well and table still standing (src/data/layout.json
// 'scenery'), and the ground that is built on, as applyLayout last saw them.
export const SCENERY: Scenery[] = []
let ground: Parameters<typeof groundTaken>[0] | null = null
// Free of buildings within r: for props the town puts up by itself.
function openGround(x: number, z: number, r = 0.3): boolean {
  return !ground || !groundTaken(ground, x, z, r)
}

// Lots that come and go with the layout: lodges and estates.
function placedLots(): Lot[] {
  return [...LODGE_VIEWS.map((view) => view.lot), ...ESTATE_SPOTS.map((spot) => spot.lot)]
}

// Ground a lot covers once turned.
export function lotSpan(lot: Lot): { hx: number; hz: number } {
  return (lot.rot ?? 0) % 2 === 0 ? { hx: lot.w / 2, hz: lot.d / 2 } : { hx: lot.d / 2, hz: lot.w / 2 }
}

const DOOR_DIR: Record<Rot, readonly [number, number]> = { 0: [0, 1], 1: [-1, 0], 2: [0, -1], 3: [1, 0] }

// Where to stand a drawing whose front wall is 'front' ahead of its middle so
// the wall meets the porch row of 'body' (Docs/layout.md L4b).
function againstPorch(body: Rect, rot: Rot, front: number): { x: number; z: number } {
  const [dx, dz] = DOOR_DIR[rot]
  const depth = rot % 2 === 0 ? body.d : body.w
  const shift = depth / 2 - front
  return { x: body.x + body.w / 2 + dx * shift, z: body.z + body.d / 2 + dz * shift }
}

// Read the town grid into the scene: each lot sits on the house part of its
// spot, turned to face its door; the sizes above stay the drawn size.
// The town's ground now (Docs/layout.md L6): the starting square plus the
// strips cleared since. Everything drawn on the edge follows it.
export const LAND = landRect()
// The raised rim round the flat ground, this deep from the land's edge.
const RIM_DEPTH = 2.5
export function landEdge(inset: number): { minX: number; maxX: number; minZ: number; maxZ: number } {
  return { minX: LAND.minX + inset, maxX: LAND.maxX - inset, minZ: LAND.minZ + inset, maxZ: LAND.maxZ - inset }
}

export function applyLayout(layout: Pick<Layout, 'buildings'> & Partial<Pick<Layout, 'lodges' | 'land' | 'estates' | 'roads' | 'decor'>>): void {
  ground = { ...layout, lodges: layout.lodges ?? [] }
  SCENERY.splice(0, SCENERY.length, ...standingScenery(ground))
  Object.assign(LAND, landRect(layout.land))
  for (const id of Object.keys(LOTS) as BuildingId[]) {
    const spot = layout.buildings[id]
    if (!spot) continue
    const rect = bodyOf(id, spot)
    BODIES[id] = rect
    LOTS[id].x = rect.x + rect.w / 2
    LOTS[id].z = rect.z + rect.d / 2
    LOTS[id].rot = id === 'fountain' ? 0 : spot.rot
  }
  PARK.x = LOTS.fountain.x
  PARK.z = LOTS.fountain.z
  GATHER.x = PARK.x
  GATHER.z = PARK.z + 4.2
  // Visitors wait in the inn yard, in front of wherever the inn stands.
  Object.assign(INN_YARD, lotArea(LOTS.inn, -1.6, 1.6, LOTS.inn.d / 2 + 1.1, LOTS.inn.d / 2 + 1.9))
  LODGE_VIEWS.length = 0
  for (const lodge of layout.lodges ?? []) {
    const body = splitPorch(lodgeRect(lodge), lodge.rot).body
    const across = lodge.rot % 2 === 0 ? body.w : body.d
    const deep = lodge.rot % 2 === 0 ? body.d : body.w
    LODGE_VIEWS.push({
      id: lodge.id,
      kind: lodge.kind,
      built: lodge.built,
      rot: lodge.rot,
      body,
      lot: { x: body.x + body.w / 2, z: body.z + body.d / 2, w: across - 0.4, d: deep - 0.3, rot: lodge.rot },
    })
  }
  ESTATE_SPOTS.length = 0
  for (const estate of layout.estates ?? []) {
    const body = splitPorch(estateRect(estate), estate.rot).body
    const across = estate.rot % 2 === 0 ? body.w : body.d
    const deep = estate.rot % 2 === 0 ? body.d : body.w
    ESTATE_SPOTS.push({ houseId: estate.houseId, rot: estate.rot, body, lot: { x: body.x + body.w / 2, z: body.z + body.d / 2, w: across - 0.6, d: deep - 0.3, rot: estate.rot } })
  }
}

const cellKey = (x: number, z: number) => `${Math.floor(x)},${Math.floor(z)}`

// Grid cells drawn as dirt: the park floor, the roads and the gate road.
export function dirtCells(layout: Layout): Set<string> {
  const cells = new Set<string>()
  const fill = (rect: { x: number; z: number; w: number; d: number }) => {
    for (let x = rect.x; x < rect.x + rect.w; x += 1) {
      for (let z = rect.z; z < rect.z + rect.d; z += 1) cells.add(cellKey(x, z))
    }
  }
  fill(rectOf('fountain', layout.buildings.fountain))
  for (const rect of layoutRules.reserved) fill(rect)
  for (const [x, z] of layout.roads) cells.add(cellKey(x, z))
  return cells
}

// A point given beside a lot as if its door faced south (lx across, lz out
// the front), turned to where the door really faces (Docs/layout.md L4).
export function lotPoint(lot: Lot, lx: number, lz: number): { x: number; z: number } {
  switch (lot.rot ?? 0) {
    case 1:
      return { x: lot.x - lz, z: lot.z + lx }
    case 2:
      return { x: lot.x - lx, z: lot.z - lz }
    case 3:
      return { x: lot.x + lz, z: lot.z - lx }
    default:
      return { x: lot.x + lx, z: lot.z + lz }
  }
}

// Where a point beside a lot goes when the lot is moved or turned, and how far
// whoever stands there turns: heroes busy at a building go with it (2026-12-13).
export function followLot(before: Lot, after: Lot, point: { x: number; z: number }): { x: number; z: number; turn: number } {
  const quarters = (((after.rot ?? 0) - (before.rot ?? 0) + 4) % 4) as Rot
  const moved = lotPoint({ ...after, rot: quarters }, point.x - before.x, point.z - before.z)
  return { ...moved, turn: (-quarters * Math.PI) / 2 }
}

// An area beside a lot, given door-south like lotPoint.
function lotArea(lot: Lot, minX: number, maxX: number, minZ: number, maxZ: number): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const a = lotPoint(lot, minX, minZ)
  const b = lotPoint(lot, maxX, maxZ)
  return { minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z) }
}

// Cells townsfolk walk along when going somewhere far (Docs/layout.md L4):
// the dirt (roads, park, gate road) and each doorstep.
export function walkCells(layout: Layout): Set<string> {
  const cells = dirtCells(layout)
  for (const id of Object.keys(LOTS) as BuildingId[]) {
    const spot = layout.buildings[id]
    if (id !== 'fountain') for (const [x, z] of doorstepOf(rectOf(id, spot), spot.rot)) cells.add(cellKey(x, z))
  }
  for (const lodge of layout.lodges) for (const [x, z] of doorstepOf(lodgeRect(lodge), lodge.rot)) cells.add(cellKey(x, z))
  for (const estate of layout.estates ?? []) for (const [x, z] of doorstepOf(estateRect(estate), estate.rot)) cells.add(cellKey(x, z))
  // Walkers go round decor on the park floor (Docs/layout.md L5).
  for (const item of layout.decor ?? []) cells.delete(cellKey(item.x, item.z))
  return cells
}

// The walkable cell nearest a point, within a few steps.
function nearestWalk(grid: Set<string>, x: number, z: number): [number, number] | null {
  const cx = Math.floor(x)
  const cz = Math.floor(z)
  let best: [number, number] | null = null
  let bestDistance = Infinity
  for (let dx = -3; dx <= 3; dx += 1) {
    for (let dz = -3; dz <= 3; dz += 1) {
      if (!grid.has(`${cx + dx},${cz + dz}`)) continue
      const distance = Math.hypot(cx + dx + 0.5 - x, cz + dz + 0.5 - z)
      if (distance < bestDistance) {
        bestDistance = distance
        best = [cx + dx, cz + dz]
      }
    }
  }
  return best
}

// The corners of a walk along the walk cells from the cell nearest 'from' to
// the cell nearest 'to', each nudged 'lane' off the middle so people do not
// walk in single file. Null when either end is far from a road or they do
// not meet.
export function roadRoute(grid: Set<string>, from: { x: number; z: number }, to: { x: number; z: number }, lane = 0): [number, number][] | null {
  const start = nearestWalk(grid, from.x, from.z)
  const goal = nearestWalk(grid, to.x, to.z)
  if (!start || !goal) return null
  const key = (x: number, z: number) => `${x},${z}`
  const back = new Map<string, string | null>([[key(...start), null]])
  const queue: [number, number][] = [start]
  const goalKey = key(...goal)
  while (queue.length && !back.has(goalKey)) {
    const [x, z] = queue.shift()!
    for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]] as [number, number][]) {
      const next = key(nx, nz)
      if (back.has(next) || !grid.has(next)) continue
      back.set(next, key(x, z))
      queue.push([nx, nz])
    }
  }
  if (!back.has(goalKey)) return null
  const cells: [number, number][] = []
  for (let at: string | null = goalKey; at; at = back.get(at) ?? null) cells.unshift(at.split(',').map(Number) as [number, number])
  const points: [number, number][] = []
  cells.forEach(([x, z], index) => {
    const before = cells[index - 1]
    const after = cells[index + 1]
    const corner = !before || !after || before[0] - x !== x - after[0] || before[1] - z !== z - after[1]
    if (corner) points.push([x + 0.5 + lane, z + 0.5 + lane])
  })
  return points
}

// Where a drilling hero stands to hit the scarecrow: two abreast, then the next row.
export function trainingPad(slot = 0): { x: number; z: number; faceX: number; faceZ: number } {
  const lot = LOTS.training
  const stand = lotPoint(lot, -0.35 + (slot % 2) * 0.55, 0.55 + Math.floor(slot / 2) * 0.55)
  const face = lotPoint(lot, 0.55, -0.35)
  return { x: stand.x, z: stand.z, faceX: face.x, faceZ: face.z }
}

// Seats in the hot spring's pool for heroes soaking (Docs/spring.md), and a
// point in front of the pool they look toward. Ten fixed seats in two
// staggered rows, listed middle first, so a bather keeps a spot while others
// come and go and ten never sit on each other (2026-12-10). Past ten, more
// squeeze in between the rows.
const SPRING_SEATS: readonly (readonly [number, number])[] = [
  [0, 0.3], [-0.28, -0.3], [0.28, -0.32], [-0.56, 0.32], [0.56, 0.28],
  [-0.84, -0.31], [0.84, -0.29], [-1.12, 0.29], [1.12, 0.31], [-1.24, -0.3],
]
export function springSeats(count: number): { seats: { x: number; z: number }[]; faceX: number; faceZ: number } {
  const lot = LOTS.spring
  const poolZ = lot.d * 0.22
  const seats = Array.from({ length: Math.max(count, SPRING_SEATS.length) }, (_, index) => {
    const [along, row] = SPRING_SEATS[index] ?? [-0.9 + ((index - SPRING_SEATS.length) % 5) * 0.45, 0]
    return lotPoint(lot, along, poolZ + row)
  })
  const face = lotPoint(lot, 0, lot.d)
  return { seats, faceX: face.x, faceZ: face.z }
}

// Patch of dirt in front of the market where townsfolk sometimes browse.
export function marketFront(): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const lot = LOTS.market
  return lotArea(lot, -1.1, 0.6, lot.d / 2 + 0.15, lot.d / 2 + 1.35)
}

// The yard in front of the retirees' lodge, where retirees take the air (Docs/retreat.md).
export function retreatFront(): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const lot = LOTS.retreat
  return lotArea(lot, -1.2, 1.2, lot.d / 2 + 0.2, lot.d / 2 + 1.3)
}

// Parked spot for the wandering merchant's cart, just beside the stalls.
export function merchantPark(): { x: number; z: number } {
  const lot = LOTS.market
  return lotPoint(lot, lot.w / 2 + 1.05, 0.55)
}

// Stone patch and benches in front of the tavern where townsfolk sit.
export function tavernYard(): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const lot = LOTS.tavern
  return lotArea(lot, -1.1, 1.1, lot.d / 2 + 0.35, lot.d / 2 + 1.7)
}

// Round table in the tavern yard; seats face the middle for a toast.
export function tavernTableSpot(): { x: number; z: number; seats: { x: number; z: number }[] } {
  const lot = LOTS.tavern
  const at = (lx: number, lz: number) => lotPoint(lot, lx, lz)
  const middle = at(0.15, lot.d / 2 + 1.15)
  return {
    ...middle,
    seats: [at(-0.4, lot.d / 2 + 1.5), at(0.7, lot.d / 2 + 1.5), at(0.15, lot.d / 2 + 0.6)],
  }
}

// Where townsfolk wander: the park floor, less a step from its edge, measured
// from the park's middle.
export const PLAZA = { min: -3.4, max: 3.4 }
// The middle of the park, wherever it has been moved (Docs/layout.md L10).
// Everything drawn or walked "on the plaza" is placed from here.
export const PARK = { x: 0, z: 0 }
// The park floor now, as an area on the ground.
export function plazaArea(): { minX: number; maxX: number; minZ: number; maxZ: number } {
  return { minX: PARK.x + PLAZA.min, maxX: PARK.x + PLAZA.max, minZ: PARK.z + PLAZA.min, maxZ: PARK.z + PLAZA.max }
}
// Parties gather just south of the park, then leave and come back through the south gate.
export const GATHER = { x: 0, z: 4.2 }
export const GATE = { x: 0, z: 12.2 }
export const INN_YARD = { minX: 2.4, maxX: 5.6, minZ: -5.9, maxZ: -5.1 }

// The starting town, until a save says otherwise (after INN_YARD, which it moves).
applyLayout(defaultLayout())

// A lamp on each corner of the park, which go where the park goes (Docs/layout.md L10).
const PARK_LAMPS: readonly (readonly [number, number])[] = [
  [-3.6, -3.6],
  [3.6, -3.6],
  [-3.6, 3.6],
  [3.6, 3.6],
]
export function lampSpots(): [number, number][] {
  return [...PARK_LAMPS.map(([x, z]): [number, number] => [PARK.x + x, PARK.z + z]), ...SCENERY.filter((item) => item.kind === 'lamp').map((item): [number, number] => [item.x, item.z])]
}
const GRASS = ['#a5d46a', '#9acb5e', '#b0da78', '#94c55a']
const DIRT = ['#e2cfa6', '#dcc79b', '#e6d5b0', '#d8c294']
const WOOD = '#6b4a33'

const groundTop = (x: number, z: number) => (x < LAND.minX + RIM_DEPTH || x > LAND.maxX - RIM_DEPTH || z < LAND.minZ + RIM_DEPTH || z > LAND.maxZ - RIM_DEPTH ? 0.3 : 0)

// Ground, trees, lamps and props. Rebuilt when the roads change.
export function buildTerrain(layout: Layout = defaultLayout()): THREE.Group {
  const dirt = dirtCells(layout)
  const random = seeded(20261122)
  const pick = (list: readonly string[]) => list[Math.floor(random() * list.length)] as string
  const range = (a: number, b: number) => a + random() * (b - a)
  const b = new Builder()

  for (let x = LAND.minX; x < LAND.maxX; x += 1) {
    for (let z = LAND.minZ; z < LAND.maxZ; z += 1) {
      const cx = x + 0.5
      const cz = z + 0.5
      const top = groundTop(cx, cz)
      const h = 0.4 + top
      b.box(1, h, 1, dirt.has(cellKey(x, z)) ? pick(DIRT) : pick(GRASS), cx, top - h / 2, cz)
    }
  }

  for (const { x, z, size: s } of SCENERY.filter((item) => item.kind === 'tree')) {
    const y = groundTop(x, z)
    // By its own spot, so a felled tree does not recolour the rest.
    const leaf = ['#7cb342', '#6fa83a', '#86bd4a'][Math.floor(cellNoise(x, z, 23) * 3)]!
    const light = mixHex(leaf, '#ffffff', 0.12)
    b.box(0.3, 0.7, 0.3, '#6d4c33', x, y + 0.35, z)
      .box(1.3 * s, 0.8 * s, 1.3 * s, leaf, x, y + 0.7 + 0.4 * s, z)
      .box(0.95 * s, 0.6 * s, 0.95 * s, light, x, y + 0.7 + 1.1 * s, z)
      .box(0.5 * s, 0.4 * s, 0.5 * s, leaf, x, y + 0.7 + 1.6 * s, z)
  }

  // SE plaza lamp sits just south-west of the inn yard.
  for (const [x, z] of lampSpots()) {
    b.box(0.32, 0.16, 0.32, '#6d6d6d', x, 0.08, z)
      .box(0.12, 1.4, 0.12, '#3a3a3a', x, 0.8, z)
      .box(0.24, 0.26, 0.24, x < PARK.x && z < PARK.z ? '#9fe8ff' : '#ffd36b', x, 1.6, z, { glow: true })
      .box(0.3, 0.05, 0.3, '#3a3a3a', x, 1.76, z)
  }

  // Well and picnic table.
  const well = SCENERY.find((item) => item.kind === 'well')
  if (well) b.within(well.x, 0, well.z, 0, 0, 0, () => {
    for (const [px, pz, sx, sz] of [[0, -0.45, 1.1, 0.2], [0, 0.45, 1.1, 0.2], [-0.45, 0, 0.2, 0.7], [0.45, 0, 0.2, 0.7]] as const) {
      b.box(sx, 0.5, sz, '#9e9a92', px, 0.25, pz)
    }
    b.box(0.7, 0.05, 0.7, '#5fb7d9', 0, 0.42, 0)
      .box(0.1, 1.2, 0.1, WOOD, -0.5, 0.6, 0)
      .box(0.1, 1.2, 0.1, WOOD, 0.5, 0.6, 0)
      .box(1.4, 0.12, 0.9, '#b8443a', 0, 1.25, 0)
  })
  const picnic = SCENERY.find((item) => item.kind === 'picnic')
  if (picnic) b.within(picnic.x, 0, picnic.z, 0, 0, 0, () => {
    b.box(1.4, 0.1, 0.8, '#7a5a40', 0, 0.6, 0)
      .box(0.1, 0.55, 0.1, '#5d4433', -0.55, 0.28, 0)
      .box(0.1, 0.55, 0.1, '#5d4433', 0.55, 0.28, 0)
      .box(1.4, 0.08, 0.3, '#7a5a40', 0, 0.35, 0.65)
      .box(1.4, 0.08, 0.3, '#7a5a40', 0, 0.35, -0.65)
  })

  // The village gate on the south road. The opening stays wide enough to walk through.
  b.within(GATE.x, 0, GATE.z, 0, 0, 0, () => {
    for (const side of [-1, 1]) {
      b.box(0.7, 0.28, 0.7, '#9a948a', side * 1.7, 0.14, 0)
        .box(0.48, 0.22, 0.48, '#6e675f', side * 1.7, 0.34, 0)
        .box(0.42, 2.35, 0.42, '#8d8680', side * 1.7, 1.5, 0)
        .box(0.5, 0.16, 0.5, '#6e675f', side * 1.7, 2.72, 0)
      b.box(0.08, 0.7, 0.02, side < 0 ? '#e0584f' : '#3f8a2c', side * 1.95, 2.15, 0.16)
      b.box(0.06, 0.55, 0.06, '#5c3b22', side * 1.7, 2.95, 0)
        .box(0.16, 0.18, 0.16, '#ffd36b', side * 1.7, 2.55, 0.28, { glow: true })
    }
    b.box(2.4, 0.22, 0.36, '#8a5a32', 0, 2.55, 0)
      .box(1.7, 0.18, 0.3, '#6b4423', 0, 2.78, 0)
      .box(1.05, 0.16, 0.26, '#8a5a32', 0, 2.98, 0)
      .box(0.55, 0.14, 0.22, '#a56b3e', 0, 3.14, 0)
    b.box(0.08, 0.7, 0.55, '#6b4423', 2.45, 0.85, 0.15)
      .box(0.62, 0.42, 0.08, '#f3ead6', 2.45, 1.35, 0.42)
      .box(0.7, 0.08, 0.12, '#8a5a32', 2.45, 1.58, 0.42)
  })

  // Porches (Docs/layout.md L4b): a doorstep under the door, where the road
  // meets the building, and grass with a shrub or flowers either side.
  const porches: { rect: Rect; rot: Rot }[] = []
  for (const id of Object.keys(LOTS) as BuildingId[]) {
    const spot = layout.buildings[id]
    if (id !== 'fountain') porches.push({ rect: rectOf(id, spot), rot: spot.rot })
  }
  for (const lodge of layout.lodges) porches.push({ rect: lodgeRect(lodge), rot: lodge.rot })
  for (const estate of layout.estates ?? []) porches.push({ rect: estateRect(estate), rot: estate.rot })
  for (const { rect, rot } of porches) {
    const porch = splitPorch(rect, rot).porch
    const step: Cell[] = doorstepOf(rect, rot)
    const sx = step.reduce((sum, [x]) => sum + x + 0.5, 0) / step.length
    const sz = step.reduce((sum, [, z]) => sum + z + 0.5, 0) / step.length
    b.box(1, 0.06, 1, '#cfccc4', sx, 0.03, sz).box(0.84, 0.05, 0.84, '#dcd9d1', sx, 0.07, sz)
    // Plantings sit a little toward the building, clear of the step.
    const [dx, dz] = DOOR_DIR[rot]
    for (let x = porch.x; x < porch.x + porch.w; x += 1) {
      for (let z = porch.z; z < porch.z + porch.d; z += 1) {
        if (step.some(([cx, cz]) => cx === x && cz === z)) continue
        const cx = x + 0.5 - dx * 0.1 + Math.sign(x + 0.5 - sx) * 0.12
        const cz = z + 0.5 - dz * 0.1 + Math.sign(z + 0.5 - sz) * 0.12
        if (random() < 0.55) {
          const leaf = pick(['#6fa83a', '#7cb342', '#5f9a35'])
          const size = range(0.38, 0.52)
          b.box(size, size * 0.8, size, leaf, cx, (size * 0.8) / 2, cz).box(size * 0.6, size * 0.4, size * 0.6, mixHex(leaf, '#ffffff', 0.15), cx, size, cz)
        } else {
          for (let i = 0; i < 3; i += 1) {
            b.box(0.1, 0.14, 0.1, pick(['#ffffff', '#ffe27a', '#f7a8c4', '#c9a0f0']), cx + range(-0.3, 0.3), 0.07, cz + range(-0.3, 0.3))
          }
        }
      }
    }
  }

  // Grass tufts and flowers outside the plaza.
  const tufts = Math.round((90 * (LAND.maxX - LAND.minX) * (LAND.maxZ - LAND.minZ)) / 900)
  for (let i = 0; i < tufts; i += 1) {
    const x = range(LAND.minX + 1, LAND.maxX - 1)
    const z = range(LAND.minZ + 1, LAND.maxZ - 1)
    if (dirt.has(cellKey(x, z)) || (Math.abs(x) < 4.5 && Math.abs(z) < 4.5) || nearLot(x, z)) {
      continue
    }
    const flower = random() < 0.4
    b.box(0.08, flower ? 0.12 : 0.16, 0.08, flower ? pick(['#ffffff', '#ffe27a', '#f7a8c4']) : '#5f8f35', x, groundTop(x, z) + 0.07, z)
  }
  return b.build()
}

function nearLot(x: number, z: number): boolean {
  return [...Object.values(LOTS), ...placedLots()].some((lot) => {
    const { hx, hz } = lotSpan(lot)
    return Math.abs(x - lot.x) < hx + 1 && Math.abs(z - lot.z) < hz + 1.8
  })
}

// The wilds round the town (Docs/layout.md L11), drawn only: forest on the
// ground that can still be cleared, cliffs past it to the north and west, a
// deeper wood to the east and a river south of the gate with a bridge on the
// gate road. Each cell keeps its own trees, so clearing a strip only takes
// that strip's forest away.
const WILD = landRect({ west: layoutRules.expand.perSide, north: layoutRules.expand.perSide, east: layoutRules.expand.perSide, district: true })
// Far enough that the camera, held over the land, never sees the end.
const WILD_REACH = 40
// Between odd lines, like the ground tiles.
const RIVER = { north: WILD.maxZ + 4, south: WILD.maxZ + 10 }
const BRIDGE = { minX: -1.6, maxX: 1.6 }
const FOREST_FLOOR = ['#8fc25a', '#86b955', '#97c862', '#7fb250']
const ROCK = ['#9a958c', '#8c877f', '#a6a198', '#7f7a73']

// The same number for the same cell every time.
function cellNoise(x: number, z: number, salt: number): number {
  const n = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453
  return n - Math.floor(n)
}

// How far into the cliffs a point is: they rise past the last strip north,
// and west of it north of the river bank.
function cliffDepth(x: number, z: number): number {
  const north = WILD.minZ - z
  const west = z < WILD.maxZ - 4 ? WILD.minX - x : -1
  return Math.max(north, west)
}

export function buildWilds(): THREE.Group {
  const b = new Builder()
  const minX = WILD.minX - WILD_REACH
  const maxX = WILD.maxX + WILD_REACH
  const minZ = WILD.minZ - WILD_REACH
  const maxZ = WILD.maxZ + WILD_REACH
  const inLand = (x: number, z: number) => x >= LAND.minX && x < LAND.maxX && z >= LAND.minZ && z < LAND.maxZ
  const onPath = (x: number) => x >= -1 && x < 1
  const inRiver = (z: number) => z >= RIVER.north && z < RIVER.south

  // Ground: a plain floor either side of the river, with tiles on it twice
  // the cell (the land's edges all fall on odd numbers), four times past the
  // clearable ring. In the cliffs a tile is a column of stepped rock, higher
  // the further out, with grass and pines on top.
  b.box(maxX - minX, 0.4, RIVER.north - minZ, FOREST_FLOOR[0]!, (minX + maxX) / 2, -0.23, (minZ + RIVER.north) / 2)
    .box(maxX - minX, 0.4, maxZ - RIVER.south, FOREST_FLOOR[0]!, (minX + maxX) / 2, -0.23, (RIVER.south + maxZ) / 2)
  for (let x = minX; x < maxX; ) {
    const near = x >= WILD.minX - 12 && x < WILD.maxX + 12
    for (let z = minZ; z < maxZ; ) {
      const close = near && z >= WILD.minZ - 12 && z < WILD.maxZ + 12
      const size = close ? 2 : 4
      if (!inLand(x, z) && !(z < RIVER.south && z + size > RIVER.north)) {
        const depth = cliffDepth(x + size / 2, z + size / 2)
        if (depth > 1.5) cliff(b, x, z, size, depth)
        else {
          const color = depth > 0 ? ROCK[Math.floor(cellNoise(x, z, 1) * ROCK.length)]! : FOREST_FLOOR[Math.floor(cellNoise(x, z, 1) * FOREST_FLOOR.length)]!
          b.box(size, 0.45, size, color, x + size / 2, -0.2, z + size / 2)
        }
      }
      z += size
    }
    x += near ? 2 : 4
  }

  // The river: banks of sand, then water a little below the ground.
  for (let x = minX; x < maxX; x += 4) {
    b.box(4, 0.4, 1, '#d9c79a', x + 2, -0.22, RIVER.north + 0.5)
      .box(4, 0.4, 1, '#d9c79a', x + 2, -0.22, RIVER.south - 0.5)
      .box(4, 0.3, RIVER.south - RIVER.north - 2, cellNoise(x, 0, 9) < 0.5 ? '#5fb7d9' : '#58aed2', x + 2, -0.3, (RIVER.north + RIVER.south) / 2)
  }
  for (let i = 0; i < 40; i += 1) {
    const x = minX + cellNoise(i, 0, 10) * (maxX - minX)
    const z = RIVER.north + 1.4 + cellNoise(i, 1, 10) * (RIVER.south - RIVER.north - 2.8)
    b.box(0.9 + cellNoise(i, 2, 10), 0.03, 0.12, '#bfe6f5', x, -0.14, z)
  }

  // The gate road runs on south over the bridge.
  for (let z = WILD.maxZ; z < maxZ; z += 1) {
    if (inRiver(z)) continue
    b.box(2, 0.06, 1, z % 2 === 0 ? DIRT[0]! : DIRT[1]!, 0, 0.03, z + 0.5)
  }
  const span = { from: RIVER.north - 0.6, to: RIVER.south + 0.6 }
  const mid = (span.from + span.to) / 2
  const long = span.to - span.from
  b.box(BRIDGE.maxX - BRIDGE.minX, 0.14, long, '#8a5a32', 0, 0.08, mid)
  for (let z = span.from + 0.25; z < span.to; z += 0.5) b.box(BRIDGE.maxX - BRIDGE.minX + 0.1, 0.05, 0.4, '#a56b3e', 0, 0.17, z)
  for (const side of [BRIDGE.minX, BRIDGE.maxX]) {
    b.box(0.12, 0.12, long, '#6b4423', side, 0.62, mid)
    for (let z = span.from; z <= span.to + 0.01; z += long / 3) b.box(0.16, 0.6, 0.16, '#6b4423', side, 0.4, z)
  }

  // Trees and rocks, one chance per cell. Short ones only close in front of
  // the land (east and south), where tall ones would hide its edge.
  for (let x = minX; x < maxX; x += 1) {
    for (let z = minZ; z < maxZ; z += 1) {
      const cx = x + 0.5
      const cz = z + 0.5
      if (cliffDepth(cx, cz) > 1.5) continue
      // Past the clearable ring only one cell in three, to keep the drawing light.
      const far = cx < WILD.minX - 12 || cx > WILD.maxX + 12 || cz < WILD.minZ - 12 || cz > WILD.maxZ + 12
      if (far && (((x + 2 * z) % 3) + 3) % 3 !== 0) continue
      if (cx > LAND.minX - 1.5 && cx < LAND.maxX + 1.5 && cz > LAND.minZ - 1.5 && cz < LAND.maxZ + 1.5) continue
      if (z >= RIVER.north - 1 && z < RIVER.south + 1) continue
      if (onPath(x) && z >= WILD.maxZ - 1) continue
      if (Math.abs(cx) < 2.5 && z >= WILD.maxZ) continue
      const roll = cellNoise(x, z, 11)
      const jx = cx + (cellNoise(x, z, 12) - 0.5) * 0.6
      const jz = cz + (cellNoise(x, z, 13) - 0.5) * 0.6
      const front = cx > LAND.maxX - 1 || cz > LAND.maxZ - 1
      const gap = Math.max(cx - LAND.maxX, cz - LAND.maxZ, LAND.minX - cx, LAND.minZ - cz)
      // Open meadow between the town and the river.
      const meadow = cz > LAND.maxZ && cz < RIVER.north
      const density = meadow ? 0 : cliffDepth(cx, cz) > -2 ? 0.2 : cz > RIVER.south ? (cz > RIVER.south + 4 ? 0.3 : 0.1) : 0.34
      if (roll < density) {
        const size = 0.75 + cellNoise(x, z, 14) * 0.55
        if (front && gap < 4) bush(b, jx, jz, size * 0.9)
        else if (cellNoise(x, z, 15) < 0.35) pine(b, jx, 0, jz, size)
        else leafy(b, jx, jz, size * (far ? 1.25 : 1))
      } else if (roll < density + 0.05) {
        const size = 0.3 + cellNoise(x, z, 16) * 0.45
        b.box(size, size * 0.7, size * 0.9, ROCK[Math.floor(cellNoise(x, z, 17) * ROCK.length)]!, jx, size * 0.35, jz)
      } else if (roll < density + 0.12) {
        b.box(0.1, 0.14, 0.1, meadow ? ['#ffffff', '#ffe27a', '#f7a8c4'][Math.floor(cellNoise(x, z, 18) * 3)]! : '#5f8f35', jx, 0.07, jz)
      }
    }
  }
  return b.build({ castShadow: false })
}

function cliff(b: Builder, x: number, z: number, size: number, depth: number) {
  const level = Math.min(5, Math.floor((depth - 1.5) / 3.5) + 1 + (cellNoise(x, z, 2) < 0.3 ? 1 : 0))
  const height = level * 1.1 + cellNoise(x, z, 3) * 0.4
  const half = size / 2
  b.box(size, height + 0.4, size, ROCK[Math.floor(cellNoise(x, z, 4) * ROCK.length)]!, x + half, height / 2 - 0.2, z + half)
  if (cellNoise(x, z, 5) < 0.55) b.box(size, 0.18, size, FOREST_FLOOR[level % FOREST_FLOOR.length]!, x + half, height + 0.09, z + half)
  if (cellNoise(x, z, 6) < 0.22 * (size / 2)) {
    pine(b, x + half - 0.4 + cellNoise(x, z, 7) * 0.8, height, z + half - 0.4 + cellNoise(x, z, 8) * 0.8, (0.8 + cellNoise(x, z, 9) * 0.4) * (size / 2) ** 0.5)
  }
}

function leafy(b: Builder, x: number, z: number, s: number) {
  const leaf = ['#6fa83a', '#7cb342', '#5f9a35', '#86bd4a'][Math.floor(cellNoise(x, z, 20) * 4)]!
  b.box(0.3, 0.7, 0.3, '#6d4c33', x, 0.35, z)
    .box(1.3 * s, 0.8 * s, 1.3 * s, leaf, x, 0.7 + 0.4 * s, z)
    .box(0.9 * s, 0.7 * s, 0.9 * s, mixHex(leaf, '#ffffff', 0.12), x, 0.7 + 1.15 * s, z)
}

function pine(b: Builder, x: number, y: number, z: number, s: number) {
  const leaf = cellNoise(x, z, 21) < 0.5 ? '#3f7d3a' : '#4a8a3f'
  b.box(0.26, 0.6, 0.26, '#5d4030', x, y + 0.3, z)
    .box(1.2 * s, 0.6 * s, 1.2 * s, leaf, x, y + 0.6 + 0.3 * s, z)
    .box(0.85 * s, 0.6 * s, 0.85 * s, leaf, x, y + 0.6 + 0.85 * s, z)
    .box(0.5 * s, 0.6 * s, 0.5 * s, mixHex(leaf, '#ffffff', 0.1), x, y + 0.6 + 1.4 * s, z)
}

function bush(b: Builder, x: number, z: number, s: number) {
  const leaf = cellNoise(x, z, 22) < 0.5 ? '#6fa83a' : '#5f9a35'
  b.box(0.8 * s, 0.55 * s, 0.8 * s, leaf, x, 0.28 * s, z).box(0.5 * s, 0.3 * s, 0.5 * s, mixHex(leaf, '#ffffff', 0.15), x, 0.6 * s, z)
}

type HouseSpec = {
  w: number
  d: number
  h: number
  wall: string
  roof: string
  steps?: number
  timber?: boolean
  chimney?: boolean
  stone?: string
}

// A box house with windows and a stepped gable roof. Returns the roof top.
function house(b: Builder, spec: HouseSpec): number {
  const { w, d, h, wall, roof, steps = 4, timber = false, chimney = false, stone = '#a9a59c' } = spec
  b.box(w + 0.3, 0.2, d + 0.3, stone, 0, 0.1, 0).box(w, h, d, wall, 0, 0.2 + h / 2, 0)
  if (timber) {
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      b.box(0.14, h, 0.14, WOOD, (px * w) / 2, 0.2 + h / 2, (pz * d) / 2)
    }
    b.box(w + 0.04, 0.1, d + 0.04, WOOD, 0, 0.2 + h * 0.55, 0)
  }
  b.box(0.5, 0.8, 0.06, WOOD, 0, 0.6, d / 2 + 0.03).box(0.06, 0.06, 0.03, '#d9b54a', 0.14, 0.6, d / 2 + 0.07)
  const windowY = 0.2 + h * 0.62
  for (const wx of [-w * 0.3, w * 0.3]) {
    b.box(0.44, 0.48, 0.05, '#f4f1e8', wx, windowY, d / 2 + 0.02).box(0.3, 0.34, 0.06, '#5aa0a0', wx, windowY, d / 2 + 0.03)
  }
  for (const wz of [-d * 0.22, d * 0.22]) {
    b.box(0.05, 0.48, 0.44, '#f4f1e8', w / 2 + 0.02, windowY, wz).box(0.06, 0.34, 0.3, '#5aa0a0', w / 2 + 0.03, windowY, wz)
  }
  const layer = 0.22
  for (let step = 0; step < steps; step += 1) {
    const depth = (d + 0.6) * (1 - step / steps)
    b.box(w + 0.5, layer, depth, step % 2 ? mixHex(roof, '#000000', 0.08) : roof, 0, 0.2 + h + layer / 2 + step * layer, 0)
  }
  if (chimney) {
    b.box(0.35, 0.6, 0.35, '#9e9a92', w * 0.25, 0.2 + h + steps * layer * 0.6, -d * 0.15)
  }
  return 0.2 + h + steps * layer
}

const GUILD_FLAGS = ['#c9773f', '#dfe6ee', '#c0392b', '#f0b93a']

// One flag on the ridge for each title the guild has earned (Docs/guild.md).
function drawGuildFlags(b: Builder, w: number, ridge: number, rank: number): number {
  const count = Math.min(GUILD_FLAGS.length, rank)
  const span = w * 0.8
  for (let index = 0; index < count; index += 1) {
    const x = count === 1 ? -w * 0.1 : -span / 2 + (span * index) / (count - 1) - 0.15
    const color = GUILD_FLAGS[index]!
    b.box(0.09, 1.3, 0.09, WOOD, x, ridge + 0.5, 0)
    b.box(0.16, 0.12, 0.16, '#ffe27a', x, ridge + 1.2, 0)
    // A swallowtail pennant: two tails past the cloth.
    b.box(0.5, 0.5, 0.06, color, x + 0.3, ridge + 0.85, 0)
    b.box(0.18, 0.17, 0.06, color, x + 0.62, ridge + 1.015, 0).box(0.18, 0.17, 0.06, color, x + 0.62, ridge + 0.685, 0)
    b.box(0.2, 0.2, 0.08, index === 1 ? '#3f6fa8' : '#fff4d0', x + 0.28, ridge + 0.85, 0)
  }
  return ridge + 1.3
}

export type BuiltLot = { group: THREE.Group; top: number }

// Draws a lot: empty plot, construction site, or the building at its level.
export function buildLot(id: BuildingId, level: number, constructing: boolean, rank = 0): BuiltLot {
  const lot = LOTS[id]
  const b = new Builder()
  let top = 0.6
  if (level <= 0) {
    drawEmptyLot(b, lot)
    if (constructing) {
      b.box(lot.w * 0.9, 0.6, lot.d * 0.9, '#d8cbb0', 0, 0.3, 0)
      top = drawScaffold(b, lot, 1.2)
    }
  } else {
    top = drawBuilding(b, id, lot, level)
    if (id === 'guild' && rank > 0) {
      top = drawGuildFlags(b, lot.w, top, rank)
    }
    if (constructing) {
      top = Math.max(top, drawScaffold(b, lot, top - 0.2))
    }
  }
  const group = b.build()
  if (id === 'fountain' && level > 0) {
    group.add(fountainWater(level))
  }
  if (id === 'alchemy' && level > 0) {
    const grow = level - 1
    group.add(alchemySmoke(level, lot.w - 0.6 + Math.min(0.6, grow * 0.3), lot.d - 0.4 + Math.min(0.4, grow * 0.2)))
  }
  if (id === 'magic' && level > 0) {
    group.add(magicCrystals(level))
  }
  // A standing building is drawn with its front wall on the porch, so the
  // doorstep meets the door (Docs/layout.md L4b). Empty plots stay centred.
  const body = BODIES[id]
  const rot = lot.rot ?? 0
  const at = level > 0 && id !== 'fountain' && body ? againstPorch(body, rot, frontOf(id, lot, level)) : lot
  group.position.set(at.x, 0, at.z)
  group.rotation.y = (-rot * Math.PI) / 2
  return { group, top }
}

const LODGE_LOOK: Record<LodgeKind, { wall: string; roof: string; h: number }> = {
  cottage: { wall: '#f1e4c8', roof: '#c8735a', h: 1.0 },
  lodge: { wall: '#e3d3b4', roof: '#6c8fb3', h: 1.35 },
  manor: { wall: '#efe7d6', roof: '#7a5c8e', h: 1.7 },
}

// A lodge: a fenced plot with scaffolding while it goes up, then a small house.
export function buildLodgeModel(view: LodgeView): BuiltLot {
  const b = new Builder()
  const { lot } = view
  let top = 0.6
  if (!view.built) {
    drawEmptyLot(b, lot)
    b.box(lot.w * 0.9, 0.5, lot.d * 0.9, '#d8cbb0', 0, 0.25, 0)
    top = drawScaffold(b, lot, 1.1)
  } else {
    const look = LODGE_LOOK[view.kind]
    top = house(b, { w: lot.w, d: lot.d, h: look.h, wall: look.wall, roof: look.roof, steps: view.kind === 'cottage' ? 3 : 4, chimney: view.kind !== 'cottage' })
  }
  const group = b.build()
  const at = view.built ? againstPorch(view.body, view.rot, lot.d / 2) : lot
  group.position.set(at.x, 0, at.z)
  group.rotation.y = (-view.rot * Math.PI) / 2
  return { group, top }
}

const STONE = '#c5c9ce'
const RIM = '#9aa0a6'
const GOLD = '#e2b340'

// A wider basin at each level: one bowl, a second tier, a statue, then gold trim.
function drawFountain(b: Builder, level: number): number {
  const bowl = 0.7 + level * 0.08
  const trim = level >= 4 ? GOLD : RIM
  basin(b, bowl * 2.2, bowl * 2.2, 0.42, 0.12, STONE, trim)
  if (level >= 2) {
    basin(b, bowl * 1.25, bowl * 1.25, 0.38, 0.58, STONE, trim)
  }
  if (level >= 3) {
    b.box(0.22, 0.55, 0.16, '#d7c4a8', 0, 1.15, 0)
    b.box(0.18, 0.18, 0.16, '#f0d2b0', 0, 1.5, 0)
    b.box(0.08, 0.28, 0.08, '#d7c4a8', -0.18, 1.15, 0)
    b.box(0.08, 0.28, 0.08, '#d7c4a8', 0.18, 1.15, 0)
  }
  if (level >= 4) {
    b.box(0.28, 0.06, 0.28, GOLD, 0, 1.66, 0)
  }
  return level >= 3 ? 1.8 : level >= 2 ? 1.1 : 0.55
}

// Four walls around an open floor, so the water in the middle stays visible.
function basin(b: Builder, w: number, d: number, h: number, y: number, wall: string, trim: string) {
  const lip = 0.14
  b.box(w, 0.08, d, wall, 0, y, 0)
  b.box(w, h, lip, wall, 0, y + h / 2, d / 2 - lip / 2)
  b.box(w, h, lip, wall, 0, y + h / 2, -d / 2 + lip / 2)
  b.box(lip, h, d, wall, w / 2 - lip / 2, y + h / 2, 0)
  b.box(lip, h, d, wall, -w / 2 + lip / 2, y + h / 2, 0)
  b.box(w + 0.08, 0.06, lip, trim, 0, y + h, d / 2)
  b.box(w + 0.08, 0.06, lip, trim, 0, y + h, -d / 2)
  b.box(lip, 0.06, d + 0.08, trim, w / 2, y + h, 0)
  b.box(lip, 0.06, d + 0.08, trim, -w / 2, y + h, 0)
}

// Translucent water and a jet the scene bobs. Materials are listed so the lot can free them.
function fountainWater(level: number): THREE.Group {
  const group = new THREE.Group()
  const materials: THREE.Material[] = []
  const material = (color: number, opacity: number) => {
    const entry = new THREE.MeshBasicMaterial({ color, transparent: true, opacity })
    materials.push(entry)
    return entry
  }
  const bowl = 0.62 + level * 0.1
  const pool = new THREE.Mesh(new THREE.BoxGeometry(bowl * 1.5, 0.1, bowl * 1.5), material(0x5eb6e8, 0.72))
  pool.position.y = 0.28
  group.add(pool)
  const jet = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42 + level * 0.06, 0.1), material(0x9fd4f5, 0.8))
  jet.name = 'jet'
  jet.position.y = 0.62
  jet.userData.baseY = jet.position.y
  group.add(jet)
  if (level >= 2) {
    const upper = new THREE.Mesh(new THREE.BoxGeometry(bowl * 0.95, 0.06, bowl * 0.95), material(0x7ec8ef, 0.5))
    upper.position.y = 0.9
    group.add(upper)
    const upperJet = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.08), material(0xc6ebff, 0.85))
    upperJet.name = 'jet'
    upperJet.position.y = 1.12
    upperJet.userData.baseY = upperJet.position.y
    group.add(upperJet)
  }
  group.userData.materials = materials
  return group
}

// A timber shed, a cauldron, and a chimney. Smoke is added beside the merged mesh.
function drawAlchemy(b: Builder, w: number, d: number, level: number): number {
  const top = house(b, { w, d, h: 1.35 + (level - 1) * 0.15, wall: '#d7c4a2', roof: '#3f6b4a', timber: true, chimney: true })
  const front = d / 2 + 0.55
  b.box(0.95, 0.42, 0.8, '#3e4248', -0.15, 0.32, front)
  b.box(1.05, 0.14, 0.9, '#2c3036', -0.15, 0.56, front)
  b.box(0.7, 0.12, 0.55, '#3faf4a', -0.15, 0.62, front)
  b.box(0.22, 0.28, 0.18, '#c9a36b', 0.45, 0.2, front)
  if (level >= 2) {
    for (const [x, color] of [[0.55, '#8fd4ef'], [0.78, '#d7c4ff'], [1.01, '#f0e06a']] as const) {
      b.box(0.14, 0.32, 0.14, color, x, 0.7, front - 0.1)
      b.box(0.1, 0.06, 0.1, '#8a5a32', x, 0.88, front - 0.1)
    }
    b.box(0.85, 0.1, 0.28, '#6b4630', 0.78, 0.5, front - 0.1)
  }
  if (level >= 3) {
    b.box(0.4, 0.18, 0.08, '#d9b54a', -w * 0.28, 1.2, d / 2 + 0.06)
  }
  if (level >= 4) {
    b.box(0.55, 0.55, 0.55, '#3e4248', w * 0.32, 0.4, front - 0.15)
    b.box(0.4, 0.14, 0.4, '#6fbf4a', w * 0.32, 0.7, front - 0.15, { glow: true })
    b.box(0.18, 0.28, 0.18, '#a8ef7a', w * 0.32, 0.9, front - 0.15, { glow: true })
    for (const x of [-0.55, -0.3, -0.05]) {
      b.box(0.1, 0.1, 0.1, '#ffe27a', x, 1.35, d / 2 + 0.08, { glow: true })
    }
  }
  return top + 0.4
}

function drawMagic(b: Builder, w: number, d: number, level: number): number {
  const top = house(b, { w, d, h: 1.4 + (level - 1) * 0.15, wall: '#d8cce8', roof: '#6b4aa8', timber: true })
  b.box(0.5, 0.9, 0.5, '#5a4680', w * 0.28, top + 0.2, -d * 0.15)
  b.box(0.28, 0.28, 0.28, '#c79bff', w * 0.28, top + 0.75, -d * 0.15, { glow: true })
  b.box(0.7, 0.12, 0.2, '#4a3a68', 0, 0.55, d / 2 + 0.05)
  if (level >= 2) {
    b.box(0.35, 0.08, 0.55, '#8a6ab8', -w * 0.3, 0.7, d * 0.2)
    for (const x of [-0.45, -0.25, -0.05]) {
      b.box(0.1, 0.22, 0.1, '#e6d4ff', x, 0.88, d * 0.2, { glow: true })
    }
  }
  if (level >= 3) {
    b.box(0.4, 0.18, 0.08, '#d9b54a', -w * 0.25, 1.2, d / 2 + 0.05)
  }
  if (level >= 4) {
    b.box(0.7, 1.15, 0.7, '#4a3a68', w * 0.28, top + 0.35, -d * 0.15)
    b.box(0.4, 0.4, 0.4, '#e6d4ff', w * 0.28, top + 1.05, -d * 0.15, { glow: true })
    b.box(0.16, 0.5, 0.16, '#ffe27a', w * 0.28, top + 1.4, -d * 0.15, { glow: true })
    b.box(0.08, 1.2, 0.08, WOOD, -w * 0.4, 0.7, d / 2 + 0.25)
    b.box(0.36, 0.28, 0.05, '#9b6bff', -w * 0.22, 1.15, d / 2 + 0.28)
  }
  return top + (level >= 4 ? 1.6 : 1)
}

// Open sand yard with a shed, scarecrow and wooden-sword rack (Docs/skills.md).
function drawTraining(b: Builder, w: number, d: number, level: number): number {
  const sand = '#e2c48a'
  const post = '#6b4a33'
  b.box(w * 0.95, 0.08, d * 0.95, sand, 0, 0.06, 0)
  b.box(w * 0.7, 0.05, d * 0.55, '#d4b474', 0.1, 0.1, 0.15)
  // Small open shed at the back.
  const shedH = 1.15 + (level - 1) * 0.2
  b.box(w * 0.7, shedH, 0.12, '#c9b48a', 0, shedH / 2 + 0.08, -d * 0.42)
  b.box(0.12, shedH, d * 0.35, '#c9b48a', -w * 0.32, shedH / 2 + 0.08, -d * 0.28)
  b.box(0.12, shedH, d * 0.35, '#c9b48a', w * 0.32, shedH / 2 + 0.08, -d * 0.28)
  b.box(w * 0.82, 0.12, d * 0.45, '#8a5a32', 0, shedH + 0.14, -d * 0.3)
  // Scarecrow.
  b.box(0.12, 1.1, 0.12, post, 0.55, 0.6, -0.35)
  b.box(0.7, 0.12, 0.12, post, 0.55, 1.05, -0.35)
  b.box(0.28, 0.28, 0.28, '#e8d4a8', 0.55, 1.35, -0.35)
  b.box(0.08, 0.08, 0.04, '#3a2a20', 0.48, 1.38, -0.2)
  b.box(0.08, 0.08, 0.04, '#3a2a20', 0.62, 1.38, -0.2)
  b.box(0.45, 0.5, 0.2, '#c4a574', 0.55, 0.85, -0.35)
  // Wooden sword rack.
  b.box(0.08, 0.9, 0.08, post, -0.85, 0.5, 0.2)
  b.box(0.08, 0.9, 0.08, post, -0.45, 0.5, 0.2)
  b.box(0.55, 0.08, 0.08, post, -0.65, 0.85, 0.2)
  b.box(0.08, 0.55, 0.08, '#9a7450', -0.75, 0.7, 0.28, { rz: 0.35 })
  b.box(0.08, 0.55, 0.08, '#9a7450', -0.55, 0.7, 0.28, { rz: -0.25 })
  if (level >= 2) {
    b.box(0.08, 0.55, 0.08, '#9a7450', -0.65, 0.7, 0.35, { rz: 0.1 })
    b.box(0.9, 0.08, 0.5, '#6b4a33', 0, 0.12, 0.7)
  }
  if (level >= 3) {
    b.box(0.35, 0.35, 0.35, '#c9b48a', w * 0.35, 0.3, d * 0.3)
    b.box(0.2, 0.5, 0.08, post, w * 0.35, 0.55, d * 0.3)
    b.box(0.4, 0.18, 0.08, '#d9b54a', -w * 0.2, shedH * 0.7, -d * 0.35)
  }
  if (level >= 4) {
    b.box(0.9, 0.12, 0.55, '#8a5a32', 0.1, 0.14, 0.55)
    b.box(0.55, 0.08, 0.55, '#c45c3a', 0.1, 0.2, 0.55)
    b.box(0.08, 1.35, 0.08, post, -w * 0.4, 0.75, -d * 0.15)
    b.box(0.42, 0.32, 0.05, '#e2b340', -w * 0.22, 1.25, -d * 0.15)
    for (const x of [-0.35, 0, 0.35]) {
      b.box(0.1, 0.1, 0.1, '#ffe27a', x, shedH + 0.22, -d * 0.28, { glow: true })
    }
  }
  return shedH + 0.3
}

function magicCrystals(level: number): THREE.Group {
  const group = new THREE.Group()
  const materials: THREE.Material[] = []
  const add = (x: number, y: number, z: number, size: number, hex: number) => {
    const material = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.85 })
    materials.push(material)
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size * 1.4, size), material)
    mesh.name = 'crystal'
    mesh.position.set(x, y, z)
    mesh.userData.baseY = y
    group.add(mesh)
  }
  add(0.85, 1.55, 0.35, 0.22, 0xb48cff)
  add(-0.7, 1.85, 0.15, 0.18, 0xd7c4ff)
  add(0.2, 2.15, -0.45, 0.16, 0x9fe8ff)
  if (level >= 2) {
    add(-0.2, 2.45, 0.55, 0.14, 0xe6d4ff)
  }
  if (level >= 3) {
    add(0.55, 2.7, -0.2, 0.2, 0xffe56a)
  }
  if (level >= 4) {
    add(-0.55, 2.95, 0.1, 0.18, 0xffc8ff)
    add(0.35, 3.15, 0.35, 0.16, 0xffe27a)
  }
  group.userData.materials = materials
  return group
}

function alchemySmoke(level: number, w: number, d: number): THREE.Group {
  const group = new THREE.Group()
  const materials: THREE.Material[] = []
  const h = 1.35 + (level - 1) * 0.15
  const stack = 0.2 + h + 4 * 0.22 * 0.6 + 0.35
  const puff = (x: number, y: number, z: number, size: number) => {
    const material = new THREE.MeshBasicMaterial({ color: 0xd5ddd4, transparent: true, opacity: 0.72 })
    materials.push(material)
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.7, size), material)
    mesh.name = 'smoke'
    mesh.position.set(w * 0.25 + x, stack + y, -d * 0.15 + z)
    mesh.userData.baseY = mesh.position.y
    group.add(mesh)
  }
  puff(0, 0.15, 0, 0.34)
  puff(0.16, 0.42, -0.08, 0.42)
  puff(-0.06, 0.68, 0.1, 0.3)
  if (level >= 2) {
    puff(0.22, 0.95, -0.16, 0.26)
  }
  if (level >= 4) {
    puff(-0.12, 1.15, 0.12, 0.3)
    puff(0.1, 1.4, -0.05, 0.22)
  }
  group.userData.materials = materials
  return group
}

function drawEmptyLot(b: Builder, lot: Lot) {
  b.box(lot.w + 0.4, 0.04, lot.d + 0.4, '#cdb48a', 0, 0.02, 0)
  const hx = lot.w / 2 + 0.1
  const hz = lot.d / 2 + 0.1
  for (const [px, pz] of [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]] as const) {
    b.box(0.08, 0.45, 0.08, '#b08856', px, 0.22, pz)
  }
  b.box(lot.w + 0.2, 0.025, 0.025, '#e8dcc0', 0, 0.38, hz).box(lot.w + 0.2, 0.025, 0.025, '#e8dcc0', 0, 0.38, -hz)
  b.box(0.025, 0.025, lot.d + 0.2, '#e8dcc0', hx, 0.38, 0).box(0.025, 0.025, lot.d + 0.2, '#e8dcc0', -hx, 0.38, 0)
}

function drawScaffold(b: Builder, lot: Lot, height: number): number {
  const hx = lot.w / 2 + 0.3
  const hz = lot.d / 2 + 0.3
  const pole = '#b08856'
  for (const [px, pz] of [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz]] as const) {
    b.box(0.1, height, 0.1, pole, px, height / 2, pz)
  }
  for (const y of [height * 0.45, height * 0.95]) {
    b.box(lot.w + 0.7, 0.08, 0.22, pole, 0, y, hz).box(lot.w + 0.7, 0.08, 0.22, pole, 0, y, -hz)
    b.box(0.22, 0.08, lot.d + 0.7, pole, hx, y, 0).box(0.22, 0.08, lot.d + 0.7, pole, -hx, y, 0)
  }
  b.box(0.45, 0.35, 0.45, '#9c7448', hx + 0.5, 0.18, hz + 0.2).box(0.9, 0.12, 0.3, '#c9a36b', hx + 0.3, 0.06, hz + 0.7)
  return height + 0.1
}

// How far the front wall stands in front of a drawn building's middle.
function frontOf(id: BuildingId, lot: Lot, level: number): number {
  const d = lot.d - 0.4 + Math.min(0.4, (level - 1) * 0.2)
  return (id === 'house' ? d - HOME_SPREAD.d : d) / 2
}

function drawBuilding(b: Builder, id: BuildingId, lot: Lot, level: number): number {
  const grow = level - 1
  const w = lot.w - 0.6 + Math.min(0.6, grow * 0.3)
  const d = lot.d - 0.4 + Math.min(0.4, grow * 0.2)
  if (id === 'hall') {
    const top = house(b, { w, d, h: 1.8 + grow * 0.35, wall: '#b9b6ad', roof: '#5b6570', steps: 3, stone: '#8f8b83' })
    for (const bx of [-w * 0.28, w * 0.28]) {
      b.box(0.3, 1.0, 0.05, '#c0392b', bx, 1.4, d / 2 + 0.05).box(0.34, 0.06, 0.07, '#d9b54a', bx, 1.92, d / 2 + 0.05)
    }
    if (level >= 2) {
      b.box(1.0, 1.0, 1.0, '#b9b6ad', -w * 0.3, top + 0.5, -d * 0.1).box(1.2, 0.2, 1.2, '#5b6570', -w * 0.3, top + 1.1, -d * 0.1)
      return top + 1.2
    }
    return top
  }
  if (id === 'inn') {
    const top = house(b, { w, d, h: 1.8 + grow * 0.35, wall: '#c99c6a', roof: '#e07b5f', timber: true, chimney: true })
    b.box(0.06, 0.06, 0.5, WOOD, w * 0.32, 1.25, d / 2 + 0.25).box(0.45, 0.32, 0.05, '#e9d6a8', w * 0.32, 1.05, d / 2 + 0.48)
    let peak = top
    if (level >= 3) {
      const story = 0.7
      b.box(w * 0.72, story, d * 0.65, '#c99c6a', 0, top + story / 2, -0.05)
      b.box(w * 0.86, 0.14, d * 0.78, '#e07b5f', 0, top + story + 0.07, -0.05)
      b.box(0.28, 0.22, 0.06, '#5aa0a0', -w * 0.18, top + story * 0.4, d * 0.3)
      b.box(0.28, 0.22, 0.06, '#5aa0a0', w * 0.18, top + story * 0.4, d * 0.3)
      b.box(0.08, 1.1, 0.08, WOOD, -w * 0.4, 0.7, d / 2 + 0.35)
      b.box(0.36, 0.28, 0.05, '#e2b340', -w * 0.22, 1.15, d / 2 + 0.35)
      peak = top + story + 0.14
    }
    return peak
  }
  if (id === 'house') {
    // The lot holds the wings and yard; the core is the old 3 x 2.6.
    return drawHome(b, w - HOME_SPREAD.w, d - HOME_SPREAD.d, level)
  }
  if (id === 'fountain') {
    return drawFountain(b, level)
  }
  if (id === 'guild') {
    const top = house(b, { w, d, h: 1.6 + grow * 0.3, wall: '#e2dccb', roof: '#4f7fb5', timber: true })
    b.box(0.08, 2.4, 0.08, '#5d4433', w / 2 + 0.3, 1.2, d / 2).box(0.5, 0.35, 0.03, '#3f6fa8', w / 2 + 0.55, 2.2, d / 2)
    b.box(0.8, 0.6, 0.06, '#9c7448', -w * 0.3, 0.7, d / 2 + 0.35).box(0.06, 0.7, 0.06, WOOD, -w * 0.3 - 0.35, 0.35, d / 2 + 0.35).box(0.06, 0.7, 0.06, WOOD, -w * 0.3 + 0.35, 0.35, d / 2 + 0.35)
    let peak = Math.max(top, 2.4)
    if (level >= 5) {
      b.box(0.08, 1.2, 0.08, WOOD, -w / 2 - 0.25, 0.7, d / 2)
      b.box(0.42, 0.32, 0.04, '#e2b340', -w / 2 - 0.05, 1.15, d / 2)
      b.box(0.5, 0.16, 0.08, '#d9b54a', 0, 1.55, d / 2 + 0.04)
      b.box(0.18, 0.18, 0.06, '#ffe27a', 0, 1.55, d / 2 + 0.08, { glow: true })
      peak = Math.max(peak, 1.75)
    }
    return peak
  }
  if (id === 'school') {
    return drawSchool(b, w, d, level)
  }
  if (id === 'alchemy') {
    return drawAlchemy(b, w, d, level)
  }
  if (id === 'magic') {
    return drawMagic(b, w, d, level)
  }
  if (id === 'training') {
    return drawTraining(b, w, d, level)
  }
  if (id === 'market') {
    return drawMarket(b, w, d, level)
  }
  if (id === 'tavern') {
    return drawTavern(b, w, d, level)
  }
  if (id === 'legends') {
    return drawLegends(b, w, d, level)
  }
  if (id === 'spring') {
    return drawSpring(b, w, d, level)
  }
  if (id === 'retreat') {
    return drawRetreat(b, w, d, level)
  }
  if (id === 'smith') {
    const top = house(b, { w, d, h: 1.4 + grow * 0.25, wall: '#9a7a5c', roof: '#6d6d6d', steps: 3 })
    b.box(0.6, 1.3, 0.6, '#7d7a74', -w * 0.3, top + 0.2, -d * 0.15).box(0.36, 0.2, 0.36, '#ff8a3d', -w * 0.3, top + 0.86, -d * 0.15, { glow: true })
    b.box(0.5, 0.25, 0.3, '#4a4d54', w * 0.35, 0.55, d / 2 + 0.6).box(0.25, 0.3, 0.2, '#3a3d44', w * 0.35, 0.27, d / 2 + 0.6)
    b.box(0.3, 0.3, 0.06, '#ff9d4d', -w * 0.3, 0.45, d / 2 + 0.04, { glow: true })
    let peak = top + 1
    if (level >= 4) {
      b.box(0.85, 1.55, 0.85, '#6a6864', -w * 0.3, top + 0.35, -d * 0.15)
      b.box(0.5, 0.28, 0.5, '#ff6a3a', -w * 0.3, top + 1.15, -d * 0.15, { glow: true })
      b.box(0.28, 0.45, 0.28, '#ffd36b', -w * 0.3, top + 1.45, -d * 0.15, { glow: true })
      peak = top + 1.7
    }
    if (level >= 5) {
      b.box(0.55, 0.22, 0.35, '#d9b54a', w * 0.32, 0.72, d / 2 + 0.55)
      b.box(0.22, 0.45, 0.22, '#ffe27a', w * 0.32, 0.55, d / 2 + 0.55, { glow: true })
      b.box(0.4, 0.14, 0.08, '#d9b54a', 0, 1.25, d / 2 + 0.04)
      peak = Math.max(peak, 1.4)
    }
    return peak
  }
  return drawTemple(b, w, d, grow)
}

// What the wings and yard add around the house core (lot = core + this).
const HOME_SPREAD = { w: 2.4, d: 1.3 }
const HOME_WALL = '#efe3c4'
const HOME_ROOF = '#9a98e2'

// Level 1 is one storey. 2 adds a floor, 3 a side wing, 4 a yard and fence.
function drawHome(b: Builder, w: number, d: number, level: number): number {
  const top = house(b, { w, d, h: 1.3, wall: HOME_WALL, roof: HOME_ROOF })
  let peak = top
  if (level >= 2) {
    const story = 0.85
    b.box(w * 0.7, story, d * 0.68, HOME_WALL, 0, top + story / 2, 0)
    b.box(w * 0.82, 0.16, d * 0.8, HOME_ROOF, 0, top + story + 0.08, 0)
    b.box(0.32, 0.28, 0.06, '#5aa0a0', 0, top + story * 0.45, d * 0.34)
    peak = top + story + 0.16
  }
  if (level >= 3) {
    const wingX = w / 2 + 0.62
    b.box(1.15, 1.05, d * 0.72, HOME_WALL, wingX, 0.72, 0.05)
    b.box(1.4, 0.16, d * 0.88, HOME_ROOF, wingX, 1.32, 0.05)
    b.box(0.32, 0.55, 0.06, WOOD, wingX, 0.48, d * 0.36)
    b.box(0.22, 0.22, 0.05, '#5aa0a0', wingX + 0.28, 0.85, d * 0.36)
  }
  if (level >= 4) {
    const fx = w / 2 + 0.75
    const fz = d / 2 + 0.55
    b.box(fx * 2, 0.05, fz * 2, '#d3c4a2', 0, 0.05, 0.1)
    const post = '#8d6a45'
    const rail = '#efe6d4'
    for (const px of [-fx, fx]) {
      for (const pz of [-fz, fz]) {
        b.box(0.08, 0.42, 0.08, post, px, 0.26, pz + 0.1)
      }
    }
    b.box(fx * 2, 0.06, 0.05, rail, 0, 0.34, -fz + 0.1)
    b.box(0.05, 0.06, fz * 2, rail, -fx, 0.34, 0.1)
    b.box(0.05, 0.06, fz * 2, rail, fx, 0.34, 0.1)
    b.box(fx * 0.62, 0.06, 0.05, rail, -fx * 0.58, 0.34, fz + 0.1)
    b.box(fx * 0.62, 0.06, 0.05, rail, fx * 0.58, 0.34, fz + 0.1)
  }
  if (level >= 5) {
    const wingX = -(w / 2 + 0.62)
    b.box(1.1, 1.0, d * 0.68, HOME_WALL, wingX, 0.7, 0.05)
    b.box(1.3, 0.14, d * 0.82, HOME_ROOF, wingX, 1.28, 0.05)
    b.box(0.28, 0.5, 0.06, WOOD, wingX, 0.45, d * 0.34)
    b.box(0.2, 0.2, 0.05, '#5aa0a0', wingX - 0.25, 0.85, d * 0.34)
  }
  if (level >= 6) {
    const second = top + 0.85 + 0.16
    const story = 0.7
    b.box(w * 0.6, story, d * 0.55, HOME_WALL, 0, second + story / 2, 0)
    b.box(w * 0.72, 0.14, d * 0.68, HOME_ROOF, 0, second + story + 0.07, 0)
    b.box(0.26, 0.2, 0.05, '#5aa0a0', 0, second + story * 0.4, d * 0.26)
    b.box(0.16, 0.16, 0.16, '#ffe27a', 0, second + story + 0.22, 0, { glow: true })
    peak = second + story + 0.3
  }
  return peak
}

// Newest graves, up to 12. Older ones are left off the plot.
export function buildCemetery(graves: { legend?: boolean }[]): THREE.Group {
  const shown = graves.slice(-12)
  const b = new Builder()
  b.box(3.4, 0.08, 2.6, '#6f8f58', 0, 0.06, 0)
  shown.forEach((grave, index) => {
    const col = index % 4
    const row = Math.floor(index / 4)
    const x = (col - 1.5) * 0.72
    const z = (row - 1) * 0.72
    const stone = grave.legend ? '#e2b340' : '#e7e1d6'
    const trim = grave.legend ? '#c48a12' : '#b7b1a6'
    b.box(0.36, 0.08, 0.18, trim, x, 0.12, z)
    b.box(0.26, 0.5, 0.08, stone, x, 0.4, z)
    b.box(0.12, 0.08, 0.1, trim, x, 0.62, z)
  })
  const group = b.build()
  // The quiet south-east corner, clear of every lot.
  group.position.set(10.2, 0, 9.4)
  return group
}

// The family district (Docs/bloodline.md 5): each house's estate stands on
// its own spot of the grid (Docs/layout.md L9), first on the free east strip.
// It grows with its level and flies the house colour.
export type EstateView = { houseId: string; estate: number; color: string; building: boolean }

export function buildFamilyDistrict(estates: EstateView[]): THREE.Group {
  const b = new Builder()
  for (const owned of estates) {
    const spot = ESTATE_SPOTS.find((entry) => entry.houseId === owned.houseId)
    if (!spot) continue
    const { lot } = spot
    const local: Lot = { x: 0, z: 0, w: lot.w, d: lot.d }
    b.within(lot.x, 0, lot.z, 0, (-spot.rot * Math.PI) / 2, 0, () => {
      const peak = owned.estate > 0 ? drawEstate(b, local, owned.estate, owned.color) : drawCamp(b, local, owned.color)
      if (owned.building) drawScaffold(b, local, Math.max(1.2, peak - 0.2))
    })
  }
  const group = b.build()
  group.userData.district = true
  return group
}

// One estate by itself, for the family picture (2026-12-26).
export function buildEstateModel(level: number, color: string): THREE.Group {
  const b = new Builder()
  const { w, d } = splitPorch({ x: 0, z: 0, ...estateFootprint(0) }, 0).body
  const lot: Lot = { x: 0, z: 0, w: w - 0.6, d: d - 0.3 }
  if (level > 0) drawEstate(b, lot, level, color)
  else drawCamp(b, lot, color)
  return b.build()
}

// A founded house with no estate yet: a tent and its banner.
function drawCamp(b: Builder, lot: Lot, color: string): number {
  b.box(lot.w + 0.2, 0.04, lot.d + 0.2, '#cdb48a', 0, 0.02, 0)
  b.box(1.4, 0.7, 1.2, color, -0.5, 0.35, 0).box(1.1, 0.35, 1.0, mixHex(color, '#000000', 0.15), -0.5, 0.85, 0)
  b.box(0.4, 0.5, 0.04, '#3a2a20', -0.5, 0.25, 0.61)
  banner(b, lot.w / 2 - 0.35, -lot.d / 2 + 0.35, 1.6, color)
  return 1.2
}

// Lv1 cottage, Lv2 a second floor, Lv3 a wing, Lv4 a walled yard, Lv5 a tower.
function drawEstate(b: Builder, lot: Lot, level: number, color: string): number {
  const roof = mixHex(color, '#3a2a20', 0.25)
  const wall = level >= 4 ? '#f2ead8' : '#e9dcc0'
  const w = 1.8 + Math.min(level, 3) * 0.15
  const d = 1.5 + Math.min(level, 3) * 0.1
  let peak = 0
  b.within(-0.35, 0, 0.1, 0, 0, 0, () => {
    const top = house(b, { w, d, h: 1.05, wall, roof, timber: level <= 2, chimney: level >= 2 })
    peak = top
    if (level >= 2) {
      const story = 0.8
      b.box(w * 0.74, story, d * 0.7, wall, 0, top + story / 2, 0)
      b.box(w * 0.86, 0.16, d * 0.84, roof, 0, top + story + 0.08, 0)
      b.box(0.3, 0.28, 0.06, '#5aa0a0', 0, top + story * 0.45, d * 0.36)
      peak = top + story + 0.16
    }
  })
  if (level >= 3) {
    const wx = -0.35 - w / 2 - 0.5
    b.box(0.9, 0.95, d * 0.75, wall, wx, 0.68, 0.15).box(1.1, 0.16, d * 0.9, roof, wx, 1.23, 0.15)
    b.box(0.2, 0.22, 0.05, '#5aa0a0', wx, 0.8, 0.15 + d * 0.38)
  }
  if (level >= 4) {
    const hx = lot.w / 2 + 0.05
    const hz = lot.d / 2 + 0.05
    const stone = '#b9b2a6'
    b.box(lot.w + 0.1, 0.36, 0.14, stone, 0, 0.18, -hz)
    b.box(0.14, 0.36, lot.d + 0.1, stone, -hx, 0.18, 0).box(0.14, 0.36, lot.d + 0.1, stone, hx, 0.18, 0)
    b.box(lot.w * 0.35, 0.36, 0.14, stone, -lot.w * 0.32, 0.18, hz).box(lot.w * 0.35, 0.36, 0.14, stone, lot.w * 0.32, 0.18, hz)
  }
  if (level >= 5) {
    const tx = lot.w / 2 - 0.55
    const tz = -lot.d / 2 + 0.55
    b.box(0.7, 2.6, 0.7, wall, tx, 1.3, tz).box(0.86, 0.14, 0.86, GOLD, tx, 2.67, tz)
    b.box(0.6, 0.45, 0.6, roof, tx, 2.96, tz).box(0.34, 0.3, 0.34, roof, tx, 3.33, tz)
    b.box(0.2, 0.26, 0.05, '#5aa0a0', tx, 1.9, tz + 0.36)
    banner(b, tx, tz, 3.5, color)
    peak = Math.max(peak, 3.9)
  } else {
    banner(b, lot.w / 2 - 0.35, -lot.d / 2 + 0.35, 1.6 + level * 0.25, color)
  }
  return Math.max(peak, 1.6 + level * 0.25)
}

function banner(b: Builder, x: number, z: number, height: number, color: string) {
  b.box(0.07, height, 0.07, '#5c3b22', x, height / 2, z)
    .box(0.05, 0.5, 0.42, color, x, height - 0.32, z + 0.24)
    .box(0.06, 0.08, 0.44, GOLD, x, height - 0.04, z + 0.24)
}

// Tent stalls at Lv1, more stalls and a sign at Lv2, a roofed hall with flags at Lv3.
function drawMarket(b: Builder, w: number, d: number, level: number): number {
  const plank = '#c9a36b'
  b.box(w * 0.98, 0.08, d * 0.98, plank, 0, 0.06, 0)
  b.box(w * 0.7, 0.04, d * 0.55, '#d4b474', 0, 0.1, 0.15)
  drawStall(b, -w * 0.3, 0.05, '#e85d4c', '#f4f0e4')
  drawStall(b, w * 0.28, 0.1, '#4a7eb5', '#f4f0e4')
  // Goods out front.
  b.box(0.34, 0.28, 0.34, '#8a5a32', -0.55, 0.22, d * 0.38)
  b.box(0.28, 0.22, 0.28, '#6b4a33', -0.2, 0.2, d * 0.4)
  b.box(0.38, 0.2, 0.26, '#d4b474', 0.25, 0.18, d * 0.42)
  b.box(0.26, 0.32, 0.26, '#7a5236', 0.6, 0.24, d * 0.32)
  b.box(0.22, 0.18, 0.22, '#c4a574', 0.55, 0.48, d * 0.32)
  let peak = 1.2
  if (level >= 2) {
    drawStall(b, 0, -0.35, '#3f6b4a', '#efe6d4')
    b.box(0.08, 1.15, 0.08, WOOD, w * 0.05, 0.7, d / 2 + 0.15)
    b.box(0.72, 0.42, 0.06, '#e2b340', w * 0.05, 1.25, d / 2 + 0.18)
    b.box(0.5, 0.08, 0.04, '#8a5a32', w * 0.05, 1.08, d / 2 + 0.2)
    b.box(0.3, 0.24, 0.3, '#9c7448', -w * 0.4, 0.22, -d * 0.35)
    peak = 1.5
  }
  if (level >= 3) {
    const posts = [
      [-w * 0.42, -d * 0.4],
      [w * 0.42, -d * 0.4],
      [-w * 0.42, d * 0.28],
      [w * 0.42, d * 0.28],
    ] as const
    const roofH = 1.55
    for (const [px, pz] of posts) {
      b.box(0.12, roofH, 0.12, WOOD, px, roofH / 2 + 0.08, pz)
    }
    b.box(w * 0.98, 0.14, d * 0.88, '#c45c3a', 0, roofH + 0.16, -0.05)
    b.box(w * 0.7, 0.08, d * 0.55, '#a84830', 0, roofH + 0.28, -0.05)
    // Flags on the back posts.
    b.box(0.07, 0.85, 0.07, WOOD, -w * 0.42, roofH + 0.45, -d * 0.4)
    b.box(0.38, 0.26, 0.04, '#e2b340', -w * 0.22, roofH + 0.8, -d * 0.4)
    b.box(0.07, 0.85, 0.07, WOOD, w * 0.42, roofH + 0.45, -d * 0.4)
    b.box(0.38, 0.26, 0.04, '#4a7eb5', w * 0.22, roofH + 0.8, -d * 0.4)
    peak = roofH + 1.05
  }
  if (level >= 4) {
    drawStall(b, -w * 0.15, 0.35, '#d9b54a', '#efe6d4')
    b.box(0.55, 0.45, 0.45, '#9c7448', w * 0.35, 0.35, -d * 0.2)
    b.box(0.4, 0.2, 0.35, '#c9a36b', w * 0.35, 0.65, -d * 0.2)
    for (const x of [-0.6, -0.2, 0.2, 0.6]) {
      b.box(0.1, 0.1, 0.1, '#ffe27a', x, 1.75, -0.05, { glow: true })
    }
    peak = Math.max(peak, 1.9)
  }
  return peak
}

function drawStall(b: Builder, x: number, z: number, stripeA: string, stripeB: string) {
  b.box(0.95, 0.38, 0.55, '#8a5a32', x, 0.35, z)
  b.box(0.9, 0.06, 0.5, '#6b4a33', x, 0.56, z)
  b.box(0.06, 0.9, 0.06, WOOD, x - 0.42, 0.8, z - 0.22)
  b.box(0.06, 0.9, 0.06, WOOD, x + 0.42, 0.8, z - 0.22)
  b.box(0.06, 0.72, 0.06, WOOD, x - 0.42, 0.7, z + 0.24)
  b.box(0.06, 0.72, 0.06, WOOD, x + 0.42, 0.7, z + 0.24)
  for (let i = 0; i < 4; i += 1) {
    b.box(0.24, 0.09, 0.72, i % 2 === 0 ? stripeA : stripeB, x - 0.36 + i * 0.24, 1.08, z)
  }
  b.box(0.18, 0.16, 0.18, '#e8d4a8', x - 0.25, 0.68, z + 0.05)
  b.box(0.14, 0.2, 0.14, '#8fd4ef', x + 0.2, 0.7, z + 0.02)
}

// Wooden tavern: mug sign and barrels at Lv1, a second storey and outdoor table
// at Lv2, a wider terrace and string lights at Lv3 (Docs/tavern.md).
function drawTavern(b: Builder, w: number, d: number, level: number): number {
  const grow = level - 1
  const top = house(b, { w, d, h: 1.45 + grow * 0.2, wall: '#b8885a', roof: '#8a3a2a', timber: true, chimney: true })
  // Mug sign by the door.
  b.box(0.08, 1.05, 0.08, WOOD, w * 0.38, 0.7, d / 2 + 0.22)
  b.box(0.55, 0.42, 0.06, '#e8d4a8', w * 0.38, 1.2, d / 2 + 0.26)
  b.box(0.16, 0.18, 0.05, '#c45c3a', w * 0.35, 1.18, d / 2 + 0.3)
  b.box(0.07, 0.12, 0.04, '#c45c3a', w * 0.44, 1.2, d / 2 + 0.3)
  b.box(0.2, 0.05, 0.05, '#efe6d4', w * 0.35, 1.3, d / 2 + 0.3)
  // Barrels and crates by the entrance.
  b.box(0.34, 0.4, 0.34, '#6b4a33', -w * 0.38, 0.3, d / 2 + 0.5)
  b.box(0.28, 0.08, 0.28, '#8a5a32', -w * 0.38, 0.52, d / 2 + 0.5)
  b.box(0.3, 0.24, 0.3, '#9c7448', -w * 0.12, 0.22, d / 2 + 0.55)
  // Front yard stones and a bench.
  b.box(w * 1.15, 0.06, 1.55, '#cfd3d6', 0, 0.04, d / 2 + 1.05)
  b.box(w * 0.85, 0.04, 1.1, '#b8bdc2', 0.1, 0.07, d / 2 + 1.15)
  b.box(0.95, 0.12, 0.3, WOOD, -0.35, 0.24, d / 2 + 1.55)
  b.box(0.1, 0.3, 0.1, WOOD, -0.75, 0.2, d / 2 + 1.55)
  b.box(0.1, 0.3, 0.1, WOOD, 0.05, 0.2, d / 2 + 1.55)
  let peak = top
  if (level >= 2) {
    const story = 0.85
    b.box(w * 0.78, story, d * 0.72, '#b8885a', 0, top + story / 2, -0.05)
    b.box(w * 0.9, 0.16, d * 0.84, '#8a3a2a', 0, top + story + 0.08, -0.05)
    b.box(0.28, 0.24, 0.06, '#5aa0a0', -w * 0.2, top + story * 0.45, d * 0.34)
    b.box(0.28, 0.24, 0.06, '#5aa0a0', w * 0.2, top + story * 0.45, d * 0.34)
    // Outdoor table.
    b.box(0.7, 0.08, 0.7, WOOD, w * 0.15, 0.42, d / 2 + 1.05)
    b.box(0.08, 0.4, 0.08, WOOD, w * 0.15 - 0.25, 0.22, d / 2 + 1.05 - 0.25)
    b.box(0.08, 0.4, 0.08, WOOD, w * 0.15 + 0.25, 0.22, d / 2 + 1.05 - 0.25)
    b.box(0.08, 0.4, 0.08, WOOD, w * 0.15 - 0.25, 0.22, d / 2 + 1.05 + 0.25)
    b.box(0.08, 0.4, 0.08, WOOD, w * 0.15 + 0.25, 0.22, d / 2 + 1.05 + 0.25)
    peak = top + story + 0.16
  }
  if (level >= 3) {
    // Wider terrace and string lights.
    b.box(w * 1.35, 0.08, 1.9, '#d4b474', 0, 0.08, d / 2 + 1.15)
    b.box(0.08, 1.15, 0.08, WOOD, -w * 0.55, 0.7, d / 2 + 0.55)
    b.box(0.08, 1.15, 0.08, WOOD, w * 0.55, 0.7, d / 2 + 0.55)
    b.box(0.08, 1.15, 0.08, WOOD, -w * 0.55, 0.7, d / 2 + 1.75)
    b.box(0.08, 1.15, 0.08, WOOD, w * 0.55, 0.7, d / 2 + 1.75)
    b.box(w * 1.2, 0.04, 0.04, WOOD, 0, 1.2, d / 2 + 0.55)
    b.box(w * 1.2, 0.04, 0.04, WOOD, 0, 1.2, d / 2 + 1.75)
    for (const x of [-0.7, -0.35, 0, 0.35, 0.7]) {
      b.box(0.1, 0.1, 0.1, '#ffe27a', x, 1.12, d / 2 + 0.55, { glow: true })
      b.box(0.1, 0.1, 0.1, '#ffe27a', x, 1.12, d / 2 + 1.75, { glow: true })
    }
    b.box(0.4, 0.18, 0.08, '#d9b54a', -w * 0.25, 1.15, d / 2 + 0.05)
    peak = Math.max(peak, 1.35)
  }
  if (level >= 4) {
    b.box(0.08, 1.4, 0.08, WOOD, -w * 0.48, 0.85, d / 2 + 0.15)
    b.box(0.45, 0.35, 0.05, '#c0392b', -w * 0.28, 1.35, d / 2 + 0.15)
    b.box(1.1, 0.1, 0.9, WOOD, w * 0.2, 0.48, d / 2 + 1.2)
    b.box(0.85, 0.55, 0.55, '#6b4a33', -w * 0.35, 0.4, -d * 0.15)
    b.box(0.5, 0.2, 0.4, '#8a5a32', -w * 0.35, 0.75, -d * 0.15)
    for (const x of [-0.5, 0, 0.5]) {
      b.box(0.12, 0.12, 0.12, '#ffe27a', x, peak + 0.15, d * 0.1, { glow: true })
    }
    peak = Math.max(peak, peak + 0.25)
  }
  return peak
}

// Round toast table and three cups for a tavern round; cups are named for bobbing.
export function buildToastTable(): THREE.Group {
  const root = new THREE.Group()
  const body = new Builder()
  body.box(0.85, 0.1, 0.85, '#8a5a32', 0, 0.48, 0)
  body.box(0.95, 0.06, 0.95, '#6b4a33', 0, 0.55, 0)
  body.box(0.1, 0.45, 0.1, WOOD, -0.3, 0.24, -0.3)
  body.box(0.1, 0.45, 0.1, WOOD, 0.3, 0.24, -0.3)
  body.box(0.1, 0.45, 0.1, WOOD, -0.3, 0.24, 0.3)
  body.box(0.1, 0.45, 0.1, WOOD, 0.3, 0.24, 0.3)
  root.add(body.build())
  const cups = new THREE.Group()
  cups.name = 'cups'
  ;[
    [-0.22, 0.18],
    [0.22, 0.18],
    [0, -0.22],
  ].forEach(([cx, cz], index) => {
    const cup = new Builder()
      .box(0.14, 0.16, 0.14, '#c45c3a', 0, 0.08, 0)
      .box(0.16, 0.04, 0.16, '#efe6d4', 0, 0.16, 0)
      .box(0.05, 0.1, 0.04, '#c45c3a', 0.1, 0.08, 0)
      .build({ castShadow: false })
    cup.name = `cup${index}`
    cup.position.set(cx, 0.58, cz)
    cups.add(cup)
  })
  root.add(cups)
  root.visible = false
  return root
}

export type FestivalKind = 'spring' | 'summer' | 'autumn' | 'winter'

// True when (x, z) sits on a building lot (empty plot, worksite or finished).
// Festival props and plaza strolls use this so lots can move without hard-coded gaps.
export function onBuildingLot(x: number, z: number, pad = 0.4): boolean {
  return [...Object.values(LOTS), ...placedLots()].some((lot) => {
    const { hx, hz } = lotSpan(lot)
    return Math.abs(x - lot.x) < hx + pad && Math.abs(z - lot.z) < hz + pad
  })
}

// Just outside a lot's door — safe sightseeing / timid stop (not past the fence).
export function lotFront(lot: Lot, along = 0, out = 0.55): { x: number; z: number } {
  return lotPoint(lot, along, lot.d / 2 + out)
}

// How much open ground lies between an expanded lot and the fountain clear circle.
// Negative means the keep-off zones overlap and walkers can jam there.
export function walkClearance(lot: Lot, fountainClear = 1.75, pad = 0.3): number {
  const fountain = LOTS.fountain
  const hx = lot.w / 2 + pad
  const hz = lot.d / 2 + pad
  const closestX = Math.max(lot.x - hx, Math.min(lot.x + hx, fountain.x))
  const closestZ = Math.max(lot.z - hz, Math.min(lot.z + hz, fountain.z))
  return Math.hypot(closestX - fountain.x, closestZ - fountain.z) - fountainClear
}

// Prefer the listed spots; fill from a plaza ring so a moved lot never leaves a hole.
// Spots are given from the park's middle and come back on the ground.
export function pickClearSpots(preferred: readonly (readonly [number, number])[], count: number, pad = 0.4): [number, number][] {
  const rim: [number, number][] = []
  for (let i = 0; i < 16; i += 1) {
    const t = (i / 16) * Math.PI * 2
    rim.push([Math.cos(t) * 3.7, Math.sin(t) * 3.7])
  }
  for (const x of [-3.2, -1.6, 1.6, 3.2]) {
    rim.push([x, PLAZA.min + 0.7], [x, PLAZA.max - 0.7])
  }
  for (const z of [-3.2, -1.6, 1.6, 3.2]) {
    rim.push([PLAZA.min + 0.7, z], [PLAZA.max - 0.7, z])
  }
  const picked: [number, number][] = []
  for (const spot of [...preferred, ...rim]) {
    if (picked.length >= count) {
      break
    }
    const x = PARK.x + spot[0]
    const z = PARK.z + spot[1]
    if (onBuildingLot(x, z, pad) || Math.hypot(x - PARK.x, z - PARK.z) < 1.7) {
      continue
    }
    if (picked.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1.15)) {
      continue
    }
    picked.push([x, z])
  }
  return picked
}

export type WallPiece = { x: number; z: number; w: number; d: number; post?: boolean }

const WALL_THICK = 0.28
const WALL_POST = 0.56
const WALL_GAP = 0.15
// Half the opening left in the south wall for the gate.
const GATE_HALF = 2.07

// The wall round the town: a post on each corner and pieces shared out evenly
// between them, so no size of land leaves a hole at a corner (2026-12-23).
export function townWall(edge: { minX: number; maxX: number; minZ: number; maxZ: number }): WallPiece[] {
  const { minX, maxX, minZ, maxZ } = edge
  const pieces: WallPiece[] = []
  const run = (from: number, to: number, place: (middle: number, length: number) => WallPiece) => {
    const count = Math.max(1, Math.round((to - from) / 1.2))
    const step = (to - from) / count
    for (let i = 0; i < count; i += 1) pieces.push(place(from + step * (i + 0.5), step - WALL_GAP))
  }
  const post = WALL_POST / 2 - WALL_GAP / 2
  const across = (z: number) => (x: number, w: number): WallPiece => ({ x, z, w, d: WALL_THICK })
  const down = (x: number) => (z: number, d: number): WallPiece => ({ x, z, w: WALL_THICK, d })
  run(minX + post, maxX - post, across(minZ))
  run(minX + post, -GATE_HALF, across(maxZ))
  run(GATE_HALF, maxX - post, across(maxZ))
  run(minZ + post, maxZ - post, down(minX))
  run(minZ + post, maxZ - post, down(maxX))
  for (const x of [minX, maxX]) for (const z of [minZ, maxZ]) pieces.push({ x, z, w: WALL_POST, d: WALL_POST, post: true })
  return pieces
}

// Late-town look for levels 8–10 (Docs/endgame.md 4b): hall flags, a low
// perimeter with the south gate left open, lanterns on the road, and a spire.
// Rebuild only when the town level changes.
export function buildTownDecor(townLevel: number): THREE.Group {
  const root = new THREE.Group()
  root.name = 'townDecor'
  if (townLevel < 8) {
    return root
  }
  const b = new Builder()
  const hall = LOTS.hall
  // Lv8+: tall banners by the hall door.
  for (const side of [-1, 1] as const) {
    const x = hall.x + side * (hall.w * 0.42)
    const z = hall.z + hall.d / 2 + 0.45
    b.box(0.1, 3.0, 0.1, WOOD, x, 1.55, z)
    b.box(0.85, 1.15, 0.06, side < 0 ? '#c0392b' : '#3f6fa8', x + side * 0.48, 2.55, z)
    b.box(0.85, 0.14, 0.06, '#d9b54a', x + side * 0.48, 3.2, z)
    b.box(0.16, 0.16, 0.08, '#ffe27a', x + side * 0.48, 2.55, z + 0.06, { glow: true })
  }
  if (townLevel >= 9) {
    const wall = '#8d8680'
    const cap = '#6e675f'
    const h = 0.9
    // The wall follows the land as it grows (Docs/layout.md L6). A building
    // on the edge stands in for its stretch of wall.
    for (const piece of townWall(landEdge(1.6))) {
      if (!openGround(piece.x, piece.z)) continue
      const tall = piece.post ? h + 0.22 : h
      b.box(piece.w, tall, piece.d, wall, piece.x, tall / 2, piece.z)
      // The cap overhangs the wall's sides, and a post's all round.
      const lipX = piece.post || piece.w < piece.d ? 0.08 : 0
      const lipZ = piece.post || piece.d < piece.w ? 0.08 : 0
      b.box(piece.w + lipX, 0.12, piece.d + lipZ, cap, piece.x, tall + 0.04, piece.z)
    }
    // Lantern posts along the south road toward the gate.
    for (const z of [3.5, 6.2, 9.0, 11.2]) {
      for (const side of [-1.35, 1.35] as const) {
        if (!openGround(side, z, 0.1)) continue
        b.box(0.1, 1.35, 0.1, WOOD, side, 0.7, z)
        b.box(0.22, 0.22, 0.22, '#ffe27a', side, 1.45, z, { glow: true })
      }
    }
  }
  if (townLevel >= 10) {
    // Spire and gold crest above the hall (kept short so it does not hide the north row).
    b.box(1.1, 1.15, 1.1, '#b9b6ad', hall.x, 3.35, hall.z - 0.1)
    b.box(1.3, 0.18, 1.3, '#5b6570', hall.x, 3.95, hall.z - 0.1)
    b.box(0.55, 1.05, 0.55, '#d9b54a', hall.x, 4.55, hall.z - 0.1)
    b.box(0.22, 0.55, 0.22, '#ffe27a', hall.x, 5.25, hall.z - 0.1, { glow: true })
    b.box(0.7, 0.14, 0.14, '#d9b54a', hall.x, 3.55, hall.z + hall.d / 2 + 0.05)
    b.box(0.2, 0.2, 0.08, '#ffe27a', hall.x, 3.55, hall.z + hall.d / 2 + 0.12, { glow: true })
    for (const side of [-1, 1] as const) {
      b.box(0.35, 0.12, 0.35, '#d9b54a', hall.x + side * 1.5, 2.15, hall.z + hall.d / 2 + 0.1)
    }
  }
  root.add(b.build())
  return root
}

// Decor the player set down (Docs/layout.md L5): one model a cell.
export function buildDecor(decor: readonly Decor[]): THREE.Group {
  const root = new THREE.Group()
  root.name = 'decor'
  if (!decor.length) return root
  const b = new Builder()
  for (const item of decor) {
    const x = item.x + 0.5
    const z = item.z + 0.5
    const y = groundTop(x, z)
    // Each piece looks a little its own, but the same every time it is drawn.
    const random = seeded(Math.abs(item.x * 73856093) ^ Math.abs(item.z * 19349663) ^ item.id.length)
    const pick = (list: readonly string[]) => list[Math.floor(random() * list.length)] as string
    b.within(x, y, z, 0, 0, 0, () => {
      if (item.kind === 'flowers') {
        b.box(0.86, 0.1, 0.86, '#7a5a40', 0, 0.05, 0).box(0.76, 0.06, 0.76, '#5d4433', 0, 0.11, 0)
        const colors = [pick(['#f7a8c4', '#e0584f', '#ffffff']), pick(['#ffe27a', '#c9a0f0', '#ff9f5a'])]
        for (let i = 0; i < 9; i += 1) {
          const fx = ((i % 3) - 1) * 0.24
          const fz = (Math.floor(i / 3) - 1) * 0.24
          b.box(0.06, 0.16, 0.06, '#5f9a35', fx, 0.2, fz).box(0.14, 0.1, 0.14, colors[i % 2]!, fx, 0.32, fz)
        }
      } else if (item.kind === 'tree') {
        const leaf = pick(['#7cb342', '#6fa83a', '#86bd4a'])
        b.box(0.18, 0.5, 0.18, '#6d4c33', 0, 0.25, 0)
          .box(0.8, 0.5, 0.8, leaf, 0, 0.72, 0)
          .box(0.56, 0.4, 0.56, mixHex(leaf, '#ffffff', 0.12), 0, 1.12, 0)
          .box(0.28, 0.24, 0.28, leaf, 0, 1.42, 0)
      } else if (item.kind === 'bench') {
        b.box(0.86, 0.08, 0.34, '#a56b3e', 0, 0.38, 0.05)
          .box(0.86, 0.26, 0.07, '#8a5a32', 0, 0.58, -0.14)
          .box(0.08, 0.34, 0.3, '#3a3a3a', -0.36, 0.17, 0.05)
          .box(0.08, 0.34, 0.3, '#3a3a3a', 0.36, 0.17, 0.05)
      } else {
        b.box(0.3, 0.14, 0.3, '#6d6d6d', 0, 0.07, 0)
          .box(0.1, 1.3, 0.1, '#3a3a3a', 0, 0.75, 0)
          .box(0.22, 0.24, 0.22, '#ffd36b', 0, 1.5, 0, { glow: true })
          .box(0.28, 0.05, 0.28, '#3a3a3a', 0, 1.65, 0)
      }
    })
  }
  root.add(b.build())
  return root
}

// A bought monument never goes: it steps aside to the nearest open ground.
function nearestOpen(x: number, z: number, r: number): { x: number; z: number } {
  for (let reach = 0; reach <= 12; reach += 1) {
    for (let i = 0; i < Math.max(1, reach * 8); i += 1) {
      const angle = (i / Math.max(1, reach * 8)) * Math.PI * 2
      const px = x + Math.cos(angle) * reach
      const pz = z + Math.sin(angle) * reach
      // Off the gate road too, which nothing may block.
      if (px > LAND.minX + 1 && px < LAND.maxX - 1 && pz > LAND.minZ + 1 && pz < LAND.maxZ - 1 && (reach === 0 || Math.abs(px) > 2) && openGround(px, pz, r)) return { x: px, z: pz }
    }
  }
  return { x, z }
}

// On the east rim, at the first open place along it.
function lighthouseSpot(): { x: number; z: number } {
  const { maxX: x, minZ, maxZ } = landEdge(0.8)
  for (let step = 0; step < maxZ - minZ; step += 1) {
    for (const z of [1.2 + step, 1.2 - step]) if (z > minZ + 1 && z < maxZ - 1 && openGround(x, z, 0.55)) return { x, z }
  }
  return { x, z: 1.2 }
}

export type MonumentStages = { statue?: number; lighthouse?: number; walls?: number; arch?: number }

// Late monuments (Docs/endgame.md 4d). Stage 0 is absent; 1–3 grow in place.
// Kept clear of lots: statue by the plaza, lighthouse on the east rim, towers
// on the town wall line, arch over the south gate.
export function buildMonuments(stages: MonumentStages): THREE.Group {
  const root = new THREE.Group()
  root.name = 'monuments'
  const b = new Builder()
  const statue = Math.max(0, Math.min(3, stages.statue ?? 0))
  const lighthouse = Math.max(0, Math.min(3, stages.lighthouse ?? 0))
  const walls = Math.max(0, Math.min(3, stages.walls ?? 0))
  const arch = Math.max(0, Math.min(3, stages.arch ?? 0))
  if (statue > 0) {
    // Beside the inn yard, or the nearest open ground if something is built there.
    const { x, z } = nearestOpen(6.6, -4.4, 0.6)
    const scale = 0.85 + statue * 0.2
    const trim = statue >= 3 ? '#d9b54a' : statue >= 2 ? '#c9a36b' : '#c9c5bb'
    b.box(0.9 * scale, 0.2, 0.9 * scale, '#8a8580', x, 0.12, z)
    b.box(0.7 * scale, 0.18, 0.7 * scale, trim, x, 0.28, z)
    b.box(0.28 * scale, 0.55 * scale, 0.22 * scale, '#d4d0c6', x, 0.55 * scale, z)
    b.box(0.42 * scale, 0.5 * scale, 0.28 * scale, '#e8e4da', x, 0.95 * scale, z)
    b.box(0.32 * scale, 0.32 * scale, 0.32 * scale, '#efeae0', x, 1.3 * scale, z)
    if (statue >= 2) {
      b.box(0.5 * scale, 0.08, 0.08, trim, x, 1.05 * scale, z)
    }
    if (statue >= 3) {
      b.box(0.18, 0.18, 0.08, '#ffe27a', x, 1.55 * scale, z, { glow: true })
    }
  }
  if (lighthouse > 0) {
    const { x, z } = lighthouseSpot()
    const h = 2.4 + lighthouse * 0.85
    b.box(1.1, 0.25, 1.1, '#8a8580', x, 0.14, z)
    b.box(0.85, h, 0.85, '#c9c5bb', x, h / 2 + 0.2, z)
    b.box(1.05, 0.2, 1.05, '#6e675f', x, h + 0.25, z)
    b.box(0.55, 0.55, 0.55, lighthouse >= 3 ? '#ffe27a' : '#ffb85a', x, h + 0.65, z, { glow: true })
    if (lighthouse >= 2) {
      b.box(0.2, 0.9, 0.2, '#d9b54a', x, h + 1.15, z)
    }
  }
  if (walls > 0) {
    const { minX: w, maxX: e, minZ: n, maxZ: s } = landEdge(1.6)
    const towers: [number, number][] =
      walls === 1
        ? [
            [w, n],
            [e, s],
          ]
        : walls === 2
          ? [
              [w, n],
              [e, n],
              [w, s],
              [e, s],
            ]
          : [
              [w, n],
              [e, n],
              [w, s],
              [e, s],
              [w, 0],
              [e, 0],
            ]
    for (const [x, z] of towers) {
      if (!openGround(x, z, 0.45)) continue
      const th = 1.6 + walls * 0.25
      b.box(0.85, th, 0.85, '#8d8680', x, th / 2, z)
      b.box(1.05, 0.18, 1.05, '#6e675f', x, th + 0.05, z)
      if (walls >= 2) {
        b.box(0.1, 1.1, 0.1, WOOD, x + 0.35, th + 0.6, z + 0.35)
        b.box(0.45, 0.55, 0.05, x < 0 ? '#c0392b' : '#3f6fa8', x + 0.55, th + 0.95, z + 0.35)
      }
      if (walls >= 3) {
        b.box(0.2, 0.2, 0.2, '#ffe27a', x, th + 0.35, z, { glow: true })
      }
    }
  }
  if (arch > 0) {
    const z = GATE.z - 0.15
    const h = 2.5 + arch * 0.25
    const trim = arch >= 3 ? '#d9b54a' : arch >= 2 ? '#c9a36b' : '#8a8580'
    b.box(0.55, h, 0.55, '#9a948a', -2.15, h / 2, z)
    b.box(0.55, h, 0.55, '#9a948a', 2.15, h / 2, z)
    b.box(4.9, 0.4, 0.55, trim, 0, h + 0.15, z)
    b.box(3.6, 0.28, 0.4, '#6e675f', 0, h + 0.45, z)
    if (arch >= 2) {
      b.box(0.35, 0.55, 0.2, trim, -1.1, h + 0.7, z)
      b.box(0.35, 0.55, 0.2, trim, 1.1, h + 0.7, z)
    }
    if (arch >= 3) {
      b.box(0.35, 0.35, 0.2, '#ffe27a', 0, h + 0.75, z, { glow: true })
      b.box(0.7, 0.12, 0.12, '#d9b54a', 0, h + 0.2, z + 0.25)
    }
  }
  if (!b.empty) {
    root.add(b.build())
  }
  if (lighthouse > 0) {
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.18, 3.2 + lighthouse * 0.4),
      new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.55 }),
    )
    beam.name = 'lighthouseBeam'
    const spot = lighthouseSpot()
    beam.position.set(spot.x, 2.4 + lighthouse * 0.85 + 0.65, spot.z)
    root.add(beam)
  }
  return root
}

// Prosperity path props: lanterns, flags and flowers that thicken at 10 / 20 / 30.
export function buildProsperityDecor(rank: number): THREE.Group {
  const root = new THREE.Group()
  root.name = 'prosperity'
  const level = rank >= 30 ? 3 : rank >= 20 ? 2 : rank >= 10 ? 1 : 0
  if (level < 1) {
    return root
  }
  const b = new Builder()
  const lanterns = level === 1 ? [5.0, 8.5] : level === 2 ? [4.0, 6.5, 9.0, 11.0] : [3.2, 5.2, 7.2, 9.2, 11.0]
  for (const z of lanterns) {
    for (const side of [-1.55, 1.55] as const) {
      if (!openGround(side, z, 0.1)) continue
      b.box(0.08, 1.15, 0.08, WOOD, side, 0.6, z)
      b.box(0.18, 0.18, 0.18, '#ffe27a', side, 1.25, z, { glow: true })
    }
  }
  if (level >= 2) {
    for (const z of [4.5, 7.5, 10.5]) {
      for (const side of [-1, 1] as const) {
        if (!openGround(side * 2.2, z)) continue
        b.box(0.08, 1.2, 0.08, WOOD, side * 2.4, 0.7, z)
        b.box(0.4, 0.45, 0.05, side < 0 ? '#c0392b' : '#3f6fa8', side * 2.1, 1.15, z)
      }
    }
  }
  if (level >= 3) {
    // Flower pots on the park floor, wherever the park is.
    for (const [px, pz] of [
      [-3.6, -3.2],
      [3.6, -3.2],
      [-3.4, 3.4],
      [3.4, 3.4],
      [-2.0, 0],
      [2.0, 0],
    ] as const) {
      const x = PARK.x + px
      const z = PARK.z + pz
      b.box(0.28, 0.12, 0.28, '#c9a36b', x, 0.1, z)
      b.box(0.12, 0.12, 0.12, '#f278a8', x - 0.06, 0.2, z)
      b.box(0.12, 0.12, 0.12, '#ffe08a', x + 0.06, 0.2, z)
      b.box(0.1, 0.1, 0.1, '#9fd36b', x, 0.24, z)
    }
  }
  root.add(b.build())
  return root
}

// Short-lived light pillar and rising banners over the hall for a promotion.
export function buildPromoteFx(townLevel: number): THREE.Group {
  const root = new THREE.Group()
  root.name = 'promoteFx'
  const hall = LOTS.hall
  const pillar = new Builder()
    .box(0.4, 5.2, 0.4, townLevel >= 10 ? '#ffe27a' : townLevel >= 9 ? '#c79bff' : '#9fe8ff', hall.x, 3.6, hall.z, { glow: true })
    .box(0.7, 0.7, 0.7, '#fff6c8', hall.x, 6.4, hall.z, { glow: true })
    .box(0.28, 0.28, 0.28, '#ffe27a', hall.x, 7.0, hall.z, { glow: true })
    .build({ castShadow: false })
  pillar.name = 'pillar'
  root.add(pillar)
  const banners = new Builder()
  for (const side of [-1, 1] as const) {
    const x = hall.x + side * 1.6
    const z = hall.z + hall.d / 2 + 0.2
    banners.box(0.08, 2.4, 0.08, WOOD, x, 1.3, z)
    banners.box(0.7, 0.95, 0.05, side < 0 ? '#c0392b' : '#3f6fa8', x + side * 0.4, 2.2, z)
    banners.box(0.7, 0.12, 0.05, '#d9b54a', x + side * 0.4, 2.75, z)
  }
  const flags = banners.build({ castShadow: false })
  flags.name = 'risingFlags'
  flags.userData.baseY = 0
  root.add(flags)
  return root
}

// Enemy camp beyond the south gate while an invasion is warned (Docs/endgame.md 4c).
// Built once and shown or hidden.
export function buildInvasionCamp(): THREE.Group {
  const root = new THREE.Group()
  root.name = 'invasionCamp'
  const b = new Builder()
  const z0 = GATE.z + 2.6
  for (const side of [-2.4, -0.8, 0.8, 2.4] as const) {
    b.box(0.12, 1.7, 0.12, WOOD, side, 0.9, z0)
    b.box(0.7, 0.95, 0.06, '#8a1a1a', side + (side < 0 ? 0.4 : -0.4), 1.45, z0)
    b.box(0.7, 0.12, 0.06, '#2a1010', side + (side < 0 ? 0.4 : -0.4), 2.0, z0)
  }
  for (const [x, z] of [[-1.6, z0 + 1.1], [1.6, z0 + 1.1], [0, z0 + 2.0]] as const) {
    b.box(0.55, 0.18, 0.55, '#3a2a20', x, 0.14, z)
    b.box(0.32, 0.45, 0.32, '#ff6a3a', x, 0.5, z, { glow: true })
    b.box(0.16, 0.35, 0.16, '#ffd36b', x, 0.85, z, { glow: true })
  }
  // Warning banner closer to the gate.
  b.box(0.1, 1.4, 0.1, WOOD, -3.2, 0.75, GATE.z + 0.9)
  b.box(0.85, 0.55, 0.06, '#e05a4a', -2.7, 1.35, GATE.z + 0.9)
  b.box(0.2, 0.2, 0.08, '#ffe27a', -2.7, 1.35, GATE.z + 0.96, { glow: true })
  root.add(b.build())
  root.visible = false
  return root
}

// Aftermath props after an invasion fight: rubble and smoke for a loss,
// confetti anchors for a win (bursts handle the petals).
export function buildInvasionAftermath(won: boolean): THREE.Group {
  const root = new THREE.Group()
  root.name = won ? 'invasionWin' : 'invasionLoss'
  const b = new Builder()
  if (won) {
    for (const x of [-1.4, 0, 1.4]) {
      b.box(0.2, 0.2, 0.2, '#ffe27a', x, 1.6, GATE.z - 0.8, { glow: true })
    }
  } else {
    for (const [x, z, s] of [[-1.2, GATE.z - 0.4, 0.7], [0.8, GATE.z + 0.2, 0.55], [-0.3, GATE.z + 0.9, 0.85]] as const) {
      b.box(s, 0.35, s * 0.7, '#6a5a4a', x, 0.2, z)
      b.box(s * 0.5, 0.25, s * 0.4, '#4a3a30', x + 0.2, 0.4, z + 0.1)
    }
    for (const x of [-1.8, 0.2, 1.6]) {
      b.box(0.35, 0.5, 0.35, '#5a5a5a', x, 0.5, GATE.z + 0.5)
      b.box(0.5, 0.35, 0.5, '#7a7a7a', x, 0.9, GATE.z + 0.5)
    }
  }
  root.add(b.build())
  root.visible = false
  return root
}

// Plaza-rim poles; western south corner is skipped when a lot (hall of fame) sits there.
function festivalPoles(): [number, number][] {
  return pickClearSpots(
    [
      [PLAZA.min + 0.55, PLAZA.min + 0.55],
      [PLAZA.max - 0.55, PLAZA.min + 0.55],
      [PLAZA.min + 0.55, PLAZA.max - 0.55],
      [PLAZA.max - 0.55, PLAZA.max - 0.55],
      [0, PLAZA.min + 0.55],
      [0, PLAZA.max - 0.55],
      [PLAZA.max - 0.55, 0],
      [PLAZA.min + 0.55, 0],
    ],
    4,
    0.5,
  )
}

// Anchors used by festival props (plaza only). Tests assert these stay off lots.
export function festivalDecorAnchors(kind: FestivalKind): { x: number; z: number }[] {
  const poles = festivalPoles()
  if (kind === 'spring') {
    const beds = pickClearSpots(
      [
        [2.4, -2.1],
        [-2.4, -2.1],
        [2.2, 2.3],
        [-2.2, 2.3],
        [3.2, 1.2],
        [-1.2, -3.2],
      ],
      4,
    )
    const rope: [number, number][] = []
    for (let i = 0; i < 7; i += 1) {
      const x = PARK.x - 3.2 + i * 1.05
      const z = PARK.z + PLAZA.min + 0.35
      if (!onBuildingLot(x, z, 0.35)) {
        rope.push([x, z])
      }
    }
    return [...poles, ...beds, ...rope].map(([x, z]) => ({ x, z }))
  }
  if (kind === 'summer') {
    const targets = pickClearSpots(
      [
        [3.6, -0.6],
        [-3.6, 0.8],
        [3.4, 1.4],
        [-3.2, -1.6],
      ],
      2,
    )
    return [...poles, ...targets].map(([x, z]) => ({ x, z }))
  }
  if (kind === 'autumn') {
    const sheaves = pickClearSpots(
      [
        [4.0, -3.6],
        [-4.2, -3.4],
        [3.9, 3.4],
        [-3.8, 3.5],
        [3.2, 2.0],
        [-3.0, -2.8],
      ],
      4,
    )
    const pumpkins = pickClearSpots(
      [
        [2.4, 3.7],
        [1.6, 3.9],
        [-2.6, 3.8],
        [-1.9, 4.0],
        [3.0, 2.6],
        [0.8, 3.8],
      ],
      3,
    )
    const cart: [number, number][] = onBuildingLot(PARK.x + 0.4, PARK.z + 4.55, 0.5)
      ? pickClearSpots([[0.4, 4.55], [1.2, 3.6], [-0.6, 3.5], [0, 3.8]], 1)
      : [[PARK.x + 0.4, PARK.z + 4.55]]
    return [...sheaves, ...pumpkins, ...cart].map(([x, z]) => ({ x, z }))
  }
  const candles = pickClearSpots(
    [
      [1.9, -1.7],
      [-1.9, -1.7],
      [1.9, 1.7],
      [-1.9, 1.7],
      [0, -2.2],
      [0, 2.2],
      [2.6, 0.4],
      [-2.6, -0.4],
    ],
    6,
  )
  return [...poles, ...candles].map(([x, z]) => ({ x, z }))
}

// Seasonal festival props for the plaza (and the tavern yard when it is open).
// Spots are filtered against LOTS so a moved building never sits under the decor
// (Docs/morale.md, Docs/tavern.md).
export function buildFestivalDecor(kind: FestivalKind, withYard: boolean): THREE.Group {
  const b = new Builder()
  const poles = festivalPoles()
  if (kind === 'spring') {
    for (const [x, z] of poles) {
      b.box(0.08, 1.15, 0.08, WOOD, x, 0.65, z)
      for (const t of [0.35, 0.55, 0.75, 0.95]) {
        b.box(0.22, 0.08, 0.08, t % 0.4 < 0.2 ? '#f4a0c0' : '#ffe08a', x, t + 0.2, z)
        b.box(0.08, 0.08, 0.22, t % 0.4 < 0.2 ? '#ff8fb8' : '#fff0a8', x, t + 0.2, z)
      }
    }
    for (const [x, z] of pickClearSpots(
      [
        [2.4, -2.1],
        [-2.4, -2.1],
        [2.2, 2.3],
        [-2.2, 2.3],
        [3.2, 1.2],
        [-1.2, -3.2],
      ],
      4,
    )) {
      b.box(0.34, 0.14, 0.34, '#c9a36b', x, 0.12, z)
      b.box(0.12, 0.12, 0.12, '#f278a8', x - 0.08, 0.24, z - 0.05)
      b.box(0.12, 0.12, 0.12, '#ffe08a', x + 0.08, 0.24, z + 0.05)
      b.box(0.1, 0.1, 0.1, '#9fd36b', x, 0.28, z)
    }
    for (let i = 0; i < 7; i += 1) {
      const x = PARK.x - 3.2 + i * 1.05
      const z = PARK.z + PLAZA.min + 0.35
      if (onBuildingLot(x, z, 0.35)) {
        continue
      }
      b.box(0.18, 0.1, 0.1, i % 2 === 0 ? '#f4a0c0' : '#ffe08a', x, 1.05, z)
    }
  } else if (kind === 'summer') {
    const banners = ['#c0392b', '#3f6fa8', '#e2b340', '#3f8f5a']
    poles.forEach(([x, z], index) => {
      const color = banners[index % banners.length]!
      b.box(0.08, 1.4, 0.08, WOOD, x, 0.75, z)
      b.box(0.42, 0.55, 0.06, color, x + 0.22, 1.15, z)
      b.box(0.42, 0.08, 0.06, '#efe6d4', x + 0.22, 1.4, z)
    })
    for (const [x, z] of pickClearSpots(
      [
        [3.6, -0.6],
        [-3.6, 0.8],
        [3.4, 1.4],
        [-3.2, -1.6],
      ],
      2,
    )) {
      b.box(0.08, 0.9, 0.08, WOOD, x, 0.5, z)
      b.box(0.5, 0.5, 0.06, '#efe6d4', x, 0.85, z + (x < 0 ? 0.05 : -0.05))
      b.box(0.32, 0.32, 0.05, '#c0392b', x, 0.85, z + (x < 0 ? 0.07 : -0.07))
      b.box(0.14, 0.14, 0.05, '#efe6d4', x, 0.85, z + (x < 0 ? 0.09 : -0.09))
      b.box(0.06, 0.06, 0.05, '#2a2a2a', x, 0.85, z + (x < 0 ? 0.11 : -0.11))
    }
  } else if (kind === 'autumn') {
    for (const [x, z] of pickClearSpots(
      [
        [4.0, -3.6],
        [-4.2, -3.4],
        [3.9, 3.4],
        [-3.8, 3.5],
        [3.2, 2.0],
        [-3.0, -2.8],
      ],
      4,
    )) {
      b.box(0.28, 0.7, 0.28, '#d9b54a', x, 0.4, z)
      b.box(0.34, 0.18, 0.34, '#c9a036', x, 0.78, z)
      b.box(0.1, 0.2, 0.1, '#8a5a32', x, 0.12, z)
    }
    for (const [x, z] of pickClearSpots(
      [
        [2.4, 3.7],
        [1.6, 3.9],
        [-2.6, 3.8],
        [-1.9, 4.0],
        [3.0, 2.6],
        [0.8, 3.8],
      ],
      3,
    )) {
      b.box(0.28, 0.24, 0.28, '#e07b2a', x, 0.18, z)
      b.box(0.08, 0.1, 0.08, '#3f8f5a', x, 0.32, z)
    }
    const cart = onBuildingLot(PARK.x + 0.4, PARK.z + 4.55, 0.5)
      ? pickClearSpots([[0.4, 4.55], [1.2, 3.6], [-0.6, 3.5], [0, 3.8]], 1)[0]
      : ([PARK.x + 0.4, PARK.z + 4.55] as [number, number])
    if (cart) {
      const [cx, cz] = cart
      b.box(0.9, 0.12, 0.5, WOOD, cx, 0.35, cz)
      b.box(0.12, 0.28, 0.12, WOOD, cx - 0.35, 0.18, cz - 0.2)
      b.box(0.12, 0.28, 0.12, WOOD, cx + 0.35, 0.18, cz - 0.2)
      b.box(0.12, 0.28, 0.12, WOOD, cx - 0.35, 0.18, cz + 0.2)
      b.box(0.12, 0.28, 0.12, WOOD, cx + 0.35, 0.18, cz + 0.2)
      b.box(0.18, 0.18, 0.18, '#c0392b', cx - 0.2, 0.48, cz)
      b.box(0.16, 0.16, 0.16, '#e2b340', cx, 0.48, cz + 0.05)
      b.box(0.16, 0.16, 0.16, '#e07b2a', cx + 0.22, 0.46, cz - 0.02)
    }
  } else {
    for (const [x, z] of poles) {
      b.box(0.08, 1.2, 0.08, WOOD, x, 0.7, z)
      b.box(0.28, 0.2, 0.28, '#5d4433', x, 1.35, z)
      b.box(0.18, 0.18, 0.18, '#ffe27a', x, 1.35, z, { glow: true })
    }
    for (const [x, z] of pickClearSpots(
      [
        [1.9, -1.7],
        [-1.9, -1.7],
        [1.9, 1.7],
        [-1.9, 1.7],
        [0, -2.2],
        [0, 2.2],
        [2.6, 0.4],
        [-2.6, -0.4],
      ],
      6,
    )) {
      b.box(0.1, 0.18, 0.1, '#efe6d4', x, 0.16, z)
      b.box(0.06, 0.1, 0.06, '#ffe27a', x, 0.3, z, { glow: true })
    }
  }

  if (withYard) {
    const yard = tavernYard()
    const cx = (yard.minX + yard.maxX) / 2
    const cz = (yard.minZ + yard.maxZ) / 2
    if (kind === 'spring') {
      b.box(0.08, 1.0, 0.08, WOOD, yard.minX + 0.2, 0.55, yard.minZ + 0.2)
      b.box(0.08, 1.0, 0.08, WOOD, yard.maxX - 0.2, 0.55, yard.minZ + 0.2)
      for (let i = 0; i < 5; i += 1) {
        const x = yard.minX + 0.25 + i * ((yard.maxX - yard.minX - 0.5) / 4)
        b.box(0.16, 0.1, 0.1, i % 2 === 0 ? '#f4a0c0' : '#9fd36b', x, 1.0, yard.minZ + 0.2)
      }
      b.box(0.32, 0.14, 0.32, '#c9a36b', cx + 0.55, 0.12, cz + 0.15)
      b.box(0.12, 0.12, 0.12, '#f278a8', cx + 0.55, 0.24, cz + 0.15)
    } else if (kind === 'summer') {
      b.box(0.08, 1.25, 0.08, WOOD, yard.minX + 0.15, 0.7, cz)
      b.box(0.38, 0.5, 0.06, '#3f6fa8', yard.minX + 0.35, 1.1, cz)
      b.box(0.08, 1.25, 0.08, WOOD, yard.maxX - 0.15, 0.7, cz)
      b.box(0.38, 0.5, 0.06, '#c0392b', yard.maxX - 0.35, 1.1, cz)
      b.box(0.4, 0.4, 0.06, '#efe6d4', cx, 0.7, yard.maxZ - 0.15)
      b.box(0.24, 0.24, 0.05, '#c0392b', cx, 0.7, yard.maxZ - 0.12)
    } else if (kind === 'autumn') {
      b.box(0.26, 0.65, 0.26, '#d9b54a', yard.minX + 0.35, 0.38, cz)
      b.box(0.3, 0.16, 0.3, '#c9a036', yard.minX + 0.35, 0.72, cz)
      b.box(0.26, 0.22, 0.26, '#e07b2a', cx + 0.45, 0.16, yard.maxZ - 0.25)
      b.box(0.7, 0.1, 0.4, WOOD, cx - 0.1, 0.32, yard.minZ + 0.35)
      b.box(0.14, 0.14, 0.14, '#c0392b', cx - 0.25, 0.44, yard.minZ + 0.35)
      b.box(0.14, 0.14, 0.14, '#e2b340', cx, 0.44, yard.minZ + 0.4)
    } else {
      b.box(0.08, 1.1, 0.08, WOOD, yard.minX + 0.2, 0.6, yard.minZ + 0.25)
      b.box(0.22, 0.18, 0.22, '#5d4433', yard.minX + 0.2, 1.2, yard.minZ + 0.25)
      b.box(0.14, 0.14, 0.14, '#ffe27a', yard.minX + 0.2, 1.2, yard.minZ + 0.25, { glow: true })
      b.box(0.08, 1.1, 0.08, WOOD, yard.maxX - 0.2, 0.6, yard.minZ + 0.25)
      b.box(0.22, 0.18, 0.22, '#5d4433', yard.maxX - 0.2, 1.2, yard.minZ + 0.25)
      b.box(0.14, 0.14, 0.14, '#ffe27a', yard.maxX - 0.2, 1.2, yard.minZ + 0.25, { glow: true })
      b.box(0.1, 0.16, 0.1, '#efe6d4', cx, 0.14, cz + 0.2)
      b.box(0.06, 0.1, 0.06, '#ffe27a', cx, 0.28, cz + 0.2, { glow: true })
    }
  }

  const root = new THREE.Group()
  root.name = `festival-${kind}`
  root.add(b.build())
  return root
}

// Covered cart and donkey for the wandering merchant (Docs/market.md).
export function buildMerchantCart(): THREE.Group {
  const root = new THREE.Group()
  const body = new Builder()
  body.box(1.35, 0.22, 0.8, '#8a5a32', 0, 0.48, 0)
  body.box(1.45, 0.08, 0.9, '#6b4a33', 0, 0.62, 0)
  body.box(0.08, 0.45, 0.78, '#8a5a32', -0.62, 0.78, 0)
  body.box(0.08, 0.45, 0.78, '#8a5a32', 0.62, 0.78, 0)
  body.box(1.2, 0.5, 0.72, '#c45c3a', 0, 0.95, 0)
  body.box(1.28, 0.08, 0.78, '#efe6d4', 0, 1.22, 0)
  body.box(0.35, 0.22, 0.28, '#9c7448', -0.25, 0.78, 0.05)
  body.box(0.28, 0.18, 0.22, '#d4b474', 0.3, 0.76, -0.05)
  body.box(0.5, 0.08, 0.12, WOOD, 0, 0.4, 0.75)
  root.add(body.build())

  const wheels = new THREE.Group()
  wheels.name = 'wheels'
  for (const [x, z] of [
    [-0.48, 0.42],
    [0.48, 0.42],
    [-0.48, -0.42],
    [0.48, -0.42],
  ] as const) {
    const wheel = new Builder()
      .box(0.12, 0.42, 0.42, '#3a2a20', 0, 0, 0)
      .box(0.08, 0.12, 0.12, '#c9a36b', 0, 0, 0)
      .build({ castShadow: false })
    wheel.position.set(x, 0.22, z)
    wheels.add(wheel)
  }
  root.add(wheels)

  const animal = new Builder()
  animal.box(0.32, 0.38, 0.62, '#8a7048', 0, 0.48, 1.15)
  animal.box(0.26, 0.26, 0.28, '#8a7048', 0, 0.72, 1.48)
  animal.box(0.08, 0.16, 0.06, '#5a4830', -0.08, 0.88, 1.42)
  animal.box(0.08, 0.16, 0.06, '#5a4830', 0.08, 0.88, 1.42)
  animal.box(0.08, 0.08, 0.04, '#2a2a2a', -0.07, 0.74, 1.62)
  animal.box(0.08, 0.08, 0.04, '#2a2a2a', 0.07, 0.74, 1.62)
  animal.box(0.08, 0.28, 0.08, '#5a4830', -0.12, 0.22, 0.95)
  animal.box(0.08, 0.28, 0.08, '#5a4830', 0.12, 0.22, 0.95)
  animal.box(0.08, 0.28, 0.08, '#5a4830', -0.12, 0.22, 1.35)
  animal.box(0.08, 0.28, 0.08, '#5a4830', 0.12, 0.22, 1.35)
  animal.box(0.06, 0.22, 0.08, '#6b4a33', 0, 0.45, 0.8)
  root.add(animal.build())
  return root
}

function drawTemple(b: Builder, w: number, d: number, grow: number): number {
  const top = house(b, { w, d, h: 1.6 + grow * 0.3, wall: '#f1efe8', roof: '#7fa6d8', steps: 3, stone: '#c9c5bb' })
  b.box(0.9, 1.0, 0.9, '#f1efe8', 0, top + 0.4, 0).box(1.1, 0.2, 1.1, '#7fa6d8', 0, top + 1.0, 0)
  b.box(0.25, 0.25, 0.25, '#e8c95a', 0, top + 0.55, 0.46, { glow: true })
  b.box(0.36, 0.5, 0.05, '#9fd3ff', w * 0.3, 1.2, d / 2 + 0.03, { glow: true })
  return top + 1.1
}

// Schoolhouse: chalk board and book sign, then a wing, a bell, and lanterns.
function drawSchool(b: Builder, w: number, d: number, level: number): number {
  const grow = level - 1
  const top = house(b, { w, d, h: 1.5 + grow * 0.18, wall: '#efe8d6', roof: '#5a7a9a', timber: true, steps: 2, stone: '#c9c5bb' })
  b.box(0.55, 0.38, 0.06, '#3a5a40', -w * 0.22, 1.15, d / 2 + 0.05)
  b.box(0.08, 1.05, 0.08, WOOD, w * 0.35, 0.65, d / 2 + 0.22)
  b.box(0.42, 0.3, 0.05, '#e8d4a8', w * 0.35, 1.12, d / 2 + 0.26)
  b.box(0.18, 0.14, 0.04, '#c45c3a', w * 0.32, 1.12, d / 2 + 0.3)
  let peak = top
  if (level >= 2) {
    const wingX = w / 2 + 0.55
    b.box(1.05, 1.15, d * 0.7, '#efe8d6', wingX, 0.75, 0)
    b.box(1.25, 0.14, d * 0.85, '#5a7a9a', wingX, 1.4, 0)
    b.box(0.3, 0.24, 0.06, '#5aa0a0', wingX, 0.95, d * 0.32)
    peak = Math.max(peak, 1.55)
  }
  if (level >= 3) {
    b.box(0.18, 0.55, 0.18, '#8a9098', 0, top + 0.35, 0)
    b.box(0.4, 0.12, 0.4, '#d9b54a', 0, top + 0.65, 0)
    b.box(0.16, 0.16, 0.16, '#ffe27a', 0, top + 0.82, 0, { glow: true })
    peak = Math.max(peak, top + 0.95)
  }
  if (level >= 4) {
    for (const x of [-w * 0.35, w * 0.15]) {
      b.box(0.1, 0.85, 0.1, WOOD, x, 0.55, d / 2 + 0.45)
      b.box(0.18, 0.18, 0.18, '#ffe27a', x, 1.05, d / 2 + 0.45, { glow: true })
    }
    b.box(0.5, 0.14, 0.08, '#d9b54a', 0, 1.45, d / 2 + 0.06)
    peak = Math.max(peak, 1.2)
  }
  return peak
}

// Hall of fame: white-stone shrine with pillars (Docs/legends.md).
// Lv2 adds steps and banners; Lv3 adds a gold roof crest and braziers.
// The hot spring (Docs/spring.md): a bathhouse at the back, a steaming stone
// pool in front. Lanterns, a fence and a second pool come with the levels.
// The retirees' cottage (Docs/retreat.md): a low, warm house with a garden
// that fills out as it grows, Lv1 to Lv5.
function drawRetreat(b: Builder, w: number, d: number, level: number): number {
  const grow = level - 1
  const top = house(b, { w: w * 0.9, d: d * 0.8, h: 1.15 + Math.min(grow, 2) * 0.12, wall: '#efe2c4', roof: '#5f7f5a', timber: true, chimney: level >= 2, steps: 3 })
  // Porch rail and a rocking chair by the door.
  b.box(w * 0.9, 0.06, 0.5, '#b89a72', 0, 0.12, d * 0.4 + 0.3)
  b.box(0.36, 0.06, 0.32, WOOD, w * 0.3, 0.36, d * 0.4 + 0.35).box(0.36, 0.38, 0.06, WOOD, w * 0.3, 0.55, d * 0.4 + 0.2)
  b.box(0.42, 0.05, 0.08, '#4a3324', w * 0.3, 0.14, d * 0.4 + 0.35)
  // Flower boxes under the front windows.
  for (const x of [-w * 0.27, w * 0.27]) {
    b.box(0.5, 0.12, 0.14, WOOD, x, 0.62, d * 0.4 + 0.1)
    b.box(0.12, 0.1, 0.1, '#e57a9a', x - 0.14, 0.72, d * 0.4 + 0.1).box(0.12, 0.1, 0.1, '#f2d35b', x + 0.12, 0.72, d * 0.4 + 0.1)
  }
  let peak = top
  if (level >= 2) {
    // Garden bed and a bench along the yard.
    b.box(0.9, 0.12, 0.32, '#7a5a3a', -w * 0.3, 0.08, d / 2 + 0.75)
    for (const [x, color] of [[-0.25, '#e57a9a'], [0, '#ffffff'], [0.25, '#9a7ae5']] as const) b.box(0.14, 0.14, 0.14, color, -w * 0.3 + x, 0.2, d / 2 + 0.75)
    b.box(0.8, 0.1, 0.26, WOOD, w * 0.28, 0.3, d / 2 + 0.8).box(0.08, 0.26, 0.08, WOOD, w * 0.28 - 0.32, 0.15, d / 2 + 0.8).box(0.08, 0.26, 0.08, WOOD, w * 0.28 + 0.32, 0.15, d / 2 + 0.8)
  }
  if (level >= 3) {
    // A second, smaller wing out the back.
    b.box(w * 0.55, 0.9, d * 0.35, '#e6d6b4', -w * 0.15, 0.65, -d * 0.5)
    b.box(w * 0.62, 0.16, d * 0.45, '#5f7f5a', -w * 0.15, 1.18, -d * 0.5)
    peak = Math.max(peak, 1.3)
  }
  if (level >= 4) {
    // A shade tree at the side.
    b.box(0.16, 1.1, 0.16, '#6b4a33', w / 2 + 0.15, 0.55, d * 0.1)
    b.box(0.9, 0.7, 0.9, '#5f9a35', w / 2 + 0.15, 1.35, d * 0.1).box(0.55, 0.4, 0.55, '#6fa83a', w / 2 + 0.15, 1.85, d * 0.1)
    peak = Math.max(peak, 2.05)
  }
  if (level >= 5) {
    // Lanterns on the porch and a weathervane on the ridge.
    for (const x of [-w * 0.45, w * 0.45]) {
      b.box(0.07, 0.7, 0.07, WOOD, x, 0.45, d * 0.4 + 0.45)
      b.box(0.18, 0.18, 0.18, '#ffd36b', x, 0.88, d * 0.4 + 0.45, { glow: true })
    }
    b.box(0.06, 0.5, 0.06, '#7d7a74', 0, top + 0.25, 0).box(0.36, 0.06, 0.06, '#c9a34a', 0, top + 0.5, 0)
    peak = Math.max(peak, top + 0.55)
  }
  return peak
}

function drawSpring(b: Builder, w: number, d: number, level: number): number {
  const grow = level - 1
  const back = -d / 2 + d * 0.22
  const hutW = w * 0.82
  const hutD = d * 0.42
  const hutH = 1.15 + grow * 0.15
  // Ground stones.
  b.box(w + 0.2, 0.12, d + 0.2, '#a9a59c', 0, 0.06, 0)
  // Bathhouse: wooden walls, dark roof with an eave.
  b.box(hutW, hutH, hutD, '#c49a6c', 0, 0.12 + hutH / 2, back)
  b.box(hutW + 0.3, 0.14, hutD + 0.4, '#4b5560', 0, 0.12 + hutH + 0.07, back + 0.05)
  b.box(hutW * 0.7, 0.16, hutD * 0.6, '#4b5560', 0, 0.12 + hutH + 0.22, back)
  b.box(0.5, 0.7, 0.05, '#7c4a3a', 0, 0.47, back + hutD / 2 + 0.02)
  b.box(0.5, 0.14, 0.06, '#e9d6a8', 0, 0.9, back + hutD / 2 + 0.03)
  // Stone pool with warm water.
  // Room for ten bathers in two rows (2026-12-10).
  const poolZ = d * 0.22
  const poolW = w * 0.86
  const poolD = d * 0.52
  b.box(poolW, 0.3, poolD, '#8f8b83', 0, 0.2, poolZ)
  b.box(poolW - 0.24, 0.06, poolD - 0.24, '#6ec6d8', 0, 0.33, poolZ)
  for (const [x, z] of [[-poolW / 2, poolZ - poolD / 2], [poolW / 2, poolZ + poolD / 2], [-poolW / 2 + 0.2, poolZ + poolD / 2]] as const) {
    b.box(0.32, 0.3, 0.3, '#7d7a74', x, 0.27, z)
  }
  // Steam.
  const puffs = level >= 4 ? 5 : 3
  for (let i = 0; i < puffs; i += 1) {
    const x = (i - (puffs - 1) / 2) * (poolW / (puffs + 1))
    b.box(0.26, 0.22, 0.26, '#f4f8fa', x, 0.62 + (i % 2) * 0.28, poolZ + ((i % 3) - 1) * 0.12)
  }
  let peak = 0.12 + hutH + 0.3
  if (level >= 2) {
    // Lanterns at the pool's front corners.
    for (const x of [-poolW / 2 - 0.1, poolW / 2 + 0.1]) {
      b.box(0.08, 0.75, 0.08, WOOD, x, 0.5, d / 2 - 0.05)
      b.box(0.2, 0.2, 0.2, '#ffd36b', x, 0.95, d / 2 - 0.05, { glow: true })
    }
  }
  if (level >= 3) {
    // Bamboo fence down one side and a small second pool.
    for (let i = 0; i < 5; i += 1) b.box(0.08, 0.8, 0.08, '#8fae5a', -w / 2 + 0.05, 0.5, -d / 2 + 0.3 + i * (d - 0.6) / 4)
    b.box(0.06, 0.06, d - 0.5, '#6f8f42', -w / 2 + 0.05, 0.75, 0)
    b.box(0.7, 0.24, 0.6, '#8f8b83', w / 2 - 0.45, 0.24, back + 0.05)
    b.box(0.5, 0.05, 0.4, '#8fd3e0', w / 2 - 0.45, 0.37, back + 0.05)
  }
  if (level >= 4) {
    // A taller roof with a gold crest.
    b.box(hutW * 0.45, 0.35, hutD * 0.4, '#4b5560', 0, 0.12 + hutH + 0.47, back)
    b.box(0.2, 0.2, 0.2, '#e2b340', 0, 0.12 + hutH + 0.75, back, { glow: true })
    peak += 0.55
  }
  return peak
}

function drawLegends(b: Builder, w: number, d: number, level: number): number {
  const grow = level - 1
  const top = house(b, { w, d, h: 1.55 + grow * 0.2, wall: '#f2efe6', roof: '#8a9098', steps: 3, stone: '#c9c5bb' })
  // Front columns.
  for (const x of [-w * 0.32, w * 0.32]) {
    b.box(0.22, 1.35, 0.22, '#e8e4da', x, 0.78, d / 2 + 0.05)
    b.box(0.3, 0.1, 0.3, '#d4d0c6', x, 1.5, d / 2 + 0.05)
    b.box(0.3, 0.1, 0.3, '#d4d0c6', x, 0.12, d / 2 + 0.05)
  }
  // Pediment plaque.
  b.box(w * 0.55, 0.28, 0.08, '#d9b54a', 0, 1.55, d / 2 + 0.08)
  b.box(0.18, 0.18, 0.06, '#ffe27a', 0, 1.55, d / 2 + 0.12, { glow: true })
  let peak = Math.max(top, 1.7)
  if (level >= 2) {
    // Broad front steps and flags.
    b.box(w * 1.05, 0.1, 0.55, '#c9c5bb', 0, 0.08, d / 2 + 0.55)
    b.box(w * 0.9, 0.1, 0.4, '#bdb9af', 0, 0.16, d / 2 + 0.4)
    for (const x of [-w * 0.45, w * 0.45]) {
      b.box(0.08, 1.35, 0.08, WOOD, x, 0.75, d / 2 + 0.7)
      b.box(0.38, 0.5, 0.05, x < 0 ? '#c0392b' : '#3f6fa8', x + (x < 0 ? 0.2 : -0.2), 1.15, d / 2 + 0.7)
      b.box(0.38, 0.08, 0.05, '#efe6d4', x + (x < 0 ? 0.2 : -0.2), 1.38, d / 2 + 0.7)
    }
    peak = Math.max(peak, 1.55)
  }
  if (level >= 3) {
    // Gold crest and braziers.
    b.box(0.7, 0.18, 0.7, '#d9b54a', 0, top + 0.2, 0)
    b.box(0.35, 0.35, 0.35, '#ffe27a', 0, top + 0.45, 0, { glow: true })
    b.box(0.5, 0.12, 0.12, '#d9b54a', 0, top + 0.55, 0)
    for (const x of [-w * 0.38, w * 0.38]) {
      b.box(0.28, 0.35, 0.28, '#6b4a33', x, 0.35, d / 2 + 0.35)
      b.box(0.22, 0.12, 0.22, '#ff8a3d', x, 0.58, d / 2 + 0.35, { glow: true })
      b.box(0.1, 0.22, 0.1, '#ffd36b', x, 0.72, d / 2 + 0.35, { glow: true })
    }
    peak = Math.max(peak, top + 0.7)
  }
  if (level >= 4) {
    for (const x of [-w * 0.18, w * 0.18]) {
      b.box(0.18, 1.55, 0.18, '#e8e4da', x, 0.9, d / 2 + 0.05)
      b.box(0.26, 0.1, 0.26, '#d9b54a', x, 1.72, d / 2 + 0.05)
    }
    b.box(0.9, 0.2, 0.12, '#d9b54a', 0, 1.75, d / 2 + 0.1)
    b.box(0.22, 0.22, 0.08, '#ffe27a', 0, 1.75, d / 2 + 0.16, { glow: true })
    for (const x of [-w * 0.5, w * 0.5]) {
      b.box(0.12, 0.12, 0.12, '#ffe27a', x, 1.4, d / 2 + 0.55, { glow: true })
    }
    peak = Math.max(peak, 1.95)
  }
  return peak
}

// Pads south of the hall for legend statues: 2 / 4 / 6 by building level.
export function legendStatuePads(level: number): { x: number; z: number }[] {
  const count = level <= 0 ? 0 : level === 1 ? 2 : level === 2 ? 4 : 6
  const lot = LOTS.legends
  const front = lot.d / 2 + 0.85
  const pads: { x: number; z: number }[] = []
  if (count <= 2) {
    for (const x of [-0.75, 0.75]) {
      pads.push(lotPoint(lot, x, front))
    }
  } else if (count <= 4) {
    for (let index = 0; index < 4; index += 1) {
      pads.push(lotPoint(lot, -0.85 + (index % 2) * 1.7, front + Math.floor(index / 2) * 0.9))
    }
  } else {
    for (let index = 0; index < 6; index += 1) {
      pads.push(lotPoint(lot, -1.15 + (index % 3) * 1.15, front + Math.floor(index / 3) * 0.9))
    }
  }
  return pads.slice(0, count)
}

// Pedestals for displayed heirlooms around the hall front and sides.
export function shrinePedestals(count: number): { x: number; z: number }[] {
  const lot = LOTS.legends
  const spots: { x: number; z: number }[] = [
    lotPoint(lot, -1.35, 0.2),
    lotPoint(lot, 1.35, 0.2),
    lotPoint(lot, -1.35, -0.55),
    lotPoint(lot, 1.35, -0.55),
    lotPoint(lot, -0.55, -lot.d / 2 - 0.35),
    lotPoint(lot, 0.55, -lot.d / 2 - 0.35),
    lotPoint(lot, -1.55, 0.85),
    lotPoint(lot, 1.55, 0.85),
  ]
  return spots.slice(0, Math.max(0, count))
}

const SHRINE_GRADE: Record<string, string> = {
  common: '#c9c5bb',
  fine: '#6db36d',
  rare: '#5a8fd4',
  epic: '#9b6bff',
  legend: '#d9b54a',
}

// Tiny glowing heirloom model for a shrine pedestal (slot + grade colour).
export function buildShrineRelic(slot: string, grade: string): THREE.Group {
  const tint = SHRINE_GRADE[grade] ?? SHRINE_GRADE.common!
  const b = new Builder()
  b.box(0.36, 0.12, 0.36, '#8a8580', 0, 0.06, 0)
  b.box(0.28, 0.08, 0.28, '#6b6762', 0, 0.14, 0)
  if (slot === 'weapon') {
    b.box(0.08, 0.55, 0.08, tint, 0, 0.48, 0, { glow: true })
    b.box(0.22, 0.08, 0.06, '#d9b54a', 0, 0.28, 0)
    b.box(0.14, 0.14, 0.04, tint, 0, 0.72, 0, { glow: true })
  } else if (slot === 'armor') {
    b.box(0.28, 0.32, 0.16, tint, 0, 0.4, 0, { glow: true })
    b.box(0.34, 0.1, 0.2, '#d9b54a', 0, 0.28, 0)
    b.box(0.12, 0.12, 0.12, tint, 0, 0.58, 0, { glow: true })
  } else {
    b.box(0.16, 0.16, 0.1, tint, 0, 0.36, 0, { glow: true })
    b.box(0.06, 0.22, 0.06, '#d9b54a', 0, 0.28, 0)
    b.box(0.2, 0.06, 0.06, tint, 0, 0.48, 0, { glow: true })
  }
  return b.build({ castShadow: false })
}
