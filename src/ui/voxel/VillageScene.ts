import * as THREE from 'three'
import { MapControls } from 'three/examples/jsm/controls/MapControls.js'
import {
  familyRules,
  isChild,
  moraleOf,
  personalityOf,
  type BuildingId,
  type ClassId,
  type Gender,
  type Genes,
  type Hero,
  type PersonalityId,
} from '../../core'
import { buildBody, buildCharacter, idlePose, walkPose, type Rig } from './character'
import { Crowd } from './crowd'
import { FramePace } from './framePace'
import { Builder, disposeTree, makeBadge, makeLabel, makeSpeech } from './kit'
import { gearStyleKey, gearStyleOf, hashString, lookFor, lookKey, seeded } from './look'
import { buildMoodBubble, idleSeconds, strollPace, type MoodKind } from './mood'
import {
  FOUNTAIN_CLEAR,
  STUCK_PROGRESS,
  fountainRimSpot,
  hitsObstacle,
  isWalkable,
  pickClearInArea,
  pushOffObstacles,
  resolveWalkTarget,
  shouldUnstick,
  villageObstacles,
  type Obstacle,
} from './obstacles'
import {
  GATE,
  GATHER,
  INN_YARD,
  LODGE_VIEWS,
  LAND,
  LOTS,
  PARK,
  PLAZA,
  plazaArea,
  applyLayout,
  buildCemetery,
  buildFamilyDistrict,
  buildFestivalDecor,
  buildInvasionAftermath,
  buildInvasionCamp,
  buildLodgeModel,
  buildLot,
  buildMerchantCart,
  buildMonuments,
  buildPromoteFx,
  buildProsperityDecor,
  buildShrineRelic,
  buildTerrain,
  buildWilds,
  buildDecor,
  followLot,
  buildToastTable,
  buildTownDecor,
  roadRoute,
  walkCells,
  legendStatuePads,
  lotFront,
  marketFront,
  retreatFront,
  merchantPark,
  shrinePedestals,
  tavernTableSpot,
  tavernYard,
  springSeats, trainingPad,
  type FestivalKind,
  type EstateView,
  type MonumentStages,
} from './world'
import { buildEnemy } from './enemies'
import {
  APPROACH,
  LINE_UP_SECONDS,
  REST_RISE,
  REST_SECONDS,
  RETIRE_SECONDS,
  ROAD_OUT,
  ROW_GAP,
  TURN_AFTER,
  WALK_SPEED,
  WAVE_SECONDS,
  abreast,
  cheerPose,
  clapPose,
  columnSlot,
  gateTrack,
  honourCentre,
  honourSlot,
  lineSpots,
  lowerStaff,
  onTrack,
  pickCrowd,
  ringSpots,
  staffPose,
  wavePose,
  type CeremonyKind,
  type Spot,
  type Track,
} from './ceremony'
import { standingScenery, type Cell, type Layout } from '../../core/layout'
import { PlacementLayer, type PlacementInput, type PlacementView } from './placement'

type LegendProp = { id: string; name: string; classId: string; gender?: string; genes?: unknown }
type ShrineProp = { id: string; slot: string; grade: string }

// Heroes leaving town or retiring together, and what is said (Docs/ceremony.md).
export type CeremonyView = { id: number; kind: CeremonyKind; heroes: Hero[]; own: string[]; crowd: string[] }

type Ceremony = {
  kind: CeremonyKind
  time: number
  cast: Map<string, { index: number }>
  crowd: Map<string, { spot: Spot; style: number }>
  track: Track | null
  // How far the front row has walked, and since when it has waved at the gate.
  walked: number
  waved: number
  centre: Spot
  bursts: number
  spoken: number
  labels: THREE.Sprite[]
  view: CeremonyView
}

export type VillageSceneProps = {
  // Heroes who left but have not walked out yet: they stay in sight until then.
  leaving?: { hero: Hero; kind: 'roster' | 'retiree' }[]
  ceremony?: CeremonyView | null
  roster: Hero[]
  visitors: Hero[]
  // Heroes out on an expedition: they walk out of town and back in.
  awayIds: string[]
  // Heroes at the training ground (Docs/skills.md).
  drillIds: string[]
  // Heroes soaking in the hot spring (Docs/spring.md).
  bathIds?: string[]
  // Retired heroes stroll slowly, round the plaza or along the roads (2026-12-18).
  retirees: Hero[]
  // The mayor who carries the staff (Docs/mayor.md).
  staffId?: string | null
  partyIds: string[]
  selectedId: string | null
  buildings: Record<BuildingId, number>
  constructing: BuildingId | null
  labels: Record<BuildingId, string>
  // Icons above buildings: what waits to be taken there (Docs/layout.md 5C).
  marks?: Partial<Record<BuildingId, { kind: string; count?: number }>>
  // The town grid: the ground follows its roads and park (Docs/layout.md L4a).
  layout?: Layout
  // Placement mode (Docs/layout.md L3): what to draw over the town, and where
  // to report the finger. Taps then place instead of opening buildings.
  placement?: PlacementView | null
  onPlace?: (input: PlacementInput) => void
  expeditions: number
  weddings: [string, string][]
  births: string[]
  graves: { legend?: boolean }[]
  // The family district: open plots (0 while closed) and each house's estate (Docs/bloodline.md 5).
  district: { plots: number; estates: EstateView[] }
  wishes: number
  wishCap: number
  wishBurst: boolean
  wishJackpot: boolean
  // The wandering merchant is in town (Docs/market.md); the 3D for it comes with task 75.
  merchant: boolean
  // The latest round at the tavern (Docs/tavern.md); the 3D for it comes with task 83.
  tavernRound: { heroIds: string[]; at: number } | null
  // The festival held this season, if any (Docs/morale.md), for decorations (task 87).
  festival: 'spring' | 'summer' | 'autumn' | 'winter' | null
  // Legends for statues at the hall of fame (graves and retired legends), and
  // the heirlooms on display (Docs/legends.md).
  legends: LegendProp[]
  shrine: ShrineProp[]
  // The town level with promotions (Docs/endgame.md 4b), for the town's look and the promotion scene (task 100).
  townLevel: number
  // Monument stages 0-3 and the prosperity rank (Docs/endgame.md 4d, task 108).
  monuments: { statue?: number; lighthouse?: number; walls?: number; arch?: number }
  prosperity: number
  // Flags on the guild's roof for its title (Docs/guild.md).
  guildRank: number
  // The coming invasion: warned (within six hours), when it hits, and the last result (Docs/endgame.md 4c, task 104).
  invasion: { warned: boolean; at: number; last: { at: number; won: boolean } | null } | null
}

type Area = { minX: number; maxX: number; minZ: number; maxZ: number }

type Walker = {
  id: string
  kind: 'roster' | 'visitor' | 'retiree'
  root: THREE.Group
  rig: Rig
  key: string
  // gather → pack → leave → gone when a party sets out; arrive when it comes home.
  // drill: hitting the scarecrow at the training ground, or (soaking) sitting
  // in the hot spring's pool.
  // toastWalk → toast: a tavern round (Docs/tavern.md).
  // promote: gather in the plaza for a town promotion (Docs/endgame.md 4b).
  // ceremony: leaving town, retiring, or cheering for whoever does (Docs/ceremony.md).
  state: 'idle' | 'walk' | 'gather' | 'pack' | 'leave' | 'gone' | 'arrive' | 'vow' | 'drill' | 'toastWalk' | 'toast' | 'promote' | 'ceremony'
  away: boolean
  soaking?: boolean
  // Which seat in the hot spring's pool (springSeats).
  seat?: number
  fresh: boolean
  timer: number
  // Seconds left to be out of the gate once a party sets out (2026-11-30).
  departLeft?: number
  target: THREE.Vector3
  speed: number
  phase: number
  random: () => number
  marker: THREE.Object3D | null
  // Seconds left of running off alone. Children do this between following a parent.
  solo: number
  // Coming home: a sack of loot on the back, and a wounded hero leaning on a friend.
  load: THREE.Object3D | null
  leanOn: Walker | null
  slowTo: number
  // Docs/personality.md: village habits and sudden morale bubbles.
  personality: PersonalityId | null
  morale: number
  lastMorale: number | null
  fidget: number
  mood: THREE.Group | null
  // Seconds without meaningful progress toward the current target (jam escape).
  stuck: number
  stuckX: number
  stuckZ: number
  // Obstacle id that last jammed this walker; skipped for the next few picks.
  avoidId: string | null
  avoidLeft: number
  // Road waypoints still to walk before the target (Docs/layout.md L4), and
  // the waypoint being walked to, so a target set elsewhere drops the route.
  route: [number, number][]
  routeAt: string
}

type MoodSlot = { group: THREE.Group; kind: MoodKind; life: number; host: Walker | null }

// Bathers in the hot spring are drawn a little smaller (2026-12-10).
const SOAK_SCALE = 0.8
// How close two people on the square may stand, and the slack a follower
// keeps before setting off again or stopping (2026-12-10).
const PERSONAL_SPACE = 0.56
// Of the plain strolls a hero takes, the share that go out along the roads
// instead of round the square. Raised from 0.6 so the town is used, not just
// the fountain (2026-12-18); retirees take road walks too.
const TOWN_STROLL = 0.85
// How many road cells a walker looks at, going to the one with fewest people.
const ROAD_TRIES = 4
// People within this distance make a spot crowded.
const CROWD_RADIUS = 1.7
const FOLLOW_START = 0.32
const FOLLOW_STOP = 0.1
const SPOUSE_SOLO_CHANCE = 0.6
// Where a parent's children walk: beside, then a step behind on either
// side (a spouse takes the right at 0.62).
const CHILD_SLOTS: [number, number][] = [[-0.6, 0], [-0.45, 0.58], [0.45, 0.62], [0, 0.95]]
const MOOD_SPIKE = 8
const MAX_MOODS = 4
// Quiet spots just off the park's edge, where the park is now (Docs/layout.md L10).
function edgeSpots(obstacles: readonly Obstacle[]): { x: number; z: number }[] {
  const spots = [
    { x: PLAZA.min - 0.8, z: PLAZA.min - 0.6 },
    { x: PLAZA.max + 0.8, z: PLAZA.min - 0.6 },
    { x: PLAZA.min - 0.8, z: PLAZA.max + 0.6 },
    { x: PLAZA.max + 0.8, z: PLAZA.max + 0.4 },
    { x: PLAZA.min - 1.2, z: 0 },
    { x: PLAZA.max + 1.2, z: 1.2 },
    { x: -3.5, z: PLAZA.min - 1 },
    { x: 3.5, z: PLAZA.min - 1 },
  ].map((spot) => ({ x: PARK.x + spot.x, z: PARK.z + spot.z }))
  const open = spots.filter((spot) => isWalkable(spot.x, spot.z, obstacles, 0.4))
  return open.length ? open : spots
}

type LotView = { key: string; group: THREE.Group; label: THREE.Sprite | null; labelText: string; top: number; mark: THREE.Sprite | null; markKey: string }

const FRUSTUM = 14
const WIDE_ASPECT = 2.4
// Far enough back that the near plane never cuts the ground at the bottom of
// a tall or zoomed-out view (an orthographic camera looks the same from any distance).
const CAMERA_OFFSET = new THREE.Vector3(60, 60, 60)
const PAN_LIMIT = 9
// The couple stands this far south of the fountain's centre, past its rim.
const WEDDING_FRONT = 1.9
// While a couple says their vows, the others keep out of a ring around them
// and out of the lane toward the camera, so nobody hides the pair (2026-12-17).
const WEDDING_SECONDS = 4.5
const WEDDING_CLEAR = 2.4
const WEDDING_LANE = 1.3
const WEDDING_LANE_LENGTH = 7
// Arranging the town needs every corner of the land in reach (Docs/layout.md L4).
const PAN_LIMIT_PLACING = 13
const PICK_RADIUS = 28
const YARD_AREA: Area = INN_YARD
const PACE: Record<Hero['condition'], number> = { healthy: 1, fatigued: 0.8, injured: 0.6, critical: 0.4, dead: 0 }

