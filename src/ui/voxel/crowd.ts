import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { glowMaterial, solidMaterial } from './kit'

// Draws everyone walking in the village together (Docs/village.md, 2026-12-24).
// A hero is about nine moving parts, and each part used to be drawn on its own,
// so a full town cost hundreds of draws a frame. Here all the parts share a few
// merged meshes, and each part is a "bone" that carries its boxes along. The
// original parts stay in the scene, hidden, to be posed as before.

export type CrowdMember = { root: THREE.Object3D; body: THREE.Object3D }

class CrowdSkeleton extends THREE.Skeleton {
  constructor(bones: THREE.Object3D[], private readonly owners: THREE.Object3D[]) {
    // Any object can lead a part along; only its world matrix is read.
    super(bones as THREE.Bone[], bones.map(() => new THREE.Matrix4()))
  }

  override update() {
    const matrices = this.boneMatrices as Float32Array
    for (let i = 0; i < this.bones.length; i += 1) {
      // Out of town: every corner falls on one point, so nothing is drawn.
      if (this.owners[i]!.visible) this.bones[i]!.matrixWorld.toArray(matrices, i * 16)
      else matrices.fill(0, i * 16, i * 16 + 16)
    }
    if (this.boneTexture) this.boneTexture.needsUpdate = true
  }
}

export class Crowd {
  readonly group = new THREE.Group()
  private skeleton: CrowdSkeleton | null = null

  // Call again whenever someone joins, leaves or changes looks.
  rebuild(members: Iterable<CrowdMember>) {
    this.clear()
    const bones: THREE.Object3D[] = []
    const owners: THREE.Object3D[] = []
    const shaded: THREE.BufferGeometry[] = []
    const plain: THREE.BufferGeometry[] = []
    const glow: THREE.BufferGeometry[] = []
    for (const { root, body } of members) {
      body.traverse((part) => {
        if (!(part instanceof THREE.Mesh)) return
        const pile = part.material === glowMaterial ? glow : part.material !== solidMaterial ? null : part.castShadow ? shaded : plain
        if (!pile) return
        part.visible = false
        pile.push(ledBy(part.geometry, bones.length))
        bones.push(part)
        owners.push(root)
      })
    }
    if (bones.length === 0) return
    this.skeleton = new CrowdSkeleton(bones, owners)
    this.add(shaded, solidMaterial, true)
    this.add(plain, solidMaterial, false)
    this.add(glow, glowMaterial, false)
  }

  dispose() {
    this.clear()
    this.group.removeFromParent()
  }

  private add(parts: THREE.BufferGeometry[], material: THREE.Material, shadow: boolean) {
    if (parts.length === 0) return
    const merged = mergeGeometries(parts, false)
    for (const part of parts) part.dispose()
    if (!merged) throw new Error('Could not merge the crowd')
    const mesh = new THREE.SkinnedMesh(merged, material)
    // Parts follow world matrices, so the mesh itself never moves.
    mesh.bindMode = THREE.DetachedBindMode
    mesh.bind(this.skeleton!, new THREE.Matrix4())
    mesh.castShadow = shadow
    mesh.receiveShadow = material === solidMaterial
    // They are spread over the whole town.
    mesh.frustumCulled = false
    this.group.add(mesh)
  }

  private clear() {
    for (const child of [...this.group.children]) {
      this.group.remove(child)
      ;(child as THREE.SkinnedMesh).geometry.dispose()
    }
    this.skeleton?.dispose()
    this.skeleton = null
  }
}

// The same boxes, marked to follow one bone.
function ledBy(source: THREE.BufferGeometry, bone: number): THREE.BufferGeometry {
  const geometry = source.clone()
  const count = geometry.getAttribute('position').count
  const index = new Uint16Array(count * 4)
  const weight = new Float32Array(count * 4)
  for (let i = 0; i < count; i += 1) {
    index[i * 4] = bone
    weight[i * 4] = 1
  }
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4))
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4))
  return geometry
}
