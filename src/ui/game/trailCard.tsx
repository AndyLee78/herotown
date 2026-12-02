import { Check, Footprints } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { dungeonById, type Expedition, type GameState } from '../../core'
import { needMet, trailEvent, type TrailLanded, type TrailOption, type TrailOutcome } from '../../core/trail'
import type { Hero } from '../../core/types'

// Something on the road (Docs/trail.md, 2026-12-02): the pick while the
// party walks, and what came of it on the return report.

function needLabel(t: TFunction, option: TrailOption): string {
  if (option.need?.class) return t(`class.${option.need.class}`)
  if (option.need?.role) return t(`trail.role.${option.need.role}`)
  return ''
}

export function TrailChoice({ save, trip, now, onPick }: { save: GameState; trip: Expedition; now: number; onPick: (option: string) => void }) {
  const { t } = useTranslation()
  const event = trip.trail ? trailEvent(trip.trail.event) : undefined
  if (!trip.trail || !event || now < trip.trail.appearAt || now >= trip.returnAt) return null
  const key = `trail.events.${event.id}`
  if (trip.trail.choice) {
    return (
      <div className="trail-card picked">
        <Footprints size={15} aria-hidden="true" />
        <span>{t(`${key}.title`)} · {t('trail.picked', { option: t(`${key}.options.${trip.trail.choice}`) })}</span>
      </div>
    )
  }
  const party = trip.heroIds.map((id) => save.roster.find((hero) => hero.id === id)).filter((hero): hero is Hero => hero != null)
  const tier = dungeonById(trip.dungeonId).tier
  return (
    <div className="trail-card" role="group" aria-label={t(`${key}.title`)}>
      <span className="trail-head"><Footprints size={15} aria-hidden="true" /> <span className="trail-tag">{t('trail.tag')}</span> <strong>{t(`${key}.title`)}</strong></span>
      <span className="trail-text">{t(`${key}.text`)}</span>
      <span className="trail-options">
        {event.options.map((option) => {
          const sure = needMet(option, party)
          const cost = (option.cost ?? 0) * tier
          const risky = option.bad && option.bad.length > 0
          return (
            <button key={option.id} type="button" className={sure ? 'btn tiny trail-option sure' : 'btn tiny trail-option'} disabled={cost > save.gold} onClick={() => onPick(option.id)}>
              <span>{t(`${key}.options.${option.id}`)}</span>
              {cost > 0 ? <small>{t('trail.cost', { gold: cost })}</small> : null}
              {sure ? <small><Check size={11} aria-hidden="true" /> {t('trail.sure', { who: needLabel(t, option) })}</small>
                : risky ? <small>{option.need ? `${t('trail.chance', { chance: Math.round((option.chance ?? 1) * 100) })} · ${t('trail.needHint', { who: needLabel(t, option) })}` : t('trail.chance', { chance: Math.round((option.chance ?? 1) * 100) })}</small> : null}
            </button>
          )
        })}
      </span>
      <span className="trail-hint muted">{t('trail.pickHint')}</span>
    </div>
  )
}

function landedText(t: TFunction, effect: TrailLanded): string {
  switch (effect.kind) {
    case 'material':
      return t('trail.effect.material', { material: t(`material.${effect.material}`), amount: effect.amount })
    case 'potion':
      return t('trail.effect.potion', { potion: t(`potion.${effect.potion}`), amount: effect.amount })
    case 'injure':
    case 'visitor':
      return t(`trail.effect.${effect.kind}`, { name: effect.name })
    case 'morale':
    case 'fatigue':
      return t(`trail.effect.${effect.kind}`, { signed: effect.amount > 0 ? `+${effect.amount}` : `${effect.amount}` })
    default:
      return t(`trail.effect.${effect.kind}`, { amount: effect.amount })
  }
}

export function TrailResult({ outcome }: { outcome: TrailOutcome }) {
  const { t } = useTranslation()
  const key = `trail.events.${outcome.event}`
  const line = outcome.result === 'none' ? t(outcome.chosen ? 'trail.none' : 'trail.passed') : t(`${key}.${outcome.result}.${outcome.option}`)
  return (
    <section className={`trail-result ${outcome.result}`}>
      <strong><Footprints size={14} aria-hidden="true" /> {t('trail.report')} · {t(`${key}.title`)}</strong>
      <span>{outcome.result === 'none' ? line : `${t(`${key}.options.${outcome.option}`)} → ${line}`}</span>
      {outcome.effects.length ? <span className="trail-effects">{outcome.effects.map((effect, index) => <span key={index} className="chip">{landedText(t, effect)}</span>)}</span> : null}
    </section>
  )
}
