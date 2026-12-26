import * as THREE from 'three'
import { crestColor, type FamilyPicture, type TreeNode } from '../../core'
import type { Hero } from '../../core/types'
import { buildCharacter, idlePose } from './character'
import { Builder, disposeTree, glowMaterial } from './kit'
import { gearStyleOf, lookFor, mixHex, seeded } from './look'
import { portraitUrl } from './portrait'
import { buildEstateModel, buildLot } from './world'

// The picture of a family a player saves or shares (Docs/generations.md,
// 2026-12-26): the living before their house at sundown, the tree below.
// Loaded only when it is asked for.

export const PICTURE_W = 1080
export const PICTURE_H = 1350
const SCENE_H = 760
const TREE_TOP = 774
const TREE_END = 1246

export type PictureText = {
  title: string
  headline: string
  facts: string[]
  motto: string
  address: string
  row: (number: number) => string
  more: (count: number) => string
}
export type CrestArt = { shield: string; glyph: string }

const FONT = "'Jua', 'HeroTown JP', 'Pretendard', 'Apple SD Gothic Neo', 'Hiragino Sans', sans-serif"
const PLAIN = '#a8552f'

export async function drawFamilyPicture(picture: FamilyPicture, text: PictureText, crest: CrestArt | undefined): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas')
  canvas.width = PICTURE_W
  canvas.height = PICTURE_H
  const g = canvas.getContext('2d')!
  const people = picture.rows.flatMap((row) => row.groups.flat())
  const words = [text.title, text.headline, ...text.facts, text.motto, text.address, ...people.map((node) => node.name), ...picture.rows.flatMap((row) => [text.row(row.number), text.more(row.more)])].join('')
  // Canvas text does not wait for a web font by itself.
  await Promise.all(["40px 'Jua'", "800 40px 'HeroTown JP'"].map((font) => document.fonts.load(font, words).catch(() => [])))
  const faces = new Map(await Promise.all(people.map(async (node) => [node.id, await loadImage(faceUrl(node))] as const)))

  const color = picture.house ? crestColor(picture.house.crest) : PLAIN
  paintScene(g, picture, color)
  paintTitle(g, text, color, crest)
  paintTree(g, picture, text, color, faces)
  return canvas
}

// ---------- the family before their house ----------

const SPOTS: [number, number][] = [[0, 0.35], [0.95, 0], [-0.95, 0], [1.85, -0.4], [-1.85, -0.4]]

function paintScene(g: CanvasRenderingContext2D, picture: FamilyPicture, color: string) {
  const scene = new THREE.Scene()
  const backdrop = sky()
  scene.background = backdrop
  scene.fog = new THREE.Fog('#f3b087', 14, 46)
  scene.add(new THREE.HemisphereLight('#ffe0c0', '#8a6a5a', 1.5))
  const sun = new THREE.DirectionalLight('#ffc07a', 2.7)
  sun.position.set(-6, 7, 9)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.1, far: 40 })
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.02
  scene.add(sun)

  const home = picture.house ? buildEstateModel(picture.house.estate, color) : buildLot('house', 2, false).group
  home.position.set(0.1, 0, -5)
  home.scale.setScalar(picture.house ? 1.25 : 1.1)
  scene.add(home)

  const random = seeded(20261226)
  const land = new Builder()
  ground(land, random)
  for (const [x, z, s, leaf] of [[-5, -3.4, 1.25, '#d98a3c'], [5.1, -3.8, 1.3, '#c9652f'], [-7.2, -7, 1.6, '#7cb342'], [7.6, -7.5, 1.7, '#d9a03c'], [-3.6, -10, 1.6, '#86bd4a'], [4, -10.5, 1.7, '#c9652f']] as const) tree(land, x, z, s, leaf)
  const built = land.build()
  scene.add(built)

  const rigs = picture.front.map((hero: Hero, index) => {
    const rig = buildCharacter(lookFor(hero), gearStyleOf(hero.gear))
    idlePose(rig, index * 0.7, index)
    const [x, z] = SPOTS[index]!
    // Fewer people stand closer to the middle.
    const shift = picture.front.length === 2 ? -0.47 : picture.front.length === 4 ? -0.45 : 0
    rig.group.position.set(x + shift, 0, z + 2.5)
    rig.group.rotation.y = -(x + shift) * 0.14
    rig.group.traverse((part) => { if (part instanceof THREE.Mesh && part.material !== glowMaterial) part.castShadow = part.receiveShadow = true })
    scene.add(rig.group)
    return rig.group
  })

  const camera = new THREE.PerspectiveCamera(34, PICTURE_W / SCENE_H, 0.1, 120)
  camera.position.set(0, 1.9, 9.6)
  camera.lookAt(0, 1.45, 0)
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  try {
    renderer.setPixelRatio(1)
    renderer.setSize(PICTURE_W * 1.5, SCENE_H * 1.5, false)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.render(scene, camera)
    g.imageSmoothingQuality = 'high'
    g.drawImage(renderer.domElement, 0, 0, PICTURE_W, SCENE_H)
  } finally {
    for (const group of [home, built, ...rigs]) disposeTree(group)
    backdrop.dispose()
    renderer.dispose()
    // Browsers keep only a few contexts; the village needs its own.
    renderer.forceContextLoss()
  }
}

