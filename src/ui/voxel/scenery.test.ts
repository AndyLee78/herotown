import { afterEach, describe, expect, it } from 'vitest'
import { decorProblem, defaultLayout, groundTaken, layoutRules, readLayout, rectOf, spotProblem, standingScenery, type Layout } from '../../core/layout'
import { villageObstacles } from './obstacles'
import { SCENERY, applyLayout, buildMonuments, buildProsperityDecor, buildTerrain, buildTownDecor } from './world'

// The first free spot for the tavern that covers a piece of scenery.
function tavernOver(x: number, z: number): Layout {
  const start = defaultLayout()
  for (let dx = -6; dx <= 0; dx += 1) {
    for (let dz = -6; dz <= 0; dz += 1) {
      const spot = { x: Math.floor(x) + dx, z: Math.floor(z) + dz, rot: 0 as const }
      const rect = rectOf('tavern', spot)
      if (x > rect.x && x < rect.x + rect.w && z > rect.z && z < rect.z + rect.d && spotProblem(start, 'tavern', spot) == null) {
        return { ...start, roads: [], buildings: { ...start.buildings, tavern: spot } }
      }
    }
  }
  throw new Error('no spot')
}

describe('starting scenery', () => {
  afterEach(() => applyLayout(defaultLayout()))

  it('all stands in the starting village', () => {
    expect(standingScenery(defaultLayout())).toHaveLength(layoutRules.scenery.length)
  })

  it('goes when a building takes its ground, and walkers stop going round it', () => {
    const tree = layoutRules.scenery.find((item) => item.kind === 'tree' && item.x === 13.5)!
    const layout = tavernOver(tree.x, tree.z)
    applyLayout(layout)
    expect(SCENERY.some((item) => item.x === tree.x && item.z === tree.z)).toBe(false)
    for (const item of SCENERY) expect(groundTaken(layout, item.x, item.z, item.r)).toBe(false)
    expect(villageObstacles().filter((item) => item.id.startsWith('tree:'))).toHaveLength(SCENERY.filter((item) => item.kind === 'tree').length)
    expect(buildTerrain(layout).children.length).toBeGreaterThan(0)
    expect(buildTownDecor(10).children.length + buildProsperityDecor(30).children.length + buildMonuments({ statue: 3, lighthouse: 3, walls: 3, arch: 3 }).children.length).toBeGreaterThan(0)
  })

  it('leaves no table against the wall of a moved building', () => {
    const start = defaultLayout()
    const moved = { ...start, buildings: { ...start.buildings, tavern: { x: 12, z: 6, rot: 0 as const } } }
    expect(groundTaken(moved, 11, 9.5, 0.75)).toBe(false)
    expect(standingScenery(moved).some((item) => item.kind === 'picnic')).toBe(false)
    // Nor the tree before its yard.
    expect(standingScenery(moved).some((item) => item.x === 13 && item.z === 13)).toBe(false)
  })

  it('goes under a road, and decor set where a tree was survives a reload', () => {
    const start = defaultLayout()
    const [x, z] = layoutRules.scenery[0]!.cells[0] as [number, number]
    expect(decorProblem(start, x, z)).toBe('taken')
    expect(standingScenery({ ...start, roads: [...start.roads, [x, z]] })).toHaveLength(layoutRules.scenery.length - 1)
    const planted = { ...start, decor: [{ id: 'decor-1', kind: 'bench' as const, x, z }] }
    expect(standingScenery(planted)).toHaveLength(layoutRules.scenery.length - 1)
    expect(readLayout(JSON.parse(JSON.stringify(planted))).decor).toHaveLength(1)
  })
})
