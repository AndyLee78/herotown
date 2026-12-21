import { ChevronRight, Lightbulb, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { growthAdvice, missedChance, suggestions, type Advice, type AdviceScreen, type Suggestion } from '../../core/advice'
import type { UnlockStep } from '../../core/unlocks'
import type { DungeonReport, GameState } from '../../core'
import { Res } from './kit'
import { openHeroTab } from './heroTab'
import { openSmithEnhance } from './smithPart'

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
    ordeal: typeof params.ordeal === 'string' ? t(`ordeal.${params.ordeal}.name`) : '',
    rank: typeof params.rank === 'string' ? t(`growth.rank.${params.rank}`) : '',
    lines: typeof params.lines === 'string' ? params.lines.split(',').map((line) => t(`bloodline.${line}.name`)).join(' / ') : '',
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
        <button key={`${entry.id}:${entry.heroId ?? ''}`} type="button" className="advice-row" onClick={() => {
          // The story hand-over is on the growth tab.
          if (entry.id === 'quest') openHeroTab('growth', 'quest-panel')
          if (entry.id === 'promote' || entry.id === 'promoteShort') openHeroTab('growth', 'growth-panel')
          if (entry.id === 'retire') openHeroTab('gear', 'retire-why')
          if (entry.id === 'enhance') openSmithEnhance()
          onGo(entry.screen, entry.heroId)
        }}>
          <span>{suggestionText(t, entry)}</span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      ))}
      <button type="button" className="btn tiny advice-close" aria-label={t('action.close')} onClick={() => setHidden(key)}>×</button>
    </aside>
  )
}

// A step of the unlock chain that just opened: what it is, the first thing to
// try, the gold that pays, and a way there (Docs/unlock.md U4).
export function UnlockCard({ save, step, onGo, onLater }: { save: GameState; step: UnlockStep; onGo: (screen: string | null) => void; onLater: () => void }) {
  const { t } = useTranslation()
  const building = step.needs.building
  // A building not up yet is the first thing to do.
  const unbuilt = building != null && save.buildings[building] === 0
  const screen = unbuilt ? 'town' : step.screen === 'incident' && !save.incident ? null : step.screen ?? null
  const go = () => {
    if (step.id === 'enhance') openSmithEnhance()
    onGo(screen)
  }
  return (
    <aside className="guide first-try">
      <button type="button" className="guide-body" onClick={go}>
        <span className="guide-tag"><Sparkles size={11} aria-hidden="true" /> {t('unlock.tag')}</span>
        <strong>{t(`unlock.name.${step.id}`)}</strong>
        <span className="first-try-what">{t(`unlock.what.${step.id}`)}</span>
        <span className="first-try-task">
          <span>{unbuilt ? t('unlock.buildFirst', { building: t(`building.${building}`) }) : t(`unlock.task.${step.id}`)}</span>
          {step.gold > 0 ? <Res kind="gold" amount={step.gold} light /> : null}
        </span>
      </button>
      {screen ? <button type="button" className="btn gold tiny first-try-go" onClick={go}>{t('unlock.go')}</button> : null}
      <button type="button" className="btn tiny advice-close" aria-label={t('unlock.later')} title={t('unlock.later')} onClick={onLater}>×</button>
    </aside>
  )
}

// One line on a report: what the haul could be spent on.
export function MissedChance({ save, now, onGo }: { save: GameState; now: number; onGo: GoTo }) {
  const { t } = useTranslation()
  const entry = missedChance(save, now)
  if (!entry) return null
  return (
    <button type="button" className="missed-chance" onClick={() => {
      if (entry.id === 'quest') openHeroTab('growth', 'quest-panel')
      if (entry.id === 'promote' || entry.id === 'promoteShort') openHeroTab('growth', 'growth-panel')
      if (entry.id === 'retire') openHeroTab('gear', 'retire-why')
      if (entry.id === 'enhance') openSmithEnhance()
      onGo(entry.screen, entry.heroId)
    }}>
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
        {list.map((entry, index) => {
          const text = entry.id.startsWith('defeat.') ? t(entry.id, { level: '' }) : suggestionText(t, entry)
          return (
            <li key={`${entry.id}:${index}`}>
              {entry.screen ? (
                <button type="button" className="advice-row" onClick={() => {
                  if (entry.id === 'enhanceGear') openSmithEnhance()
                  onGo(entry.screen!)
                }}>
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
