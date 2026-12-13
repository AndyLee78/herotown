import { useTranslation } from 'react-i18next'
import type { GameState } from '../../core'
import { lifeStages, nextStage, peakStage, playUntilStage, stageAt, stageChange } from '../../core/lifeStage'
import type { Hero } from '../../core/types'
import { Chip } from './kit'

const percent = (value: number) => Math.round(value * 100)

// "27 · Prime" wherever a hero's age is shown.
export function AgeChip({ age }: { age: number }) {
  const { t } = useTranslation()
  return <Chip>{t('lifeStage.chip', { age: t('hero.age', { age }), stage: t(`family.band.${stageAt(age).id}`) })}</Chip>
}

// Where a hero stands in life, how it bends their stats, and what comes next
// (Docs/growth.md, 2026-12-13).
export function LifeStageCard({ hero, save, inRoster }: { hero: Hero; save: GameState; inRoster: boolean }) {
  const { t } = useTranslation()
  const stage = stageAt(hero.age)
  const next = nextStage(hero.age)
  const peak = peakStage(hero.classId)
  const ages = ({ id, min, max }: { id: string; min: number; max: number }) => id === 'old' ? t('lifeStage.from', { min }) : t('lifeStage.ages', { min, max })
  const at = lifeStages.indexOf(stage)
  const living = inRoster && hero.condition !== 'dead'
  const change = living ? stageChange(hero) : []
  return <section className="life-stage" aria-label={t('lifeStage.title')}>
    <div className="life-stage-top">
      <strong>{t(`family.band.${stage.id}`)}</strong>
      <span className="muted small">{ages(stage)}</span>
      <span className="chips">
        <Chip tone={stage.physical >= 0.9 ? 'good' : stage.physical >= 0.7 ? 'warn' : 'bad'}>{t('lifeStage.physical', { percent: percent(stage.physical) })}</Chip>
        <Chip tone={stage.mental >= 0.9 ? 'good' : stage.mental >= 0.7 ? 'warn' : 'bad'}>{t('lifeStage.mental', { percent: percent(stage.mental) })}</Chip>
      </span>
    </div>
    <ol className="life-stage-line">
      {lifeStages.map((entry, index) => <li key={entry.id} className={`${index === at ? 'now' : index < at ? 'past' : ''}${entry === peak.stage ? ' peak' : ''}`} aria-current={index === at ? 'step' : undefined}>
        <i style={{ height: `${Math.round(6 + 20 * (entry.physical + entry.mental) / 2)}px` }} />
        <span>{t(`family.band.${entry.id}`)}</span>
      </li>)}
    </ol>
    <p className="small">{t(`lifeStage.about.${stage.id}`)}</p>
    <p className="muted small">{t('lifeStage.peak', { class: t(`class.${hero.classId}`), stat: t(`stat.${peak.stat}`), stage: t(`family.band.${peak.stage.id}`), ages: ages(peak.stage) })}</p>
    {living && next ? <div className="life-stage-next">
      <span className="small">{t('lifeStage.next', { stage: t(`family.band.${next.id}`), age: next.min, hours: Math.max(1, Math.ceil(playUntilStage(save, hero.age) / 3_600_000)) })}</span>
      {change.length > 0 ? <span className="chips">{change.map(({ stat, by }) => <Chip key={stat} tone={by > 0 ? 'good' : 'bad'}>{t(`stat.${stat}`)} {by > 0 ? `+${by}` : `−${-by}`}</Chip>)}</span> : null}
    </div> : null}
  </section>
}
