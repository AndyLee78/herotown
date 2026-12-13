import { afterEach, describe, expect, it } from 'vitest'
import { defaultLayout, doorstepOf, rectOf } from '../../core/layout'
import { INN_YARD, LOTS, applyLayout, followLot, lotPoint, roadRoute, shrinePedestals, springSeats, trainingPad, walkCells } from './world'

// Walking the roads and yards that turn with their building (Docs/layout.md L4).

afterEach(() => applyLayout(defaultLayout()))

describe('road routes', () => {
  it('lead from the park to a doorstep over walkable cells only', () => {
    const layout = defaultLayout()
    const grid = walkCells(layout)
    const smith = layout.buildings.smith
    const [[sx, sz]] = doorstepOf(rectOf('smith', smith), smith.rot) as [[number, number]]
    const points = roadRoute(grid, { x: 0.5, z: 0.5 }, { x: sx + 0.5, z: sz + 0.5 })!
    expect(points.length).toBeGreaterThan(1)
    expect(points.at(-1)).toEqual([sx + 0.5, sz + 0.5])
    // Every corner, and every cell between two corners, is walkable.
    for (let i = 1; i < points.length; i += 1) {
      const [ax, az] = points[i - 1]!.map(Math.floor) as [number, number]
      const [bx, bz] = points[i]!.map(Math.floor) as [number, number]
      expect(ax === bx || az === bz).toBe(true)
      for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x += 1) {
        for (let z = Math.min(az, bz); z <= Math.max(az, bz); z += 1) expect(grid.has(`${x},${z}`)).toBe(true)
      }
    }
  })

  it('give up far from any road', () => {
    expect(roadRoute(new Set(['0,0']), { x: 0.5, z: 0.5 }, { x: 12, z: 12 })).toBeNull()
  })
})

describe('yards that turn with their building', () => {
  // Heroes training or soaking stayed behind when their building moved (2026-12-13).
  it('take whoever is busy there along, wherever the building goes', () => {
    const layout = defaultLayout()
    const near = (a: { x: number; z: number }, b: { x: number; z: number }) => {
      expect(a.x).toBeCloseTo(b.x)
      expect(a.z).toBeCloseTo(b.z)
    }
    for (const id of ['training', 'spring'] as const) {
      const spots = () => (id === 'training' ? [0, 1, 2, 3].map((slot) => trainingPad(slot)) : springSeats(10).seats)
      for (const from of [0, 1, 2, 3] as const) {
        for (const rot of [0, 1, 2, 3] as const) {
          applyLayout({ ...layout, buildings: { ...layout.buildings, [id]: { x: -12, z: 4, rot: from } } })
          const before = { ...LOTS[id] }
          const stood = spots()
          applyLayout({ ...layout, buildings: { ...layout.buildings, [id]: { x: 6, z: -3, rot } } })
          spots().forEach((spot, index) => near(followLot(before, LOTS[id], stood[index]!), spot))
        }
      }
    }
  })

  it('turns whoever stands there with the door', () => {
    const lot = { x: 0, z: 0, w: 3, d: 3 }
    // Facing out of a south door; then the door faces west.
    const { turn } = followLot({ ...lot, rot: 0 }, { ...lot, rot: 1 }, { x: 0, z: 2 })
    expect(Math.sin(turn)).toBeCloseTo(-1)
    expect(Math.cos(turn)).toBeCloseTo(0)
  })

  it('keeps the heirlooms round the hall of fame however it is turned', () => {
    const layout = defaultLayout()
    applyLayout({ ...layout, buildings: { ...layout.buildings, legends: { x: 6, z: -3, rot: 1 } } })
    // Behind a hall whose door faces west is its east side.
    expect(shrinePedestals(8)[4]!.x).toBeGreaterThan(LOTS.legends.x + 1)
  })

  it('put the front on the door side', () => {
    const lot = { x: 0, z: 0, w: 3, d: 3 }
    expect(lotPoint({ ...lot, rot: 0 }, 0, 2)).toEqual({ x: 0, z: 2 })
    expect(lotPoint({ ...lot, rot: 1 }, 0, 2)).toEqual({ x: -2, z: 0 })
    expect(lotPoint({ ...lot, rot: 2 }, 0, 2)).toEqual({ x: 0, z: -2 })
    expect(lotPoint({ ...lot, rot: 3 }, 0, 2)).toEqual({ x: 2, z: 0 })
  })

  it('move the inn yard with the inn', () => {
    const layout = defaultLayout()
    applyLayout({ ...layout, buildings: { ...layout.buildings, inn: { x: 10, z: 8, rot: 1 } } })
    expect(LOTS.inn.rot).toBe(1)
    // The yard lies west of an inn whose door faces west.
    expect(INN_YARD.maxX).toBeLessThan(LOTS.inn.x)
    expect(INN_YARD.minZ).toBeLessThan(LOTS.inn.z)
    expect(INN_YARD.maxZ).toBeGreaterThan(LOTS.inn.z)
  })
})
