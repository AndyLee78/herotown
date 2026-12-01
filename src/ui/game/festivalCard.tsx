import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { festivalScale, moraleRules, timeRules, type GameState } from '../../core'
import { gameNow } from '../clock'
import { useNow, waitLabel } from './kit'

// The festival held this season, if it is still running (2026-12-01).
export function activeFestival(save: GameState): GameState['festival'] {
  return save.festival && save.festival.season === `${save.calendar.year}-${save.calendar.season}` ? save.festival : null
}

// Time left until the season (and so the festival) ends.
export function festivalLeftMs(save: GameState, now: number): number {
  return Math.max(0, timeRules.seasonMs - save.calendar.intoSeasonMs - Math.max(0, now - save.lastTickAt))
}

// One line per festival: what it did and what still holds.
export function festivalSummary(t: TFunction, save: GameState): { common: string; effect: string } {
  const rules = moraleRules.festival
  const scale = festivalScale(save)
  const kind = activeFestival(save)?.kind ?? save.calendar.season
  return {
    common: t('morale.festival.badge.common', { morale: Math.round(rules.morale * scale), fame: rules.fame }),
    effect: t(`morale.festival.badge.${kind}`, {
      multiplier: Number((rules.bondBoost * scale).toFixed(2)),
      percent: rules.xpShare * 100,
      ...rules.harvest,
      bonus: rules.memorial,
    }),
  }
}

// Corner card on the main screen while a festival runs: its name, what it
// gives and how long it lasts.
export function FestivalCard({ save, onOpen }: { save: GameState; onOpen: () => void }) {
  const { t } = useTranslation()
  const festival = activeFestival(save)
  useNow(festival != null)
  if (!festival) return null
  const { common, effect } = festivalSummary(t, save)
  return (
    <aside className="guide festival-card">
      <button type="button" className="guide-body" onClick={onOpen}>
        <span className="guide-tag">{t('morale.festival.badge.tag')}</span>
        <strong>{t(`morale.festival.${festival.kind}.name`)}</strong>
        <span className="festival-effect">{effect}</span>
        <span className="muted">{common}</span>
        <span className="festival-left">{t('morale.festival.badge.left', { time: waitLabel(festivalLeftMs(save, gameNow())) })}</span>
      </button>
    </aside>
  )
}