function sky(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = PICTURE_W
  canvas.height = SCENE_H
  const g = canvas.getContext('2d')!
  const fill = g.createLinearGradient(0, 0, 0, SCENE_H * 0.72)
  for (const [stop, color] of [[0, '#4a3f78'], [0.4, '#a5567f'], [0.72, '#f08a5c'], [1, '#ffd28a']] as const) fill.addColorStop(stop, color)
  g.fillStyle = fill
  g.fillRect(0, 0, PICTURE_W, SCENE_H)
  const glow = g.createRadialGradient(230, 330, 20, 230, 330, 330)
  glow.addColorStop(0, '#fff0c0c0')
  glow.addColorStop(1, '#fff0c000')
  g.fillStyle = glow
  g.fillRect(0, 0, PICTURE_W, SCENE_H)
  // A round thing out of squares, as everything here is.
  g.fillStyle = '#fff0c0'
  for (let y = -9; y < 9; y += 2) for (let x = -9; x < 9; x += 2) if (Math.hypot(x + 1, y + 1) <= 9) g.fillRect(230 + x * 6, 330 + y * 6, 13, 13)
  g.fillStyle = 'rgba(255,205,170,0.5)'
  for (const [x, y, u] of [[770, 330, 13], [40, 215, 10], [860, 90, 9]] as const) {
    g.fillRect(x, y, u * 15, u * 1.6)
    g.fillRect(x + u * 3, y - u * 1.5, u * 8, u * 1.6)
    g.fillRect(x - u * 3, y + u * 1.5, u * 13, u * 1.2)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function ground(b: Builder, random: () => number) {
  const grass = ['#9acb5e', '#8fc055', '#a5d46a']
  const path = ['#e2cfa6', '#dcc79b', '#e6d5b0']
  const size = 0.5
  for (let x = -11; x < 11; x += size) for (let z = -16; z < 7; z += size) {
    const road = Math.abs(x + size / 2) < 1.1 && z > -3.4
    const list = road ? path : grass
    const lift = road ? random() * 0.02 : 0.02 + random() * 0.05
    b.box(size, 0.4, size, list[Math.floor(random() * list.length)]!, x + size / 2, lift - 0.22, z + size / 2)
    if (road || z < -6 || random() > 0.3) continue
    const [px, pz] = [x + random() * size, z + random() * size]
    b.box(0.02, 0.13, 0.02, '#5f8f35', px, lift + 0.05, pz).box(0.08, 0.06, 0.08, ['#ffffff', '#ffe27a', '#f7a8c4'][Math.floor(random() * 3)]!, px, lift + 0.13, pz)
  }
  for (let x = -20; x < 20; x += 1) {
    const h = Math.round((2 + 0.9 * Math.sin(x * 0.4 + 1) + 0.6 * Math.sin(x * 0.9)) * 2) / 2
    b.box(1, h, 2, '#a8667a', x, h / 2, -20)
  }
}

function tree(b: Builder, x: number, z: number, s: number, leaf: string) {
  b.box(0.3 * s, 0.9 * s, 0.3 * s, '#5d4030', x, 0.45 * s, z)
    .box(1.4 * s, 0.85 * s, 1.4 * s, leaf, x, 1.15 * s, z)
    .box(1.05 * s, 0.65 * s, 1.05 * s, mixHex(leaf, '#ffffff', 0.12), x, 1.85 * s, z)
    .box(0.55 * s, 0.45 * s, 0.55 * s, leaf, x, 2.35 * s, z)
}

// ---------- words and faces ----------

// Written as large as fits, never larger than asked.
function write(g: CanvasRenderingContext2D, words: string, x: number, y: number, size: number, width: number, color: string, outline?: string) {
  let fit = size
  g.font = `${fit}px ${FONT}`
  const wide = g.measureText(words).width
  if (wide > width) g.font = `${(fit = Math.max(12, Math.floor((size * width) / wide)))}px ${FONT}`
  if (outline) {
    g.lineJoin = 'round'
    g.lineWidth = fit * 0.2
    g.strokeStyle = outline
    g.strokeText(words, x, y, width)
  }
  g.fillStyle = color
  g.fillText(words, x, y, width)
}

function paintTitle(g: CanvasRenderingContext2D, text: PictureText, color: string, crest: CrestArt | undefined) {
  const shade = g.createLinearGradient(0, 0, 0, 300)
  shade.addColorStop(0, 'rgba(38,22,48,0.55)')
  shade.addColorStop(1, 'rgba(38,22,48,0)')
  g.fillStyle = shade
  g.fillRect(0, 0, PICTURE_W, 300)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  let y = 74
  if (crest) {
    const size = 104
    g.save()
    g.translate(PICTURE_W / 2 - size / 2, 22)
    g.scale(size / 24, size / 24)
    const shield = new Path2D(crest.shield)
    g.fillStyle = color
    g.fill(shield)
    g.strokeStyle = '#fff7e0'
    g.lineWidth = 1
    g.stroke(shield)
    g.lineWidth = 1.4
    g.lineCap = g.lineJoin = 'round'
    g.stroke(new Path2D(crest.glyph))
    g.restore()
    y = 166
  }
  write(g, text.title, PICTURE_W / 2, y, 72, 960, '#fff7e0', '#4a2c22')
  write(g, text.headline, PICTURE_W / 2, y + 64, 40, 960, '#ffd98a', '#4a2c22')
}

type Spot = { x: number; top: number; bottom: number }

function paintTree(g: CanvasRenderingContext2D, picture: FamilyPicture, text: PictureText, color: string, faces: Map<string, HTMLImageElement | undefined>) {
  g.fillStyle = '#fff8ec'
  g.fillRect(0, SCENE_H - 60, PICTURE_W, PICTURE_H)
  g.fillStyle = color
  g.fillRect(0, SCENE_H - 60, PICTURE_W, 60)
  g.fillStyle = '#e2b340'
  g.fillRect(0, SCENE_H - 66, PICTURE_W, 6)
  g.fillRect(0, SCENE_H, PICTURE_W, 6)
  write(g, text.facts.join('  ·  '), PICTURE_W / 2, SCENE_H - 28, 32, 1010, '#fff7e0', 'rgba(40,20,10,0.55)')

  const step = (TREE_END - TREE_TOP) / picture.rows.length
  const face = Math.min(124, step - 36)
  const spots = new Map<string, Spot>()
  const left = 104
  const area = PICTURE_W - left - 40
  const widest = Math.max(...picture.rows.map((row) => row.groups.flat().length))
  const slot = Math.min(area / Math.max(widest, 4.4), 210)
  const drawn = picture.rows.map((row, index) => {
    const mid = TREE_TOP + step * (index + 0.5)
    const top = mid - (face + 28) / 2
    const flat = row.groups.flat()
    const from = left + area / 2 - (flat.length * slot) / 2
    flat.forEach((node, at) => spots.set(node.id, { x: from + slot * (at + 0.5), top, bottom: top + face + 28 }))
    return { row, mid, end: from + flat.length * slot }
  })

  // Lines first, so faces and names lie over them.
  g.lineCap = g.lineJoin = 'round'
  drawn.forEach(({ row }, index) => {
    const above = picture.rows[index - 1]
    if (!above) return
    const gap = row.number - above.number > 1
    const parents = new Set(above.groups.flat().map((node) => node.id))
    g.strokeStyle = '#c9a36b'
    g.lineWidth = 5
    if (gap) {
      // Generations left out: dots between the row marks.
      g.fillStyle = color
      for (const by of [-14, 0, 14]) g.fillRect(62, drawn[index]!.mid - step / 2 + by - 4, 8, 8)
      return
    }
    for (const node of row.groups.flat()) {
      const known = (node.parents ?? []).filter((id) => parents.has(id)).map((id) => spots.get(id)!)
      const child = spots.get(node.id)!
      if (!known.length) continue
      const x = known.reduce((sum, spot) => sum + spot.x, 0) / known.length
      const y = known[0]!.bottom + (child.top - known[0]!.bottom) / 2
      // From between a couple, or from under a lone parent's name.
      line(g, [[x, known.length > 1 ? known[0]!.top + face / 2 : known[0]!.bottom], [x, y], [child.x, y], [child.x, child.top + 6]])
    }
  })

  for (const { row, mid, end } of drawn) {
    g.fillStyle = color
    g.beginPath()
    g.roundRect(24, mid - 24, 84, 48, 14)
    g.fill()
    write(g, text.row(row.number), 66, mid + 2, 27, 74, '#fff7e0')
    if (row.more > 0) write(g, text.more(row.more), Math.min(end + 34, PICTURE_W - 36), mid, 24, 64, '#8a7560')
    for (const group of row.groups) {
      if (group.length === 2) {
        const [a, b] = group.map((node) => spots.get(node.id)!) as [Spot, Spot]
        g.strokeStyle = '#e0707a'
        g.lineWidth = 5
        line(g, [[a.x, a.top + face / 2], [b.x, b.top + face / 2]])
      }
      for (const node of group) paintFace(g, node, spots.get(node.id)!, face, slot, node.id === picture.lead, picture.legends.includes(node.id), color, faces.get(node.id))
    }
  }

  g.fillStyle = '#66421f'
  g.fillRect(0, TREE_END + 10, PICTURE_W, PICTURE_H)
  write(g, text.motto, PICTURE_W / 2, TREE_END + 42, 34, 1000, '#ffe9b8')
  write(g, text.address, PICTURE_W / 2, TREE_END + 80, 24, 1000, '#e0c49a')
}

function line(g: CanvasRenderingContext2D, points: [number, number][]) {
  g.beginPath()
  points.forEach(([x, y], index) => (index ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.stroke()
}

function paintFace(g: CanvasRenderingContext2D, node: TreeNode, { x, top }: Spot, size: number, slot: number, lead: boolean, legend: boolean, color: string, face: HTMLImageElement | undefined) {
  const gone = node.hero == null
  g.save()
  g.beginPath()
  g.roundRect(x - size / 2, top, size, size, size * 0.24)
  g.fillStyle = gone ? '#ded6c8' : '#cfe6b8'
  g.fill()
  g.save()
  g.clip()
  if (gone) g.globalAlpha = 0.6
  if (face) g.drawImage(face, x - size / 2, top, size, size)
  g.restore()
  g.lineWidth = lead ? 7 : 4
  g.strokeStyle = lead ? '#e2b340' : gone ? '#a39a8c' : mixHex(color, '#ffffff', 0.15)
  g.stroke()
  g.restore()
  if (legend) star(g, x + size / 2 - 6, top + 8, Math.max(13, size * 0.16))
  write(g, node.name, x, top + size + 16, 23, slot - 8, gone ? '#8a7560' : '#3b2a1e')
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.beginPath()
  for (let i = 0; i < 10; i += 1) {
    const reach = i % 2 ? r * 0.45 : r
    const turn = (Math.PI * i) / 5 - Math.PI / 2
    g.lineTo(x + Math.cos(turn) * reach, y + Math.sin(turn) * reach)
  }
  g.closePath()
  g.fillStyle = '#ffce3a'
  g.strokeStyle = '#8a5a12'
  g.lineWidth = 3
  g.stroke()
  g.fill()
}

function faceUrl(node: TreeNode): string {
  if (node.hero) return portraitUrl(node.hero)
  const { classId, gender, age, genes } = (node.grave ?? node.departed)!
  return portraitUrl({ id: node.id, classId, gender: gender ?? 'male', age: age ?? 30, genes } as Parameters<typeof portraitUrl>[0])
}

function loadImage(src: string): Promise<HTMLImageElement | undefined> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(undefined)
    image.src = src
  })
}
