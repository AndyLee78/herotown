import { afterEach, describe, expect, it } from 'vitest'
import { defaultLayout, doorstepOf, rectOf } from '../../core/layout'
import { INN_YARD, LOTS, applyLayout, lotPoint, roadRoute, walkCells } from './world'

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
