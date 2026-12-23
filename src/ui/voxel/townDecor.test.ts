import { describe, expect, it } from 'vitest'
import { buildMonuments, buildPromoteFx, buildProsperityDecor, buildTownDecor, townWall } from './world'

describe('town decor', () => {
  it('stays empty below level 8 and grows for 8–10', () => {
    expect(buildTownDecor(7).children.length).toBe(0)
    expect(buildTownDecor(8).children.length).toBeGreaterThan(0)
    expect(buildTownDecor(9).children.length).toBeGreaterThan(0)
    expect(buildTownDecor(10).children.length).toBeGreaterThan(0)
  })

  it('builds a promotion pillar and rising flags', () => {
    const fx = buildPromoteFx(8)
    expect(fx.getObjectByName('pillar')).toBeTruthy()
    expect(fx.getObjectByName('risingFlags')).toBeTruthy()
  })

  it('builds monuments by stage and a spinning lighthouse beam', () => {
    expect(buildMonuments({}).children.length).toBe(0)
    const mid = buildMonuments({ statue: 1, lighthouse: 2, walls: 2, arch: 1 })
    expect(mid.children.length).toBeGreaterThan(0)
    expect(mid.getObjectByName('lighthouseBeam')).toBeTruthy()
    expect(buildMonuments({ statue: 3, lighthouse: 3, walls: 3, arch: 3 }).children.length).toBeGreaterThan(0)
  })

  it('adds prosperity props from rank 10 up', () => {
    expect(buildProsperityDecor(0).children.length).toBe(0)
    expect(buildProsperityDecor(10).children.length).toBeGreaterThan(0)
    expect(buildProsperityDecor(20).children.length).toBeGreaterThan(0)
    expect(buildProsperityDecor(30).children.length).toBeGreaterThan(0)
  })

  it('closes every corner of the wall, whatever the size of the land', () => {
    for (let grown = 0; grown <= 12; grown += 1) {
      const edge = { minX: -13.4 - (grown % 4), maxX: 13.4 + grown, minZ: -13.4, maxZ: 13.4 + grown * 0.5 }
      const pieces = townWall(edge)
      const along = (axis: 'x' | 'z', size: 'w' | 'd', other: 'x' | 'z', at: number) => pieces
        .filter((piece) => Math.abs(piece[other] - at) < 0.01)
        .map((piece) => [piece[axis] - piece[size] / 2, piece[axis] + piece[size] / 2] as const)
        .sort((a, b) => a[0] - b[0])
      const gaps = (spans: (readonly [number, number])[]) => spans.slice(1).map((span, index) => span[0] - spans[index]![1])
      for (const spans of [along('x', 'w', 'z', edge.minZ), along('z', 'd', 'x', edge.minX), along('z', 'd', 'x', edge.maxX)]) {
        expect(Math.max(...gaps(spans))).toBeLessThan(0.16)
        expect(Math.min(...gaps(spans))).toBeGreaterThan(-0.01)
      }
      // The south side opens once, for the gate.
      const south = gaps(along('x', 'w', 'z', edge.maxZ)).filter((gap) => gap > 0.16)
      expect(south).toHaveLength(1)
      expect(south[0]).toBeGreaterThan(4)
    }
  })
})
