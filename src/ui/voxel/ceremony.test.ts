import { afterEach, describe, expect, it } from 'vitest'
import { defaultLayout } from '../../core/layout'
import { addParting, nextParty, type Parting } from '../game/ceremony'
import { APPROACH, MAX_CROWD, abreast, columnSlot, gateTrack, honourCentre, honourSlot, lineSpots, makeTrack, onTrack, pickCrowd, ringSpots } from './ceremony'
import { isWalkable, villageObstacles } from './obstacles'
import { GATE, PARK, applyLayout, roadRoute, walkCells } from './world'

// Farewells and retirements (Docs/ceremony.md).

afterEach(() => applyLayout(defaultLayout()))

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)

describe('farewell', () => {
  it('walks a track by distance and straight on past its ends', () => {
    const track = makeTrack([{ x: 0, z: 0 }, { x: 0, z: 4 }, { x: 3, z: 4 }])
    expect(track.total).toBe(7)
    expect(onTrack(track, 2)).toMatchObject({ x: 0, z: 2 })
    expect(onTrack(track, 5)).toMatchObject({ x: 1, z: 4 })
    expect(onTrack(track, 9)).toMatchObject({ x: 5, z: 4 })
    expect(onTrack(track, -1)).toMatchObject({ x: 0, z: -1 })
  })

  it('leads from the square to the gate in the starting town, with room for a crowd', () => {
    const layout = defaultLayout()
    applyLayout(layout)
    const from = { x: PARK.x, z: PARK.z + 2.6 }
    const track = gateTrack(roadRoute(walkCells(layout), from, { x: GATE.x, z: GATE.z - 1.5 }), from, GATE)
    expect(onTrack(track, track.total)).toMatchObject(GATE)
    expect(track.total).toBeGreaterThan(APPROACH)
    const obstacles = villageObstacles()
    const open = (x: number, z: number) => isWalkable(x, z, obstacles, 0.2)
    for (const count of [1, 5, 20]) {
      const spots = lineSpots(track, count, open)
      expect(spots.length).toBeGreaterThanOrEqual(8)
      expect(spots.length).toBeLessThanOrEqual(MAX_CROWD)
      // Nobody stands in the way of the column.
      const half = ((abreast(count) - 1) / 2) * 0.62
      for (const spot of spots) expect(Math.abs(spot.x - GATE.x)).toBeGreaterThan(half + 0.5)
    }
  })

  it('gives everyone in a column a place of their own', () => {
    for (const count of [1, 2, 3, 7, 9, 20]) {
      const slots = Array.from({ length: count }, (_, index) => columnSlot(index, count))
      for (const [i, a] of slots.entries()) {
        for (const b of slots.slice(i + 1)) expect(Math.hypot(a.back - b.back, a.side - b.side)).toBeGreaterThan(0.6)
      }
      expect(Math.max(...slots.map((slot) => slot.back))).toBeLessThan(6)
    }
  })
})

describe('retirement', () => {
  it('stands the crowd round the retirees, never between them and the camera', () => {
    applyLayout(defaultLayout())
    const centre = honourCentre(PARK)
    const obstacles = villageObstacles()
    for (const count of [1, 3, 8]) {
      const cast = Array.from({ length: count }, (_, index) => honourSlot(index, count, centre))
      const spots = ringSpots(centre, count, (x, z) => isWalkable(x, z, obstacles, 0.2))
      expect(spots.length).toBeGreaterThanOrEqual(6)
      for (const spot of spots) {
        for (const hero of cast) {
          expect(gap(spot, hero)).toBeGreaterThan(0.6)
          const toward = (spot.x - hero.x + spot.z - hero.z) * Math.SQRT1_2
          const across = Math.abs(spot.x - hero.x - (spot.z - hero.z)) * Math.SQRT1_2
          expect(toward > 0 && toward < 1.5 && across < 0.4).toBe(false)
        }
      }
    }
  })

  it('brings family first, then whoever is nearest', () => {
    const people = [{ id: 'near', x: 1, z: 0 }, { id: 'mid', x: 3, z: 0 }, { id: 'child', x: 9, z: 0 }]
    expect(pickCrowd(people, new Set(['child']), { x: 0, z: 0 }, 2).map((entry) => entry.id)).toEqual(['child', 'near'])
  })
})

describe('several at once', () => {
  const parting = (id: string, kind: Parting['kind']): Parting => ({ kind, from: 'roster', hero: { id } as Parting['hero'] })
  it('groups by kind, retirements first', () => {
    const list = [parting('a', 'farewell'), parting('b', 'retire'), parting('c', 'farewell')]
    const first = nextParty(list)
    // The last goodbye waits for the celebrations, and comes before those who leave.
    expect(nextParty([parting('x', 'farewell'), parting('y', 'rest')]).party.map((entry) => entry.hero.id)).toEqual(['y'])
    expect(nextParty([parting('y', 'rest'), parting('z', 'staff')]).party.map((entry) => entry.hero.id)).toEqual(['z'])
    expect(first.party.map((entry) => entry.hero.id)).toEqual(['b'])
    expect(nextParty(first.rest).party.map((entry) => entry.hero.id)).toEqual(['a', 'c'])
  })
  it('lets someone who retired and was then sent away only leave', () => {
    expect(addParting([parting('a', 'retire')], parting('a', 'farewell')).map((entry) => entry.kind)).toEqual(['farewell'])
  })
})
