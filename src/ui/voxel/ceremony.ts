import type { Rig } from './character'

// Where everyone stands when a hero leaves town or retires (Docs/ceremony.md,
// 2026-12-23). Leavers walk out of the south gate between two lines of
// townsfolk; retirees are cheered on the square, then go to their lodge. A new
// mayor's staff is shown there too, and an old mayor says goodbye there and
// rises into the light (Docs/mayor.md, 2026-12-27).

export type Spot = { x: number; z: number }
export type CeremonyKind = 'farewell' | 'retire' | 'staff' | 'rest'

// Farewell: people line up, the leavers walk out of the gate, turn and wave, then go.
export const LINE_UP_SECONDS = 2.2
export const WAVE_SECONDS = 2.4
export const WALK_SPEED = 1.35
// The front row sets out this far before the gate and turns round just past it,
// where the posts no longer hide them.
export const APPROACH = 5
export const TURN_AFTER = 1.5
// How far past the gate they are still seen.
export const ROAD_OUT = 5
export const ROW_GAP = 0.85
// Retirement: the length of the cheering on the square.
export const RETIRE_SECONDS = 7.5
// The last goodbye: when they begin to rise, and how long it all takes.
export const REST_RISE = 8.4
export const REST_SECONDS = 12
export const MAX_CROWD = 16

// A path to walk along by distance; past either end it goes straight on.
export type Track = { points: Spot[]; at: number[]; total: number }

export function makeTrack(points: Spot[]): Track {
  const at = [0]
  for (let i = 1; i < points.length; i += 1) {
    at.push(at[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.z - points[i - 1]!.z))
  }
  return { points, at, total: at.at(-1)! }
}

export function onTrack(track: Track, distance: number): Spot & { dx: number; dz: number } {
  const { points, at } = track
  let index = 1
  while (index < points.length - 1 && at[index]! < distance) index += 1
  const a = points[index - 1]!
  const b = points[index]!
  const length = at[index]! - at[index - 1]! || 1
  const dx = (b.x - a.x) / length
  const dz = (b.z - a.z) / length
  const along = distance - at[index - 1]!
  return { x: a.x + dx * along, z: a.z + dz * along, dx, dz }
}

// The walk to the gate: along the roads when they bend, else straight.
export function gateTrack(route: readonly (readonly [number, number])[] | null, from: Spot, gate: Spot): Track {
  const middle = (route ?? []).map(([x, z]) => ({ x, z }))
  const straight = middle.every((point) => Math.abs(point.x - gate.x) <= 1.1)
  const start = straight ? { x: gate.x, z: Math.min(from.z, gate.z - 1) } : null
  const points = (start ? [start, gate] : [...middle, gate]).filter((point, index, all) => {
    const before = all[index - 1]
    return !before || Math.hypot(point.x - before.x, point.z - before.z) > 0.01
  })
  return makeTrack(points)
}

// One, then two, then three abreast: a long column is never more than seven rows for twenty.
export const abreast = (count: number) => (count <= 1 ? 1 : count <= 8 ? 2 : 3)

export function columnSlot(index: number, count: number): { back: number; side: number } {
  const wide = abreast(count)
  const row = Math.floor(index / wide)
  const inRow = Math.min(wide, count - row * wide)
  return { back: row * ROW_GAP, side: ((index % wide) - (inRow - 1) / 2) * 0.62 }
}

// Both sides of the last stretch before the gate, the places nearest its middle first.
export function lineSpots(track: Track, count: number, open: (x: number, z: number) => boolean): Spot[] {
  const half = ((abreast(count) - 1) / 2) * 0.62 + 1.05
  const spots: Spot[] = []
  // The second line stands only on the far side, not between the road and the camera.
  for (const outer of [0, 0.65]) {
    for (const step of [0, 1, -1, 2, -2, 3, -3, -4, -5]) {
      for (const side of [-1, 1]) {
        const at = onTrack(track, track.total - 2.7 + step * 0.72 + (outer ? 0.36 : 0))
        const x = at.x - at.dz * side * (half + outer)
        const z = at.z + at.dx * side * (half + outer)
        if (outer && x - at.x + z - at.z > 0) continue
        if (open(x, z)) spots.push({ x, z })
      }
    }
  }
  return spots.slice(0, MAX_CROWD)
}

