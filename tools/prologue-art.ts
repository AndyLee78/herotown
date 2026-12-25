// Draws the three opening pictures from the game's own voxel models
// (Docs/onboarding.md). Runs in a browser page of the dev server:
//   const { drawPrologue } = await import('/tools/prologue-art.ts')
//   const canvas = drawPrologue('once', 864, 1536)   // 1600, 900 for wide screens
import * as THREE from 'three'
import type { ClassId, Gender } from '../src/core/types'
import { buildCharacter, type Rig } from '../src/ui/voxel/character'
import { Builder, glowMaterial } from '../src/ui/voxel/kit'
import { mixHex, seeded, type HairStyle } from '../src/ui/voxel/look'
import { buildLot } from '../src/ui/voxel/world'
import type { BuildingId } from '../src/core'

export type ArtId = 'once' | 'faded' | 'blood'
type Mood = {
  sky: [number, string][]
  fog: string; near: number; far: number
  hemi: [string, string, number]
  sun: { color: string; power: number; at: [number, number, number] }
  ridge: [string, string, string]
  bloom: number
}

const MOODS: Record<ArtId, Mood> = {
  once: {
    sky: [[0, '#4a3f78'], [0.1, '#a5567f'], [0.19, '#f08a5c'], [0.27, '#ffd28a'], [1, '#ffd28a']],
    fog: '#f0a878', near: 16, far: 60, hemi: ['#ffd9b0', '#7a5a50', 1.25],
    sun: { color: '#ffb066', power: 3, at: [-9, 7, 6] }, ridge: ['#8a5a78', '#a8667a', '#6d5a56'], bloom: 0.5,
  },
  faded: {
    sky: [[0, '#070b1c'], [0.15, '#14204a'], [0.28, '#33467a'], [1, '#33467a']],
    fog: '#22305a', near: 12, far: 48, hemi: ['#8ea6e8', '#1a2038', 0.75],
    sun: { color: '#a9c2ff', power: 1.5, at: [7, 9, -3] }, ridge: ['#1b2750', '#22305c', '#16203c'], bloom: 0.55,
  },
  blood: {
    sky: [[0, '#6f7fc0'], [0.07, '#b59ac4'], [0.14, '#f6b09a'], [0.22, '#ffd890'], [1, '#ffe9b0']],
    fog: '#ffd9a8', near: 15, far: 46, hemi: ['#ffe2cc', '#8a8a78', 1.15],
    sun: { color: '#ffc06a', power: 3.6, at: [2.5, 5, -10] }, ridge: ['#c99ab0', '#dba49c', '#a8a080'], bloom: 0.5,
  },
}

type Person = { classId: ClassId; gender: Gender; age: number; hair: string; skin: string; style: HairStyle; beard?: boolean; at: [number, number, number]; turn: number; pose?: (rig: Rig) => void }

const RED = '#a8352a'
const person = (scene: THREE.Scene, who: Person) => {
  const rig = buildCharacter({ classId: who.classId, gender: who.gender, age: who.age, hair: who.hair, skin: who.skin, eye: '#3c6fa8', style: who.style, beard: who.beard ?? false, height: 1 })
  rig.group.position.set(...who.at)
  rig.group.rotation.y = who.turn
  who.pose?.(rig)
  // Limbs are drawn without shadows in the village; a still can afford them.
  rig.group.traverse((part) => { if (part instanceof THREE.Mesh && part.material !== glowMaterial) part.castShadow = part.receiveShadow = true })
  scene.add(rig.group)
}
const cheer = (rig: Rig) => { rig.armR.rotation.set(-2.7, 0, 0.35); rig.armL.rotation.set(-0.3, 0, -0.35) }
const greet = (rig: Rig) => { rig.armL.rotation.set(-2.5, 0, -0.4) }
const rest = (rig: Rig) => { rig.legL.rotation.x = rig.legR.rotation.x = -1.2; rig.armL.rotation.x = rig.armR.rotation.x = -0.6; rig.head.rotation.x = 0.12 }
// Holding the hand of someone on either side.
const reach = (left: number, right: number) => (rig: Rig) => { rig.armL.rotation.z = -left; rig.armR.rotation.z = right }

