import { titleRules } from '../../core/titles'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { achievementProgress, codexDungeons, codexEntries, sumRewards, type Codex } from '../../core/codex'
import { townLevelOf, type GameAction, type GameState } from '../../core'
import { uniqueById, uniqueGear } from '../../core/loot'
import { RewardChips } from './achievementNews'
import { Bar, Chip, itemLabel } from './kit'

const categories = ['monsters', 'dungeons', 'uniques', 'sets', 'gifts', 'classes', 'titles'] as const
const groups = ['collection', 'expedition', 'town', 'family'] as const

export function CodexScreen({ save }: { save: GameState }) {
  const { t } = useTranslation()
  const [category, select] = useState<typeof categories[number]>('monsters')
  const found: string[] = category === 'titles' ? save.discoveredTitles : category === 'dungeons' ? save.cleared : save.codex[category as keyof Codex]
  const entries = category === 'titles' ? titleRules.map(rule => rule.id) : category === 'dungeons' ? codexDungeons : codexEntries[category]
  function label(id: string) {
    if (category === 'titles') return t(`deeds.names.${id}`)
    if (category === 'monsters') return t(`enemy.${id}`)
    if (category === 'dungeons') return t(`dungeon.${id}.name`)
    if (category === 'sets') return t(`gearSet.${id}`)
    if (category === 'gifts') return t(`gift.${id}.name`)
    if (category === 'classes') return t(`class.${id}`)
    return itemLabel(t, uniqueGear(uniqueById(id)!, id), 'warrior')
  }
  return <section className="column">
    <div className="chips" aria-label={t('screen.codex')}>
      {categories.map((kind) => {
        const count = kind === 'titles' ? save.discoveredTitles.length : kind === 'dungeons' ? save.cleared.length : save.codex[kind].length
        const total = kind === 'titles' ? titleRules.length : kind === 'dungeons' ? codexDungeons.length : codexEntries[kind].length
        return <button type="button" className={kind === category ? 'btn small gold' : 'btn small'} key={kind} aria-pressed={kind === category} onClick={() => select(kind)}>
          {t(`codex.kind.${kind}`)} {count}/{total}
        </button>
      })}
    </div>
    <ul className="plain grid">{entries.map((id) => <li className="card column" key={id}>
      {found.includes(id) ? <strong>{label(id)}</strong> : <span className="codex-unknown"><i aria-hidden="true" />{t('codex.unknown')}</span>}
      {category === 'monsters' && save.codex.elites.includes(id) ? <Chip tone="warn">{t('codex.elite')}</Chip> : null}
    </li>)}</ul>
  </section>
}

export function AchievementsScreen({ save, onAction }: { save: GameState; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const progress = achievementProgress(save, townLevelOf(save).level)
  const ready = progress.filter((entry) => entry.ready)
  const earned = progress.filter((entry) => entry.ready || entry.claimed).length
  const claim = (id: string) => onAction({ type: 'claimAchievement', id })
  return <div className="column">
    {/* What waits to be taken comes first: the ready ones used to sit far down their groups (2026-12-12). */}
    {ready.length ? <section className="card column achievement-ready achievement-claims">
      <div className="line"><strong>{t('achievementNews.waiting', { count: ready.length })}</strong>
        {ready.length > 1 ? <button type="button" className="btn small gold" onClick={() => ready.forEach((entry) => claim(entry.id))}>{t('achievementNews.claimAll')}</button> : null}
      </div>
      {ready.length > 1 ? <RewardChips reward={sumRewards(ready)} /> : null}
      <ul className="plain column">{ready.map((entry) => <li key={entry.id} className="line">
        <span>{t(`codex.goal.${entry.kind}`, { target: entry.target })}</span><RewardChips reward={entry.reward} />
        <button type="button" className="btn small gold" onClick={() => claim(entry.id)}>{t('guide.claim')}</button>
      </li>)}</ul>
    </section> : <p className="muted">{t('achievementNews.none')}</p>}
    <div className="card column">
      <strong>{t('achievementNews.progress', { done: earned, total: progress.length })}</strong>
      <Bar max={progress.length} value={earned} />
    </div>
    {groups.map((group) => {
      const kinds = [...new Set(progress.filter((entry) => entry.group === group).map(({ kind }) => kind))].map((kind) => {
        const steps = progress.filter((entry) => entry.group === group && entry.kind === kind).sort((a, b) => a.target - b.target)
        // Only the step to reach next is shown: a hundred cards is too long a list (2026-12-13).
        return { kind, steps, next: steps.find((entry) => !entry.claimed && !entry.ready) }
      })
      const finished = kinds.filter(({ steps }) => steps.every(({ claimed }) => claimed))
      return <section className="column" key={group}>
        <h3 className="section-title">{t(`codex.group.${group}`)}</h3>
        {kinds.map(({ kind, steps, next }) => next ? <article className="card column" key={kind}>
          <div className="card-top">
            <strong>{t(`codex.goal.${kind}`, { target: next.target })}</strong>
            {steps.length > 1 ? <Chip>{t('achievementNews.step', { step: steps.indexOf(next) + 1, total: steps.length })}</Chip> : null}
          </div>
          <div className="fatigue"><Bar max={next.target} value={next.current} />
            <span>{Math.min(next.current, next.target)} / {next.target}</span>
          </div>
          <RewardChips reward={next.reward} />
        </article> : null)}
        {finished.length ? <details className="card achievement-done">
          <summary>{t('achievementNews.finished', { count: finished.length })}</summary>
          <ul className="plain">{finished.map(({ kind, steps }) => <li key={kind} className="line">
            <span>{t(`codex.goal.${kind}`, { target: steps[steps.length - 1]!.target })}</span><Chip tone="good">{t('codex.claimed')}</Chip>
          </li>)}</ul>
        </details> : null}
      </section>
    })}
  </div>
}
