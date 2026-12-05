import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RotateCw, Trash2 } from 'lucide-react'
import type { BuildingId, GameAction, GameState } from '../../core/game'
import { freshState, reduce, townLevelOf } from '../../core/game'
import { isOpen } from '../../core/unlocks'
import { charmRest, festivalCharm, nearPairs, NEIGHBOUR_PAIRS, type NeighbourPair } from '../../core/charm'
import {
  buildingOnRoad,
  canLayRoad,
  decorCap,
  decorProblem,
  DECOR_KINDS,
  estateFootprint,
  estateOnRoad,
  estateRect,
  estateSpotProblem,
  expandStep,
  landRect,
  landStrip,
  LAND_SIDES,
  type LandSide,
  doorstepOf,
  footprintOf,
  layoutRules,
  LAYOUT_BUILDINGS,
  lodgeCap,
  lodgeFootprint,
  lodgeOnRoad,
  lodgeRect,
  lodgeSpotProblem,
  LODGE_KINDS,
  rectOf,
  roadless,
  splitPorch,
  spotProblem,
  thingAt,
  type Cell,
  type DecorKind,
  type LodgeKind,
  type Placement,
  type Rect,
  type Rot,
  type SpotProblem,
} from '../../core/layout'
import type { PlacementInput, PlacementView } from '../voxel/placement'

// The placement screen (Docs/layout.md 3.7, stage L3): move and turn
// buildings, build and move lodges, draw and take up roads. The screen holds
// what is picked and where; the scene draws it and reports the finger.

type Tab = 'buildings' | 'lodges' | 'decor' | 'roads' | 'land'
type Picked =
  | { kind: 'building'; id: BuildingId }
  | { kind: 'lodge'; id: string }
  | { kind: 'new'; lodge: LodgeKind }
  | { kind: 'decor'; id: string }
  | { kind: 'newDecor'; decor: DecorKind }
  | { kind: 'estate'; id: string }

const isDecor = (picked: Picked) => picked.kind === 'decor' || picked.kind === 'newDecor'
type Draft = { picked: Picked; spot: Placement }

const PARK: BuildingId = 'fountain'

function sizeOf(save: GameState, picked: Picked, rot: Rot): { w: number; d: number } {
  if (isDecor(picked)) return { w: 1, d: 1 }
  if (picked.kind === 'building') return footprintOf(picked.id, rot)
  if (picked.kind === 'estate') return estateFootprint(rot)
  if (picked.kind === 'new') return lodgeFootprint(picked.lodge, rot)
  const lodge = save.layout.lodges.find((entry) => entry.id === picked.id)
  return lodgeFootprint(lodge?.kind ?? 'cottage', rot)
}

function rectFor(save: GameState, draft: Draft): Rect {
  const { picked, spot } = draft
  if (picked.kind === 'building') return rectOf(picked.id, spot)
  if (picked.kind === 'estate') return estateRect(spot)
  if (isDecor(picked)) return { x: spot.x, z: spot.z, w: 1, d: 1 }
  const kind = picked.kind === 'new' ? picked.lodge : (save.layout.lodges.find((entry) => entry.id === picked.id)?.kind ?? 'cottage')
  return lodgeRect({ kind, ...spot })
}

function actionFor(save: GameState, draft: Draft, now: number): GameAction {
  const { picked, spot } = draft
  if (picked.kind === 'building') return { type: 'moveBuilding', id: picked.id, ...spot }
  if (picked.kind === 'lodge') return { type: 'moveLodge', lodgeId: picked.id, ...spot }
  if (picked.kind === 'estate') return { type: 'moveEstate', houseId: picked.id, ...spot }
  if (picked.kind === 'decor') return { type: 'moveDecor', decorId: picked.id, x: spot.x, z: spot.z }
  if (picked.kind === 'newDecor') return { type: 'placeDecor', kind: picked.decor, x: spot.x, z: spot.z }
  void save
  return { type: 'buildLodge', kind: picked.lodge, ...spot, now }
}