// Village windows are plain boxes of one colour; lit ones glow.
const PANE = new THREE.Color('#5aa0a0')
function light(group: THREE.Object3D, lit: string | null) {
  const panes = new THREE.MeshBasicMaterial({ color: lit ?? '#141a2c' })
  const extra: [THREE.Object3D, THREE.Mesh][] = []
  group.traverse((part) => {
    if (!(part instanceof THREE.Mesh) || part.material === glowMaterial) return
    const colors = part.geometry.getAttribute('color') as THREE.BufferAttribute | undefined
    const index = part.geometry.getIndex()
    if (!colors || !index) return
    const wall: number[] = []
    const pane: number[] = []
    for (let i = 0; i < index.count; i += 3) {
      const v = index.getX(i)
      const hit = Math.abs(colors.getX(v) - PANE.r) + Math.abs(colors.getY(v) - PANE.g) + Math.abs(colors.getZ(v) - PANE.b) < 0.01
      ;(hit ? pane : wall).push(index.getX(i), index.getX(i + 1), index.getX(i + 2))
    }
    if (!pane.length) return
    const glass = new THREE.BufferGeometry()
    glass.setAttribute('position', part.geometry.getAttribute('position'))
    glass.setIndex(pane)
    part.geometry.setIndex(wall)
    extra.push([part, new THREE.Mesh(glass, panes)])
  })
  for (const [part, mesh] of extra) part.add(mesh)
}

function building(scene: THREE.Scene, id: BuildingId, level: number, x: number, z: number, turn: number, lit: string | null) {
  const { group } = buildLot(id, level, false)
  group.position.set(x, 0, z)
  group.rotation.y = turn
  light(group, lit)
  scene.add(group)
  if (lit) {
    const glow = new THREE.PointLight('#ffb45a', 5, 5, 1.6)
    glow.position.set(x + Math.sin(turn) * 2.4, 1, z + Math.cos(turn) * 2.4)
    scene.add(glow)
  }
}

function tree(b: Builder, x: number, z: number, s: number, leaf: string | null, y = 0) {
  b.box(0.3 * s, 0.9 * s, 0.3 * s, '#5d4030', x, y + 0.45 * s, z)
  if (!leaf) {
    b.box(0.16 * s, 0.9 * s, 0.16 * s, '#5d4030', x + 0.25 * s, y + 1.15 * s, z, { rz: -0.6 }).box(0.14 * s, 0.8 * s, 0.14 * s, '#5d4030', x - 0.22 * s, y + 1.2 * s, z, { rz: 0.55 })
    return
  }
  b.box(1.4 * s, 0.85 * s, 1.4 * s, leaf, x, y + 1.15 * s, z)
    .box(1.05 * s, 0.65 * s, 1.05 * s, mixHex(leaf, '#ffffff', 0.12), x, y + 1.85 * s, z)
    .box(0.55 * s, 0.45 * s, 0.55 * s, leaf, x, y + 2.35 * s, z)
}

function lamp(scene: THREE.Scene, b: Builder, x: number, z: number, power: number) {
  b.box(0.32, 0.16, 0.32, '#6d6d6d', x, 0.08, z).box(0.12, 1.5, 0.12, '#3a3a3a', x, 0.8, z).box(0.32, 0.06, 0.32, '#3a3a3a', x, 1.8, z)
    .box(0.24, 0.26, 0.24, power ? '#ffd98a' : '#4a5168', x, 1.64, z, { glow: power > 0 })
  if (!power) return
  const glow = new THREE.PointLight('#ffb45a', power, 7, 1.5)
  glow.position.set(x, 1.7, z + 0.3)
  scene.add(glow)
}

const IN_PLAZA = (x: number, z: number) => Math.abs(x) < 3 && z > -3 && z < 6

