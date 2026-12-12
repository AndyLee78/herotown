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
    {groups.map((group) => <section className="column" key={group}>
    <h3 className="section-title">{t(`codex.group.${group}`)}</h3>
    {progress.filter((entry) => entry.group === group && !entry.ready).map((entry) => <article className="card column" key={entry.id}>
      <strong>{t(`codex.goal.${entry.kind}`, { target: entry.target })}</strong>
      <div className="fatigue"><Bar max={entry.target} value={entry.current} />
        <span>{Math.min(entry.current, entry.target)} / {entry.target}</span>
      </div>
      <div className="chips">
        <RewardChips reward={entry.reward} />
        {entry.claimed ? <Chip>{t('codex.claimed')}</Chip> : null}
      </div>
    </article>)}
  </section>)}</div>
}