function problemOf(save: GameState, draft: Draft): SpotProblem | null {
  const { picked, spot } = draft
  if (picked.kind === 'building') return spotProblem(save.layout, picked.id, spot)
  if (picked.kind === 'estate') return estateSpotProblem(save.layout, spot, picked.id)
  if (picked.kind === 'new') return lodgeSpotProblem(save.layout, picked.lodge, spot)
  if (picked.kind === 'decor') return decorProblem(save.layout, spot.x, spot.z, picked.id)
  if (picked.kind === 'newDecor') return decorProblem(save.layout, spot.x, spot.z)
  const lodge = save.layout.lodges.find((entry) => entry.id === picked.id)
  return lodge ? lodgeSpotProblem(save.layout, lodge.kind, spot, lodge.id) : 'taken'
}

// A free spot near the main house where a new lodge's doorstep meets a road
// (or, failing that, any free spot near it).
function lodgeStart(save: GameState, kind: LodgeKind): Placement | null {
  const house = rectOf('house', save.layout.buildings.house)
  const cx = house.x + house.w / 2
  const cz = house.z + house.d / 2
  const land = landRect(save.layout.land)
  const spots: Placement[] = []
  for (let x = land.minX; x < land.maxX; x += 1) for (let z = land.minZ; z < land.maxZ; z += 1) spots.push({ x, z, rot: 0 })
  spots.sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz))
  let free: Placement | null = null
  for (const spot of spots) {
    if (lodgeSpotProblem(save.layout, kind, spot) != null) continue
    if (lodgeOnRoad(save.layout, { kind, ...spot })) return spot
    free ??= spot
  }
  return free
}

// The free cell for decor nearest a point (the main house by default).
function decorStart(save: GameState, near?: Cell): Placement | null {
  const house = rectOf('house', save.layout.buildings.house)
  const [cx, cz] = near ?? [house.x + house.w / 2, house.z + house.d / 2]
  const land = landRect(save.layout.land)
  let best: Placement | null = null
  let far = Infinity
  for (let x = land.minX; x < land.maxX; x += 1) {
    for (let z = land.minZ; z < land.maxZ; z += 1) {
      const d = Math.hypot(x + 0.5 - cx, z + 0.5 - cz)
      if (d < far && decorProblem(save.layout, x, z) == null) {
        far = d
        best = { x, z, rot: 0 }
      }
    }
  }
  return best
}

// What the layout does for the town now: the charm bonuses and the
// neighbour pairs near enough (Docs/layout.md L5).
export type Effects = { rest: number; festival: number; pairs: NeighbourPair[] }

export function effectsOf(save: GameState): Effects {
  return { rest: charmRest(save), festival: festivalCharm(save), pairs: nearPairs(save.layout) }
}

// The cells a finger crossed from one cell to the next, one step at a time.
function between(from: Cell, to: Cell): Cell[] {
  const cells: Cell[] = []
  let [x, z] = from
  while (x !== to[0] || z !== to[1]) {
    if (x !== to[0]) x += Math.sign(to[0] - x)
    else z += Math.sign(to[1] - z)
    cells.push([x, z])
  }
  return cells
}

export type Placing = ReturnType<typeof usePlacement>

// What is going up: a building, or a lodge by its kind.
export function constructionName(save: GameState, t: (key: string) => string): string {
  const work = save.construction
  if (!work) return ''
  const lodge = work.lodge ? save.layout.lodges.find((entry) => entry.id === work.lodge) : null
  return lodge ? t(`place.kinds.${lodge.kind}`) : t(`building.${work.id}`)
}

// Stands in before a save is loaded, so the hook can run on every render.
let idleSave: GameState | null = null

