import { BookMarked, Check, Circle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { chapterGoals, chapterReady, chapters, currentChapter } from '../../core/chapters'
import type { GameState } from '../../core/game'
import type { IncidentEffect } from '../../core/incidents'

// The story in chapters (Docs/chapters.md): a card to close a finished
// chapter with a reward, and the chapter under way in the story window.

function effectText(t: TFunction, effect: IncidentEffect): string {
  switch (effect.kind) {
    case 'gold': return t('chapters.effect.gold', { amount: effect.amount })
    case 'fame': return t('chapters.effect.fame', { amount: effect.amount })
    case 'materials': return t('chapters.effect.material', { material: t(`material.${effect.resource}`), amount: effect.amount })
    case 'morale': return t('chapters.effect.morale', { amount: effect.amount })
    case 'xp': return t('chapters.effect.xp', { amount: effect.amount })
    case 'gear': return t('chapters.effect.gear')
    default: return ''
  }
}

export function ChapterCard({ save, onPick }: { save: GameState; onPick: (choice: string) => void }) {
  const { t } = useTranslation()
  const chapter = chapterReady(save)
  if (!chapter) return null
  const key = `chapters.list.${chapter.id}`
  return (
    <aside className="guide chapter-card">
      <span className="guide-tag"><BookMarked size={11} aria-hidden="true" /> {t('chapters.tag', { n: save.chapter + 1 })}</span>
      <strong>{t('chapters.closed', { title: t(`${key}.title`) })}</strong>
      <span className="chapter-text">{t(`${key}.ending`)}</span>
      <span className="chapter-choices">
        {chapter.choices.map((choice) => (
          <button key={choice.id} type="button" className="btn tiny chapter-choice" onClick={() => onPick(choice.id)}>
            <span>{t(`chapters.choice.${choice.id}`)}</span>
            <small>{choice.effects.map((effect) => effectText(t, effect)).filter(Boolean).join(' · ')}</small>
          </button>
        ))}
      </span>
    </aside>
  )
}

export function ChapterProgress({ save }: { save: GameState }) {
  const { t } = useTranslation()
  const chapter = currentChapter(save)
  if (!chapter) {
    return <section className="card chapter-progress"><strong><BookMarked size={14} aria-hidden="true" /> {t('chapters.finished')}</strong></section>
  }
  const goals = chapterGoals(save, chapter)
  const key = `chapters.list.${chapter.id}`
  const mark = (done: boolean) => (done ? <Check size={13} aria-hidden="true" /> : <Circle size={11} aria-hidden="true" />)
  return (
    <section className="card chapter-progress">
      <strong><BookMarked size={14} aria-hidden="true" /> {t('chapters.now', { n: save.chapter + 1, total: chapters.length, title: t(`${key}.title`) })}</strong>
      <span className="muted">{t(`${key}.summary`)}</span>
      <ul className="plain column">
        {goals.dungeons.map((goal) => (
          <li key={goal.id} className={goal.done ? 'done' : undefined}>{mark(goal.done)} {t('chapters.goal.dungeon', { dungeon: t(`dungeon.${goal.id}.name`) })}</li>
        ))}
        <li className={goals.town.done ? 'done' : undefined}>{mark(goals.town.done)} {t('chapters.goal.town', { level: goals.town.level })}</li>
      </ul>
    </section>
  )
}
