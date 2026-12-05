import { describe, expect, it } from 'vitest'
import { freshState, reduce, townLevelOf, type GameState } from './game'
import { buildingOnRoad, decorProblem, layoutRules, rectOf, roadless, spotProblem, type Placement } from './layout'
import { charmOf } from './charm'

// Moving the park (Docs/layout.md L10).

const now = 1_700_000_000_000

function ready(): GameState {
  const base = freshState(3, now)
  let fame = 0
  while (townLevelOf({ fame, promoted: 99 }).level < 10) fame += 10
  return { ...base, fame, promoted: 99, gold: 999_999, materials: { ...base.materials, wood: 99_999, stone: 99_999 } }
}

// A town with a west strip cleared and the park moved onto it.
function moved(): { before: GameState; after: GameState; spot: Placement } {
  const before = reduce(ready(), { type: 'expandLand', side: 'west' })
  const spot = { x: layoutRules.land.minX - layoutRules.expand.size, z: -4, rot: 0 as const }
  return { before, after: reduce(before, { type: 'moveBuilding', id: 'fountain', ...spot }), spot }
}

describe('park (L10)', () => {
  it('moves like any building, joined to the town only by road', () => {
    const { after, spot } = moved()
    expect(after.notice).toBeNull()
    expect(after.layout.buildings.fountain).toEqual(spot)
    // Out on the new strip with no road laid to it yet.
    expect(buildingOnRoad(after.layout, 'fountain')).toBe(false)
  })

  it('takes its corner lamps and clear middle with it', () => {
    const { before, after, spot } = moved()
    const park = rectOf('fountain', spot)
    // The new corners and middle are kept; the old corner lamp is gone and road is left there.
    expect(decorProblem(after.layout, park.x, park.z)).toBe('taken')
    expect(decorProblem(after.layout, park.x + park.w - 1, park.z + park.d - 1)).toBe('taken')
    expect(decorProblem(after.layout, park.x + park.w / 2, park.z + park.d / 2)).toBe('taken')
    expect(decorProblem(after.layout, park.x + 1, park.z)).toBeNull()
    const old = rectOf('fountain', before.layout.buildings.fountain)
    expect(decorProblem(before.layout, old.x, old.z)).toBe('taken')
    expect(after.layout.roads).toContainEqual([old.x, old.z])
  })

  it('may go over decor on its open floor but not where its middle would be', () => {
    const { before, spot } = moved()
    const park = rectOf('fountain', spot)
    const edge = reduce(before, { type: 'placeDecor', kind: 'flowers', x: park.x + 1, z: park.z })
    expect(edge.notice).toBeNull()
    expect(spotProblem(edge.layout, 'fountain', spot)).toBeNull()
    const middle = reduce(before, { type: 'placeDecor', kind: 'flowers', x: park.x + park.w / 2, z: park.z + park.d / 2 })
    expect(middle.notice).toBeNull()
    expect(spotProblem(middle.layout, 'fountain', spot)).toBe('taken')
  })

  it('brings its charm along', () => {
    const { before, after, spot } = moved()
    const level = before.buildings.fountain
    if (level < 1) return
    const near = { x: rectOf('fountain', spot).x - 1, z: spot.z, w: 1, d: 1 }
    expect(charmOf(after.layout, near, level)).toBeGreaterThan(charmOf(before.layout, near, level))
  })

  it('leaves its old floor as road, so the buildings round it stay joined', () => {
    const { before, after } = moved()
    expect(roadless(before)).toEqual([])
    // Only the park itself, out on the new strip, still needs a road.
    expect(roadless(after)).toEqual(['fountain'])
    const old = rectOf('fountain', before.layout.buildings.fountain)
    expect(after.layout.roads).toContainEqual([old.x + 1, old.z + 1])
    expect(after.gold).toBe(before.gold)
  })
})