export function usePlacement(loaded: GameState | null, apply: (action: GameAction) => void, now: () => number) {
  const save = loaded ?? (idleSave ??= freshState(1, 0))
  const [active, setActive] = useState(false)
  const [tab, setTab] = useState<Tab>('buildings')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [roadTool, setRoadTool] = useState<'road' | 'unroad'>('road')
  const [stroke, setStroke] = useState<Cell[]>([])
  const [hint, setHint] = useState<string | null>(null)
  const [side, setSide] = useState<LandSide | null>(null)
  const grab = useRef<[number, number] | null>(null)
  const last = useRef<Cell | null>(null)

  const pick = useCallback(
    (picked: Picked | null) => {
      setHint(null)
      if (!picked) return setDraft(null)
      if (picked.kind === 'building') {
        return setDraft({ picked, spot: { ...save.layout.buildings[picked.id] } })
      }
      if (picked.kind === 'lodge') {
        const lodge = save.layout.lodges.find((entry) => entry.id === picked.id)
        return setDraft(lodge ? { picked, spot: { x: lodge.x, z: lodge.z, rot: lodge.rot } } : null)
      }
      if (picked.kind === 'estate') {
        const estate = save.layout.estates.find((entry) => entry.houseId === picked.id)
        return setDraft(estate ? { picked, spot: { x: estate.x, z: estate.z, rot: estate.rot } } : null)
      }
      if (picked.kind === 'decor') {
        const item = save.layout.decor.find((entry) => entry.id === picked.id)
        return setDraft(item ? { picked, spot: { x: item.x, z: item.z, rot: 0 } } : null)
      }
      if (picked.kind === 'newDecor') {
        const spot = decorStart(save)
        return setDraft(spot ? { picked, spot } : null)
      }
      const spot = lodgeStart(save, picked.lodge)
      setDraft(spot ? { picked, spot } : null)
    },
    [save],
  )

  const close = useCallback(() => {
    setActive(false)
    setDraft(null)
    setStroke([])
    setHint(null)
  }, [])

  const rotate = useCallback(() => {
    setDraft((current) => {
      // Decor and the square park have nothing to turn.
      if (!current || isDecor(current.picked) || (current.picked.kind === 'building' && current.picked.id === PARK)) return current
      const before = sizeOf(save, current.picked, current.spot.rot)
      const rot = ((current.spot.rot + 1) % 4) as Rot
      const after = sizeOf(save, current.picked, rot)
      // Turn about the middle of the footprint.
      const x = Math.round(current.spot.x + before.w / 2 - after.w / 2)
      const z = Math.round(current.spot.z + before.d / 2 - after.d / 2)
      return { ...current, spot: { x, z, rot } }
    })
  }, [save])

  const confirm = useCallback(() => {
    if (!draft) return
    const action = actionFor(save, draft, now())
    apply(action)
    // New decor stays in hand on the next free cell, to set down several.
    if (draft.picked.kind === 'newDecor') {
      const after = reduce(save, action)
      const next = after.notice == null ? decorStart(after, [draft.spot.x + 0.5, draft.spot.z + 0.5]) : null
      return setDraft(next ? { ...draft, spot: next } : null)
    }
    setDraft(null)
  }, [apply, draft, now, save])

  const remove = useCallback(() => {
    if (draft?.picked.kind !== 'decor') return
    apply({ type: 'removeDecor', decorId: draft.picked.id })
    setDraft(null)
  }, [apply, draft])

  // What the move would do, tried on the real rules without keeping it.
  const preview = useMemo(() => {
    if (!draft) return null
    const rect = rectFor(save, draft)
    const problem = problemOf(save, draft)
    const tried = reduce(save, actionFor(save, draft, now()))
    let road = true
    if (draft.picked.kind === 'building') road = buildingOnRoad(tried.layout, draft.picked.id)
    else if (draft.picked.kind === 'estate') road = estateOnRoad(tried.layout, draft.spot)
    else if (draft.picked.kind === 'lodge') {
      const id = draft.picked.id
      const lodge = tried.layout.lodges.find((entry) => entry.id === id)
      road = lodge ? lodgeOnRoad(tried.layout, lodge) : false
    } else if (draft.picked.kind === 'new') road = lodgeOnRoad(save.layout, { kind: draft.picked.lodge, ...draft.spot })
    // New things must pass every rule; a move only needs room.
    const refused = draft.picked.kind === 'new' || draft.picked.kind === 'newDecor' ? tried.notice : problem ? 'badSpot' : null
    // What changes for the town, shown before it is kept.
    const effects = refused == null ? { before: effectsOf(save), after: effectsOf(tried) } : null
    // Built buildings this would cut off from the gate (roads under it are taken up).
    const had = new Set(roadless(save))
    const cut = refused == null ? roadless(tried).filter((id) => !had.has(id)) : []
    return { rect, problem, road, refused, ok: refused == null, effects, cut }
  }, [draft, now, save])

  const view: PlacementView | null = useMemo(() => {
    if (!active || !loaded) return null
    const ghost =
      draft && preview
        ? isDecor(draft.picked) || (draft.picked.kind === 'building' && draft.picked.id === PARK)
          ? { rect: preview.rect, body: preview.rect, step: [], ok: preview.ok }
          : { rect: preview.rect, body: splitPorch(preview.rect, draft.spot.rot).body, step: doorstepOf(preview.rect, draft.spot.rot), ok: preview.ok }
        : null
    const laid = new Set(save.layout.roads.map(([x, z]) => `${x},${z}`))
    const paint = stroke.filter(([x, z]) => (roadTool === 'road' ? !laid.has(`${x},${z}`) && canLayRoad(save.layout, x, z) : laid.has(`${x},${z}`)))
    return {
      tool: tab === 'roads' ? roadTool : draft ? 'move' : 'pick',
      ghost: tab === 'roads' || tab === 'land' ? null : ghost,
      paint: tab === 'roads' ? paint : [],
      zone: tab === 'land' && side && save.layout.land[side] < layoutRules.expand.perSide ? { rect: landStrip(save.layout.land, side), ok: reduce(save, { type: 'expandLand', side }).notice == null } : null,
      land: landRect(save.layout.land),
    }
  }, [active, draft, loaded, preview, roadTool, save, side, stroke, tab])

  const onInput = useCallback(
    ({ phase, cell }: PlacementInput) => {
      if (tab === 'land') return
      if (tab === 'roads') {
        if (phase === 'down') {
          last.current = cell
          setStroke([cell])
        } else if (phase === 'drag' && last.current) {
          const more = between(last.current, cell)
          last.current = cell
          setStroke((cells) => [...cells, ...more.filter(([x, z]) => !cells.some(([cx, cz]) => cx === x && cz === z))])
        } else if (phase === 'up') {
          last.current = null
          setStroke((cells) => {
            const laid = new Set(save.layout.roads.map(([x, z]) => `${x},${z}`))
            if (roadTool === 'road') {
              const fresh = cells.filter(([x, z]) => !laid.has(`${x},${z}`) && canLayRoad(save.layout, x, z))
              if (fresh.length) apply({ type: 'placeRoad', cells: fresh })
            } else {
              const gone = cells.filter(([x, z]) => laid.has(`${x},${z}`))
              if (gone.length) apply({ type: 'removeRoad', cells: gone })
            }
            return []
          })
        }
        return
      }
      if (phase === 'down' && draft) {
        grab.current = [cell[0] - draft.spot.x, cell[1] - draft.spot.z]
        return
      }
      if (phase === 'drag' && draft && grab.current) {
        const [gx, gz] = grab.current
        setDraft({ ...draft, spot: { ...draft.spot, x: cell[0] - gx, z: cell[1] - gz } })
        return
      }
      if (phase === 'up') {
        grab.current = null
        return
      }
      if (phase !== 'tap') return
      // A tap on another building or lodge picks it; elsewhere it moves what is picked.
      const thing = thingAt(save.layout, cell[0], cell[1])
      const same = draft && thing && draft.picked.kind === thing.kind && 'id' in draft.picked && draft.picked.id === thing.id
      const wanted = tab === 'buildings' ? 'building' : tab === 'lodges' ? 'lodge' : 'decor'
      // Setting down new decor: a tap on a free cell moves it, never picks.
      const placingDecor = draft?.picked.kind === 'newDecor'
      if (thing && !same && thing.kind === wanted && !placingDecor) {
        pick(thing.kind === 'building' ? { kind: 'building', id: thing.id } : thing.kind === 'lodge' ? { kind: 'lodge', id: thing.id } : { kind: 'decor', id: thing.id })
        return
      }
      // Estates move from the buildings tab (Docs/layout.md L9).
      if (thing && !same && thing.kind === 'estate' && tab === 'buildings' && !placingDecor) {
        pick({ kind: 'estate', id: thing.id })
        return
      }
      if (thing && !draft && tab === 'buildings' && thing.kind === 'lodge') {
        setTab('lodges')
        pick({ kind: 'lodge', id: thing.id })
        return
      }
      if (!draft) return
      const size = sizeOf(save, draft.picked, draft.spot.rot)
      setDraft({ ...draft, spot: { ...draft.spot, x: cell[0] - Math.floor((size.w - 1) / 2), z: cell[1] - Math.floor((size.d - 1) / 2) } })
    },
    [apply, draft, pick, roadTool, save, tab],
  )

  // Desktop: R turns, Escape lets go (or leaves).
  useEffect(() => {
    if (!active) return
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return
      if (event.key === 'r' || event.key === 'R') rotate()
      if (event.key === 'Escape') {
        if (draft) setDraft(null)
        else close()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, close, draft, rotate])

  return {
    active,
    open: () => setActive(true),
    close,
    tab,
    setTab: (next: Tab) => {
      setTab(next)
      setDraft(null)
      setStroke([])
      setHint(null)
      setSide(null)
    },
    side,
    setSide,
    expand: () => {
      if (!side) return
      apply({ type: 'expandLand', side })
      setSide(null)
    },
    draft,
    preview,
    hint,
    pick,
    rotate,
    confirm,
    remove,
    roadTool,
    setRoadTool,
    stroke: view?.paint ?? [],
    view,
    onInput,
  }
}

export function PlacementPanel({ save, placing }: { save: GameState; placing: Placing }) {
  const { t } = useTranslation()
  const { tab, draft, preview } = placing
  const level = townLevelOf(save).level
  const cap = lodgeCap(level)
  const missing = roadless(save)
  const statusText = (): { text: string; tone: 'ok' | 'warn' | 'bad' } | null => {
    if (!draft || !preview) return null
    if (preview.problem) return { text: t(`place.${preview.problem}`), tone: 'bad' }
    if (draft.picked.kind === 'newDecor') {
      if (preview.refused === 'decorCap') return { text: t('place.decorFull'), tone: 'bad' }
      if (preview.refused) return { text: t(`result.${preview.refused}`), tone: 'bad' }
      return { text: t('place.decorCost', { gold: layoutRules.decor.kinds[draft.picked.decor].gold }), tone: 'ok' }
    }
    if (draft.picked.kind === 'decor') return { text: t('place.ok'), tone: 'ok' }
    if (draft.picked.kind === 'new') {
      if (preview.refused === 'noRoad') return { text: t('place.noRoadLodge'), tone: 'bad' }
      if (preview.refused === 'building') return { text: t('place.lodgeBusy'), tone: 'bad' }
      if (preview.refused) return { text: t(`result.${preview.refused}`), tone: 'bad' }
      return { text: t('place.ok'), tone: 'ok' }
    }
    return preview.road ? { text: t('place.ok'), tone: 'ok' } : { text: t('place.noRoad'), tone: 'warn' }
  }
  const status = statusText()
  const nameOf = (picked: Picked): string => {
    if (picked.kind === 'building') return t(`building.${picked.id}`)
    if (picked.kind === 'estate') return t('place.estateOf', { name: (save.houses ?? []).find((house) => house.id === picked.id)?.name ?? '' })
    if (picked.kind === 'newDecor') return t(`place.decorKinds.${picked.decor}`)
    if (picked.kind === 'decor') {
      const item = save.layout.decor.find((entry) => entry.id === picked.id)
      return item ? t(`place.decorKinds.${item.kind}`) : ''
    }
    if (picked.kind === 'new') return t(`place.kinds.${picked.lodge}`)
    const lodge = save.layout.lodges.find((entry) => entry.id === picked.id)
    return lodge ? t(`place.kinds.${lodge.kind}`) : ''
  }
  const cost = (kind: LodgeKind) => {
    const rule = layoutRules.lodges.kinds[kind]
    return [t('place.gold', { amount: rule.gold }), t('resource.wood', { amount: rule.wood }), t('resource.stone', { amount: rule.stone }), ...(rule.iron ? [t('resource.iron', { amount: rule.iron })] : [])].join(' · ')
  }
  const roadGold = placing.stroke.length * layoutRules.roads.gold
  const now = effectsOf(save)
  const pct = (value: number) => Math.round(value * 100)
  const pairText = (pair: NeighbourPair) => `${t(`building.${pair.a}`)}+${t(`building.${pair.b}`)}: ${t(`place.pairEffect.${pair.effect}`)}`
  const pairKey = (pair: NeighbourPair) => `${pair.a}-${pair.b}`
  // Before → after, in green when it gets better and red when worse.
  const changes = (): { text: string; tone: 'up' | 'down' }[] => {
    const effects = preview?.effects
    if (!effects) return []
    const { before, after } = effects
    const list: { text: string; tone: 'up' | 'down' }[] = []
    if (preview.cut.length) list.push({ text: t('place.cuts', { names: preview.cut.map((id) => t(`building.${id}`)).join(', ') }), tone: 'down' })
    for (const [key, from, to] of [['rest', before.rest, after.rest], ['festival', before.festival, after.festival]] as const) {
      if (pct(from) !== pct(to)) list.push({ text: t(`place.effect.${key}`, { from: pct(from), to: pct(to) }), tone: to > from ? 'up' : 'down' })
    }
    const had = new Set(before.pairs.map(pairKey))
    const has = new Set(after.pairs.map(pairKey))
    for (const pair of after.pairs) if (!had.has(pairKey(pair))) list.push({ text: t('place.pairOn', { pair: pairText(pair) }), tone: 'up' })
    for (const pair of before.pairs) if (!has.has(pairKey(pair))) list.push({ text: t('place.pairOff', { pair: pairText(pair) }), tone: 'down' })
    return list
  }
  const changeList = changes()
  const decorCount = save.layout.decor.length
  const decorRoom = decorCap(level)

  return (
    <section className="place-panel" aria-label={t('place.title')}>
      <header className="place-head">
        <strong>{t('place.title')}</strong>
        <div className="place-tabs" role="tablist">
          {(['buildings', 'lodges', 'decor', 'roads', 'land'] as const).filter((id) => (id === 'decor' || id === 'land' ? isOpen(save, id) : true)).map((id) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => placing.setTab(id)}>
              {t(`place.tabs.${id}`)}
            </button>
          ))}
        </div>
        <button type="button" className="btn primary" onClick={placing.close}>
          {t('place.done')}
        </button>
      </header>

      {tab !== 'roads' && draft ? (
        <div className="place-body">
          <p className="place-name">
            <strong>{nameOf(draft.picked)}</strong>
            <span className="muted">{isDecor(draft.picked) ? t('place.decorMoveHint') : t('place.moveHint')}</span>
          </p>
          {status ? <p className={`place-status ${status.tone}`}>{status.text}</p> : null}
          {changeList.length ? (
            <ul className="place-changes">
              {changeList.map((change) => (
                <li key={change.text} className={change.tone}>
                  {change.text}
                </li>
              ))}
            </ul>
          ) : null}
          <div className="place-actions">
            {isDecor(draft.picked) || (draft.picked.kind === 'building' && draft.picked.id === PARK) ? null : (
              <button type="button" className="btn" onClick={placing.rotate}>
                <RotateCw size={16} aria-hidden="true" /> {t('place.rotate')}
              </button>
            )}
            {draft.picked.kind === 'decor' ? (
              <button type="button" className="btn danger" onClick={placing.remove}>
                <Trash2 size={16} aria-hidden="true" /> {t('place.decorRemove')}
              </button>
            ) : null}
            <button type="button" className="btn" onClick={() => placing.pick(null)}>
              {t('place.cancel')}
            </button>
            <button type="button" className="btn primary" disabled={!preview?.ok} onClick={placing.confirm}>
              {draft.picked.kind === 'new' ? t('place.build') : draft.picked.kind === 'newDecor' ? t('place.put') : t('place.confirm')}
            </button>
          </div>
        </div>
      ) : tab === 'buildings' ? (
        <div className="place-body">
          <p className="muted">{placing.hint ? t(`place.${placing.hint}`) : t('place.pickHint')}</p>
          <div className="place-chips">
            {LAYOUT_BUILDINGS.map((id) => (
              <button key={id} type="button" className={missing.includes(id) ? 'chip warn' : 'chip'} onClick={() => placing.pick({ kind: 'building', id })}>
                {t(`building.${id}`)}
              </button>
            ))}
          </div>
          {save.layout.estates.length ? (
            <div className="place-chips">
              {save.layout.estates.map((estate) => (
                <button key={estate.houseId} type="button" className={estateOnRoad(save.layout, estate) ? 'chip' : 'chip warn'} onClick={() => placing.pick({ kind: 'estate', id: estate.houseId })}>
                  {t('place.estateOf', { name: (save.houses ?? []).find((house) => house.id === estate.houseId)?.name ?? '' })}
                </button>
              ))}
            </div>
          ) : null}
          <p className={missing.length ? 'place-status warn' : 'place-status ok'}>
            {missing.length ? t('place.roadless', { names: missing.map((id) => t(`building.${id}`)).join(', ') }) : t('place.allJoined')}
          </p>
          <div className="place-pairs">
            <strong>{t('place.pairsTitle')}</strong>
            <ul>
              {NEIGHBOUR_PAIRS.map((pair) => {
                const near = now.pairs.some((entry) => pairKey(entry) === pairKey(pair))
                const built = save.buildings[pair.a] >= 1 && save.buildings[pair.b] >= 1
                return (
                  <li key={pairKey(pair)} className={near ? (built ? 'up' : 'wait') : 'muted'}>
                    {pairText(pair)}
                    {near ? (built ? '' : ` · ${t('place.pairUnbuilt')}`) : ` · ${t('place.pairFar')}`}
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      ) : tab === 'decor' ? (
        <div className="place-body">
          <p className="muted">
            {t('place.decorCount', { count: decorCount, cap: decorRoom })} · {t('place.decorHint')}
          </p>
          <div className="place-cards">
            {DECOR_KINDS.map((kind) => {
              const rule = layoutRules.decor.kinds[kind]
              return (
                <button key={kind} type="button" className="place-card" disabled={decorCount >= decorRoom || save.gold < rule.gold} onClick={() => placing.pick({ kind: 'newDecor', decor: kind })}>
                  <strong>{t(`place.decorKinds.${kind}`)}</strong>
                  <span>{t('place.decorCharm', { charm: rule.charm })}</span>
                  <span className="muted">{t('place.gold', { amount: rule.gold })}</span>
                </button>
              )
            })}
          </div>
          {decorCount >= decorRoom ? <p className="place-status warn">{t('place.decorFull')}</p> : null}
          <p className="place-status ok">{t('place.charmNow', { rest: pct(now.rest), festival: pct(now.festival) })}</p>
        </div>
      ) : tab === 'land' ? (
        <LandTab save={save} placing={placing} />
      ) : tab === 'lodges' ? (
        <div className="place-body">
          <p className="muted">
            {t('place.lodgeCount', { count: save.layout.lodges.length, cap })} · {t('place.lodgeHint')}
          </p>
          <div className="place-cards">
            {LODGE_KINDS.map((kind) => {
              const rule = layoutRules.lodges.kinds[kind]
              const locked = level < rule.town
              return (
                <button key={kind} type="button" className="place-card" disabled={locked || save.layout.lodges.length >= cap} onClick={() => placing.pick({ kind: 'new', lodge: kind })}>
                  <strong>{t(`place.kinds.${kind}`)}</strong>
                  <span>
                    {rule.w}×{rule.d} · {t('place.lodgeBeds', { beds: rule.beds })}
                  </span>
                  <span className="muted">{locked ? t('place.lodgeTown', { level: rule.town }) : cost(kind)}</span>
                </button>
              )
            })}
          </div>
          {save.layout.lodges.length >= cap && cap > 0 ? <p className="place-status warn">{t('place.lodgeFull')}</p> : null}
          {save.layout.lodges.length ? (
            <div className="place-chips">
              {save.layout.lodges.map((lodge) => (
                <button key={lodge.id} type="button" className="chip" onClick={() => placing.pick({ kind: 'lodge', id: lodge.id })}>
                  {t(`place.kinds.${lodge.kind}`)}
                  {lodge.built ? '' : ` · ${t('place.lodgeUnbuilt')}`}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="place-body">
          <div className="place-actions">
            <button type="button" className="btn" aria-pressed={placing.roadTool === 'road'} onClick={() => placing.setRoadTool('road')}>
              {t('place.roadLay')}
            </button>
            <button type="button" className="btn" aria-pressed={placing.roadTool === 'unroad'} onClick={() => placing.setRoadTool('unroad')}>
              {t('place.roadTake')}
            </button>
          </div>
          <p className="muted">{placing.roadTool === 'road' ? t('place.roadHint', { gold: layoutRules.roads.gold }) : t('place.roadTakeHint')}</p>
          {placing.stroke.length && placing.roadTool === 'road' ? (
            <p className={roadGold > save.gold ? 'place-status bad' : 'place-status ok'}>{t('place.roadCost', { count: placing.stroke.length, gold: roadGold })}</p>
          ) : null}
          <p className={missing.length ? 'place-status warn' : 'place-status ok'}>
            {missing.length ? t('place.roadless', { names: missing.map((id) => t(`building.${id}`)).join(', ') }) : t('place.allJoined')}
          </p>
        </div>
      )}
    </section>
  )
}

// Clearing land (Docs/layout.md L6): pick a side, see the strip on the map
// and its price, then clear it.
function LandTab({ save, placing }: { save: GameState; placing: Placing }) {
  const { t } = useTranslation()
  const step = expandStep(save.layout.land)
  const level = townLevelOf(save).level
  const land = landRect(save.layout.land)
  const tried = placing.side ? reduce(save, { type: 'expandLand', side: placing.side }) : null
  const price = step ? [t('place.gold', { amount: step.gold }), t('resource.wood', { amount: step.wood }), t('resource.stone', { amount: step.stone })].join(' · ') : ''
  return (
    <div className="place-body">
      <p className="muted">
        {t('place.landSize', { w: land.maxX - land.minX, d: land.maxZ - land.minZ })} · {t('place.landHint', { size: layoutRules.expand.size })}
      </p>
      <div className="place-cards">
        {LAND_SIDES.map((id) => {
          const full = save.layout.land[id] >= layoutRules.expand.perSide
          return (
            <button key={id} type="button" className="place-card" aria-pressed={placing.side === id} disabled={full || !step} onClick={() => placing.setSide(placing.side === id ? null : id)}>
              <strong>{t(`place.sides.${id}`)}</strong>
              <span>{t('place.landCount', { count: save.layout.land[id], cap: layoutRules.expand.perSide })}</span>
              {id === 'east' && save.layout.land.district ? <span className="muted">{t('place.landEast')}</span> : null}
            </button>
          )
        })}
      </div>
      {step ? (
        <p className={level < step.town ? 'place-status bad' : 'place-status ok'}>
          {level < step.town ? `${t('place.landTown', { level: step.town })} ${t('place.landPrice', { price })}` : t('place.landPrice', { price })}
        </p>
      ) : (
        <p className="place-status ok">{t('place.landDone')}</p>
      )}
      {placing.side && tried?.notice && tried.notice !== 'locked' ? <p className="place-status bad">{t(`result.${tried.notice}`)}</p> : null}
      <div className="place-actions">
        <button type="button" className="btn primary" disabled={!placing.side || tried?.notice != null} onClick={placing.expand}>
          {t('place.landClear')}
        </button>
      </div>
    </div>
  )
}
