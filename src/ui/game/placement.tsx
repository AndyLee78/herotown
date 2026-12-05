import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { RotateCw } from 'lucide-react'
import type { BuildingId, GameAction, GameState } from '../../core/game'
import { freshState, reduce, townLevelOf } from '../../core/game'
import {
  buildingOnRoad,
  canLayRoad,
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

type Tab = 'buildings' | 'lodges' | 'roads'
type Picked = { kind: 'building'; id: BuildingId } | { kind: 'lodge'; id: string } | { kind: 'new'; lodge: LodgeKind }
type Draft = { picked: Picked; spot: Placement }

const PARK: BuildingId = 'fountain'

function sizeOf(save: GameState, picked: Picked, rot: Rot): { w: number; d: number } {
  if (picked.kind === 'building') return footprintOf(picked.id, rot)
  if (picked.kind === 'new') return lodgeFootprint(picked.lodge, rot)
  const lodge = save.layout.lodges.find((entry) => entry.id === picked.id)
  return lodgeFootprint(lodge?.kind ?? 'cottage', rot)
}

function rectFor(save: GameState, draft: Draft): Rect {
  const { picked, spot } = draft
  if (picked.kind === 'building') return rectOf(picked.id, spot)
  const kind = picked.kind === 'new' ? picked.lodge : (save.layout.lodges.find((entry) => entry.id === picked.id)?.kind ?? 'cottage')
  return lodgeRect({ kind, ...spot })
}

function actionFor(save: GameState, draft: Draft, now: number): GameAction {
  const { picked, spot } = draft
  if (picked.kind === 'building') return { type: 'moveBuilding', id: picked.id, ...spot }
  if (picked.kind === 'lodge') return { type: 'moveLodge', lodgeId: picked.id, ...spot }
  void save
  return { type: 'buildLodge', kind: picked.lodge, ...spot, now }
}

function problemOf(save: GameState, draft: Draft): SpotProblem | null {
  const { picked, spot } = draft
  if (picked.kind === 'building') return spotProblem(save.layout, picked.id, spot)
  if (picked.kind === 'new') return lodgeSpotProblem(save.layout, picked.lodge, spot)
  const lodge = save.layout.lodges.find((entry) => entry.id === picked.id)
  return lodge ? lodgeSpotProblem(save.layout, lodge.kind, spot, lodge.id) : 'taken'
}

// A free spot near the main house where a new lodge's doorstep meets a road
// (or, failing that, any free spot near it).
function lodgeStart(save: GameState, kind: LodgeKind): Placement | null {
  const house = rectOf('house', save.layout.buildings.house)
  const cx = house.x + house.w / 2
  const cz = house.z + house.d / 2
  const land = layoutRules.land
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
  const grab = useRef<[number, number] | null>(null)
  const last = useRef<Cell | null>(null)

  const pick = useCallback(
    (picked: Picked | null) => {
      setHint(null)
      if (!picked) return setDraft(null)
      if (picked.kind === 'building') {
        if (picked.id === PARK) {
          setHint('park')
          return setDraft(null)
        }
        return setDraft({ picked, spot: { ...save.layout.buildings[picked.id] } })
      }
      if (picked.kind === 'lodge') {
        const lodge = save.layout.lodges.find((entry) => entry.id === picked.id)
        return setDraft(lodge ? { picked, spot: { x: lodge.x, z: lodge.z, rot: lodge.rot } } : null)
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
      if (!current) return current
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
    apply(actionFor(save, draft, now()))
    setDraft(null)
  }, [apply, draft, now, save])

  // What the move would do, tried on the real rules without keeping it.
  const preview = useMemo(() => {
    if (!draft) return null
    const rect = rectFor(save, draft)
    const problem = problemOf(save, draft)
    const tried = reduce(save, actionFor(save, draft, now()))
    let road = false
    if (draft.picked.kind === 'building') road = buildingOnRoad(tried.layout, draft.picked.id)
    else if (draft.picked.kind === 'lodge') {
      const id = draft.picked.id
      const lodge = tried.layout.lodges.find((entry) => entry.id === id)
      road = lodge ? lodgeOnRoad(tried.layout, lodge) : false
    } else road = lodgeOnRoad(save.layout, { kind: draft.picked.lodge, ...draft.spot })
    // A new lodge must pass every rule; a move only needs room.
    const refused = draft.picked.kind === 'new' ? tried.notice : problem ? 'badSpot' : null
    return { rect, problem, road, refused, ok: refused == null }
  }, [draft, now, save])

  const view: PlacementView | null = useMemo(() => {
    if (!active || !loaded) return null
    const ghost =
      draft && preview
        ? { rect: preview.rect, body: splitPorch(preview.rect, draft.spot.rot).body, step: doorstepOf(preview.rect, draft.spot.rot), ok: preview.ok }
        : null
    const laid = new Set(save.layout.roads.map(([x, z]) => `${x},${z}`))
    const paint = stroke.filter(([x, z]) => (roadTool === 'road' ? !laid.has(`${x},${z}`) && canLayRoad(save.layout, x, z) : laid.has(`${x},${z}`)))
    return {
      tool: tab === 'roads' ? roadTool : draft ? 'move' : 'pick',
      ghost: tab === 'roads' ? null : ghost,
      paint: tab === 'roads' ? paint : [],
      land: layoutRules.land,
    }
  }, [active, draft, loaded, preview, roadTool, save.layout, stroke, tab])

  const onInput = useCallback(
    ({ phase, cell }: PlacementInput) => {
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
      const same = draft && thing && ((draft.picked.kind === 'building' && thing.kind === 'building' && draft.picked.id === thing.id) || (draft.picked.kind === 'lodge' && thing.kind === 'lodge' && draft.picked.id === thing.id))
      if (thing && !same && (tab === 'buildings' ? thing.kind === 'building' : thing.kind === 'lodge')) {
        pick(thing.kind === 'building' ? { kind: 'building', id: thing.id } : { kind: 'lodge', id: thing.id })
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
    },
    draft,
    preview,
    hint,
    pick,
    rotate,
    confirm,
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
    if (picked.kind === 'new') return t(`place.kinds.${picked.lodge}`)
    const lodge = save.layout.lodges.find((entry) => entry.id === picked.id)
    return lodge ? t(`place.kinds.${lodge.kind}`) : ''
  }
  const cost = (kind: LodgeKind) => {
    const rule = layoutRules.lodges.kinds[kind]
    return [t('place.gold', { amount: rule.gold }), t('resource.wood', { amount: rule.wood }), t('resource.stone', { amount: rule.stone }), ...(rule.iron ? [t('resource.iron', { amount: rule.iron })] : [])].join(' · ')
  }
  const roadGold = placing.stroke.length * layoutRules.roads.gold

  return (
    <section className="place-panel" aria-label={t('place.title')}>
      <header className="place-head">
        <strong>{t('place.title')}</strong>
        <div className="place-tabs" role="tablist">
          {(['buildings', 'lodges', 'roads'] as const).map((id) => (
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
            <span className="muted">{t('place.moveHint')}</span>
          </p>
          {status ? <p className={`place-status ${status.tone}`}>{status.text}</p> : null}
          <div className="place-actions">
            <button type="button" className="btn" onClick={placing.rotate}>
              <RotateCw size={16} aria-hidden="true" /> {t('place.rotate')}
            </button>
            <button type="button" className="btn" onClick={() => placing.pick(null)}>
              {t('place.cancel')}
            </button>
            <button type="button" className="btn primary" disabled={!preview?.ok} onClick={placing.confirm}>
              {draft.picked.kind === 'new' ? t('place.build') : t('place.confirm')}
            </button>
          </div>
        </div>
      ) : tab === 'buildings' ? (
        <div className="place-body">
          <p className="muted">{placing.hint ? t(`place.${placing.hint}`) : t('place.pickHint')}</p>
          <div className="place-chips">
            {LAYOUT_BUILDINGS.filter((id) => id !== PARK).map((id) => (
              <button key={id} type="button" className={missing.includes(id) ? 'chip warn' : 'chip'} onClick={() => placing.pick({ kind: 'building', id })}>
                {t(`building.${id}`)}
              </button>
            ))}
          </div>
          <p className={missing.length ? 'place-status warn' : 'place-status ok'}>
            {missing.length ? t('place.roadless', { names: missing.map((id) => t(`building.${id}`)).join(', ') }) : t('place.allJoined')}
          </p>
        </div>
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
