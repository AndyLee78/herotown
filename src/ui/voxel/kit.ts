import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Voxel scenes are built from coloured boxes. A Builder collects boxes and
// merges them into one mesh (plus one for glowing boxes), so each part costs a
// single draw call instead of one per box.

const UNIT = new THREE.BoxGeometry(1, 1, 1).deleteAttribute('uv')
export const solidMaterial = new THREE.MeshLambertMaterial({ vertexColors: true })
export const glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true })

export type BoxOptions = {
  glow?: boolean
  rx?: number
  ry?: number
  rz?: number
}

const matrix = new THREE.Matrix4()
const position = new THREE.Vector3()
const scale = new THREE.Vector3()
const rotation = new THREE.Quaternion()
const euler = new THREE.Euler()
const color = new THREE.Color()

export class Builder {
  private readonly solid: THREE.BufferGeometry[] = []
  private readonly glow: THREE.BufferGeometry[] = []
  private base: THREE.Matrix4 | null = null

  // Adds a box centred at (x, y, z).
  box(w: number, h: number, d: number, hex: string, x = 0, y = 0, z = 0, options: BoxOptions = {}): this {
    const geometry = UNIT.clone()
    euler.set(options.rx ?? 0, options.ry ?? 0, options.rz ?? 0)
    rotation.setFromEuler(euler)
    matrix.compose(position.set(x, y, z), rotation, scale.set(w, h, d))
    if (this.base) {
      matrix.premultiply(this.base)
    }
    geometry.applyMatrix4(matrix)
    color.set(hex)
    const count = geometry.getAttribute('position').count
    const colors = new Float32Array(count * 3)
    for (let index = 0; index < count; index += 1) {
      colors[index * 3] = color.r
      colors[index * 3 + 1] = color.g
      colors[index * 3 + 2] = color.b
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    ;(options.glow ? this.glow : this.solid).push(geometry)
    return this
  }

  // Runs `draw` with boxes placed in a moved and rotated frame.
  within(x: number, y: number, z: number, rx: number, ry: number, rz: number, draw: () => void): this {
    const previous = this.base
    euler.set(rx, ry, rz)
    const local = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(euler), new THREE.Vector3(1, 1, 1))
    this.base = previous ? previous.clone().multiply(local) : local
    draw()
    this.base = previous
    return this
  }

  get empty(): boolean {
    return this.solid.length === 0 && this.glow.length === 0
  }

  build({ castShadow = true, receiveShadow = true }: { castShadow?: boolean; receiveShadow?: boolean } = {}): THREE.Group {
    const group = new THREE.Group()
    if (this.solid.length > 0) {
      const mesh = new THREE.Mesh(merge(this.solid), solidMaterial)
      mesh.castShadow = castShadow
      mesh.receiveShadow = receiveShadow
      group.add(mesh)
    }
    if (this.glow.length > 0) {
      group.add(new THREE.Mesh(merge(this.glow), glowMaterial))
    }
    return group
  }
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false)
  for (const part of parts) {
    part.dispose()
  }
  parts.length = 0
  if (!merged) {
    throw new Error('Could not merge voxel geometry')
  }
  return merged
}

// Frees geometry and label textures under `root`. Shared materials stay.
export function disposeTree(root: THREE.Object3D) {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose()
    }
    if (object instanceof THREE.Sprite) {
      object.material.map?.dispose()
      object.material.dispose()
    }
  })
}

export function makeLabel(text: string, height = 0.32): THREE.Sprite {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Canvas 2D is not available')
  }
  const font = '600 34px system-ui, "Segoe UI", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'
  context.font = font
  const width = Math.ceil(context.measureText(text).width) + 36
  canvas.width = width
  canvas.height = 56
  context.font = font
  context.fillStyle = 'rgba(255, 255, 255, 0.92)'
  context.beginPath()
  context.roundRect(2, 2, width - 4, 52, 26)
  context.fill()
  context.fillStyle = '#2d3a2e'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text, width / 2, 30)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }))
  sprite.renderOrder = 10
  sprite.scale.set((width / 56) * height, height, 1)
  return sprite
}