// The camera looks from +x +z, so this is the way to face it.
const CAMERA = Math.SQRT1_2
const turned = (centre: Spot, toward: number, across: number): Spot => ({
  x: centre.x + (toward + across) * CAMERA,
  z: centre.z + (toward - across) * CAMERA,
})

// Retirees stand in front of the fountain facing the camera, five to a row.
// A step aside: the corner lamp of the park stands straight in front (2026-12-27).
export const honourCentre = (park: Spot): Spot => turned(park, 2.45, 1.1)

export function honourSlot(index: number, count: number, centre: Spot): Spot {
  const row = Math.floor(index / 5)
  const inRow = Math.min(5, count - row * 5)
  // A front row stands in the gaps of the one behind it.
  const shift = row % 2 && inRow % 2 ? 0.5 : 0
  return turned(centre, row * 0.75, ((index % 5) - (inRow - 1) / 2 + shift) * 0.68)
}

// A ring round them, open toward the camera so that nobody hides them.
export function ringSpots(centre: Spot, count: number, open: (x: number, z: number) => boolean): Spot[] {
  const half = ((Math.min(5, count) - 1) / 2) * 0.68
  const deep = Math.floor((count - 1) / 5) * 0.75
  const spots: Spot[] = []
  for (const outer of [0, 0.7]) {
    for (const angle of [90, 65, 115, 45, 140, 165]) {
      for (const side of [-1, 1]) {
        const turn = ((angle + (outer ? 10 : 0)) * Math.PI) / 180
        const spot = turned(centre, Math.cos(turn) * (1.5 + outer) + deep / 2, side * (half + Math.sin(turn) * (1.35 + outer)))
        if (!open(spot.x, spot.z)) continue
        if (spots.some((other) => Math.hypot(other.x - spot.x, other.z - spot.z) < 0.5)) continue
        spots.push(spot)
      }
    }
  }
  return spots.slice(0, MAX_CROWD)
}

// Who comes: family first, then whoever is nearest.
export function pickCrowd<T extends Spot & { id: string }>(people: T[], family: ReadonlySet<string>, centre: Spot, limit: number): T[] {
  const far = (person: T) => Math.hypot(person.x - centre.x, person.z - centre.z) + (family.has(person.id) ? 0 : 1000)
  return [...people].sort((a, b) => far(a) - far(b) || (a.id < b.id ? -1 : 1)).slice(0, limit)
}

// ---- Poses, laid over idlePose or walkPose ----

export function clapPose(rig: Rig, time: number, phase: number) {
  const beat = Math.abs(Math.sin(time * 9 + phase))
  rig.armR.rotation.set(-1.35, -0.15 - beat * 0.5, 0)
  rig.armL.rotation.set(-1.35, 0.15 + beat * 0.5, 0)
}

export function cheerPose(rig: Rig, time: number, phase: number) {
  const swing = Math.sin(time * 7 + phase) * 0.22
  rig.armR.rotation.set(-2.75 + swing, 0, 0.3)
  rig.armL.rotation.set(-2.75 - swing, 0, -0.3)
  rig.group.position.y = Math.abs(Math.sin(time * 6 + phase)) * 0.13
}

export function wavePose(rig: Rig, time: number, phase: number) {
  rig.armR.rotation.set(-2.7, 0, 0.35 + Math.sin(time * 8 + phase) * 0.35)
}

// The staff held up straight in the right hand, the left one waving.
export function staffPose(rig: Rig, time: number, phase: number) {
  rig.armL.rotation.set(-2.7, 0, -0.35 - Math.sin(time * 8 + phase) * 0.35)
  rig.armR.position.y = (rig.armR.userData.level ??= rig.armR.position.y) + 0.08 + Math.sin(time * 3) * 0.05
}

export function lowerStaff(rig: Rig) {
  if (rig.armR.userData.level != null) rig.armR.position.y = rig.armR.userData.level
}
