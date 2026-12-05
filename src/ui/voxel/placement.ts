import * as THREE from 'three'
import type { Cell, Rect } from '../../core/layout'
import { disposeTree } from './kit'

// The placement overlay (Docs/layout.md 3.7, stage L3): grid lines over the
// land, the footprint being moved and the road cells being drawn. The screen
// decides what is allowed; this only draws it and reports which cell a
// finger is on.

export type PlacementTool = 'pick' | 'move' | 'road' | 'unroad'

export type PlacementGhost = {
  // The whole spot, the house part of it, and the doorstep cells.
  rect: Rect
  body: Rect
  step: Cell[]
  ok: boolean
}

export type PlacementView = {
  tool: PlacementTool
  ghost: PlacementGhost | null
  // Cells of the road stroke being drawn (or taken up).
  paint: Cell[]
  // Land that would be cleared (Docs/layout.md L6), shown beyond the edge.
  zone?: { rect: Rect; ok: boolean } | null
  land: { minX: number; maxX: number; minZ: number; maxZ: number }
}

export type PlacementInput = { phase: 'down' | 'drag' | 'up' | 'tap'; cell: Cell }

const OK = '#5fcf6a'
const BAD = '#e65a4f'
const ROAD = '#c79a5a'

function flat(material: THREE.Material, w: number, d: number, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(x, y, z)
  mesh.renderOrder = 5
  return mesh
}

function see(color: string, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
}

export class PlacementLayer {
  readonly group = new THREE.Group()
  private grid: THREE.LineSegments | null = null
  private gridKey = ''
  private readonly ghost = new THREE.Group()
  private ghostKey = ''
  private readonly paint = new THREE.Group()
  private paintKey = ''
  private readonly zone = new THREE.Group()
  private zoneKey = ''

  constructor() {
    this.group.add(this.ghost, this.paint, this.zone)
    this.group.visible = false
  }

  set(view: PlacementView | null) {
    this.group.visible = view != null
    if (!view) return
    this.syncGrid(view.land)
    this.syncGhost(view.ghost)
    this.syncPaint(view.paint, view.tool)
    this.syncZone(view.zone ?? null)
  }

  private syncZone(zone: PlacementView['zone']) {
    const key = zone ? JSON.stringify(zone) : ''
    if (key === this.zoneKey) return
    this.zoneKey = key
    this.clear(this.zone)
    if (!zone) return
    const { rect, ok } = zone
    const color = ok ? OK : BAD
    this.zone.add(flat(see(color, 0.3), rect.w, rect.d, rect.x + rect.w / 2, 0.05, rect.z + rect.d / 2))
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(rect.w, 0.04, rect.d)), new THREE.LineBasicMaterial({ color }))
    edges.position.set(rect.x + rect.w / 2, 0.06, rect.z + rect.d / 2)
    this.zone.add(edges)
  }

  private syncGrid(land: PlacementView['land']) {
    const key = `${land.minX},${land.maxX},${land.minZ},${land.maxZ}`
    if (key === this.gridKey) return
    this.gridKey = key
    if (this.grid) {
      this.group.remove(this.grid)
      disposeTree(this.grid)
    }
    const points: number[] = []
    for (let x = land.minX; x <= land.maxX; x += 1) points.push(x, 0.03, land.minZ, x, 0.03, land.maxZ)
    for (let z = land.minZ; z <= land.maxZ; z += 1) points.push(land.minX, 0.03, z, land.maxX, 0.03, z)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
    this.grid = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false }))
    this.grid.renderOrder = 4
    this.group.add(this.grid)
  }

  private clear(group: THREE.Group) {
    for (const child of [...group.children]) {
      group.remove(child)
      disposeTree(child)
    }
  }

  private syncGhost(ghost: PlacementGhost | null) {
    const key = ghost ? JSON.stringify(ghost) : ''
    if (key === this.ghostKey) return
    this.ghostKey = key
    this.clear(this.ghost)
    if (!ghost) return
    const color = ghost.ok ? OK : BAD
    const { rect, body } = ghost
    this.ghost.add(flat(see(color, 0.35), rect.w, rect.d, rect.x + rect.w / 2, 0.05, rect.z + rect.d / 2))
    const box = new THREE.Mesh(new THREE.BoxGeometry(body.w - 0.1, 0.5, body.d - 0.1), see(color, 0.4))
    box.position.set(body.x + body.w / 2, 0.3, body.z + body.d / 2)
    box.renderOrder = 6
    this.ghost.add(box)
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(rect.w, 0.04, rect.d)), new THREE.LineBasicMaterial({ color }))
    edges.position.set(rect.x + rect.w / 2, 0.06, rect.z + rect.d / 2)
    this.ghost.add(edges)
    for (const [x, z] of ghost.step) this.ghost.add(flat(see('#ffffff', 0.75), 0.8, 0.8, x + 0.5, 0.08, z + 0.5))
  }

  private syncPaint(cells: Cell[], tool: PlacementTool) {
    const key = `${tool}|${cells.map(([x, z]) => `${x},${z}`).join(';')}`
    if (key === this.paintKey) return
    this.paintKey = key
    this.clear(this.paint)
    if (!cells.length) return
    const material = see(tool === 'unroad' ? BAD : ROAD, 0.7)
    for (const [x, z] of cells) this.paint.add(flat(material, 0.92, 0.92, x + 0.5, 0.06, z + 0.5))
  }

  dispose() {
    this.clear(this.ghost)
    this.clear(this.paint)
    this.clear(this.zone)
    if (this.grid) disposeTree(this.grid)
  }
}
