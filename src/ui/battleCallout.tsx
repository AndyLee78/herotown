import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { DungeonReport } from '../core'
import type { ReplayStep } from './voxel/replay'

// Big moments in a fight, called out over the battle view as they happen
// (2026-12-01): traps, status effects and the boss's big moves.

export type CalloutTone = 'danger' | 'status' | 'good'
export type Callout = { key: string; tone: CalloutTone; actorId?: string; targetId?: string; phase?: number }

// Statuses that tick (poison, burn) or linger (weaken) are called out once per
// unit and floor; `seen` remembers which (2026-12-01).
export function calloutFor(step: ReplayStep, seen?: Set<string>): Callout | null {
  const first = (targetId: string, status: string) => {
    if (!seen) return true
    const key = `${targetId}:${status}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  }
  switch (step.type) {
    case 'floor':
    case 'clear':
      seen?.clear()
      return null
    case 'descend':
      return { key: 'descend', tone: 'status' }
    case 'dot':
      return first(step.targetId, 'poison') ? { key: 'status.poison', tone: 'status', targetId: step.targetId } : null
    case 'burn':
      return first(step.targetId, 'burn') ? { key: 'status.burn', tone: 'status', targetId: step.targetId } : null
    case 'weaken':
      return first(step.targetId, 'weaken') ? { key: 'status.weaken', tone: 'status', targetId: step.targetId } : null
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
      // A warded undead gets up by itself.
      if (step.actorId === step.targetId) return { key: 'rise', tone: 'danger', actorId: step.actorId }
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
  const seen = useRef(new Set<string>())
  const reportRef = useRef(report)
  reportRef.current = report
  const onEvent = useCallback((step: ReplayStep) => {
    const callout = calloutFor(step, seen.current)
    if (!callout) return
    const name = (id?: string) => {
      if (!id) return ''
      const unit = reportRef.current.units.find((entry) => entry.id === id)
      if (unit) return unit.nameKey ? t(unit.nameKey) : unit.name
      // report.units holds the heroes only: enemies are named from the floors,
      // and summoned ones from the log (2026-12-11, "이(가) 부하를 부른다").
      const foe = (reportRef.current.floors ?? []).flat().find((entry) => entry.id === id)
      if (foe) return t(`enemy.${foe.refId}`)
      const said = reportRef.current.log.find((entry) => entry.params.actorId === id && typeof entry.params.actorKey === 'string')
      if (said) return t(String(said.params.actorKey))
      return ''
    }
    // A status on an enemy is good news: green, not purple.
    const onEnemy = callout.key.startsWith('status.') && reportRef.current.units.find((entry) => entry.id === callout.targetId)?.side === 'enemy'
    counter.current += 1
    setShown({
      id: counter.current,
      tone: onEnemy ? 'good' : callout.tone,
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