// A round icon above a building (Docs/layout.md 5C): a glyph on a coloured
// disc with a small tail, and a count beside it when there is more than one.
const BADGE_LOOK: Record<string, { fill: string; glyph: string; ink: string }> = {
  wish: { fill: '#f2c14e', glyph: '✦', ink: '#5a3d00' },
  claim: { fill: '#f2c14e', glyph: '!', ink: '#5a3d00' },
  deliver: { fill: '#7cc4f2', glyph: '✉', ink: '#103a57' },
  done: { fill: '#79c779', glyph: '✓', ink: '#123d12' },
  noRoad: { fill: '#e0533d', glyph: '✕', ink: '#ffffff' },
  treat: { fill: '#fde2df', glyph: '✚', ink: '#d6453a' },
}

export function makeBadge(kind: string, count = 0, height = 1.35): THREE.Sprite {
  const look = BADGE_LOOK[kind] ?? BADGE_LOOK.done!
  const extra = count > 1 ? String(count) : ''
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Canvas 2D is not available')
  }
  const small = '700 34px system-ui, "Segoe UI", sans-serif'
  context.font = small
  const countWidth = extra ? Math.ceil(context.measureText(extra).width) + 26 : 0
  canvas.width = 96 + countWidth
  canvas.height = 112
  // Tail first, then the disc over it.
  context.fillStyle = 'rgba(255, 255, 255, 0.95)'
  context.beginPath()
  context.moveTo(36, 84)
  context.lineTo(48, 108)
  context.lineTo(60, 84)
  context.fill()
  context.beginPath()
  context.arc(48, 48, 44, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = look.fill
  context.beginPath()
  context.arc(48, 48, 36, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = look.ink
  context.font = '700 52px system-ui, "Segoe UI", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(look.glyph, 48, 52)
  if (extra) {
    context.fillStyle = '#e0533d'
    context.beginPath()
    context.roundRect(84, 8, countWidth, 44, 22)
    context.fill()
    context.fillStyle = '#ffffff'
    context.font = small
    context.fillText(extra, 84 + countWidth / 2, 32)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }))
  sprite.renderOrder = 11
  sprite.scale.set((canvas.width / canvas.height) * height, height, 1)
  // Anchor at the tail's tip so it points down at the roof.
  sprite.center.set(48 / canvas.width, 0)
  return sprite
}

// A speech bubble with a little tail, for village chatter (Docs/chatter.md).
export function makeSpeech(text: string, height = 0.95): THREE.Sprite {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Canvas 2D is not available')
  }
  const font = '600 32px system-ui, "Segoe UI", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'
  context.font = font
  const width = Math.min(620, Math.ceil(context.measureText(text).width) + 44)
  const box = 58
  const tail = 14
  canvas.width = width
  canvas.height = box + tail
  context.font = font
  context.fillStyle = 'rgba(255, 252, 244, 0.96)'
  context.strokeStyle = 'rgba(120, 92, 60, 0.55)'
  context.lineWidth = 3
  context.beginPath()
  context.roundRect(2, 2, width - 4, box - 4, 22)
  context.moveTo(width / 2 - 12, box - 3)
  context.lineTo(width / 2, box + tail - 2)
  context.lineTo(width / 2 + 12, box - 3)
  context.fill()
  context.stroke()
  // Cover the stroke where the tail joins the box.
  context.fillRect(width / 2 - 10, box - 6, 20, 6)
  context.fillStyle = '#3b2e20'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text, width / 2, box / 2 + 1, width - 30)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true }))
  sprite.renderOrder = 12
  sprite.center.set(0.5, 0)
  sprite.scale.set((width / canvas.height) * height, height, 1)
  return sprite
}

// Gives a canvas's WebGL context back once the canvas has left the page.
// Browsers keep only so many contexts (about 16) and drop the oldest, which
// was the village's; a discarded battle canvas used to hold its context until
// garbage collection (2026-12-01). Checked a moment later so a canvas React
// keeps (StrictMode's second run, a scene rebuilt on the same canvas) stays.
export function releaseWhenGone(canvas: HTMLCanvasElement | null) {
  if (!canvas) return
  window.setTimeout(() => {
    if (canvas.isConnected) return
    const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  }, 0)
}
