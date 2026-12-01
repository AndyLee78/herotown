import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { DungeonReport } from '../core'
import type { ReplayStep } from './voxel/replay'

// Big moments in a fight, called out over the battle view as they happen
// (2026-12-01): traps, status effects and the boss's big moves.

export type CalloutTone = 'danger' | 'status' | 'good'
export type Callout = { key: string; tone: CalloutTone; actorId?: string; targetId?: string; phase?: number }

export function calloutFor(step: ReplayStep): Callout | null {
  switch (step.type) {
    case 'trap':
      return { key: 'trap', tone: 'danger' }
    case 'disarm':
      return { key: 'disarm', tone: 'good', actorId: step.actorId }
    case 'status':
      return step.on ? { key: `status.${step.status}`, tone: 'status', targetId: step.targetId } : null
    case 'charge':
      return { key: 'charge', tone: 'danger', actorId: step.actorId }
    case 'blast':
      return { key: 'blast', tone: 'danger', actorId: step.actorId }
    case 'interrupt':
      return { key: 'interrupt', tone: 'good', actorId: step.actorId }
    case 'brace':
      return { key: 'brace', tone: 'good', actorId: step.actorId }
    case 'phase':
      return { key: 'phase', tone: 'danger', actorId: step.actorId, phase: step.phase }
    case 'enrage':
    case 'summon':
    case 'undying':
    case 'guardian':
    case 'purge':
    case 'twin':
      return { key: step.type, tone: 'danger', actorId: step.actorId }
    case 'ambush':
      return { key: 'ambush', tone: 'danger', actorId: step.actorId }
    case 'revive':
      return { key: 'revive', tone: 'good', actorId: step.actorId, targetId: step.targetId }
    default:
      return null
  }
}

type Shown = { id: number; text: string; tone: CalloutTone }

// Keeps the latest callout and turns a replay step into its text.
export function useCallouts(report: DungeonReport) {
  const { t } = useTranslation()
  const [shown, setShown] = useState<Shown | null>(null)
  const counter = useRef(0)
  const reportRef = useRef(report)
  reportRef.current = report
  const onEvent = useCallback((step: ReplayStep) => {
    const callout = calloutFor(step)
    if (!callout) return
    const name = (id?: string) => {
      if (!id) return ''
      const unit = reportRef.current.units.find((entry) => entry.id === id)
      return unit ? (unit.nameKey ? t(unit.nameKey) : unit.name) : ''
    }
    counter.current += 1
    setShown({
      id: counter.current,
      tone: callout.tone,
      text: t(`callout.${callout.key}`, { actor: name(callout.actorId), target: name(callout.targetId), phase: callout.phase ?? 0 }),
    })
  }, [t])
  return { shown, onEvent, clear: () => setShown(null) }
}

export function BattleCallout({ shown }: { shown: Shown | null }) {
  if (!shown) return null
  return (
    <div key={shown.id} className={`battle-callout ${shown.tone}`} aria-live="polite">
      {shown.text}
    </div>
  )
}
