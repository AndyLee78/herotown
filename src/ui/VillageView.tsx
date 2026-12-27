import { useEffect, useMemo, useRef, useState } from 'react'
import { releaseWhenGone } from './voxel/kit'
import type { BuildingId, Hero } from '../core'
import type { Layout } from '../core/layout'
import type { PlacementInput, PlacementView } from './voxel/placement'
import { portraitUrl } from './voxel/portrait'
import { VillageScene, type CeremonyView, type VillageSceneProps } from './voxel/VillageScene'

const CHAT_MIN_MS = 9_000
const CHAT_SPREAD_MS = 7_000

type Props = {
  roster: Hero[]
  // Village chatter (Docs/chatter.md): a line for a hero, or null.
  speak?: (heroId: string) => string | null
  visitors: Hero[]
  awayIds: string[]
  drillIds: string[]
  bathIds?: string[]
  retirees: Hero[]
  staffId?: string | null
  partyIds: string[]
  selectedId: string | null
  onSelect: (id: string) => void
  onPickBuilding: (id: BuildingId | 'houses') => void
  villageLabel: string
  buildings: Record<BuildingId, number>
  constructing: BuildingId | null
  buildingLabels: Record<BuildingId, string>
  // Icons above buildings (Docs/layout.md 5C).
  marks?: Partial<Record<BuildingId, { kind: string; count?: number }>>
  layout?: Layout
  placement?: PlacementView | null
  onPlace?: (input: PlacementInput) => void
  expeditions: number
  active: boolean
  graves: { legend?: boolean }[]
  district: { plots: number; estates: { houseId: string; estate: number; color: string; building: boolean }[] }
  wishes: number
  wishCap: number
  wishAt: number | null
  wishJackpot: boolean
  merchant: boolean
  tavernRound: { heroIds: string[]; at: number } | null
  festival: 'spring' | 'summer' | 'autumn' | 'winter' | null
  legends: { id: string; name: string; classId: string; gender?: string; genes?: unknown }[]
  shrine: { id: string; slot: string; grade: string }[]
  townLevel: number
  monuments: { statue?: number; lighthouse?: number; walls?: number; arch?: number }
  prosperity: number
  guildRank: number
  invasion: { warned: boolean; at: number; last: { at: number; won: boolean } | null } | null
  onWish: () => void
  // Leaving town and retiring (Docs/ceremony.md).
  leaving?: VillageSceneProps['leaving']
  ceremony?: CeremonyView | null
  onCeremonyEnd?: () => void
}

// If the browser takes the village's WebGL context away (too many contexts,
// a GPU reset, the machine waking from sleep) the canvas goes blank. A new
// canvas and scene take its place, and every sync below runs again (2026-12-01).
export function VillageView(props: Props) {
  const [generation, setGeneration] = useState(0)
  return <VillageCanvas key={generation} {...props} onLost={() => setGeneration((value) => value + 1)} />
}

function VillageCanvas({ speak, roster, visitors, awayIds, drillIds, bathIds, retirees, staffId, partyIds, selectedId, onSelect, onPickBuilding, villageLabel, buildings, constructing, buildingLabels, marks, layout, placement, onPlace, expeditions, active, graves, district, wishes, wishCap, wishAt, wishJackpot, merchant, tavernRound, festival, legends, shrine, townLevel, invasion, monuments, prosperity, guildRank, onWish, leaving, ceremony, onCeremonyEnd, onLost }: Props & { onLost: () => void }) {
  const onLostRef = useRef(onLost)
  onLostRef.current = onLost
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<VillageScene | null>(null)
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const onPickBuildingRef = useRef(onPickBuilding)
  onPickBuildingRef.current = onPickBuilding
  const seenRoster = useRef<Map<string, string | null> | null>(null)
  const seenWish = useRef<number | null | undefined>(undefined)
  const onWishRef = useRef(onWish)
  onWishRef.current = onWish
  const onCeremonyEndRef = useRef(onCeremonyEnd)
  onCeremonyEndRef.current = onCeremonyEnd
  const speakRef = useRef(speak)
  speakRef.current = speak
  const activeRef = useRef(active)
  activeRef.current = active

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    const scene = new VillageScene(
      canvas,
      (id) => {
        onSelectRef.current(id)
        // A tapped hero says something (Docs/chatter.md).
        if (id) {
          const text = speakRef.current?.(id)
          if (text) sceneRef.current?.say(id, text)
        }
      },
      (id) => onPickBuildingRef.current(id),
      () => onWishRef.current(),
      () => onLostRef.current(),
    )
    scene.onCeremonyEnd = () => onCeremonyEndRef.current?.()
    sceneRef.current = scene
    return () => {
      scene.dispose()
      sceneRef.current = null
      releaseWhenGone(canvas)
    }
  }, [])

  useEffect(() => {
    const weddings: [string, string][] = []
    const births: string[] = []
    let wishBurst = false
    if (seenWish.current !== undefined && wishAt != null && wishAt !== seenWish.current) {
      wishBurst = true
    }
    seenWish.current = wishAt
    const previous = seenRoster.current
    if (previous) {
      for (const hero of roster) {
        const before = previous.get(hero.id)
        if (before === undefined && hero.parents && hero.age === 0) {
          births.push(hero.id)
        }
        if (before !== undefined && hero.spouseId && before !== hero.spouseId && hero.id < hero.spouseId) {
          weddings.push([hero.id, hero.spouseId])
        }
      }
    }
    seenRoster.current = new Map(roster.map((hero) => [hero.id, hero.spouseId ?? null]))
    sceneRef.current?.update({
      roster,
      visitors,
      awayIds,
      drillIds,
      bathIds,
      retirees,
      staffId,
      partyIds,
      selectedId,
      buildings,
      constructing,
      labels: buildingLabels,
      marks,
      layout,
      placement,
      onPlace,
      expeditions,
      weddings,
      births,
      graves,
      district,
      wishes,
      wishCap,
      wishBurst,
      wishJackpot,
      merchant,
      tavernRound,
      festival,
      legends,
      shrine,
      townLevel,
      monuments,
      prosperity,
      guildRank,
      invasion,
      leaving,
      ceremony,
    })
  })

  useEffect(() => {
    sceneRef.current?.setActive(active)
  }, [active])

  // Now and then someone in town says something (Docs/chatter.md).
  useEffect(() => {
    let timer = 0
    const next = () => {
      timer = window.setTimeout(() => {
        const scene = sceneRef.current
        if (scene && activeRef.current && speakRef.current && (canvasRef.current?.ownerDocument ?? document).visibilityState === 'visible') {
          const ids = scene.chatCandidates()
          const id = ids[Math.floor(Math.random() * ids.length)]
          const text = id ? speakRef.current(id) : null
          if (id && text) scene.say(id, text)
        }
        next()
      }, CHAT_MIN_MS + Math.random() * CHAT_SPREAD_MS)
    }
    next()
    return () => window.clearTimeout(timer)
  }, [])

  return <canvas ref={canvasRef} className="village-canvas" aria-label={villageLabel} />
}

export function HeroPortrait({ hero }: { hero: Pick<Hero, 'id' | 'classId' | 'gender' | 'age'> }) {
  const { id, classId, gender, age } = hero
  const src = useMemo(() => portraitUrl({ id, classId, gender, age }), [id, classId, gender, age])
  return <img className="portrait-img" src={src} alt="" width={64} height={64} />
}
