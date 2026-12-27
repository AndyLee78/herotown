import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Hero } from '../../core'
import { play } from '../sound'
import type { CeremonyKind } from '../voxel/ceremony'
import type { CeremonyView } from '../voxel/VillageScene'

// Farewells and retirements in the village (Docs/ceremony.md, 2026-12-23).
// Whoever leaves while a window is open waits; once the village is in sight
// they all go together.

export type Parting = { kind: CeremonyKind; from: 'roster' | 'retiree'; hero: Hero }
const TOAST_MS = 7000
const LINES = 3

// A later step replaces an earlier one: someone retired and then sent away just leaves.
export function addParting(list: Parting[], parting: Parting): Parting[] {
  return [...list.filter((entry) => entry.hero.id !== parting.hero.id), parting]
}

// Retirements first, then everyone who leaves.
const ORDER: CeremonyKind[] = ['retire', 'staff', 'rest', 'farewell']
export function nextParty(list: Parting[]): { party: Parting[]; rest: Parting[] } {
  const kind = ORDER.find((kind) => list.some((entry) => entry.kind === kind)) ?? 'farewell'
  return { party: list.filter((entry) => entry.kind === kind), rest: list.filter((entry) => entry.kind !== kind) }
}

export function useCeremonies() {
  const { t } = useTranslation()
  const [waiting, setWaiting] = useState<Parting[]>([])
  const [party, setParty] = useState<{ view: CeremonyView; members: Parting[] } | null>(null)
  const [fresh, setFresh] = useState(false)
  const ready = useRef(false)
  const nextId = useRef(0)

  const add = useCallback((parting: Parting) => setWaiting((list) => addParting(list, parting)), [])
  const end = useCallback(() => setParty(null), [])

  useEffect(() => {
    if (!waiting.length) {
      setFresh(false)
      return
    }
    setFresh(true)
    const timer = window.setTimeout(() => setFresh(false), TOAST_MS)
    return () => window.clearTimeout(timer)
  }, [waiting])

  useEffect(() => {
    if (party || !waiting.length) return
    const timer = window.setInterval(() => {
      if (!ready.current) return
      const { party: members, rest } = nextParty(waiting)
      const kind = members[0]!.kind
      const start = Math.floor(Math.random() * LINES)
      const lines = (who: 'own' | 'crowd') => [0, 1].map((step) => t(`ceremony.${kind}.${who}.${(start + step) % LINES}`))
      setWaiting(rest)
      setParty({ members, view: { id: (nextId.current += 1), kind, heroes: members.map((entry) => entry.hero), own: lines('own'), crowd: lines('crowd') } })
    }, 300)
    return () => window.clearInterval(timer)
  }, [waiting, party, t])

  const showing = party?.view ?? null
  useEffect(() => {
    if (!showing) return
    play(showing.kind === 'retire' || showing.kind === 'staff' ? 'complete' : 'depart')
    if (showing.kind === 'rest') return
    const timers = [1700, 4300].map((at) => window.setTimeout(() => play('applause'), at))
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [showing])

  const leaving = useMemo(
    () => [...(party?.members ?? []), ...waiting].filter((entry) => entry.kind === 'farewell' || entry.kind === 'rest').map(({ hero, from }) => ({ hero, kind: from })),
    [party, waiting],
  )
  return { add, end, waiting, showing, leaving, fresh, ready }
}

function useNames(heroes: Hero[]): string {
  const { t } = useTranslation()
  const names = heroes.slice(0, 2).map((hero) => hero.nickname ?? hero.name).join(', ')
  return heroes.length > 2 ? t('ceremony.more', { names, count: heroes.length - 2 }) : names
}

export function CeremonyCaption({ view }: { view: CeremonyView }) {
  const { t } = useTranslation()
  const names = useNames(view.heroes)
  return (
    <div className="ceremony-caption" role="status">
      <strong>{names}</strong>
      <span>{t(`ceremony.${view.kind}.caption`)}</span>
    </div>
  )
}

export function PartingToast({ partings, onGo }: { partings: Parting[]; onGo: () => void }) {
  const { t } = useTranslation()
  const names = useNames(partings.map((entry) => entry.hero))
  if (!partings.length) return null
  const kinds = new Set(partings.map((entry) => entry.kind))
  const kind = kinds.size > 1 ? 'both' : partings[0]!.kind
  return (
    <div className="toast update">
      <span>{names}: {t(`ceremony.wait.${kind}`)}</span>
      <button type="button" className="btn tiny" onClick={onGo}>{t('ceremony.wait.go')}</button>
    </div>
  )
}
