import { describe, expect, it } from 'vitest'
import { defaultLayout } from '../../core/layout'
import {
  buildFestivalDecor,
  applyLayout,
  festivalDecorAnchors,
  GATHER,
  lampSpots,
  LOTS,
  PARK,
  onBuildingLot,
  pickClearSpots,
  type FestivalKind,
} from './world'

const KINDS: FestivalKind[] = ['spring', 'summer', 'autumn', 'winter']

describe('festival decor placement', () => {
  it('treats the hall of fame lot as blocked', () => {
    const lot = LOTS.legends
    expect(onBuildingLot(lot.x, lot.z)).toBe(true)
    expect(onBuildingLot(lot.x + 0.6, lot.z + 0.3)).toBe(true)
    expect(onBuildingLot(0, 3.5)).toBe(false)
    expect(onBuildingLot(lot.x + lot.w / 2 + 2, lot.z)).toBe(false)
  })

  it('picks clear plaza spots away from lots and the fountain', () => {
    const spots = pickClearSpots(
      [
        [-3.8, 3.5],
        [-2.6, 3.8],
        [2.4, 3.7],
        [0, 0],
      ],
      3,
    )
    expect(spots.length).toBe(3)
    for (const [x, z] of spots) {
      expect(onBuildingLot(x, z)).toBe(false)
      expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(1.7)
    }
  })

  it('keeps every season’s plaza anchors off building lots', () => {
    for (const kind of KINDS) {
      const anchors = festivalDecorAnchors(kind)
      expect(anchors.length, kind).toBeGreaterThan(0)
      for (const spot of anchors) {
        expect(onBuildingLot(spot.x, spot.z), `${kind} @ ${spot.x},${spot.z}`).toBe(false)
      }
      expect(buildFestivalDecor(kind, true).children.length).toBeGreaterThan(0)
      expect(buildFestivalDecor(kind, false).children.length).toBeGreaterThan(0)
    }
  })
})

describe('plaza follows the park (Docs/layout.md L10)', () => {
  it('moves the festival props, corner lamps and the gathering spot with it', () => {
    const start = defaultLayout()
    const away = { ...start, buildings: { ...start.buildings, fountain: { x: -23, z: -4, rot: 0 as const } } }
    try {
      applyLayout(away)
      expect(PARK).toEqual({ x: -19, z: 0 })
      expect(GATHER).toEqual({ x: -19, z: 4.2 })
      expect(lampSpots().slice(0, 4).every(([x, z]) => Math.abs(x - PARK.x) < 4 && Math.abs(z - PARK.z) < 4)).toBe(true)
      for (const kind of KINDS) {
        for (const spot of festivalDecorAnchors(kind)) {
          expect(Math.hypot(spot.x - PARK.x, spot.z - PARK.z)).toBeLessThan(6)
        }
      }
    } finally {
      applyLayout(start)
    }
    expect(PARK).toEqual({ x: 0, z: 0 })
  })
})