export class VillageScene {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400)
  private readonly controls: MapControls
  private readonly walkers = new Map<string, Walker>()
  // The vows being said: where, who and until when (clock time).
  private wedding: { x: number; z: number; ids: [string, string]; until: number } | null = null
  private readonly leavingIds = new Set<string>()
  private ceremony: Ceremony | null = null
  private ceremonySeen: number | null = null
  onCeremonyEnd: (() => void) | null = null
  // The view gliding to a ceremony and back; a finger on the village stops it.
  private glide: { x: number; z: number; zoom: number; home: { x: number; z: number; zoom: number }; back: boolean } | null = null
  private readonly lots = new Map<BuildingId, LotView>()
  private readonly actors = new THREE.Group()
  // Everyone's bodies, drawn together instead of part by part.
  private readonly crowd = new Crowd()
  private readonly pace = new FramePace()
  private terrain: THREE.Group | null = null
  private wilds: THREE.Group | null = null
  private terrainKey: string | null = null
  private decor: THREE.Group | null = null
  private decorKey: string | null = null
  private layoutKey = ''
  // Where walkers may follow the roads: road, park and gate cells and doorsteps.
  private walkGrid: Set<string> | null = null
  private readonly lodges = new Map<string, { key: string; group: THREE.Group }>()
  private readonly placementLayer = new PlacementLayer()
  private placement: PlacementView | null = null
  private onPlace: ((input: PlacementInput) => void) | null = null
  // The cell a placing finger is dragging over, while it holds the view still.
  private placeDrag: string | null = null
  private readonly ring: THREE.Mesh
  private readonly clock = new THREE.Clock()
  private readonly resizer: ResizeObserver
  private selectedLabel: THREE.Sprite | null = null
  private selectedId: string | null = null
  private paces = new Map<string, number>()
  private frame = 0
  private gateLabel: THREE.Sprite | null = null
  private gateCount = -1
  private cemeteryKey = ''
  private cemetery: THREE.Group | null = null
  private districtKey = ''
  private landKey = ''
  private sun: THREE.DirectionalLight | null = null
  private district: THREE.Group | null = null
  private wishMode = ''
  private wishDecor: THREE.Group | null = null
  private active = true
  private readonly spouseOf = new Map<string, string>()
  private readonly parentOf = new Map<string, string>()
  private readonly bursts: { group: THREE.Group; life: number }[] = []
  private downAt: [number, number] | null = null
  private readonly raycaster = new THREE.Raycaster()
  // Wandering merchant cart + figure, built once and shown while in town.
  private merchantWanted = false
  private merchantBooted = false
  private marketOpen = false
  private retreatOpen = false
  private merchantRoot: THREE.Group | null = null
  private merchantWheels: THREE.Object3D | null = null
  private merchantPerson: THREE.Group | null = null
  private merchantRig: Rig | null = null
  private merchantState: 'hidden' | 'arrive' | 'idle' | 'leave' = 'hidden'
  private readonly merchantTarget = new THREE.Vector3()
  private merchantPhase = 0.7
  private merchantPace = 0
  private trainingOpen = false
  private tavernOpen = false
  private tavernRoundBooted = false
  private tavernRoundSeen: number | null = null
  private toastTable: THREE.Group | null = null
  private toastCups: THREE.Object3D | null = null
  private toastCenter = new THREE.Vector3()
  private toasting = false
  private festivalBooted = false
  private festivalKind: FestivalKind | null = null
  private festivalWithYard = false
  private festivalDecor: THREE.Group | null = null
  private townBooted = false
  private townLevel = 0
  private townDecor: THREE.Group | null = null
  private promoteFx: THREE.Group | null = null
  private promoteTimer = 0
  private invasionBooted = false
  private invasionWarned = false
  private invasionCamp: THREE.Group | null = null
  private invasionFight: THREE.Group | null = null
  private invasionWinFx: THREE.Group | null = null
  private invasionLossFx: THREE.Group | null = null
  private invasionLastAt: number | null = null
  private invasionSceneTimer = 0
  private invasionSky: THREE.Color | null = null
  private monumentsKey = ''
  private monumentsRoot: THREE.Group | null = null
  private prosperityKey = -1
  private prosperityRoot: THREE.Group | null = null
  private legendsLevel = 0
  private statuesKey = ''
  private statuesRoot: THREE.Group | null = null
  private shrineKey = ''
  private shrineRoot: THREE.Group | null = null
  private readonly childIds = new Set<string>()
  private readonly moodSlots: MoodSlot[] = []
  // Village chatter (Docs/chatter.md): a few short lines over heads at once.
  private readonly speeches: { walker: Walker; sprite: THREE.Sprite; life: number }[] = []
  private obstacleList: Obstacle[] = villageObstacles()

  private readonly onContextLost: (event: Event) => void
  // The window the canvas lives in: the main page, or the small always-on-top
  // window (Docs/layout.md 5A), whose frames go on while the main tab is hidden.
  private readonly host: Window & typeof globalThis

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly onPick: (id: string) => void,
    private readonly onPickLot?: (id: BuildingId | 'houses') => void,
    private readonly onWish?: () => void,
    onLost?: () => void,
  ) {
    this.host = (canvas.ownerDocument.defaultView ?? window) as Window & typeof globalThis
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    // A lost context never draws again: hand over to a fresh canvas (2026-12-01).
    this.onContextLost = (event: Event) => {
      event.preventDefault()
      onLost?.()
    }
    canvas.addEventListener('webglcontextlost', this.onContextLost, { once: true })
    this.renderer.setPixelRatio(Math.min(this.host.devicePixelRatio, 2))
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.scene.background = new THREE.Color('#cfe6f2')

    this.scene.add(new THREE.HemisphereLight('#ffffff', '#8fb36a', 1.6))
    const sun = new THREE.DirectionalLight('#fff1dc', 2.2)
    sun.position.set(10, 20, 7)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 70 })
    this.sun = sun
    sun.shadow.bias = -0.0005
    sun.shadow.normalBias = 0.02
    this.scene.add(sun, sun.target)

    this.scene.add(this.actors, this.crowd.group)
    this.syncTerrain(undefined)
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.54, 28),
      new THREE.MeshBasicMaterial({ color: '#ffd84d', transparent: true, opacity: 0.95 }),
    )
    this.ring.rotation.x = -Math.PI / 2
    this.ring.position.y = 0.02

    this.camera.position.copy(CAMERA_OFFSET)
    this.camera.zoom = 0.62
    this.controls = new MapControls(this.camera, canvas)
    this.controls.enableRotate = false
    this.controls.enableDamping = true
    this.controls.screenSpacePanning = true
    this.controls.minZoom = 0.7
    this.controls.maxZoom = 3.5
    this.controls.target.set(0, 0, 0)
    this.controls.update()
    this.controls.addEventListener('start', () => { this.glide = null })
    this.controls.addEventListener('change', () => this.pace.stir())

    canvas.addEventListener('pointerdown', this.handleDown)
    canvas.addEventListener('pointerup', this.handleUp)
    canvas.addEventListener('pointermove', this.handleMove)
    canvas.addEventListener('pointercancel', this.handleUp)
    this.scene.add(this.placementLayer.group)
    this.resizer = new this.host.ResizeObserver(() => this.resize())
    this.resizer.observe(canvas)
    this.resize()
    this.frame = this.host.requestAnimationFrame(this.tick)
  }

  // Redraw the ground only when the roads, buildings or lodges move.
  private syncTerrain(layout: Layout | undefined) {
    const key = layout ? `${this.layoutKey}|${layout.roads.map(([x, z]) => `${x},${z}`).sort().join(';')}` : ''
    if (key === this.terrainKey) return
    this.terrainKey = key
    if (this.terrain) {
      this.scene.remove(this.terrain)
      disposeTree(this.terrain)
    }
    this.terrain = buildTerrain(layout)
    this.scene.add(this.terrain)
    this.walkGrid = layout ? walkCells(layout) : null
  }

  // Decor the player set down (Docs/layout.md L5); walkers go round it.
  private syncDecor(layout: Layout | undefined) {
    const key = JSON.stringify(layout?.decor ?? [])
    if (key === this.decorKey) return
    this.decorKey = key
    if (this.decor) {
      this.scene.remove(this.decor)
      disposeTree(this.decor)
    }
    this.decor = buildDecor(layout?.decor ?? [])
    this.scene.add(this.decor)
    if (layout) this.walkGrid = walkCells(layout)
  }

  // A far walk goes by the roads: onto the nearest road, along it, then off
  // to the target. Only the corners become waypoints.
  private planRoute(walker: Walker) {
    walker.route = []
    walker.routeAt = ''
    const from = walker.root.position
    const to = walker.target
    if (!this.walkGrid || Math.hypot(to.x - from.x, to.z - from.z) < 5) return
    const points = roadRoute(this.walkGrid, from, to, (walker.random() - 0.5) * 0.45)
    if (!points?.length) return
    walker.route = [...points.slice(1), [to.x, to.z]]
    walker.target.set(points[0]![0], 0, points[0]![1])
    walker.routeAt = `${walker.target.x},${walker.target.z}`
  }

  // Cleared land (Docs/layout.md L6): the shadows, the wall, the monuments
  // on the edge and the family district past it are redrawn for the new size.
  private syncLand() {
    const key = `${LAND.minX},${LAND.maxX},${LAND.minZ},${LAND.maxZ}`
    if (key === this.landKey) return
    const first = this.landKey === ''
    this.landKey = key
    if (this.sun) {
      const reach = Math.max(-LAND.minX, LAND.maxX, -LAND.minZ, LAND.maxZ) + 2
      Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach })
      this.sun.shadow.camera.updateProjectionMatrix()
    }
    // The forest outside steps back from the new strip (Docs/layout.md L11).
    if (this.wilds) {
      this.scene.remove(this.wilds)
      disposeTree(this.wilds)
    }
    this.wilds = buildWilds()
    this.scene.add(this.wilds)
    if (first) return
    this.monumentsKey = ''
    this.districtKey = ''
    this.setTownDecor(this.townLevel)
  }

  // Moved or turned buildings and new lodges (Docs/layout.md L3): put the lots
  // where the grid says, redraw them and let walkers know.
  private syncLayout(layout: Layout | undefined) {
    if (!layout) return
    const key = JSON.stringify([layout.buildings, layout.lodges, layout.land, layout.estates, standingScenery(layout).map((item) => [item.x, item.z])])
    if (key === this.layoutKey) return
    this.layoutKey = key
    const before = Object.fromEntries(Object.entries(LOTS).map(([id, lot]) => [id, { ...lot }])) as typeof LOTS
    applyLayout(layout)
    this.syncLand()
    this.obstacleList = villageObstacles({ festival: this.festivalKind })
    this.followBuildings(before)
    // Statues and heirlooms stand round the hall of fame.
    this.statuesKey = ''
    this.shrineKey = ''
    // What the town put up by itself makes way for the buildings.
    this.setTownDecor(this.townLevel)
    this.monumentsKey = ''
    this.prosperityKey = -1
    // Festival props stand on the plaza, which may have moved (Docs/layout.md L10).
    if (this.festivalKind) this.setFestivalDecor(this.festivalKind, this.festivalWithYard)
    const seen = new Set<string>()
    for (const view of LODGE_VIEWS) {
      seen.add(view.id)
      const lodgeKey = JSON.stringify(view)
      const old = this.lodges.get(view.id)
      if (old?.key === lodgeKey) continue
      if (old) {
        this.scene.remove(old.group)
        disposeTree(old.group)
      }
      const built = buildLodgeModel(view)
      this.scene.add(built.group)
      this.lodges.set(view.id, { key: lodgeKey, group: built.group })
    }
    for (const [id, old] of [...this.lodges]) {
      if (seen.has(id)) continue
      this.scene.remove(old.group)
      disposeTree(old.group)
      this.lodges.delete(id)
    }
  }

  // Whoever is busy at a building goes with it when it is moved or turned
  // (2026-12-13): they were placed once, when they began. Anyone idling where
  // a building now stands steps aside.
  private followBuildings(before: typeof LOTS) {
    for (const walker of this.walkers.values()) {
      const toasting = walker.state === 'toast' || walker.state === 'toastWalk'
      const at: BuildingId | null =
        walker.state === 'drill' ? (walker.soaking ? 'spring' : 'training')
        : toasting ? 'tavern'
        : walker.state === 'vow' || walker.state === 'promote' ? 'fountain'
        : walker.kind === 'visitor' ? 'inn'
        : null
      const was = at && before[at]
      const now = at && LOTS[at]
      if (was && now && (was.x !== now.x || was.z !== now.z || (was.rot ?? 0) !== (now.rot ?? 0))) {
        // A route's last point is where they were really going.
        const last = walker.route.at(-1)
        const goal = followLot(was, now, last ? { x: last[0], z: last[1] } : walker.target)
        walker.route = []
        walker.target.set(goal.x, 0, goal.z)
        // Still on the way there: walk on to the new spot instead.
        if (walker.state === 'toastWalk' || walker.state === 'promote') {
          this.ensureWalkTarget(walker)
        } else {
          const spot = followLot(was, now, walker.root.position)
          walker.root.position.set(spot.x, 0, spot.z)
          walker.root.rotation.y += spot.turn
        }
      }
      if (walker.state === 'idle') pushOffObstacles(walker.root.position, this.obstacleList)
    }
    if (this.toastTable) {
      const table = tavernTableSpot()
      this.toastCenter.set(table.x, 0, table.z)
      this.toastTable.position.set(table.x, 0, table.z)
    }
    if (this.merchantState === 'arrive') {
      const park = merchantPark()
      this.merchantTarget.set(park.x, 0, park.z)
    }
  }

  update(props: VillageSceneProps) {
    this.syncLayout(props.layout)
    this.syncTerrain(props.layout)
    this.syncDecor(props.layout)
    this.placement = props.placement ?? null
    this.onPlace = props.onPlace ?? null
    this.placementLayer.set(this.placement)
    this.controls.minZoom = this.placement ? 0.45 : 0.7
    if (!this.placement && this.placeDrag) this.endPlaceDrag()
    this.syncLots(props)
    this.syncCemetery(props.graves)
    this.syncDistrict(props.district)
    const living = props.roster.filter((hero) => hero.condition !== 'dead')
    this.syncWalkers([
      ...living.map((hero) => ({ hero, kind: 'roster' as const })),
      ...props.visitors.map((hero) => ({ hero, kind: 'visitor' as const })),
      ...props.retirees.map((hero) => ({ hero, kind: 'retiree' as const })),
      ...(props.leaving ?? []),
    ], props.staffId ?? null)
    this.leavingIds.clear()
    for (const { hero } of props.leaving ?? []) this.leavingIds.add(hero.id)
    this.paces = new Map(living.map((hero) => [hero.id, PACE[hero.condition]]))
    this.syncAway(new Set(props.awayIds))
    this.syncDrills(new Set(props.drillIds), new Set(props.bathIds ?? []))
    this.syncGate(props.expeditions)
    this.syncFamily(living, new Set([...props.awayIds, ...props.drillIds, ...(props.bathIds ?? [])]))
    for (const [first, second] of props.weddings) {
      this.playWedding(first, second)
    }
    for (const id of props.births) {
      this.playBirth(id)
    }
    this.syncWishDecor(props.wishes, props.wishCap)
    if (props.wishBurst) {
      this.playWish(props.wishJackpot)
    }
    this.marketOpen = (props.buildings.market ?? 0) > 0
    this.retreatOpen = (props.buildings.retreat ?? 0) > 0
    this.trainingOpen = (props.buildings.training ?? 0) > 0
    this.tavernOpen = (props.buildings.tavern ?? 0) > 0
    this.childIds.clear()
    for (const hero of living) {
      if (isChild(hero)) {
        this.childIds.add(hero.id)
      }
    }
    this.syncMerchant(props.merchant)
    this.syncTavernRound(props.tavernRound)
    this.syncFestival(props.festival)
    this.syncTown(props.townLevel)
    this.syncInvasion(props.invasion)
    this.syncMonuments(props.monuments)
    this.syncProsperity(props.prosperity)
    this.legendsLevel = props.buildings.legends ?? 0
    this.syncLegendStatues(props.legends)
    this.syncShrine(props.shrine)
    const party = new Set(props.partyIds)
    for (const walker of this.walkers.values()) {
      this.setMarker(walker, walker.kind === 'roster' && party.has(walker.id))
    }
    this.select(props.selectedId, living)
    if (props.ceremony && props.ceremony.id !== this.ceremonySeen) {
      this.ceremonySeen = props.ceremony.id
      this.startCeremony(props.ceremony, props.roster)
    }
  }

  setActive(active: boolean) {
    this.active = active
    this.clock.getDelta()
  }

  dispose() {
    this.host.cancelAnimationFrame(this.frame)
    this.resizer.disconnect()
    this.canvas.removeEventListener('pointerdown', this.handleDown)
    this.canvas.removeEventListener('pointerup', this.handleUp)
    this.canvas.removeEventListener('pointermove', this.handleMove)
    this.canvas.removeEventListener('pointercancel', this.handleUp)
    this.placementLayer.dispose()
    this.controls.dispose()
    for (const slot of this.moodSlots) {
      this.releaseMood(slot)
    }
    for (const entry of [...this.speeches]) {
      this.dropSpeech(entry)
    }
    if (this.toastTable) {
      this.scene.remove(this.toastTable)
      disposeTree(this.toastTable)
      this.toastTable = null
      this.toastCups = null
    }
    this.clearFestivalDecor()
    this.clearTownDecor()
    this.clearPromoteFx()
    this.clearInvasionFx()
    this.clearMonuments()
    this.clearProsperity()
    this.clearLegendStatues()
    this.clearShrine()
    this.crowd.dispose()
    freeOwnMaterials(this.scene)
    disposeTree(this.scene)
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost)
    this.renderer.dispose()
  }

  private ensureMerchant() {
    if (this.merchantRoot) {
      return
    }
    const root = new THREE.Group()
    const cart = buildMerchantCart()
    root.add(cart)
    this.merchantWheels = cart.getObjectByName('wheels') ?? null
    const rig = buildBody({
      outfit: { body: '#6b4a8a', trim: '#e2b340', pants: '#3a2a40', weapon: 'none', hat: 'feather', scarf: true },
      skin: '#f0d2b0',
      eye: '#2a2a2a',
      blush: true,
      hair: '#3a2a20',
      style: 'short',
      beard: true,
      scale: 1,
      head: 1,
      stoop: 0,
    })
    const pack = new Builder()
      .box(0.28, 0.34, 0.16, '#6b4a33', 0, 0.18, -0.2)
      .box(0.12, 0.12, 0.08, '#8a5a32', 0, 0.34, -0.22)
      .box(0.06, 0.2, 0.04, '#c9a36b', -0.12, 0.22, -0.12)
      .box(0.06, 0.2, 0.04, '#c9a36b', 0.12, 0.22, -0.12)
      .build({ castShadow: false })
    rig.torso.add(pack)
    const person = new THREE.Group()
    person.add(rig.group)
    person.position.set(0.55, 0, 0.15)
    root.add(person)
    root.visible = false
    this.scene.add(root)
    this.merchantRoot = root
    this.merchantPerson = person
    this.merchantRig = rig
  }

  private syncMerchant(present: boolean) {
    this.ensureMerchant()
    const root = this.merchantRoot
    if (!root) {
      return
    }
    const park = merchantPark()
    // First paint: if they are already here, stand at the stall (no entrance roll).
    if (!this.merchantBooted) {
      this.merchantBooted = true
      this.merchantWanted = present
      if (present) {
        root.visible = true
        root.position.set(park.x, 0, park.z)
        root.rotation.y = Math.PI / 2
        this.merchantState = 'idle'
        if (this.merchantPerson) {
          this.merchantPerson.position.set(0.55, 0, 0.15)
        }
      }
      return
    }
    if (present && !this.merchantWanted) {
      // Fresh arrival: roll in from the south gate.
      root.visible = true
      root.position.set(GATE.x + 1.2, 0, GATE.z + 0.4)
      root.rotation.y = Math.atan2(park.x - root.position.x, park.z - root.position.z)
      this.merchantTarget.set(park.x, 0, park.z)
      this.merchantState = 'arrive'
      this.merchantPace = 0
    } else if (!present && this.merchantWanted) {
      root.visible = true
      this.merchantTarget.set(GATE.x + 1.2, 0, GATE.z + 0.6)
      this.merchantState = 'leave'
    }
    this.merchantWanted = present
  }

  private stepMerchant(delta: number, time: number) {
    const root = this.merchantRoot
    const rig = this.merchantRig
    if (!root || !rig || this.merchantState === 'hidden') {
      return
    }
    if (this.merchantState === 'idle') {
      const park = merchantPark()
      this.merchantPace += delta
      // Pace a short loop beside the cart, then wave.
      const loop = (Math.sin(this.merchantPace * 0.7) + 1) * 0.5
      if (this.merchantPerson) {
        this.merchantPerson.position.set(0.55 + loop * 0.55, 0, 0.15 - loop * 0.35)
        this.merchantPerson.rotation.y = loop > 0.55 ? -0.6 : 0.2
      }
      idlePose(rig, time, this.merchantPhase)
      if (loop > 0.7) {
        rig.armR.rotation.set(-1.1 + Math.sin(time * 5) * 0.45, 0, 0.35)
      }
      root.rotation.y = Math.PI / 2
      root.position.set(park.x, 0, park.z)
      return
    }
    const dx = this.merchantTarget.x - root.position.x
    const dz = this.merchantTarget.z - root.position.z
    const distance = Math.hypot(dx, dz)
    if (distance < 0.08) {
      if (this.merchantState === 'arrive') {
        this.merchantState = 'idle'
        this.merchantPace = 0
        root.rotation.y = Math.PI / 2
        if (this.merchantPerson) {
          this.merchantPerson.position.set(0.55, 0, 0.15)
          this.merchantPerson.rotation.y = 0.2
        }
      } else if (this.merchantState === 'leave') {
        this.merchantState = 'hidden'
        root.visible = false
      }
      idlePose(rig, time, this.merchantPhase)
      return
    }
    const step = Math.min(distance, 2.4 * delta)
    root.position.x += (dx / distance) * step
    root.position.z += (dz / distance) * step
    root.rotation.y = turnToward(root.rotation.y, Math.atan2(dx, dz), delta * 5)
    if (this.merchantWheels) {
      this.merchantWheels.rotation.x += step * 3.2
    }
    if (this.merchantPerson) {
      this.merchantPerson.position.set(0.55, 0, 0.15)
      this.merchantPerson.rotation.y = 0
    }
    walkPose(rig, time, this.merchantPhase, 1.1)
  }

  private syncGate(count: number) {
    if (count === this.gateCount) {
      return
    }
    this.gateCount = count
    if (this.gateLabel) {
      this.scene.remove(this.gateLabel)
      disposeTree(this.gateLabel)
      this.gateLabel = null
    }
    if (count <= 0) {
      return
    }
    const label = makeLabel(String(count), 0.42)
    label.position.set(GATE.x + 2.45, 1.35, GATE.z + 0.55)
    this.scene.add(label)
    this.gateLabel = label
  }

  // Couples share a walk. Children under 14 stick to one parent who is home.
  private syncFamily(roster: Hero[], away: Set<string>) {
    this.spouseOf.clear()
    this.parentOf.clear()
    const home = new Set(roster.filter((hero) => !away.has(hero.id)).map((hero) => hero.id))
    for (const hero of roster) {
      if (hero.spouseId && hero.id < hero.spouseId && home.has(hero.id) && home.has(hero.spouseId)) {
        this.spouseOf.set(hero.id, hero.spouseId)
      }
      if (hero.age < familyRules.adultAge) {
        const parent = hero.parents?.find((id) => home.has(id))
        if (parent) {
          this.parentOf.set(hero.id, parent)
        }
      }
    }
  }

  private playWedding(firstId: string, secondId: string) {
    const first = this.walkers.get(firstId)
    const second = this.walkers.get(secondId)
    if (first && second) {
      first.state = 'vow'
      second.state = 'vow'
      first.root.visible = true
      second.root.visible = true
      // In front of the fountain, not in its basin (2026-12-08).
      first.root.position.set(PARK.x - 0.45, 0, PARK.z + WEDDING_FRONT)
      second.root.position.set(PARK.x + 0.45, 0, PARK.z + WEDDING_FRONT)
      first.root.rotation.y = Math.atan2(second.root.position.x - first.root.position.x, second.root.position.z - first.root.position.z)
      second.root.rotation.y = Math.atan2(first.root.position.x - second.root.position.x, first.root.position.z - second.root.position.z)
      first.timer = WEDDING_SECONDS
      second.timer = WEDDING_SECONDS
      this.wedding = { x: PARK.x, z: PARK.z + WEDDING_FRONT, ids: [firstId, secondId], until: this.clock.elapsedTime + WEDDING_SECONDS + 0.5 }
    }
    this.burst(PARK.x, 1.3, PARK.z + WEDDING_FRONT, 'wedding')
  }

  // Leavers and retirees take their places at once, like a couple does; the
  // others hurry in from nearby (Docs/ceremony.md, 2026-12-23).
  private startCeremony(view: CeremonyView, roster: Hero[]) {
    if (this.ceremony) this.finishCeremony(false)
    const cast = view.heroes.map((hero) => this.walkers.get(hero.id)).filter((walker): walker is Walker => walker != null)
    if (!cast.length) {
      this.onCeremonyEnd?.()
      return
    }
    const count = cast.length
    const open = (x: number, z: number) => isWalkable(x, z, this.obstacleList, 0.2)
    const farewell = view.kind === 'farewell'
    const from = { x: PARK.x, z: PARK.z + 2.6 }
    const track = farewell
      ? gateTrack(this.walkGrid ? roadRoute(this.walkGrid, from, { x: GATE.x, z: GATE.z - 1.5 }) : null, from, GATE)
      : null
    const centre = track ? onTrack(track, track.total - 2.7) : honourCentre(PARK)
    const ceremony: Ceremony = {
      kind: view.kind,
      time: 0,
      cast: new Map(cast.map((walker, index) => [walker.id, { index }])),
      crowd: new Map(),
      track,
      walked: track ? Math.max(0.3, track.total - APPROACH) : 0,
      waved: 0,
      centre: { x: centre.x, z: centre.z },
      bursts: 0,
      spoken: 0,
      labels: [],
      view,
    }
    for (const walker of cast) {
      walker.state = 'ceremony'
      walker.leanOn = null
      walker.route = []
      walker.root.visible = true
      const spot = this.castSpot(ceremony, walker.id)
      walker.root.position.set(spot.x, 0, spot.z)
      walker.root.rotation.y = farewell ? Math.atan2(spot.dx, spot.dz) : Math.PI / 4
      // A bundle on the back for the road.
      if (farewell) this.setLoad(walker, true)
    }
    // Names over a few; over a long column they would only pile up.
    if (count <= 6) {
      for (const walker of cast) {
        const hero = view.heroes.find((entry) => entry.id === walker.id)
        const label = makeLabel(hero?.nickname ?? hero?.name ?? '', 0.36)
        label.position.y = walker.rig.height + 0.32 + (ceremony.labels.length % 2) * 0.3
        walker.root.add(label)
        ceremony.labels.push(label)
      }
    }
    const family = new Set<string>()
    for (const hero of view.heroes) {
      if (hero.spouseId) family.add(hero.spouseId)
      for (const id of hero.parents ?? []) family.add(id)
    }
    for (const hero of roster) {
      if (hero.parents?.some((id) => ceremony.cast.has(id))) family.add(hero.id)
    }
    const people = [...this.walkers.values()]
      .filter((walker) => walker.kind !== 'visitor' && walker.root.visible && !this.leavingIds.has(walker.id) && !walker.leanOn && this.canStroll(walker))
      .map((walker) => ({ id: walker.id, walker, x: walker.root.position.x, z: walker.root.position.z }))
    const spots = track ? lineSpots(track, count, open) : ringSpots(ceremony.centre, count, open)
    pickCrowd(people, family, ceremony.centre, spots.length).forEach(({ walker }, index) => {
      const spot = spots[index]!
      const here = walker.root.position
      const away = Math.hypot(here.x - spot.x, here.z - spot.z)
      if (away > 3.2) {
        // Too far to come in time: seen hurrying up the last steps.
        const out = Math.hypot(spot.x - centre.x, spot.z - centre.z) || 1
        here.set(spot.x + ((spot.x - centre.x) / out) * 1.8, 0, spot.z + ((spot.z - centre.z) / out) * 1.8)
        pushOffObstacles(here, this.obstacleList)
      }
      walker.state = 'ceremony'
      walker.route = []
      walker.solo = 0
      ceremony.crowd.set(walker.id, { spot, style: family.has(walker.id) ? 2 : index % 5 === 3 ? 1 : 0 })
    })
    for (const entry of [...this.speeches]) this.dropSpeech(entry)
    this.ceremony = ceremony
    const home = this.glide?.home ?? { x: this.controls.target.x, z: this.controls.target.z, zoom: this.camera.zoom }
    // For a farewell, nearer the gate: they walk on past it.
    const focus = track ? onTrack(track, track.total - 0.3) : ceremony.centre
    this.glide = { x: focus.x, z: focus.z, zoom: Math.max(this.canvas.clientWidth < this.canvas.clientHeight ? 1.7 : 1.25, this.camera.zoom), home, back: false }
  }

  private castSpot(ceremony: Ceremony, id: string): Spot & { dx: number; dz: number } {
    const { index } = ceremony.cast.get(id)!
    const count = ceremony.cast.size
    if (!ceremony.track) return { ...honourSlot(index, count, ceremony.centre), dx: 1, dz: 1 }
    const slot = columnSlot(index, count)
    const at = onTrack(ceremony.track, ceremony.walked - slot.back)
    return { x: at.x - at.dz * slot.side, z: at.z + at.dx * slot.side, dx: at.dx, dz: at.dz }
  }

  private stepCeremony(delta: number) {
    const ceremony = this.ceremony
    if (!ceremony) return
    ceremony.time += delta
    const { time, centre, view } = ceremony
    const rest = ceremony.kind === 'rest'
    if (rest) {
      // No cheering: only lights going up with them.
      if (time > REST_RISE + ceremony.bursts * 0.9 && ceremony.bursts < 3) {
        // Nothing said hides them now.
        for (const entry of [...this.speeches]) this.dropSpeech(entry)
        this.burst(centre.x, 0.8 + ceremony.bursts * 0.6, centre.z, 'star')
        ceremony.bursts += 1
      }
    } else if (time > LINE_UP_SECONDS + ceremony.bursts * 1.7 && ceremony.bursts < 4) {
      const side = ceremony.bursts % 2 ? 1.1 : -1.1
      this.burst(centre.x + side, 1.5, centre.z - side * 0.4, !ceremony.track && ceremony.bursts % 2 === 0 ? 'promote' : 'festival')
      ceremony.bursts += 1
    }
    // Someone in the crowd first, then whoever is leaving or retiring.
    const cast = [...ceremony.cast.keys()]
    const crowd = [...ceremony.crowd.keys()]
    const cues: [number, string | undefined, string | undefined][] = [
      [LINE_UP_SECONDS - 0.6, crowd[0], view.crowd[0]],
      [LINE_UP_SECONDS + 1.6, cast[0], view.own[0]],
      [LINE_UP_SECONDS + 3.8, crowd[Math.min(3, crowd.length - 1)], view.crowd[1]],
    ]
    if (cast.length > 1) cues.push([LINE_UP_SECONDS + (ceremony.track ? 6 : 4.8), cast[cast.length - 1], view.own[1]])
    const cue = cues[ceremony.spoken]
    if (cue && time > cue[0]) {
      ceremony.spoken += 1
      if (cue[1] && cue[2]) {
        // One voice at a time.
        for (const entry of [...this.speeches]) this.dropSpeech(entry)
        this.say(cue[1], cue[2])
      }
    }
    const track = ceremony.track
    if (!track) {
      if (time > (rest ? REST_SECONDS : RETIRE_SECONDS)) this.finishCeremony(true)
      return
    }
    if (time < LINE_UP_SECONDS) return
    const turn = track.total + TURN_AFTER
    if (ceremony.walked < turn) {
      ceremony.walked = Math.min(turn, ceremony.walked + WALK_SPEED * delta)
    } else if (ceremony.waved < WAVE_SECONDS) {
      ceremony.waved += delta
    } else {
      ceremony.walked += WALK_SPEED * 1.15 * delta
      const rows = Math.ceil(ceremony.cast.size / abreast(ceremony.cast.size)) - 1
      if (ceremony.walked - rows * ROW_GAP > track.total + ROAD_OUT) this.finishCeremony(true)
    }
  }

  private stepCeremonyWalker(walker: Walker, delta: number, time: number) {
    const ceremony = this.ceremony
    const role = ceremony?.crowd.get(walker.id)
    const position = walker.root.position
    if (!ceremony || (!role && !ceremony.cast.has(walker.id))) {
      walker.state = 'idle'
      walker.timer = 1
      return
    }
    const { rig, phase } = walker
    if (role) {
      const dx = role.spot.x - position.x
      const dz = role.spot.z - position.z
      const distance = Math.hypot(dx, dz)
      if (distance > 0.08) {
        const step = Math.min(distance, 1.9 * delta)
        position.x += (dx / distance) * step
        position.z += (dz / distance) * step
        // Not round the obstacles for ever: the spot itself is always clear.
        if (ceremony.time < LINE_UP_SECONDS + 1.5) pushOffObstacles(position, this.obstacleList)
        walker.root.rotation.y = turnToward(walker.root.rotation.y, Math.atan2(dx, dz), delta * 9)
        walkPose(rig, time, phase, 1.4)
        return
      }
      // Eyes on whoever walks past, or on the middle of the square.
      const front = [...ceremony.cast.keys()][0]!
      const look = ceremony.track ? this.castSpot(ceremony, front) : ceremony.centre
      walker.root.rotation.y = turnToward(walker.root.rotation.y, Math.atan2(look.x - position.x, look.z - position.z), delta * 6)
      idlePose(rig, time, phase)
      if (ceremony.kind === 'rest') {
        // They wave while the old mayor does, then bow their heads.
        const bowed = Math.max(0, Math.min(1, (ceremony.time - REST_RISE + 1.4) / 1.2))
        if (bowed > 0) {
          rig.head.userData.level ??= rig.head.rotation.x
          rig.head.rotation.x = rig.head.userData.level + 0.5 * bowed
        }
        else if (role.style === 2 || phase > 6) wavePose(rig, time, phase)
        return
      }
      const leaving = ceremony.track != null && ceremony.waved >= WAVE_SECONDS
      if (role.style === 1) cheerPose(rig, time, phase)
      else if (role.style === 2 || (leaving && phase > 5)) wavePose(rig, time, phase)
      else clapPose(rig, time, phase)
      return
    }
    const spot = this.castSpot(ceremony, walker.id)
    if (!ceremony.track) {
      // Wave, a bow of thanks, then wave again.
      walker.root.rotation.y = turnToward(walker.root.rotation.y, Math.PI / 4, delta * 6)
      idlePose(rig, time, phase)
      if (ceremony.kind === 'staff') {
        staffPose(rig, time, phase)
        return
      }
      const bow = ceremony.time - (LINE_UP_SECONDS + 2.2)
      if (bow > 0 && bow < 1.6) rig.group.rotation.x = Math.sin((bow / 1.6) * Math.PI) * 0.45
      else if (ceremony.time > 0.8 && !(ceremony.kind === 'rest' && ceremony.time > REST_RISE - 1)) wavePose(rig, time, phase)
      if (ceremony.kind === 'rest') {
        const risen = Math.max(0, Math.min(1, (ceremony.time - REST_RISE) / (REST_SECONDS - REST_RISE - 0.4)))
        position.y = risen * risen * 2.4
        walker.root.scale.setScalar(Math.max(0.01, 1 - risen * risen))
      }
      return
    }
    const ease = Math.min(1, delta * 7)
    position.x += (spot.x - position.x) * ease
    position.z += (spot.z - position.z) * ease
    const heading = Math.atan2(spot.dx, spot.dz)
    const waving = ceremony.waved > 0 && ceremony.waved < WAVE_SECONDS
    const standing = ceremony.time < LINE_UP_SECONDS || waving
    walker.root.rotation.y = turnToward(walker.root.rotation.y, waving ? heading + Math.PI : heading, delta * 6)
    if (standing) {
      idlePose(rig, time, phase)
      if (waving) wavePose(rig, time, phase)
    } else {
      walkPose(rig, time, phase, WALK_SPEED)
    }
    const past = ceremony.walked - columnSlot(ceremony.cast.get(walker.id)!.index, ceremony.cast.size).back - ceremony.track.total
    if (past > ROAD_OUT) walker.root.visible = false
  }

  private finishCeremony(tell: boolean) {
    const ceremony = this.ceremony
    if (!ceremony) return
    this.ceremony = null
    for (const label of ceremony.labels) {
      label.removeFromParent()
      disposeTree(label)
    }
    for (const walker of this.walkers.values()) {
      if (walker.state !== 'ceremony') continue
      const { head } = walker.rig
      lowerStaff(walker.rig)
      if (head.userData.level != null) head.rotation.x = head.userData.level
      if (ceremony.cast.has(walker.id) && (ceremony.track || ceremony.kind === 'rest')) {
        // Out of town, or at rest: gone until the page forgets them.
        walker.state = 'gone'
        walker.root.visible = false
        continue
      }
      walker.state = 'idle'
      walker.timer = 0.6 + walker.random() * 1.6
      if (ceremony.cast.has(walker.id) && this.retreatOpen) {
        // Off to their new home.
        const clear = pickClearInArea(retreatFront(), this.obstacleList, walker.random)
        walker.target.set(clear.x, 0, clear.z)
        this.ensureWalkTarget(walker)
        walker.state = 'walk'
      }
    }
    if (this.glide) this.glide = { ...this.glide, ...this.glide.home, back: true }
    if (tell) this.onCeremonyEnd?.()
  }

  private stepGlide(delta: number) {
    const glide = this.glide
    if (!glide) return
    if (this.placement) {
      this.glide = null
      return
    }
    const ease = Math.min(1, delta * 2.6)
    const target = this.controls.target
    const shift = new THREE.Vector3((glide.x - target.x) * ease, 0, (glide.z - target.z) * ease)
    target.add(shift)
    this.camera.position.add(shift)
    this.camera.zoom += (glide.zoom - this.camera.zoom) * ease
    this.camera.updateProjectionMatrix()
    if (glide.back && Math.abs(glide.zoom - this.camera.zoom) < 0.01 && Math.hypot(glide.x - target.x, glide.z - target.z) < 0.05) this.glide = null
  }

  private playBirth(id: string) {
    const house = LOTS.house
    this.burst(house.x, 3.3, house.z, 'star')
    const child = this.walkers.get(id)
    if (child) {
      child.root.position.set(house.x + 1.2, 0, house.z + 1.4)
    }
  }

  // First paint with an old round does nothing; a new `at` starts a toast (Docs/tavern.md).
  private syncTavernRound(round: { heroIds: string[]; at: number } | null) {
    if (!this.tavernRoundBooted) {
      this.tavernRoundBooted = true
      this.tavernRoundSeen = round?.at ?? null
      return
    }
    if (!round || round.at === this.tavernRoundSeen) {
      return
    }
    this.tavernRoundSeen = round.at
    this.startToast(round.heroIds)
  }

  private ensureToastTable() {
    if (this.toastTable) {
      return
    }
    const table = buildToastTable()
    this.scene.add(table)
    this.toastTable = table
    this.toastCups = table.getObjectByName('cups') ?? null
  }

  private startToast(heroIds: string[]) {
    if (!this.tavernOpen) {
      return
    }
    this.ensureToastTable()
    const spot = tavernTableSpot()
    this.toastCenter.set(spot.x, 0, spot.z)
    if (this.toastTable) {
      this.toastTable.position.set(spot.x, 0, spot.z)
      this.toastTable.visible = true
    }
    this.toasting = false
    let seated = 0
    for (const id of heroIds) {
      const walker = this.walkers.get(id)
      if (!walker || walker.kind !== 'roster') {
        continue
      }
      if (
        walker.state === 'gone' ||
        walker.state === 'leave' ||
        walker.state === 'gather' ||
        walker.state === 'pack' ||
        walker.state === 'arrive' ||
        walker.state === 'drill' ||
        walker.away
      ) {
        continue
      }
      const seat = spot.seats[seated % spot.seats.length]!
      seated += 1
      walker.state = 'toastWalk'
      walker.root.visible = true
      walker.target.set(seat.x, 0, seat.z)
      this.ensureWalkTarget(walker)
      walker.speed = 1.35
      walker.leanOn = null
      walker.solo = 0
    }
    if (seated === 0 && this.toastTable) {
      this.toastTable.visible = false
    } else if (seated > 0) {
      this.toasting = true
    }
  }

  private endToastIfDone() {
    if (!this.toasting) {
      return
    }
    for (const walker of this.walkers.values()) {
      if (walker.state === 'toast' || walker.state === 'toastWalk') {
        return
      }
    }
    this.toasting = false
    if (this.toastTable) {
      this.toastTable.visible = false
    }
  }

  private bobToastCups(time: number) {
    if (!this.toastCups || !this.toastTable?.visible) {
      return
    }
    for (const child of this.toastCups.children) {
      const index = Number(child.name.replace('cup', '')) || 0
      child.position.y = 0.58 + Math.max(0, Math.sin(time * 6 + index * 1.2)) * 0.12
      child.rotation.z = Math.sin(time * 5 + index) * 0.15
    }
  }

  private burst(x: number, y: number, z: number, kind: 'wedding' | 'star' | 'festival' | 'promote') {
    const group = new THREE.Group()
    group.position.set(x, y, z)
    const colors =
      kind === 'star'
        ? ['#ffe08a', '#fff6c8', '#ffd84d']
        : kind === 'festival'
          ? ['#f4a0c0', '#ffe08a', '#9fd36b', '#8fd4ef', '#fff4ea', '#e0584f']
          : kind === 'promote'
            ? ['#ffe27a', '#fff6c8', '#c79bff', '#9fe8ff', '#d9b54a', '#ff8a3d']
            : ['#e0584f', '#ff8fa3', '#f4b4c4', '#fff4ea']
    const count = kind === 'star' ? 8 : kind === 'festival' ? 14 : kind === 'promote' ? 20 : 16
    for (let index = 0; index < count; index += 1) {
      const size = kind === 'star' ? 0.22 : kind === 'festival' || kind === 'promote' ? 0.12 + (index % 3) * 0.04 : 0.16 + (index % 3) * 0.04
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(size, kind === 'star' ? size : size * 0.45, size * 0.7),
        new THREE.MeshBasicMaterial({ color: colors[index % colors.length] }),
      )
      const angle = (index / count) * Math.PI * 2
      const speed = kind === 'star' ? 0.35 : kind === 'festival' ? 0.55 : kind === 'promote' ? 0.85 : 0.7
      mesh.userData.velocity = new THREE.Vector3(Math.cos(angle) * speed * 0.55, 0.8 + (index % 4) * 0.15, Math.sin(angle) * speed * 0.55)
      if ((kind === 'festival' || kind === 'promote') && index % 3 === 0) {
        mesh.userData.float = true
        mesh.userData.velocity.y *= 0.45
      }
      group.add(mesh)
    }
    this.scene.add(group)
    this.bursts.push({ group, life: kind === 'festival' ? 2.0 : kind === 'promote' ? 2.4 : 2.6 })
  }

  // Town look for Lv8–10, and a one-shot plaza ceremony when the town promotes.
  private syncTown(level: number) {
    const next = Math.max(1, Math.min(10, Math.floor(level)))
    if (!this.townBooted) {
      this.townBooted = true
      this.townLevel = next
      this.setTownDecor(next)
      return
    }
    if (next === this.townLevel) {
      return
    }
    const previous = this.townLevel
    this.townLevel = next
    this.setTownDecor(next)
    if (next > previous && next >= 8 && next <= 10 && previous === next - 1) {
      this.playPromotion(next)
    }
  }

  private setTownDecor(level: number) {
    this.clearTownDecor()
    if (level < 8) {
      return
    }
    const decor = buildTownDecor(level)
    this.scene.add(decor)
    this.townDecor = decor
  }

  private clearTownDecor() {
    if (!this.townDecor) {
      return
    }
    this.scene.remove(this.townDecor)
    freeOwnMaterials(this.townDecor)
    disposeTree(this.townDecor)
    this.townDecor = null
  }

  private playPromotion(level: number) {
    this.clearPromoteFx()
    const fx = buildPromoteFx(level)
    this.scene.add(fx)
    this.promoteFx = fx
    this.promoteTimer = 4.8
    const hall = LOTS.hall
    this.burst(hall.x, 3.2, hall.z, 'promote')
    this.burst(PARK.x, 1.6, PARK.z, 'promote')
    this.burst(PARK.x + 1.6, 1.4, PARK.z + 1.2, 'promote')
    this.burst(PARK.x - 1.4, 1.4, PARK.z - 1.0, 'promote')
    let index = 0
    for (const walker of this.walkers.values()) {
      if (walker.kind !== 'roster' || !walker.root.visible || walker.state === 'gone' || walker.state === 'leave' || walker.state === 'pack') {
        continue
      }
      const angle = (index / 8) * Math.PI * 2
      const radius = 1.6 + (index % 3) * 0.35
      walker.state = 'promote'
      walker.target.set(PARK.x + Math.cos(angle) * radius, 0, PARK.z + Math.sin(angle) * radius)
      this.ensureWalkTarget(walker)
      walker.timer = 4.8
      walker.root.visible = true
      index += 1
      if (index >= 12) {
        break
      }
    }
  }

  private clearPromoteFx() {
    if (!this.promoteFx) {
      return
    }
    this.scene.remove(this.promoteFx)
    freeOwnMaterials(this.promoteFx)
    disposeTree(this.promoteFx)
    this.promoteFx = null
    this.promoteTimer = 0
  }

  private stepPromoteFx(delta: number, time: number) {
    if (!this.promoteFx) {
      return
    }
    this.promoteTimer -= delta
    const pillar = this.promoteFx.getObjectByName('pillar')
    if (pillar) {
      pillar.scale.y = 1 + Math.sin(time * 4) * 0.06
      pillar.position.y = Math.sin(time * 3) * 0.08
    }
    const flags = this.promoteFx.getObjectByName('risingFlags')
    if (flags) {
      const rise = Math.min(1.2, (4.8 - this.promoteTimer) * 0.45)
      flags.position.y = rise
    }
    if (this.promoteTimer <= 0) {
      this.clearPromoteFx()
    }
  }

  private syncMonuments(stages: MonumentStages) {
    const key = ['statue', 'lighthouse', 'walls', 'arch'].map((id) => stages[id as keyof MonumentStages] ?? 0).join(':')
    if (key === this.monumentsKey) {
      return
    }
    this.monumentsKey = key
    this.clearMonuments()
    const hasAny = Object.values(stages).some((stage) => (stage ?? 0) > 0)
    if (!hasAny) {
      return
    }
    const root = buildMonuments(stages)
    this.scene.add(root)
    this.monumentsRoot = root
  }

  private clearMonuments() {
    if (!this.monumentsRoot) {
      return
    }
    this.scene.remove(this.monumentsRoot)
    freeOwnMaterials(this.monumentsRoot)
    disposeTree(this.monumentsRoot)
    this.monumentsRoot = null
  }

  private syncProsperity(rank: number) {
    const band = rank >= 30 ? 30 : rank >= 20 ? 20 : rank >= 10 ? 10 : 0
    if (band === this.prosperityKey) {
      return
    }
    this.prosperityKey = band
    this.clearProsperity()
    if (band < 10) {
      return
    }
    const root = buildProsperityDecor(rank)
    this.scene.add(root)
    this.prosperityRoot = root
  }

  private clearProsperity() {
    if (!this.prosperityRoot) {
      return
    }
    this.scene.remove(this.prosperityRoot)
    freeOwnMaterials(this.prosperityRoot)
    disposeTree(this.prosperityRoot)
    this.prosperityRoot = null
  }

  private bobLighthouse(time: number) {
    const beam = this.monumentsRoot?.getObjectByName('lighthouseBeam')
    if (!beam) {
      return
    }
    if (beam.userData.baseY == null) {
      beam.userData.baseY = beam.position.y
    }
    beam.rotation.y = time * 1.4
    beam.position.y = (beam.userData.baseY as number) + Math.sin(time * 2.2) * 0.06
  }

  // Warned camp beyond the gate, and a short fight replay when a result lands.
  private syncInvasion(invasion: VillageSceneProps['invasion']) {
    this.ensureInvasionProps()
    if (!this.invasionBooted) {
      this.invasionBooted = true
      this.invasionLastAt = invasion?.last?.at ?? null
      this.setInvasionWarned(Boolean(invasion?.warned))
      return
    }
    this.setInvasionWarned(Boolean(invasion?.warned))
    const lastAt = invasion?.last?.at ?? null
    if (lastAt != null && lastAt !== this.invasionLastAt) {
      this.invasionLastAt = lastAt
      this.playInvasionScene(Boolean(invasion?.last?.won))
    }
  }

  private ensureInvasionProps() {
    if (!this.invasionCamp) {
      this.invasionCamp = buildInvasionCamp()
      this.scene.add(this.invasionCamp)
    }
    if (!this.invasionWinFx) {
      this.invasionWinFx = buildInvasionAftermath(true)
      this.scene.add(this.invasionWinFx)
    }
    if (!this.invasionLossFx) {
      this.invasionLossFx = buildInvasionAftermath(false)
      this.scene.add(this.invasionLossFx)
    }
  }

  private setInvasionWarned(warned: boolean) {
    if (this.invasionCamp) {
      this.invasionCamp.visible = warned
    }
    if (warned === this.invasionWarned) {
      return
    }
    this.invasionWarned = warned
    if (warned) {
      if (!this.invasionSky) {
        this.invasionSky = (this.scene.background as THREE.Color).clone()
      }
      this.scene.background = new THREE.Color('#c4786a')
    } else if (this.invasionSky) {
      this.scene.background = this.invasionSky.clone()
    }
  }

  private playInvasionScene(won: boolean) {
    this.clearInvasionFight()
    this.invasionWinFx && (this.invasionWinFx.visible = false)
    this.invasionLossFx && (this.invasionLossFx.visible = false)
    const fight = new THREE.Group()
    fight.name = 'invasionFight'
    // Simple enemy figures pouring in through the gate.
    for (let index = 0; index < 5; index += 1) {
      const enemy = buildEnemy(index % 2 === 0 ? 'bandit_thug' : 'cutthroat')
      enemy.group.position.set((index - 2) * 0.7, 0, GATE.z + 0.4 - index * 0.15)
      enemy.group.rotation.y = Math.PI
      enemy.group.userData.baseZ = enemy.group.position.z
      enemy.group.userData.phase = index * 0.7
      fight.add(enemy.group)
    }
    this.scene.add(fight)
    this.invasionFight = fight
    this.invasionSceneTimer = 4.2
    // Defenders gather just inside the gate.
    let slot = 0
    for (const walker of this.walkers.values()) {
      if (walker.kind !== 'roster' || !walker.root.visible || walker.state === 'gone' || walker.state === 'leave') {
        continue
      }
      walker.state = 'promote'
      walker.target.set((slot - 2) * 0.65, 0, GATE.z - 1.6 - (slot % 2) * 0.35)
      this.ensureWalkTarget(walker)
      walker.timer = 4.2
      slot += 1
      if (slot >= 6) {
        break
      }
    }
    this.burst(GATE.x, 1.5, GATE.z - 0.5, won ? 'festival' : 'promote')
    if (won) {
      this.invasionWinFx && (this.invasionWinFx.visible = true)
      this.burst(GATE.x - 1.2, 1.8, GATE.z - 1, 'festival')
      this.burst(GATE.x + 1.2, 1.8, GATE.z - 1, 'festival')
    } else {
      this.invasionLossFx && (this.invasionLossFx.visible = true)
      this.burst(GATE.x, 1.2, GATE.z, 'promote')
    }
  }

  private clearInvasionFight() {
    if (!this.invasionFight) {
      return
    }
    this.scene.remove(this.invasionFight)
    disposeTree(this.invasionFight)
    this.invasionFight = null
  }

  private clearInvasionFx() {
    this.clearInvasionFight()
    for (const key of ['invasionCamp', 'invasionWinFx', 'invasionLossFx'] as const) {
      const group = this[key]
      if (!group) {
        continue
      }
      this.scene.remove(group)
      freeOwnMaterials(group)
      disposeTree(group)
      this[key] = null
    }
    this.invasionSceneTimer = 0
    this.invasionWarned = false
    if (this.invasionSky) {
      this.scene.background = this.invasionSky.clone()
      this.invasionSky = null
    }
  }

  private stepInvasion(delta: number, time: number) {
    if (this.invasionFight) {
      for (const child of this.invasionFight.children) {
        const base = child.userData.baseZ as number | undefined
        const phase = (child.userData.phase as number) ?? 0
        if (typeof base === 'number') {
          const progress = Math.min(1, (4.2 - this.invasionSceneTimer) / 1.6)
          child.position.z = base - progress * 2.4
          child.position.y = Math.abs(Math.sin(time * 8 + phase)) * 0.04
        }
      }
    }
    if (this.invasionSceneTimer > 0) {
      this.invasionSceneTimer -= delta
      if (this.invasionSceneTimer <= 0) {
        this.clearInvasionFight()
        if (this.invasionWinFx) {
          this.invasionWinFx.visible = false
        }
        if (this.invasionLossFx) {
          this.invasionLossFx.visible = false
        }
      }
    }
    if (this.invasionCamp?.visible) {
      this.invasionCamp.traverse((object) => {
        if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshBasicMaterial && object.material.transparent) {
          object.material.opacity = 0.75 + Math.sin(time * 3) * 0.15
        }
      })
    }
  }

  // First paint with an old festival only shows props; null → kind fires confetti.
  private syncFestival(kind: FestivalKind | null) {
    const withYard = this.tavernOpen
    if (!this.festivalBooted) {
      this.festivalBooted = true
      this.festivalKind = kind
      this.festivalWithYard = withYard
      this.obstacleList = villageObstacles({ festival: kind })
      if (kind) {
        this.setFestivalDecor(kind, withYard)
      }
      return
    }
    if (kind === this.festivalKind && withYard === this.festivalWithYard) {
      return
    }
    const opened = this.festivalKind == null && kind != null
    this.festivalKind = kind
    this.festivalWithYard = withYard
    this.obstacleList = villageObstacles({ festival: kind })
    if (!kind) {
      this.clearFestivalDecor()
      return
    }
    this.setFestivalDecor(kind, withYard)
    if (opened) {
      this.burst(PARK.x, 1.45, PARK.z, 'festival')
      this.burst(PARK.x + 1.4, 1.25, PARK.z - 1.1, 'festival')
      this.burst(PARK.x - 1.2, 1.25, PARK.z + 1.0, 'festival')
    }
  }

  private setFestivalDecor(kind: FestivalKind, withYard: boolean) {
    this.clearFestivalDecor()
    const decor = buildFestivalDecor(kind, withYard)
    this.scene.add(decor)
    this.festivalDecor = decor
  }

  private clearFestivalDecor() {
    if (!this.festivalDecor) {
      return
    }
    this.scene.remove(this.festivalDecor)
    freeOwnMaterials(this.festivalDecor)
    disposeTree(this.festivalDecor)
    this.festivalDecor = null
  }

  // Marble statues of the first legends; rebuilt only when the list or hall level changes.
  private syncLegendStatues(legends: LegendProp[]) {
    const pads = legendStatuePads(this.legendsLevel)
    const shown = this.legendsLevel < 1 ? [] : legends.slice(0, pads.length)
    const key = `${this.legendsLevel}:${shown.map((entry) => entry.id).join(',')}`
    if (key === this.statuesKey) {
      return
    }
    this.statuesKey = key
    this.clearLegendStatues()
    if (shown.length === 0) {
      return
    }
    const root = new THREE.Group()
    root.name = 'legend-statues'
    shown.forEach((entry, index) => {
      const pad = pads[index]
      if (!pad) {
        return
      }
      const pedestal = new Builder()
        .box(0.55, 0.14, 0.55, '#c9c5bb', 0, 0.08, 0)
        .box(0.42, 0.1, 0.42, '#b8b4aa', 0, 0.18, 0)
        .build()
      pedestal.position.set(pad.x, 0, pad.z)
      root.add(pedestal)
      const gender: Gender = entry.gender === 'female' ? 'female' : 'male'
      const classId = entry.classId as ClassId
      const genes = isGenes(entry.genes) ? entry.genes : undefined
      const look = lookFor({ id: entry.id, classId, gender, age: 38, genes })
      const rig = buildCharacter(look)
      marbleize(rig.group)
      idlePose(rig, index * 0.7, index * 1.3)
      const figure = new THREE.Group()
      figure.add(rig.group)
      figure.position.set(pad.x, 0.22, pad.z)
      figure.rotation.y = Math.PI
      figure.scale.setScalar(1.05)
      root.add(figure)
    })
    this.scene.add(root)
    this.statuesRoot = root
  }

  private clearLegendStatues() {
    if (!this.statuesRoot) {
      return
    }
    this.scene.remove(this.statuesRoot)
    disposeTree(this.statuesRoot)
    this.statuesRoot = null
  }

  // Glowing heirloom models on pedestals around the hall.
  private syncShrine(shrine: ShrineProp[]) {
    const pads = this.legendsLevel < 1 ? [] : shrinePedestals(shrine.length)
    const shown = this.legendsLevel < 1 ? [] : shrine.slice(0, pads.length)
    const key = `${this.legendsLevel}:${shown.map((item) => `${item.id}:${item.slot}:${item.grade}`).join(',')}`
    if (key === this.shrineKey) {
      return
    }
    this.shrineKey = key
    this.clearShrine()
    if (shown.length === 0) {
      return
    }
    const root = new THREE.Group()
    root.name = 'legend-shrine'
    shown.forEach((item, index) => {
      const pad = pads[index]
      if (!pad) {
        return
      }
      const relic = buildShrineRelic(item.slot, item.grade)
      relic.position.set(pad.x, 0, pad.z)
      relic.userData.baseY = 0
      relic.userData.phase = index * 1.1
      root.add(relic)
    })
    this.scene.add(root)
    this.shrineRoot = root
  }

  private clearShrine() {
    if (!this.shrineRoot) {
      return
    }
    this.scene.remove(this.shrineRoot)
    disposeTree(this.shrineRoot)
    this.shrineRoot = null
  }

  private bobShrine(time: number) {
    if (!this.shrineRoot) {
      return
    }
    for (const child of this.shrineRoot.children) {
      const base = child.userData.baseY
      const phase = child.userData.phase
      if (typeof base === 'number' && typeof phase === 'number') {
        child.position.y = base + Math.sin(time * 2.2 + phase) * 0.04
        child.rotation.y = time * 0.6 + phase
      }
    }
  }

  private stepBursts(delta: number) {
    for (let index = this.bursts.length - 1; index >= 0; index -= 1) {
      const burst = this.bursts[index]
      if (!burst) {
        continue
      }
      burst.life -= delta
      for (const child of burst.group.children) {
        if (!(child instanceof THREE.Mesh)) {
          continue
        }
        const velocity = child.userData.velocity as THREE.Vector3
        child.position.addScaledVector(velocity, delta)
        if (!child.userData.float) {
          velocity.y -= delta * 0.28
        }
        child.rotation.x += delta * 2
        child.rotation.y += delta * 3
      }
      if (burst.life <= 0) {
        this.scene.remove(burst.group)
        burst.group.traverse((object) => {
          if (object instanceof THREE.Mesh) {
            object.geometry.dispose()
            const material = object.material
            if (Array.isArray(material)) {
              for (const entry of material) {
                entry.dispose()
              }
            } else {
              material.dispose()
            }
          }
        })
        this.bursts.splice(index, 1)
      }
    }
  }

  private bobSmoke(time: number) {
    this.lots.get('alchemy')?.group.traverse((object) => {
      if (object.name !== 'smoke') {
        return
      }
      const base = object.userData.baseY
      if (typeof base === 'number') {
        object.position.y = base + Math.sin(time * 2 + base * 4) * 0.08
      }
    })
  }

  private bobCrystals(time: number) {
    this.lots.get('magic')?.group.traverse((object) => {
      if (object.name !== 'crystal') {
        return
      }
      const base = object.userData.baseY
      if (typeof base === 'number') {
        object.position.y = base + Math.sin(time * 1.8 + base * 3) * 0.12
        object.rotation.y = time * 0.6 + base
      }
    })
  }

  private bobFountain(time: number) {
    this.lots.get('fountain')?.group.traverse((object) => {
      if (object.name !== 'jet') {
        return
      }
      const base = object.userData.baseY
      if (typeof base === 'number') {
        object.position.y = base + Math.sin(time * 3 + base) * 0.08
      }
    })
    // The wish coins sit on the fountain, wherever the park is now.
    this.wishDecor?.position.set(PARK.x, 0.42, PARK.z)
    this.wishDecor?.children.forEach((child, index) => {
      const base = child.userData.baseY
      if (typeof base === 'number') {
        child.position.y = base + Math.sin(time * 4 + index) * 0.05
      }
      child.rotation.y = time * 2
    })
  }

  private syncWishDecor(wishes: number, cap: number) {
    const mode = wishes <= 0 ? 'empty' : wishes >= cap ? 'full' : 'ready'
    if (mode === this.wishMode) {
      return
    }
    this.wishMode = mode
    if (this.wishDecor) {
      this.scene.remove(this.wishDecor)
      freeOwnMaterials(this.wishDecor)
      disposeTree(this.wishDecor)
      this.wishDecor = null
    }
    if (mode === 'empty') {
      return
    }
    const group = new THREE.Group()
    const count = mode === 'full' ? 5 : 4
    for (let index = 0; index < count; index += 1) {
      const coin = mode === 'full'
      const material = new THREE.MeshBasicMaterial({ color: coin ? '#e2b340' : '#f4fbff' })
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(coin ? 0.16 : 0.08, coin ? 0.05 : 0.08, coin ? 0.16 : 0.08), material)
      const angle = (index / count) * Math.PI * 2
      mesh.position.set(Math.cos(angle) * 0.38, 0.06, Math.sin(angle) * 0.38)
      mesh.userData.baseY = mesh.position.y
      mesh.userData.materials = [material]
      group.add(mesh)
    }
    group.position.set(PARK.x, 0.42, PARK.z)
    this.scene.add(group)
    this.wishDecor = group
  }

  private playWish(jackpot: boolean) {
    const group = new THREE.Group()
    const count = jackpot ? 16 : 4
    for (let index = 0; index < count; index += 1) {
      const material = new THREE.MeshBasicMaterial({ color: jackpot ? '#ffe27a' : '#e2b340' })
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.14), material)
      const angle = (index / count) * Math.PI * 2
      const speed = jackpot ? 1.3 : 0.85
      mesh.userData.velocity = new THREE.Vector3(Math.cos(angle) * speed, 1.5 + (index % 3) * 0.2, Math.sin(angle) * speed)
      mesh.userData.materials = [material]
      group.add(mesh)
    }
    if (jackpot) {
      const material = new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.85 })
      const jet = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 0.22), material)
      jet.position.y = 1.1
      jet.userData.velocity = new THREE.Vector3(0, 0.2, 0)
      jet.userData.float = true
      jet.userData.materials = [material]
      group.add(jet)
    }
    group.position.set(PARK.x, 0, PARK.z)
    this.scene.add(group)
    this.bursts.push({ group, life: jackpot ? 2.6 : 1.4 })
  }

  private syncDistrict({ plots, estates }: { plots: number; estates: EstateView[] }) {
    // Estates stand where the grid says (Docs/layout.md L9), so a move redraws them too.
    const key = `${plots}:${this.layoutKey}:${estates.map((estate) => `${estate.houseId}.${estate.estate}.${estate.color}.${estate.building ? 1 : 0}`).join(',')}`
    if (key === this.districtKey) {
      return
    }
    this.districtKey = key
    if (this.district) {
      this.scene.remove(this.district)
      disposeTree(this.district)
      this.district = null
    }
    if (plots <= 0 || estates.length === 0) {
      return
    }
    this.district = buildFamilyDistrict(estates)
    this.scene.add(this.district)
  }

  private syncCemetery(graves: { legend?: boolean }[]) {
    const shown = graves.slice(-12)
    const key = `${graves.length}:${shown.map((grave) => (grave.legend ? '1' : '0')).join('')}`
    if (key === this.cemeteryKey) {
      return
    }
    this.cemeteryKey = key
    if (this.cemetery) {
      this.scene.remove(this.cemetery)
      disposeTree(this.cemetery)
      this.cemetery = null
    }
    if (shown.length === 0) {
      return
    }
    this.cemetery = buildCemetery(graves)
    this.scene.add(this.cemetery)
  }

  // Building icons bob gently so they catch the eye (Docs/layout.md 5C).
  private bobMarks(time: number) {
    let index = 0
    for (const view of this.lots.values()) {
      if (view.mark) {
        view.mark.position.y = (view.mark.userData.baseY as number) + Math.abs(Math.sin(time * 2.4 + index)) * 0.15
      }
      index += 1
    }
  }

  private syncLots(props: VillageSceneProps) {
    for (const id of Object.keys(LOTS) as BuildingId[]) {
      const level = props.buildings[id] ?? 0
      const constructing = props.constructing === id
      const spot = LOTS[id]
      const rank = id === 'guild' ? props.guildRank : 0
      const key = `${level}:${rank}:${constructing ? 1 : 0}:${spot.x},${spot.z},${spot.rot ?? 0}`
      let view = this.lots.get(id)
      if (!view || view.key !== key) {
        if (view) {
          this.scene.remove(view.group)
          freeOwnMaterials(view.group)
          disposeTree(view.group)
        }
        const built = buildLot(id, level, constructing, rank)
        this.scene.add(built.group)
        view = { key, group: built.group, label: null, labelText: '', top: built.top, mark: null, markKey: '' }
        this.lots.set(id, view)
      }
      const text = props.labels[id]
      // An empty label means the lot is not open yet (Docs/unlock.md): no sign.
      if (view.labelText !== text || (!view.label && text)) {
        if (view.label) {
          view.group.remove(view.label)
          disposeTree(view.label)
          view.label = null
        }
        if (text) {
          view.label = makeLabel(text, 0.5)
          view.label.position.y = view.top + 0.45
          view.group.add(view.label)
        }
        view.labelText = text
      }
      const mark = text ? props.marks?.[id] : undefined
      const markKey = mark ? `${mark.kind}:${mark.count ?? 0}` : ''
      if (view.markKey !== markKey) {
        if (view.mark) {
          view.group.remove(view.mark)
          disposeTree(view.mark)
          view.mark = null
        }
        if (mark) {
          view.mark = makeBadge(mark.kind, mark.count ?? 0)
          view.mark.position.y = view.top + 0.8
          view.mark.userData.baseY = view.mark.position.y
          view.group.add(view.mark)
        }
        view.markKey = markKey
      }
    }
  }

  private syncWalkers(entries: { hero: Hero; kind: Walker['kind'] }[], staffId: string | null) {
    const seen = new Set<string>()
    let changed = false
    for (const { hero, kind } of entries) {
      seen.add(hero.id)
      const look = lookFor(hero)
      const style = { ...gearStyleOf(hero.gear), ...(hero.id === staffId ? { mayorStaff: true } : {}) }
      const key = `${lookKey(look)}|${gearStyleKey(style)}`
      const existing = this.walkers.get(hero.id)
      if (existing && existing.key === key && existing.kind === kind) {
        this.touchMood(existing, hero)
        continue
      }
      if (existing) {
        existing.root.remove(existing.rig.group)
        disposeTree(existing.rig.group)
        existing.rig = buildCharacter(look, style)
        existing.root.add(existing.rig.group)
        existing.key = key
        changed = true
        if (existing.kind !== kind) {
          existing.kind = kind
          this.placeIn(existing, kind === 'visitor' ? YARD_AREA : plazaArea())
        }
        if (existing.marker) {
          existing.marker.position.y = existing.rig.height + 0.2
        }
        this.touchMood(existing, hero)
        continue
      }
      const random = seeded(hashString(hero.id) ^ 0x9e3779b9)
      const walker: Walker = {
        id: hero.id,
        kind,
        root: new THREE.Group(),
        rig: buildCharacter(look, style),
        key,
        state: 'idle',
        away: false,
        fresh: true,
        timer: random() * 3,
        target: new THREE.Vector3(),
        speed: 0.9 + random() * 0.3,
        phase: random() * 10,
        random,
        marker: null,
        solo: 0,
        load: null,
        leanOn: null,
        slowTo: 0,
        personality: null,
        morale: 60,
        lastMorale: null,
        fidget: 0,
        mood: null,
        stuck: 0,
        stuckX: 0,
        stuckZ: 0,
        avoidId: null,
        avoidLeft: 0,
        route: [],
        routeAt: '',
      }
      walker.root.add(walker.rig.group)
      this.placeIn(walker, kind === 'visitor' ? YARD_AREA : plazaArea())
      walker.root.rotation.y = random() * Math.PI * 2
      this.actors.add(walker.root)
      this.walkers.set(hero.id, walker)
      changed = true
      this.touchMood(walker, hero)
    }
    for (const [id, walker] of this.walkers) {
      if (!seen.has(id)) {
        this.clearMood(walker)
        if (this.ring.parent === walker.root) {
          this.ring.removeFromParent()
          this.selectedLabel = null
          this.selectedId = null
        }
        this.actors.remove(walker.root)
        disposeTree(walker.root)
        this.walkers.delete(id)
        changed = true
      }
    }
    if (changed) this.crowd.rebuild([...this.walkers.values()].map((walker) => ({ root: walker.root, body: walker.rig.group })))
  }

  private touchMood(walker: Walker, hero: Hero) {
    if (walker.kind !== 'roster') {
      walker.personality = null
      walker.morale = moraleOf(hero)
      walker.lastMorale = walker.morale
      return
    }
    walker.personality = personalityOf(hero)
    const next = moraleOf(hero)
    if (walker.lastMorale != null) {
      const delta = next - walker.lastMorale
      if (delta >= MOOD_SPIKE) {
        this.showMood(walker, 'up')
      } else if (delta <= -MOOD_SPIKE) {
        this.showMood(walker, 'down')
      }
    }
    walker.morale = next
    walker.lastMorale = next
  }

  private showMood(walker: Walker, kind: MoodKind) {
    if (walker.state === 'gone' || !walker.root.visible) {
      return
    }
    this.clearMood(walker)
    let slot = this.moodSlots.find((entry) => entry.host === null && entry.kind === kind)
    if (!slot) {
      const active = this.moodSlots.filter((entry) => entry.host != null).length
      if (active >= MAX_MOODS) {
        const oldest = this.moodSlots
          .filter((entry) => entry.host != null)
          .sort((a, b) => a.life - b.life)[0]
        if (oldest) {
          this.releaseMood(oldest)
        }
      }
      slot = this.moodSlots.find((entry) => entry.host === null && entry.kind === kind)
    }
    if (!slot) {
      const group = buildMoodBubble(kind)
      this.scene.add(group)
      slot = { group, kind, life: 0, host: null }
      this.moodSlots.push(slot)
    }
    slot.host = walker
    slot.life = 2
    slot.group.visible = true
    walker.mood = slot.group
    this.placeMood(slot)
    // Settings (and other overlays) pause the tick; still paint the bubble once.
    if (!this.active) {
      this.renderer.render(this.scene, this.camera)
    }
  }

  private releaseMood(slot: MoodSlot) {
    if (slot.host?.mood === slot.group) {
      slot.host.mood = null
    }
    slot.host = null
    slot.life = 0
    slot.group.visible = false
  }

  private clearMood(walker: Walker) {
    const slot = this.moodSlots.find((entry) => entry.host === walker)
    if (slot) {
      this.releaseMood(slot)
    }
  }

  private placeMood(slot: MoodSlot) {
    const host = slot.host
    if (!host) {
      return
    }
    slot.group.position.set(host.root.position.x, host.rig.height + 0.75, host.root.position.z)
  }

  // Heroes free to talk: in town, seen, and not busy with a scene.
  chatCandidates(): string[] {
    // Nobody chats over a farewell or a celebration.
    if (this.ceremony) return []
    const talking = new Set(this.speeches.map((entry) => entry.walker.id))
    return [...this.walkers.values()]
      .filter((walker) => walker.kind !== 'retiree' && walker.root.visible && (walker.state === 'idle' || walker.state === 'walk' || walker.state === 'drill') && !talking.has(walker.id))
      .map((walker) => walker.id)
  }

  // Shows a short line over a hero for a few seconds.
  say(heroId: string, text: string) {
    const walker = this.walkers.get(heroId)
    if (!walker || !walker.root.visible || walker.state === 'gone') {
      return
    }
    for (const entry of this.speeches.filter((speech) => speech.walker === walker)) {
      this.dropSpeech(entry)
    }
    while (this.speeches.length >= 2) {
      this.dropSpeech(this.speeches[0]!)
    }
    const sprite = makeSpeech(text)
    this.scene.add(sprite)
    const entry = { walker, sprite, life: 4.2 }
    this.speeches.push(entry)
    this.placeSpeech(entry)
    if (!this.active) {
      this.renderer.render(this.scene, this.camera)
    }
  }

  private placeSpeech(entry: { walker: Walker; sprite: THREE.Sprite }) {
    const { walker, sprite } = entry
    const lift = this.ceremony?.cast.has(walker.id) ? 1.25 : walker.mood ? 1.35 : walker.marker ? 0.75 : 0.45
    sprite.position.set(walker.root.position.x, walker.rig.height + lift, walker.root.position.z)
  }

  private dropSpeech(entry: { walker: Walker; sprite: THREE.Sprite; life: number }) {
    const index = this.speeches.indexOf(entry)
    if (index >= 0) this.speeches.splice(index, 1)
    entry.sprite.removeFromParent()
    disposeTree(entry.sprite)
  }

  private stepSpeeches(delta: number) {
    for (const entry of [...this.speeches]) {
      entry.life -= delta
      if (entry.life <= 0 || entry.walker.state === 'gone' || !entry.walker.root.visible) {
        this.dropSpeech(entry)
        continue
      }
      this.placeSpeech(entry)
      entry.sprite.material.opacity = Math.min(1, entry.life / 0.4, (4.2 - entry.life) / 0.2 + 0.2)
    }
  }

  private stepMoods(delta: number, time: number) {
    for (const slot of this.moodSlots) {
      if (!slot.host) {
        continue
      }
      slot.life -= delta
      this.placeMood(slot)
      slot.group.position.y += 0.08 + Math.sin(time * 6) * 0.02
      slot.group.rotation.y = time * 1.5
      if (slot.life <= 0 || slot.host.state === 'gone' || !slot.host.root.visible) {
        this.releaseMood(slot)
      }
    }
  }

  // Personality habits while strolling the square (Docs/personality.md).
  private pickStrollTarget(walker: Walker) {
    walker.stuck = 0
    walker.stuckX = walker.root.position.x
    walker.stuckZ = walker.root.position.z
    if (walker.avoidLeft > 0) {
      walker.avoidLeft -= 1
      if (walker.avoidLeft <= 0) {
        walker.avoidId = null
      }
    }
    const personality = walker.personality
    const avoid = walker.avoidLeft > 0 ? walker.avoidId : null
    if (walker.kind === 'roster' && personality && this.rollPersonalityTarget(walker, personality)) {
      this.ensureWalkTarget(walker)
      return
    }
    const yardChance = personality === 'social' ? 0.22 : 0.08
    if (walker.kind === 'roster' && this.tavernOpen && walker.random() < yardChance) {
      const yard = tavernYard()
      const clear = pickClearInArea(yard, this.obstacleList, walker.random, avoid)
      walker.target.set(clear.x, 0, clear.z)
    } else if (walker.kind === 'roster' && this.marketOpen && walker.random() < 0.12) {
      const front = marketFront()
      const clear = pickClearInArea(front, this.obstacleList, walker.random, avoid)
      walker.target.set(clear.x, 0, clear.z)
    } else if (walker.kind === 'retiree' && this.retreatOpen && walker.random() < 0.6) {
      // Retirees keep near their lodge, taking the air in its yard (2026-12-21).
      const clear = pickClearInArea(retreatFront(), this.obstacleList, walker.random, avoid)
      walker.target.set(clear.x, 0, clear.z)
    } else if (walker.kind === 'roster' && walker.random() < 0.04) {
      // Sightseeing the fountain from its rim, never into the basin.
      const rim = fountainRimSpot(walker.random() * Math.PI * 2, FOUNTAIN_CLEAR + 0.4 + walker.random() * 0.3)
      walker.target.set(rim.x, 0, rim.z)
    } else if (walker.kind !== 'visitor' && this.walkGrid && walker.random() < TOWN_STROLL) {
      // A walk along the roads somewhere in town, so heroes do not all
      // crowd the square (2026-12-12): of a few cells, the emptiest (2026-12-18).
      const cells = [...this.walkGrid]
      let best: [number, number] | null = null
      let bestCrowd = Infinity
      for (let attempt = 0; attempt < ROAD_TRIES; attempt += 1) {
        const [x, z] = cells[Math.floor(walker.random() * cells.length)]!.split(',').map(Number) as [number, number]
        const crowd = this.crowdAt(x + 0.5, z + 0.5, walker.id)
        if (crowd < bestCrowd) {
          best = [x, z]
          bestCrowd = crowd
        }
      }
      const [x, z] = best!
      walker.target.set(x + 0.2 + walker.random() * 0.6, 0, z + 0.2 + walker.random() * 0.6)
    } else {
      const area = walker.kind === 'visitor' ? YARD_AREA : plazaArea()
      const clear = pickClearInArea(area, this.obstacleList, walker.random, avoid)
      walker.target.set(clear.x, 0, clear.z)
    }
    this.ensureWalkTarget(walker)
  }

  // How many others stand near a spot.
  private crowdAt(x: number, z: number, selfId: string): number {
    let count = 0
    for (const other of this.walkers.values()) {
      if (other.id === selfId || !other.root.visible) continue
      if (Math.hypot(other.root.position.x - x, other.root.position.z - z) < CROWD_RADIUS) count += 1
    }
    return count
  }

  // Keep stroll / sightseeing targets outside every village obstacle.
  private ensureWalkTarget(walker: Walker) {
    const avoid = walker.avoidLeft > 0 ? walker.avoidId : null
    resolveWalkTarget(walker.target, this.obstacleList, walker.random, avoid)
    this.planRoute(walker)
  }

  private rollPersonalityTarget(walker: Walker, personality: PersonalityId): boolean {
    const roll = walker.random()
    if (personality === 'social' && roll < 0.4) {
      const buddies = [...this.walkers.values()].filter(
        (other) => other.id !== walker.id && other.kind === 'roster' && this.canStroll(other) && other.root.visible && this.crowdAt(other.root.position.x, other.root.position.z, other.id) < 3,
      )
      if (buddies.length > 0) {
        const buddy = buddies[Math.floor(walker.random() * buddies.length)]!
        const angle = walker.random() * Math.PI * 2
        const dist = 0.55 + walker.random() * 0.45
        walker.target.set(buddy.root.position.x + Math.cos(angle) * dist, 0, buddy.root.position.z + Math.sin(angle) * dist)
        return true
      }
    }
    if (personality === 'loner' && roll < 0.7) {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const edges = edgeSpots(this.obstacleList)
        const spot = edges[Math.floor(walker.random() * edges.length)]!
        const x = spot.x + (walker.random() - 0.5) * 0.8
        const z = spot.z + (walker.random() - 0.5) * 0.8
        const crowded = [...this.walkers.values()].some(
          (other) => other.id !== walker.id && other.root.visible && Math.hypot(other.root.position.x - x, other.root.position.z - z) < 1.7,
        )
        if (!crowded) {
          walker.target.set(x, 0, z)
          return true
        }
      }
    }
    if (personality === 'ambitious' && roll < 0.55) {
      if (this.trainingOpen && walker.random() < 0.55) {
        const pad = trainingPad()
        walker.target.set(pad.x + (walker.random() - 0.5) * 1.2, 0, pad.z + (walker.random() - 0.5) * 1.2)
      } else {
        walker.target.set(GATE.x + (walker.random() - 0.5) * 1.6, 0, GATE.z - 1.2 - walker.random() * 1.4)
      }
      return true
    }
    if (personality === 'gentle' && roll < 0.55) {
      const soft = [...this.walkers.values()].filter(
        (other) =>
          other.id !== walker.id &&
          other.root.visible &&
          this.canStroll(other) &&
          (other.kind === 'retiree' || this.childIds.has(other.id)) &&
          // Not into a crowd (2026-12-18).
          this.crowdAt(other.root.position.x, other.root.position.z, other.id) < 3,
      )
      if (soft.length > 0) {
        const buddy = soft[Math.floor(walker.random() * soft.length)]!
        const angle = walker.random() * Math.PI * 2
        walker.target.set(buddy.root.position.x + Math.cos(angle) * 0.7, 0, buddy.root.position.z + Math.sin(angle) * 0.7)
        return true
      }
    }
    if (personality === 'timid' && roll < 0.65) {
      const lots = Object.values(LOTS).filter((lot) => lot !== LOTS.fountain)
      const lot = lots[Math.floor(walker.random() * lots.length)]!
      const front = lotFront(lot, (walker.random() - 0.5) * lot.w * 0.4, 0.5 + walker.random() * 0.35)
      walker.target.set(front.x, 0, front.z)
      return true
    }
    if (personality === 'hotheaded' && roll < 0.2) {
      walker.target.set(
        PARK.x + PLAZA.min + walker.random() * (PLAZA.max - PLAZA.min),
        0,
        PARK.z + PLAZA.min + walker.random() * (PLAZA.max - PLAZA.min),
      )
      return true
    }
    return false
  }

  private applyMoralePose(walker: Walker) {
    if (walker.morale > 30) {
      return
    }
    walker.rig.torso.rotation.x = Math.max(walker.rig.torso.rotation.x, 0.28)
    walker.rig.head.rotation.x = Math.max(walker.rig.head.rotation.x, 0.18)
    walker.rig.armL.rotation.x = Math.min(walker.rig.armL.rotation.x, -0.25)
    walker.rig.armR.rotation.x = Math.min(walker.rig.armR.rotation.x, -0.25)
  }

  // Heroes in training stand by the scarecrow and keep swinging.
  private syncDrills(drills: Set<string>, baths: Set<string>) {
    const pool = springSeats([...this.walkers.values()].filter((walker) => walker.kind === 'roster' && baths.has(walker.id) && !drills.has(walker.id)).length)
    // Busy elsewhere in a scene of its own: left alone until it is over.
    const held = new Set<Walker['state']>(['gone', 'leave', 'gather', 'pack', 'toast', 'toastWalk', 'promote'])
    let slot = 0
    // Seats already taken by heroes still soaking; a new bather takes the first free one.
    const taken = new Set<number>()
    for (const walker of this.walkers.values()) {
      if (walker.kind === 'roster' && walker.state === 'drill' && walker.soaking && baths.has(walker.id) && !drills.has(walker.id) && walker.seat != null) taken.add(walker.seat)
    }
    for (const walker of this.walkers.values()) {
      if (walker.kind !== 'roster') {
        continue
      }
      // Heroes soaking in the hot spring sit in its pool (Docs/spring.md).
      const soaking = baths.has(walker.id) && !drills.has(walker.id)
      const busy = drills.has(walker.id) || soaking
      if (busy && walker.state === 'drill' && Boolean(walker.soaking) === soaking) {
        if (!soaking) slot += 1
        continue
      }
      if (busy && !held.has(walker.state)) {
        walker.state = 'drill'
        walker.soaking = soaking
        walker.root.visible = true
        if (soaking) {
          let seat = 0
          while (taken.has(seat)) seat += 1
          taken.add(seat)
          walker.seat = seat
          const spot = pool.seats[seat] ?? pool.seats[0]!
          walker.target.set(spot.x, 0, spot.z)
          walker.root.position.copy(walker.target)
          walker.root.rotation.y = Math.atan2(pool.faceX - spot.x, pool.faceZ - spot.z)
          // A little smaller in the water so a full pool of ten still has gaps.
          walker.root.scale.setScalar(SOAK_SCALE)
        } else {
          const pad = trainingPad(slot)
          walker.target.set(pad.x, 0, pad.z)
          walker.root.position.copy(walker.target)
          walker.root.rotation.y = Math.atan2(pad.faceX - pad.x, pad.faceZ - pad.z)
          slot += 1
        }
      } else if (!busy && walker.state === 'drill') {
        walker.state = 'idle'
        walker.soaking = false
        walker.seat = undefined
        walker.root.scale.setScalar(1)
        walker.rig.group.position.y = 0
        walker.timer = 0.8
        walker.target.set(PARK.x + PLAZA.min + walker.random() * (PLAZA.max - PLAZA.min), 0, PARK.z + walker.random() * PLAZA.max)
        this.ensureWalkTarget(walker)
      }
    }
  }

  // Starts the walk out for heroes who just left, and the walk in for those
  // who just came back. Heroes already away when the page opens stay hidden.
  // A lone scout (Docs/depth.md 3d) slips out the south gate without packing.
  private syncAway(away: Set<string>) {
    const leaving: Walker[] = []
    const returning: Walker[] = []
    for (const walker of this.walkers.values()) {
      if (walker.kind === 'roster' && away.has(walker.id) && !walker.away) {
        leaving.push(walker)
      }
    }
    const sneak = leaving.length === 1
    let order = 0
    for (const walker of this.walkers.values()) {
      if (walker.kind !== 'roster') {
        continue
      }
      const isAway = away.has(walker.id)
      if (isAway && !walker.away) {
        walker.away = true
        this.setLoad(walker, false)
        walker.leanOn = null
        walker.slowTo = 0
        if (walker.fresh) {
          walker.state = 'gone'
          walker.root.visible = false
        } else if (sneak) {
          walker.state = 'leave'
          walker.speed = 2.4
          walker.target.set(GATE.x + (walker.random() - 0.5) * 0.6, 0, GATE.z + 0.6)
          walker.stuck = 0
          walker.stuckX = walker.root.position.x
          walker.stuckZ = walker.root.position.z
        } else {
          walker.state = 'gather'
          // A party hurries to the gate: the fight starts 20 seconds after setting out.
          walker.speed = Math.max(walker.speed, 1.8)
          walker.departLeft = 15
          walker.target.set(GATHER.x + ((order % 3) - 1) * 0.75, 0, GATHER.z + Math.floor(order / 3) * 0.75)
          this.ensureWalkTarget(walker)
          walker.stuck = 0
          walker.stuckX = walker.root.position.x
          walker.stuckZ = walker.root.position.z
          order += 1
        }
      } else if (!isAway && walker.away) {
        walker.away = false
        returning.push(walker)
      }
      walker.fresh = false
    }
    this.walkHome(returning)
  }

  // The party comes back in through the south gate together: the sound carry
  // the loot, and each wounded hero leans on one of them.
  private walkHome(returning: Walker[]) {
    const wounded = (walker: Walker) => (this.paces.get(walker.id) ?? 1) < PACE.fatigued
    const sound = returning.filter((walker) => !wounded(walker))
    returning.forEach((walker, order) => {
      const dx = ((order % 3) - 1) * 0.75
      const dz = Math.floor(order / 3) * 0.75
      walker.speed = 0.9 + walker.random() * 0.3
      walker.root.visible = true
      walker.root.position.set(GATE.x + dx, 0, GATE.z + dz)
      walker.root.rotation.y = Math.PI
      walker.state = 'arrive'
      walker.target.set(GATHER.x + dx, 0, GATHER.z + 1.2 + dz)
      walker.leanOn = null
      walker.slowTo = 0
      if (!wounded(walker)) {
        this.setLoad(walker, true)
      }
    })
    returning.filter(wounded).forEach((walker, index) => {
      const friend = sound[index % Math.max(1, sound.length)]
      if (friend) {
        walker.leanOn = friend
        friend.slowTo = Math.min(friend.slowTo || 1, this.paces.get(walker.id) ?? 1)
        walker.root.position.set(friend.root.position.x + 0.45, 0, friend.root.position.z)
      }
    })
  }

  private setLoad(walker: Walker, on: boolean) {
    if (on && !walker.load) {
      const load = new Builder()
        .box(0.34, 0.38, 0.22, '#9c7448', 0, 0, 0)
        .box(0.36, 0.06, 0.24, '#5d4433', 0, 0.12, 0)
        .box(0.1, 0.08, 0.1, '#ffd84d', 0.06, 0.23, 0, { glow: true })
        .build({ castShadow: false })
      load.position.set(0, walker.rig.height * 0.55, -0.22)
      walker.root.add(load)
      walker.load = load
    } else if (!on && walker.load) {
      walker.root.remove(walker.load)
      disposeTree(walker.load)
      walker.load = null
    }
  }

  private placeIn(walker: Walker, area: Area) {
    const clear = pickClearInArea(area, this.obstacleList, walker.random)
    walker.root.position.set(clear.x, 0, clear.z)
    pushOffObstacles(walker.root.position, this.obstacleList)
    walker.state = 'idle'
  }

  private setMarker(walker: Walker, on: boolean) {
    if (on && !walker.marker) {
      const marker = new Builder().box(0.14, 0.14, 0.14, '#ffd84d', 0, 0, 0, { glow: true, rx: Math.PI / 4, rz: Math.PI / 4 }).build({ castShadow: false })
      marker.position.y = walker.rig.height + 0.2
      walker.root.add(marker)
      walker.marker = marker
    } else if (!on && walker.marker) {
      walker.root.remove(walker.marker)
      disposeTree(walker.marker)
      walker.marker = null
    }
  }

  private select(id: string | null, roster: Hero[]) {
    const walker = id ? this.walkers.get(id) : undefined
    const hero = roster.find((entry) => entry.id === id)
    const name = hero?.name ?? ''
    if (this.selectedId === id && (!this.selectedLabel || this.selectedLabel.userData.name === name)) {
      if (walker && this.selectedLabel) {
        this.selectedLabel.position.y = walker.rig.height + (walker.marker ? 0.55 : 0.3)
      }
      return
    }
    this.selectedId = id
    this.ring.removeFromParent()
    if (this.selectedLabel) {
      this.selectedLabel.removeFromParent()
      disposeTree(this.selectedLabel)
      this.selectedLabel = null
    }
    if (!walker || !hero || walker.kind !== 'roster') {
      return
    }
    walker.root.add(this.ring)
    const label = makeLabel(name, 0.4)
    label.userData.name = name
    label.position.y = walker.rig.height + (walker.marker ? 0.55 : 0.3)
    walker.root.add(label)
    this.selectedLabel = label
  }

  private resize() {
    const width = this.canvas.clientWidth
    const height = this.canvas.clientHeight
    if (width === 0 || height === 0) {
      return
    }
    this.renderer.setSize(width, height, false)
    const aspect = width / height
    // Portrait uses the full frustum so the north-east rim (hall of fame, market) stays on screen.
    // A very wide strip (the small window, Docs/layout.md 5A) shows a closer slice
    // instead of the whole town shrunk to its height.
    const size = aspect < 1 ? FRUSTUM / aspect : aspect > WIDE_ASPECT ? (FRUSTUM * WIDE_ASPECT) / aspect : FRUSTUM
    this.camera.left = (-size * aspect) / 2
    this.camera.right = (size * aspect) / 2
    this.camera.top = size / 2
    this.camera.bottom = -size / 2
    this.camera.updateProjectionMatrix()
  }

  private followsSomeone(walker: Walker): boolean {
    if ([...this.spouseOf.values()].includes(walker.id)) {
      return true
    }
    return this.parentOf.has(walker.id)
  }

  private canStroll(walker: Walker | undefined): walker is Walker {
    return walker != null && (walker.state === 'idle' || walker.state === 'walk')
  }

  // The lower id of a couple picks the path. The other, and young children, keep a side slot.
  private steerFamilies() {
    for (const [leaderId, followerId] of this.spouseOf) {
      const leader = this.walkers.get(leaderId)
      const follower = this.walkers.get(followerId)
      if (!this.canStroll(leader) || !this.canStroll(follower) || follower.solo > 0) {
        continue
      }
      this.parkBeside(follower, leader, 0.62)
    }
    // Each child of the same parent gets a slot of their own: all of them on
    // one spot walked the same line and shoved each other (2026-12-10).
    const taken = new Map<string, number>()
    for (const [childId, parentId] of this.parentOf) {
      const child = this.walkers.get(childId)
      const parent = this.walkers.get(parentId)
      if (!this.canStroll(child) || !this.canStroll(parent) || child.solo > 0) {
        continue
      }
      const slot = taken.get(parentId) ?? 0
      taken.set(parentId, slot + 1)
      const [side, back] = CHILD_SLOTS[slot % CHILD_SLOTS.length]!
      this.parkBeside(child, parent, side, back)
    }
  }

  // Whether a spot would hide the couple: near them, or between them and the camera.
  private hidesWedding(x: number, z: number): boolean {
    const wedding = this.wedding
    if (!wedding) return false
    const dx = x - wedding.x
    const dz = z - wedding.z
    if (Math.hypot(dx, dz) < WEDDING_CLEAR) return true
    // The camera looks from +x +z.
    const toward = (dx * CAMERA_OFFSET.x + dz * CAMERA_OFFSET.z) / Math.hypot(CAMERA_OFFSET.x, CAMERA_OFFSET.z)
    const across = Math.abs(dx * CAMERA_OFFSET.z - dz * CAMERA_OFFSET.x) / Math.hypot(CAMERA_OFFSET.x, CAMERA_OFFSET.z)
    return toward > 0 && toward < WEDDING_LANE_LENGTH && across < WEDDING_LANE
  }

  // Everyone else steps aside to the nearest clear spot for the vows.
  private clearWedding(time: number) {
    const wedding = this.wedding
    if (!wedding) return
    if (time > wedding.until) {
      this.wedding = null
      return
    }
    for (const walker of this.walkers.values()) {
      if (wedding.ids.includes(walker.id) || !walker.root.visible || !this.canStroll(walker)) continue
      const here = walker.root.position
      if (!this.hidesWedding(here.x, here.z) && !this.hidesWedding(walker.target.x, walker.target.z)) continue
      let best: { x: number; z: number } | null = null
      let bestDistance = Infinity
      for (let step = 0; step < 24; step += 1) {
        const angle = (step / 24) * Math.PI * 2
        for (const radius of [WEDDING_CLEAR + 0.5, WEDDING_CLEAR + 1.2]) {
          const x = wedding.x + Math.cos(angle) * radius
          const z = wedding.z + Math.sin(angle) * radius
          if (this.hidesWedding(x, z)) continue
          // Not into the fountain or a building.
          const spot = new THREE.Vector3(x, 0, z)
          pushOffObstacles(spot, this.obstacleList)
          if (Math.hypot(spot.x - x, spot.z - z) > 0.01) continue
          const distance = Math.hypot(x - here.x, z - here.z)
          if (distance < bestDistance) {
            best = { x, z }
            bestDistance = distance
          }
        }
      }
      if (!best) continue
      walker.target.set(best.x, 0, best.z)
      walker.route = []
      walker.routeAt = ''
      walker.state = 'walk'
    }
  }

  private parkBeside(follower: Walker, leader: Walker, side: number, back = 0) {
    const yaw = leader.root.rotation.y
    // `side` is to the leader's right, `back` behind them.
    follower.target.set(
      leader.root.position.x + Math.cos(yaw) * side - Math.sin(yaw) * back,
      0,
      leader.root.position.z - Math.sin(yaw) * side - Math.cos(yaw) * back,
    )
    const distance = Math.hypot(follower.target.x - follower.root.position.x, follower.target.z - follower.root.position.z)
    // Some slack both ways, so a follower at the slot does not flip between
    // standing and walking every frame and shake (2026-12-10).
    if (follower.state === 'idle' ? distance > FOLLOW_START : distance > FOLLOW_STOP) {
      follower.state = 'walk'
    } else if (follower.state === 'walk') {
      follower.state = 'idle'
      follower.timer = 0.45
    }
  }

  // People on the square keep a little room between them: two walkers on the
  // same line drifted into one another (2026-12-10). Only those strolling or
  // standing about; a hero leaning on a friend stays close.
  private spaceWalkers() {
    const free = [...this.walkers.values()].filter((walker) => walker.root.visible && this.canStroll(walker) && !walker.leanOn)
    for (let i = 0; i < free.length; i += 1) {
      for (let j = i + 1; j < free.length; j += 1) {
        const a = free[i]!.root.position
        const b = free[j]!.root.position
        let dx = b.x - a.x
        let dz = b.z - a.z
        let gap = Math.hypot(dx, dz)
        if (gap >= PERSONAL_SPACE) continue
        if (gap < 1e-4) {
          // Exactly on top of each other: part them sideways by id order.
          dx = 1
          dz = 0
          gap = 1
        }
        const push = ((PERSONAL_SPACE - Math.min(gap, PERSONAL_SPACE)) / 2) * 0.35
        a.x -= (dx / gap) * push
        a.z -= (dz / gap) * push
        b.x += (dx / gap) * push
        b.z += (dz / gap) * push
      }
    }
    for (const walker of free) pushOffObstacles(walker.root.position, this.obstacleList)
  }

  private readonly tick = (now: number) => {
    this.frame = this.host.requestAnimationFrame(this.tick)
    if (!this.pace.due(now, this.placement != null || this.glide != null)) {
      return
    }
    const delta = Math.min(this.clock.getDelta(), 0.05)
    if (!this.active || this.canvas.ownerDocument.hidden) {
      return
    }
    const time = this.clock.elapsedTime
    this.steerFamilies()
    this.clearWedding(time)
    this.stepCeremony(delta)
    for (const walker of this.walkers.values()) {
      this.step(walker, delta, time)
    }
    this.spaceWalkers()
    this.stepMerchant(delta, time)
    this.stepMoods(delta, time)
    this.stepSpeeches(delta)
    this.bobFountain(time)
    this.bobMarks(time)
    this.bobSmoke(time)
    this.bobCrystals(time)
    this.bobToastCups(time)
    this.bobShrine(time)
    this.bobLighthouse(time)
    this.endToastIfDone()
    this.stepPromoteFx(delta, time)
    this.stepInvasion(delta, time)
    this.stepBursts(delta)
    this.stepGlide(delta)
    this.controls.update()
    this.clampPan()
    this.renderer.render(this.scene, this.camera)
  }

  private step(walker: Walker, delta: number, time: number) {
    if (walker.marker) {
      walker.marker.rotation.y = time * 2
      walker.marker.position.y = walker.rig.height + 0.2 + Math.sin(time * 3 + walker.phase) * 0.04
    }
    const pace = walker.kind === 'roster' ? (this.paces.get(walker.id) ?? 1) : walker.kind === 'retiree' ? 0.55 : 0.8
    if (walker.solo > 0) {
      walker.solo = Math.max(0, walker.solo - delta)
    }
    if (walker.state === 'gone') {
      return
    }
    // Whoever has not reached the gate in time slips out of sight, so the
    // village never shows a party at home while its fight has begun.
    if (walker.departLeft != null && (walker.state === 'gather' || walker.state === 'pack' || walker.state === 'leave')) {
      walker.departLeft -= delta
      if (walker.departLeft <= 0) {
        walker.departLeft = undefined
        walker.state = 'gone'
        walker.root.visible = false
        return
      }
    }
    if (walker.state === 'ceremony') {
      this.stepCeremonyWalker(walker, delta, time)
      return
    }
    if (walker.state === 'vow') {
      idlePose(walker.rig, time, walker.phase)
      this.applyMoralePose(walker)
      walker.timer -= delta
      if (walker.timer <= 0) {
        walker.state = 'idle'
        walker.timer = 1.2
      }
      return
    }
    if (walker.state === 'promote') {
      walker.timer -= delta
      if (walker.timer <= 0) {
        walker.state = 'idle'
        walker.timer = 1.2
        return
      }
      const position = walker.root.position
      const dx = walker.target.x - position.x
      const dz = walker.target.z - position.z
      const distance = Math.hypot(dx, dz)
      if (distance >= 0.08) {
        const stepLength = Math.min(distance, walker.speed * pace * 1.55 * delta)
        position.x += (dx / distance) * stepLength
        position.z += (dz / distance) * stepLength
        pushOffObstacles(position, this.obstacleList)
        walker.root.rotation.y = turnToward(walker.root.rotation.y, Math.atan2(dx, dz), delta * 8)
        walkPose(walker.rig, time, walker.phase, 1.2)
        return
      }
      const hall = LOTS.hall
      walker.root.rotation.y = turnToward(
        walker.root.rotation.y,
        Math.atan2(hall.x - position.x, hall.z - position.z),
        delta * 6,
      )
      idlePose(walker.rig, time, walker.phase)
      const raise = -1.4 + Math.sin(time * 6 + walker.phase) * 0.2
      walker.rig.armR.rotation.set(raise, 0.1, 0.3)
      walker.rig.armL.rotation.set(raise * 0.75, -0.1, -0.25)
      walker.rig.group.position.y = Math.abs(Math.sin(time * 5 + walker.phase)) * 0.04
      return
    }
    if (walker.state === 'toast') {
      walker.root.rotation.y = Math.atan2(
        this.toastCenter.x - walker.root.position.x,
        this.toastCenter.z - walker.root.position.z,
      )
      idlePose(walker.rig, time, walker.phase)
      const raise = -1.55 + Math.sin(time * 7 + walker.phase) * 0.25
      walker.rig.armR.rotation.set(raise, 0.15, 0.35)
      walker.rig.armL.rotation.set(raise * 0.7, -0.1, -0.25)
      walker.rig.group.position.y = Math.abs(Math.sin(time * 5 + walker.phase)) * 0.03
      walker.timer -= delta
      if (walker.timer <= 0) {
        walker.state = 'idle'
        walker.timer = 1 + walker.random() * 0.8
        this.endToastIfDone()
      }
      return
    }
    // Out of the pool by any road: back to full size.
    if (!(walker.state === 'drill' && walker.soaking) && walker.root.scale.x !== 1) walker.root.scale.setScalar(1)
    if (walker.state === 'drill' && walker.soaking) {
      // Sitting low in the warm water, bobbing a little.
      idlePose(walker.rig, time, walker.phase)
      walker.rig.group.position.y = -0.32 + Math.sin(time * 1.6 + walker.phase) * 0.02
      return
    }
    if (walker.state === 'drill') {
      const pad = trainingPad()
      walker.root.rotation.y = Math.atan2(pad.faceX - walker.root.position.x, pad.faceZ - walker.root.position.z)
      walkPose(walker.rig, time * 2.4, walker.phase, 1.6)
      walker.rig.group.position.y = Math.abs(Math.sin(time * 10 + walker.phase)) * 0.04
      return
    }
    if (walker.state === 'pack') {
      // A little hop while packing supplies, then off to the gate.
      idlePose(walker.rig, time, walker.phase)
      walker.rig.group.position.y = Math.abs(Math.sin(time * 9 + walker.phase)) * 0.07
      walker.timer -= delta
      if (walker.timer <= 0) {
        walker.state = 'leave'
        walker.target.set(GATE.x + (walker.random() - 0.5) * 0.8, 0, GATE.z + 0.6)
      }
      return
    }
    if (walker.state === 'idle') {
      idlePose(walker.rig, time, walker.phase)
      this.applyMoralePose(walker)
      walker.timer -= delta
      if (walker.timer <= 0) {
        if (this.parentOf.has(walker.id) && walker.solo <= 0 && walker.random() < 0.28) {
          walker.solo = 3 + walker.random() * 2
        }
        // A married couple walks together now and then, not all day: glued
        // side by side, every couple read as a pair stuck together (2026-12-10).
        if (!this.parentOf.has(walker.id) && this.followsSomeone(walker) && walker.solo <= 0 && walker.random() < SPOUSE_SOLO_CHANCE) {
          walker.solo = 10 + walker.random() * 12
        }
        if (this.followsSomeone(walker) && walker.solo <= 0) {
          walker.timer = 0.6
          return
        }
        this.pickStrollTarget(walker)
        walker.state = 'walk'
        walker.fidget = walker.personality === 'hotheaded' ? 0.8 + walker.random() * 0.6 : 99
      }
      return
    }
    const friend = walker.leanOn
    if (friend) {
      if (walker.state === 'arrive' && friend.state === 'arrive') {
        // At the friend's side, an arm over their shoulder.
        const yaw = friend.root.rotation.y
        walker.target.set(friend.root.position.x + Math.cos(yaw) * 0.42, 0, friend.root.position.z - Math.sin(yaw) * 0.42)
      } else {
        walker.leanOn = null
      }
    }
    const position = walker.root.position
    if (walker.route.length) {
      if (`${walker.target.x},${walker.target.z}` !== walker.routeAt) {
        // Sent somewhere else meanwhile: forget the road.
        walker.route = []
      } else if (Math.hypot(walker.target.x - position.x, walker.target.z - position.z) < 0.3) {
        const [nx, nz] = walker.route.shift()!
        walker.target.set(nx, 0, nz)
        walker.routeAt = walker.route.length ? `${nx},${nz}` : ''
      }
    }
    const dx = walker.target.x - position.x
    const dz = walker.target.z - position.z
    const distance = Math.hypot(dx, dz)
    if (distance < 0.05) {
      if (walker.state === 'gather') {
        walker.state = 'pack'
        walker.timer = 1.2 + walker.random() * 0.6
      } else if (walker.state === 'leave') {
        walker.state = 'gone'
        walker.root.visible = false
      } else if (walker.state === 'toastWalk') {
        walker.state = 'toast'
        walker.timer = 3.4 + walker.random() * 0.8
        walker.root.rotation.y = Math.atan2(
          this.toastCenter.x - walker.root.position.x,
          this.toastCenter.z - walker.root.position.z,
        )
      } else if (walker.leanOn) {
        // Waiting on the friend who is helping them along.
        idlePose(walker.rig, time, walker.phase)
      } else {
        if (walker.state === 'arrive') {
          this.setLoad(walker, false)
          walker.slowTo = 0
        }
        walker.state = 'idle'
        walker.timer = idleSeconds(walker.personality, walker.random)
      }
      return
    }
    if (walker.state === 'walk' && walker.personality === 'hotheaded' && walker.kind === 'roster') {
      walker.fidget -= delta
      if (walker.fidget <= 0) {
        walker.fidget = 0.9 + walker.random() * 0.8
        if (walker.random() < 0.4) {
          // A restless turn near where they are, not a fresh pick: a fresh
          // pick every second kept hotheads round the square (2026-12-18).
          const angle = walker.random() * Math.PI * 2
          const step = 1 + walker.random() * 1.5
          walker.target.set(walker.root.position.x + Math.cos(angle) * step, 0, walker.root.position.z + Math.sin(angle) * step)
          this.ensureWalkTarget(walker)
        }
      }
    }
    const trait = walker.kind === 'roster' ? strollPace(walker.personality, walker.morale) : 1
    const hurry =
      walker.state === 'gather' || walker.state === 'leave' || walker.state === 'toastWalk'
        ? 1.4
        // A child dashing off runs; a spouse strolling alone just walks.
        : walker.solo > 0 && this.parentOf.has(walker.id)
          ? 1.65
          : 1
    const carrying = walker.state === 'arrive' && walker.slowTo > 0 ? walker.slowTo / pace : 1
    const lean = walker.leanOn ? 1.6 : 1
    // A spouse or child falling behind hurries up to the side slot instead of
    // treading in the leader's footsteps (2026-12-10).
    const follow = walker.state === 'walk' && walker.solo <= 0 && this.followsSomeone(walker) ? Math.min(1.9, Math.max(1, distance / 0.45)) : 1
    const stepLength = Math.min(distance, walker.speed * pace * trait * hurry * carrying * lean * follow * delta)
    position.x += (dx / distance) * stepLength
    position.z += (dz / distance) * stepLength
    // Slide around circular obstacles (fountain, lamps, trees) instead of jamming.
    const hit = pushOffObstacles(position, this.obstacleList)
    if (hit?.kind === 'circle') {
      const ox = position.x - hit.x
      const oz = position.z - hit.z
      const side = ox * dz - oz * dx >= 0 ? 1 : -1
      const radius = Math.max(hit.r, 0.2)
      position.x += (-oz / radius) * side * stepLength * 0.5
      position.z += (ox / radius) * side * stepLength * 0.5
      pushOffObstacles(position, this.obstacleList)
    }
    const progressed = Math.hypot(position.x - walker.stuckX, position.z - walker.stuckZ)
    if (progressed > STUCK_PROGRESS) {
      walker.stuck = 0
      walker.stuckX = position.x
      walker.stuckZ = position.z
    } else {
      walker.stuck += delta
      if (shouldUnstick(walker.stuck)) {
        this.unstickWalker(walker)
      }
    }
    walker.root.rotation.y = turnToward(walker.root.rotation.y, Math.atan2(dx, dz), delta * 8)
    walkPose(walker.rig, time, walker.phase, walker.speed * pace * trait)
    this.applyMoralePose(walker)
    if (walker.leanOn) {
      // Limping, leaning in toward the friend, the near arm up on their shoulder.
      walker.rig.group.rotation.z = 0.18 + Math.sin(time * 6 + walker.phase) * 0.05
      walker.rig.armL.rotation.set(-0.4, 0, 1.2)
      walker.rig.legR.rotation.x *= 0.3
    }
  }

  // After a short jam against any obstacle, skip ahead or pick a new stroll (and avoid that obstacle).
  private unstickWalker(walker: Walker) {
    walker.route = []
    const jam =
      hitsObstacle(walker.root.position.x, walker.root.position.z, this.obstacleList, 0.55) ??
      hitsObstacle(walker.target.x, walker.target.z, this.obstacleList, 0.55)
    if (jam) {
      walker.avoidId = jam.id
      walker.avoidLeft = 4
    }
    walker.stuck = 0
    walker.stuckX = walker.root.position.x
    walker.stuckZ = walker.root.position.z
    if (walker.state === 'gather') {
      walker.state = 'pack'
      walker.timer = 0.35
      return
    }
    if (walker.state === 'leave') {
      walker.state = 'gone'
      walker.root.visible = false
      return
    }
    if (walker.state === 'arrive' || walker.state === 'toastWalk' || walker.state === 'promote') {
      walker.root.position.set(walker.target.x, 0, walker.target.z)
      pushOffObstacles(walker.root.position, this.obstacleList)
      return
    }
    this.pickStrollTarget(walker)
    walker.state = 'walk'
  }

  private clampPan() {
    const target = this.controls.target
    // Screen-space panning drifts the target off the ground; slide it back
    // along the view line (the picture stays the same). Left alone, the camera
    // sinks with every drag against the south edge until the near plane cuts the land.
    if (target.y !== 0) {
      const back = new THREE.Vector3(1, 1, 1).multiplyScalar(target.y)
      target.sub(back)
      this.camera.position.sub(back)
    }
    // Limits are kept from the starting land's edge (15) and move out with it;
    // the family district is part of the land now (Docs/layout.md L9).
    const limit = this.placement || this.glide ? PAN_LIMIT_PLACING : PAN_LIMIT
    const margin = 15 - limit
    const east = LAND.maxX - margin
    const x = Math.max(LAND.minX + margin, Math.min(east, target.x))
    const z = Math.max(LAND.minZ + margin, Math.min(LAND.maxZ - margin, target.z))
    if (x !== target.x || z !== target.z) {
      const shift = new THREE.Vector3(x - target.x, 0, z - target.z)
      target.add(shift)
      this.camera.position.add(shift)
    }
  }

  // The grid cell under a pointer, on the ground plane.
  private cellAt(event: PointerEvent): Cell | null {
    const bounds = this.canvas.getBoundingClientRect()
    const pointer = new THREE.Vector2(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1)
    this.raycaster.setFromCamera(pointer, this.camera)
    const hit = new THREE.Vector3()
    if (!this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) return null
    return [Math.floor(hit.x), Math.floor(hit.z)]
  }

  private endPlaceDrag() {
    this.placeDrag = null
    this.controls.enabled = true
  }

  private readonly handleDown = (event: PointerEvent) => {
    this.pace.stir()
    this.downAt = [event.clientX, event.clientY]
    const view = this.placement
    if (!view) return
    // A second finger pans and zooms the view instead.
    if (this.placeDrag) {
      this.endPlaceDrag()
      return
    }
    const cell = this.cellAt(event)
    if (!cell) return
    const ghost = view.ghost?.rect
    const onGhost = view.tool === 'move' && ghost != null && cell[0] >= ghost.x && cell[0] < ghost.x + ghost.w && cell[1] >= ghost.z && cell[1] < ghost.z + ghost.d
    if (view.tool === 'road' || view.tool === 'unroad' || onGhost) {
      // Hold the view still while the finger draws or drags the footprint.
      this.controls.enabled = false
      this.placeDrag = cell.join(',')
      this.onPlace?.({ phase: 'down', cell })
    }
  }

  private readonly handleMove = (event: PointerEvent) => {
    if (!this.placeDrag) return
    const cell = this.cellAt(event)
    if (!cell || cell.join(',') === this.placeDrag) return
    this.placeDrag = cell.join(',')
    this.onPlace?.({ phase: 'drag', cell })
  }

  private readonly handleUp = (event: PointerEvent) => {
    const start = this.downAt
    this.downAt = null
    if (this.placeDrag) {
      const cell = this.cellAt(event) ?? (this.placeDrag.split(',').map(Number) as Cell)
      this.endPlaceDrag()
      this.onPlace?.({ phase: 'up', cell })
      return
    }
    if (!start || Math.hypot(event.clientX - start[0], event.clientY - start[1]) > 6) {
      return
    }
    if (this.placement) {
      const cell = this.cellAt(event)
      if (cell) this.onPlace?.({ phase: 'tap', cell })
      return
    }
    // A building (or its lot) under the finger comes first: heroes gather round
    // the buildings and kept taking the tap (2027-01-01).
    if (this.pickLotAt(event)) return
    // Small, moving heroes are hard to hit exactly, so pick the hero whose
    // body is nearest the tap within a finger-sized radius.
    const bounds = this.canvas.getBoundingClientRect()
    const point = new THREE.Vector3()
    let best: Walker | null = null
    let bestDistance = PICK_RADIUS
    for (const walker of this.walkers.values()) {
      if (walker.kind !== 'roster' || !walker.root.visible || this.leavingIds.has(walker.id)) {
        continue
      }
      point.copy(walker.root.position).setY(walker.rig.height * 0.5).project(this.camera)
      const x = bounds.left + ((point.x + 1) / 2) * bounds.width
      const y = bounds.top + ((1 - point.y) / 2) * bounds.height
      const distance = Math.hypot(event.clientX - x, event.clientY - y)
      if (distance < bestDistance) {
        best = walker
        bestDistance = distance
      }
    }
    if (best) this.onPick(best.id)
  }

  // Opens the building under the pointer; false when there is none.
  private pickLotAt(event: PointerEvent): boolean {
    const bounds = this.canvas.getBoundingClientRect()
    const pointer = new THREE.Vector2(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
    )
    this.raycaster.setFromCamera(pointer, this.camera)
    const groups = [...this.lots.entries()]
    const hit = this.raycaster.intersectObjects(
      [...groups.map(([, view]) => view.group), ...(this.district ? [this.district] : [])],
      true,
    )[0]
    if (!hit) {
      return false
    }
    if (this.district && hit.object.parent === this.district) {
      this.onPickLot?.('houses')
      return true
    }
    for (const [id, view] of groups) {
      let object: THREE.Object3D | null = hit.object
      while (object && object !== view.group) {
        object = object.parent
      }
      if (object) {
        if (id === 'fountain') {
          this.onWish?.()
        } else {
          this.onPickLot?.(id)
        }
        return true
      }
    }
    return false
  }
}

function isGenes(value: unknown): value is Genes {
  if (!value || typeof value !== 'object') {
    return false
  }
  const record = value as Record<string, unknown>
  return typeof record.skin === 'string' && typeof record.hair === 'string' && typeof record.eye === 'string'
}

// Desaturate character vertex colours into pale marble while keeping shared materials.
function marbleize(root: THREE.Object3D) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return
    }
    const colors = object.geometry.getAttribute('color')
    if (!colors) {
      return
    }
    for (let index = 0; index < colors.count; index += 1) {
      const lum = colors.getX(index) * 0.3 + colors.getY(index) * 0.5 + colors.getZ(index) * 0.2
      const tone = 0.58 + lum * 0.32
      colors.setXYZ(index, tone * 0.96, tone * 0.95, tone * 0.9)
    }
    colors.needsUpdate = true
  })
}

function freeOwnMaterials(root: THREE.Object3D) {
  root.traverse((object) => {
    const materials = object.userData.materials as THREE.Material[] | undefined
    materials?.forEach((material) => material.dispose())
  })
}

function turnToward(current: number, target: number, step: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI
  if (diff < -Math.PI) {
    diff += Math.PI * 2
  }
  return current + Math.max(-step, Math.min(step, diff))
}
