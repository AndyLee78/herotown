import { BookOpen } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { GameState } from '../../core/game'
import { questById, questGoal, questProgress, questRules, type QuestEvent } from '../../core/quests'
import { dungeons } from '../../core/data'
import { levelLimit } from '../../core/growth'
import type { Hero } from '../../core/types'
import { CostList } from './kit'

// A hero's own story (Docs/quests.md): the step on now and how far it has
// come, or how it ended; on the return report, what moved.

type Act = (action: { type: 'questDeliver'; heroId: string }) => void

export function QuestPanel({ save, hero, editable, onAction }: { save: GameState; hero: Hero; editable: boolean; onAction: Act }) {
  const { t } = useTranslation()
  const quest = hero.quest
  const def = quest ? questById(quest.id) : undefined
  if (!quest || !def) {
    return (
      <section className="card quest-panel">
        <strong><BookOpen size={15} aria-hidden="true" /> {t('quests.heading')}</strong>
        <p className="muted">{t('quests.none', { level: questRules.startLevel })}</p>
      </section>
    )
  }
  const key = `quests.list.${quest.id}`
  const name = hero.nickname ?? hero.name
  if (quest.doneAt != null) {
    return (
      <section className="card quest-panel done">
        <strong><BookOpen size={15} aria-hidden="true" /> {t('quests.heading')} · {t(`${key}.title`)}</strong>
        <span className="chip good">{t('quests.doneLabel')}</span>
        <p>{t(`${key}.done`, { name })}</p>
      </section>
    )
  }
  const goal = questGoal(quest)!
  const progress = questProgress(hero)!
  // The bar a hard win must reach: the recommended level, capped by the hardest dungeon.
  const hardLevel = Math.min(Math.min(hero.level, levelLimit(hero.potential)) - questRules.hardMargin, Math.max(...dungeons.map((dungeon) => dungeon.recommendedLevel)))
  const goalText = t(`quests.goal.${goal.type}`, { now: progress.now, need: progress.need, level: Math.max(1, hardLevel) })
  return (
    <section className="card quest-panel">
      <strong><BookOpen size={15} aria-hidden="true" /> {t('quests.heading')} · {t(`${key}.title`)}</strong>
      <p className="muted">{t(`${key}.intro`, { name })}</p>
      <span className="chip">{t('quests.step', { now: quest.step + 1, total: def.steps.length })}</span>
      <p>{t(`${key}.steps.${quest.step}`)}</p>
      <span className="quest-goal">{goalText}</span>
      {goal.type !== 'deliver' && goal.type !== 'level' ? (
        <span className="quest-bar" role="presentation"><span style={{ width: `${Math.round((progress.now / Math.max(1, progress.need)) * 100)}%` }} /></span>
      ) : null}
      {goal.type === 'deliver' && editable ? (
        <span className="row">
          <CostList save={save} cost={goal.cost} />
          <button type="button" className="btn tiny primary" onClick={() => onAction({ type: 'questDeliver', heroId: hero.id })}>{t('quests.deliver')}</button>
        </span>
      ) : null}
      <span className="muted small">{t('quests.reward', { bonus: questRules.reward.potentials })}</span>
    </section>
  )
}

export function QuestReport({ events }: { events: QuestEvent[] }) {
  const { t } = useTranslation()
  if (!events.length) return null
  return (
    <section className="quest-report">
      <strong><BookOpen size={14} aria-hidden="true" /> {t('quests.report.heading')}</strong>
      <ul className="plain column">
        {events.map((event, index) => (
          <li key={`${event.heroId}-${index}`} className={event.kind === 'done' ? 'good' : undefined}>
            {t(`quests.report.${event.kind}`, { name: event.name, title: t(`quests.list.${event.quest}.title`), bonus: questRules.reward.potentials })}
          </li>
        ))}
      </ul>
    </section>
  )
}