function ground(id: ArtId, b: Builder, random: () => number, wide: number) {
  const grass = id === 'faded' ? ['#5f7a4e', '#586f49', '#667f52'] : ['#9acb5e', '#8fc055', '#a5d46a']
  const path = id === 'faded' ? ['#8f8872', '#857e69', '#98917a'] : ['#e2cfa6', '#dcc79b', '#e6d5b0']
  const size = 0.5
  for (let x = -wide; x < wide; x += size) {
    for (let z = -24; z < 14; z += size) {
      const road = IN_PLAZA(x + size / 2, z + size / 2) || (Math.abs(x + size / 2) < 1.1 && z > -12)
      // Weeds take the square back once nobody walks it.
      const worn = road && !(id !== 'once' && random() < (id === 'faded' ? 0.3 : 0.45))
      const list = worn ? path : grass
      const lift = road ? random() * 0.02 : 0.06 + random() * 0.05
      b.box(size, 0.4, size, list[Math.floor(random() * list.length)]!, x + size / 2, lift - 0.2, z + size / 2)
      if (worn || random() > 0.42) continue
      const px = x + random() * size
      const pz = z + random() * size
      if (id !== 'faded' && random() < 0.3) {
        b.box(0.02, 0.12, 0.02, '#5f8f35', px, lift + 0.06, pz).box(0.07, 0.05, 0.07, ['#ffffff', '#ffe27a', '#f7a8c4'][Math.floor(random() * 3)]!, px, lift + 0.14, pz)
        continue
      }
      const blade = mixHex(grass[0]!, id === 'faded' ? '#c0b070' : '#3f6a28', 0.35)
      for (let i = 0; i < 3; i += 1) {
        const h = 0.07 + random() * (id === 'once' ? 0.07 : 0.16)
        b.box(0.028, h, 0.028, blade, px + (i - 1) * 0.05, lift + h / 2, pz + random() * 0.06, { rz: (1 - i) * 0.25 })
      }
    }
  }
}

// Stepped mountains closing the valley, one row behind the other.
function ridges(scene: THREE.Scene, colors: Mood['ridge']) {
  const rows: [number, number, number, number][] = [[-52, 11, 0.21, 2.75], [-40, 7.6, 0.3, 4.9], [-27, 3.6, 0.7, 2.2]]
  rows.forEach(([z, height, wave, shift], row) => {
    const b = new Builder()
    for (let x = -56; x < 56; x += 2) {
      const h = Math.round(height * (0.62 + 0.26 * Math.sin(x * wave + shift) + 0.16 * Math.sin(x * wave * 2.3 + shift * 2)) * 2) / 2
      b.box(2, h, 3, colors[row]!, x, h / 2, z)
      if (row === 0 && h > 8.5) b.box(2, 0.8, 3.1, mixHex(colors[0], '#ffffff', 0.28), x, h - 0.1, z)
    }
    const group = b.build({ castShadow: false, receiveShadow: false })
    // Flat colour: the fog and the sky already shade them.
    group.traverse((part) => { if (part instanceof THREE.Mesh) part.material = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }) })
    scene.add(group)
  })
}

