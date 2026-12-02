import { ChevronRight, Lightbulb, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { growthAdvice, missedChance, suggestions, type Advice, type AdviceScreen, type Suggestion } from '../../core/advice'
import { firstTryRewards, untriedFeatures } from '../../core/firstTry'
import type { DungeonReport, GameState } from '../../core'
import { Res } from './kit'

// What to do next, first tries and growth advice (Docs/onboarding.md,
// 2026-12-02): new players kept sending parties out and never found the
// smith, potions or training.

export type GoTo = (screen: AdviceScreen, heroId?: string) => void

export function suggestionText(t: TFunction, entry: Suggestion | Advice): string {
  const params = entry.params ?? {}
  return t(`advice.suggest.${entry.id}`, {
    ...params,
    building: typeof params.building === 'string' ? t(`building.${params.building}`) : '',
    dungeon: typeof params.dungeon === 'string' ? t(`dungeon.${params.dungeon}.name`) : '',
    material: typeof params.material === 'string' ? t(`material.${params.material}`) : '',
  })
}

// Up to three things worth doing now, under the guide.
export function SuggestionCard({ save, now, count, onGo }: { save: GameState; now: number; count: number; onGo: GoTo }) {
  const { t } = useTranslation()
  const list = suggestions(save, now, count)
  const key = list.map((entry) => `${entry.id}:${entry.heroId ?? ''}`).join('|')
  // Hidden until the list changes.
  const [hidden, setHidden] = useState<string | null>(null)
  if (list.length === 0 || hidden === key) return null
  return (
    <aside className="guide advice-card">
      <span className="guide-tag"><Lightbulb size={11} aria-hidden="true" /> {t('advice.tag')}</span>
      {list.map((entry) => (
        <button key={`${entry.id}:${entry.heroId ?? ''}`} type="button" className="advice-row" onClick={() => onGo(entry.screen, entry.heroId)}>
          <span>{suggestionText(t, entry)}</span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      ))}
      <button type="button" className="btn tiny advice-close" aria-label={t('action.close')} onClick={() => setHidden(key)}>×</button>
    </aside>
  )
}

// A newly built feature, what it is for, and the first thing to try there.
export function FirstTryCard({ save, onGo }: { save: GameState; onGo: (feature: string) => void }) {
  const { t } = useTranslation()
  const feature = untriedFeatures(save)[0]
  if (!feature) return null
  return (
    <aside className="guide first-try">
      <button type="button" className="guide-body" onClick={() => onGo(feature)}>
        <span className="guide-tag"><Sparkles size={11} aria-hidden="true" /> {t('firstTry.tag')}</span>
        <strong>{t(`building.${feature}`)}</strong>
        <span className="first-try-what">{t(`firstTry.what.${feature}`)}</span>
        <span className="first-try-task">
          <span>{t(`firstTry.task.${feature}`)}</span>
          <Res kind="gold" amount={firstTryRewards[feature].gold} light />
        </span>
      </button>
      <button type="button" className="btn gold tiny first-try-go" onClick={() => onGo(feature)}>{t('firstTry.go')}</button>
    </aside>
  )
}

// One line on a report: what the haul could be spent on.
export function MissedChance({ save, now, onGo }: { save: GameState; now: number; onGo: GoTo }) {
  const { t } = useTranslation()
  const entry = missedChance(save, now)
  if (!entry) return null
  return (
    <button type="button" className="missed-chance" onClick={() => onGo(entry.screen, entry.heroId)}>
      <Lightbulb size={15} aria-hidden="true" />
      <span>{suggestionText(t, entry)}</span>
      <ChevronRight size={15} aria-hidden="true" />
    </button>
  )
}

// How to grow after a hero fell or came home badly hurt.
export function GrowthAdvice({ save, report, onGo }: { save: GameState; report: DungeonReport; onGo: GoTo }) {
  const { t } = useTranslation()
  const list = growthAdvice(save, report)
  if (list.length === 0) return null
  return (
    <section className="growth-advice">
      <strong>{t('advice.growthTitle')}</strong>
      <ul>
        {list.map((entry) => {
          const text = entry.id.startsWith('defeat.') ? t(entry.id, { level: '' }) : suggestionText(t, entry)
          return (
            <li key={entry.id}>
              {entry.screen ? (
                <button type="button" className="advice-row" onClick={() => onGo(entry.screen!)}>
                  <span>{text}</span>
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              ) : <span className="advice-row plain">{text}</span>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