function sky(id: ArtId, w: number, h: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext('2d')!
  const fill = g.createLinearGradient(0, 0, 0, h)
  for (const [stop, color] of MOODS[id].sky) fill.addColorStop(stop, color)
  g.fillStyle = fill
  g.fillRect(0, 0, w, h)
  const random = seeded(77)
  const unit = Math.min(w, h * 0.5625) / 108
  if (id === 'faded') {
    for (let i = 0; i < 110; i += 1) {
      g.fillStyle = `rgba(255,255,255,${0.25 + random() * 0.7})`
      const s = random() < 0.12 ? unit * 0.7 : unit * 0.35
      g.fillRect(random() * w, random() * h * 0.24, s, s)
    }
  }
  const disc = { once: [0.3, 0.15, 9, '#fff0c0'], faded: [0.76, 0.07, 7, '#eef2ff'], blood: [0.5, 0.15, 11, '#fffbe6'] }[id] as [number, number, number, string]
  const [cx, cy, r, tint] = [disc[0] * w, disc[1] * h * (w > h ? 0.7 : 1), disc[2] * unit, disc[3]]
  const halo = g.createRadialGradient(cx, cy, r * 0.5, cx, cy, r * 5)
  halo.addColorStop(0, tint + 'b0')
  halo.addColorStop(1, tint + '00')
  g.fillStyle = halo
  g.fillRect(0, 0, w, h)
  // A round thing out of squares, as everything here is.
  g.fillStyle = tint
  for (let y = -disc[2]; y < disc[2]; y += 2) for (let x = -disc[2]; x < disc[2]; x += 2) if (Math.hypot(x + 1, y + 1) <= disc[2]) g.fillRect(cx + x * unit, cy + y * unit, unit * 2 + 1, unit * 2 + 1)
  const cloud = id === 'once' ? 'rgba(255,205,170,0.55)' : id === 'faded' ? 'rgba(90,110,170,0.28)' : 'rgba(255,255,255,0.7)'
  g.fillStyle = cloud
  for (const [x, y, size] of [[0.62, 0.05, 1], [0.05, 0.085, 0.8], [0.72, 0.13, 0.7]] as const) {
    const u = unit * 2 * size
    g.fillRect(x * w, y * h, u * 15, u * 1.6)
    g.fillRect(x * w + u * 3, y * h - u * 1.5, u * 8, u * 1.6)
    g.fillRect(x * w - u * 3, y * h + u * 1.5, u * 13, u * 1.2)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function village(id: ArtId, scene: THREE.Scene, b: Builder, random: () => number) {
  if (id === 'once') {
    const warm = '#ffd37a'
    building(scene, 'hall', 4, 0, -11.5, 0, warm)
    building(scene, 'inn', 3, -4.7, -1.6, 0.75, warm)
    building(scene, 'smith', 3, 4.7, -1.8, -0.75, warm)
    building(scene, 'temple', 3, -4.6, -7.4, 0.5, warm)
    building(scene, 'guild', 3, 4.8, -7.2, -0.5, warm)
    building(scene, 'fountain', 3, 0, 0, 0, null)
    for (const [x, z] of [[-2.5, 2.2], [2.5, 2.2], [-1.9, -4], [1.9, -4]] as const) lamp(scene, b, x, z, 6)
    // Bunting from lamp to lamp.
    for (let i = 0; i <= 12; i += 1) {
      const t = i / 12
      b.box(0.17, 0.2, 0.03, ['#e0584f', '#ffd36b', '#4f8fd0', '#7cb342'][i % 4]!, -2.5 + 5 * t, 1.85 - Math.sin(Math.PI * t) * 0.4, 2.2, { rz: 0.1 })
    }
  } else {
    building(scene, 'fountain', 1, 0, 0, 0, null)
    scene.traverse((part) => { if (part.name === 'jet') part.visible = false })
    // What is left of the houses: footings, a chimney, fallen beams.
    for (const [x, z, turn] of [[-4.2, -2, 0.7], [4.3, -2.2, -0.7], [-4, -7.5, 0.4], [4.4, -7.5, -0.4]] as const) {
      b.within(x, 0, z, 0, turn, 0, () => {
        const stone = id === 'faded' ? '#8c8b8c' : '#b4b0a6'
        b.box(3, 0.22, 2.4, mixHex(stone, '#6a5a48', 0.3), 0, 0.1, 0)
        for (const side of [-1, 1]) for (let i = 0; i < 5; i += 1) {
          const h = 0.2 + random() * 0.75
          b.box(0.5, h, 0.22, stone, -1.1 + i * 0.55, 0.2 + h / 2, side * 1.1)
        }
        b.box(0.45, 1.5 + random() * 0.6, 0.45, mixHex(stone, '#8a4a3a', 0.35), -1.1, 0.9, -0.7)
        b.box(1.9, 0.14, 0.14, '#5d4030', 0.4, 0.55, 0.2, { rz: 0.35, ry: 0.4 }).box(1.6, 0.14, 0.14, '#4d3528', 0.7, 0.35, 0.5, { ry: -0.5 })
      })
    }
    for (const [x, z] of [[-2.5, 2.2], [-1.9, -4], [1.9, -4]] as const) lamp(scene, b, x, z, 0)
    if (id === 'faded') lamp(scene, b, 2, 3.3, 9)
    else lamp(scene, b, 2.5, 2.2, 0)
  }
  // Leaves on the night wind; petals and dust in the morning light.
  if (id !== 'once') for (let i = 0; i < 46; i += 1) {
    const s = 0.05 + random() * 0.05
    b.box(s, 0.015, s, (id === 'faded' ? ['#b0703a', '#8a5a3a', '#c98a4a'] : ['#ffd0dc', '#fff0c8', '#ffffff'])[Math.floor(random() * 3)]!, -4 + random() * 8, 0.12 + random() * 3.2, -3 + random() * 11, { rx: random() * 3, rz: random() * 3 })
  }
  const leaves = id === 'once' ? ['#d98a3c', '#7cb342', '#c9652f'] : id === 'faded' ? [null] : ['#7cb342', '#86bd4a', '#f2a7bf']
  for (const [x, z, s] of [[-7.6, -4.5, 1.3], [7.8, -4.6, 1.4], [-7.4, -11, 1.6], [7.2, -11.5, 1.7], [-6.4, 1.8, 1], [6.5, 1.6, 1], [-9, -16, 2], [9, -17, 2], [-3.6, -17, 1.6], [4, -18, 1.8], [0.5, -20, 1.7], [-11, 1, 1.3], [11.5, 0.5, 1.4], [-13, -7, 1.7], [13.5, -8, 1.8], [-17, -14, 2], [17, -15, 2.1], [-10.5, 5.5, 1.1], [10.5, 5, 1.1]] as const) {
    tree(b, x, z, s, leaves[Math.floor(random() * leaves.length)] ?? null)
  }
}

function people(id: ArtId, scene: THREE.Scene, b: Builder, random: () => number) {
  if (id === 'once') {
    const all: Person[] = [
      { classId: 'warrior', gender: 'male', age: 30, hair: RED, skin: '#ecc39b', style: 'short', beard: true, at: [0, 0, 4.9], turn: 0, pose: cheer },
      { classId: 'mage', gender: 'female', age: 28, hair: '#e0b85a', skin: '#f7dcc0', style: 'long', at: [-1.05, 0, 4.4], turn: 0.3, pose: greet },
      { classId: 'archer', gender: 'male', age: 27, hair: '#2a2019', skin: '#ab7149', style: 'short', at: [1.05, 0, 4.4], turn: -0.3 },
      { classId: 'cleric', gender: 'female', age: 33, hair: '#6b3f22', skin: '#ecc39b', style: 'long', at: [-1.9, 0, 2.6], turn: 0.7 },
      { classId: 'rogue', gender: 'female', age: 25, hair: '#3b2a3e', skin: '#e3b48a', style: 'short', at: [1.95, 0, 2.7], turn: -0.8, pose: greet },
      { classId: 'bard', gender: 'male', age: 35, hair: '#c98a3c', skin: '#f0cda8', style: 'short', at: [-2.35, 0, 0.9], turn: 1.1 },
      { classId: 'dancer', gender: 'female', age: 24, hair: '#8a2f4a', skin: '#ecc39b', style: 'long', at: [1.8, 0, -0.4], turn: -1.2, pose: cheer },
    ]
    all.forEach((who) => person(scene, who))
    return
  }
  if (id === 'faded') {
    // The red-haired hero of the first picture, alone by the last lamp.
    b.box(1.5, 0.1, 0.42, '#8a6242', 1.05, 0.19, 4).box(1.5, 0.16, 0.08, '#7a5538', 1.05, 0.5, 3.78, { rx: -0.12 })
    for (const x of [0.45, 1.65]) b.box(0.1, 0.16, 0.36, '#5d4030', x, 0.08, 4).box(0.08, 0.5, 0.08, '#5d4030', x, 0.3, 3.76)
    const face = new THREE.PointLight('#ffc27a', 2.6, 3, 1.4)
    face.position.set(0.8, 1.2, 5.2)
    scene.add(face)
    person(scene, { classId: 'warrior', gender: 'male', age: 76, hair: RED, skin: '#ecc39b', style: 'short', beard: true, at: [1.05, 0.02, 4.1], turn: -0.3, pose: rest })
    for (const [x, z] of [[-1.8, 4], [-1.1, 4.3], [-0.4, 4.05], [-1.6, 2.9], [-0.85, 3]] as const) {
      b.box(0.5, 0.1, 0.26, '#a39d92', x, 0.08, z).box(0.38, 0.6, 0.12, '#d5d0c6', x, 0.38, z, { rz: (random() - 0.5) * 0.12 }).box(0.24, 0.1, 0.13, '#b7b1a6', x, 0.7, z)
      b.box(0.1, 0.1, 0.1, ['#ffffff', '#f7a8c4', '#c9a0f0'][Math.floor(random() * 3)]!, x + 0.18, 0.14, z + 0.22)
    }
    return
  }
  // A grassy rise in front, where three generations look over the clearing.
  const hill = ['#8fc055', '#9acb5e', '#86b84e']
  for (let x = -5; x < 5; x += 0.5) for (let z = 6.6; z < 12; z += 0.5) {
    const h = Math.round(Math.max(0, 0.95 - ((x + 0.25) / 4.6) ** 2 * 0.7 - Math.max(0, 7.2 - z) * 0.9) * 8) / 8
    if (h > 0) b.box(0.5, h, 0.5, hill[Math.floor(random() * 3)]!, x + 0.25, h / 2, z + 0.25)
    if (h > 0.5 && random() < 0.4) for (let i = 0; i < 3; i += 1) {
      const tall = 0.06 + random() * 0.1
      b.box(0.022, tall, 0.022, '#6f9a3c', x + 0.2 + i * 0.045, h + tall / 2, z + random() * 0.4, { rz: (1 - i) * 0.25 })
    }
  }
  const y = 0.95
  person(scene, { classId: 'warrior', gender: 'male', age: 74, hair: RED, skin: '#ecc39b', style: 'short', beard: true, at: [-0.66, y, 7.9], turn: Math.PI - 0.55, pose: (rig) => { rig.armR.rotation.set(-0.35, 0, 0.3) } })
  person(scene, { classId: 'warrior', gender: 'female', age: 32, hair: RED, skin: '#ecc39b', style: 'long', at: [0.6, y, 7.9], turn: Math.PI + 0.45, pose: reach(0.45, 0) })
  person(scene, { classId: 'warrior', gender: 'male', age: 8, hair: RED, skin: '#ecc39b', style: 'short', at: [-0.05, y, 8], turn: Math.PI, pose: (rig) => { rig.armR.rotation.set(-1.5, 0, 0) } })
}

export function drawPrologue(id: ArtId, w: number, h: number): HTMLCanvasElement {
  const mood = MOODS[id]
  const scene = new THREE.Scene()
  scene.background = sky(id, w, h)
  scene.fog = new THREE.Fog(mood.fog, mood.near, mood.far)
  scene.add(new THREE.HemisphereLight(...mood.hemi))
  const sun = new THREE.DirectionalLight(mood.sun.color, mood.sun.power)
  sun.position.set(...mood.sun.at)
  sun.castShadow = true
  sun.shadow.mapSize.set(4096, 4096)
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.1, far: 50 })
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.02
  scene.add(sun)
  const random = seeded(20261226)
  const b = new Builder()
  ground(id, b, random, w > h ? 30 : 14)
  village(id, scene, b, random)
  people(id, scene, b, random)
  scene.add(b.build())
  ridges(scene, mood.ridge)

  const camera = new THREE.PerspectiveCamera(w > h ? 39 : 45, w / h, 0.1, 200)
  camera.position.set(0, 3.4, 15)
  camera.lookAt(0, w > h ? 0.95 : 0.48, 0)
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1)
  renderer.setSize(w * 2, h * 2, false)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.render(scene, camera)

  const out = document.createElement('canvas')
  out.width = w
  out.height = h
  const g = out.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  g.drawImage(renderer.domElement, 0, 0, w, h)
  // Light spills over: the bright parts, blurred, laid on top.
  const soft = document.createElement('canvas')
  soft.width = w
  soft.height = h
  const s = soft.getContext('2d')!
  s.filter = `brightness(0.85) contrast(2.2) blur(${w / 70}px)`
  s.drawImage(out, 0, 0)
  g.globalCompositeOperation = 'screen'
  g.globalAlpha = mood.bloom
  g.drawImage(soft, 0, 0)
  g.globalCompositeOperation = 'source-over'
  g.globalAlpha = 1
  renderer.dispose()
  renderer.forceContextLoss()
  return out
}
