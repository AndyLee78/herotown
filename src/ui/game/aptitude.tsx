import { useTranslation } from 'react-i18next'
import { aptitudeGrade, aptitudeOf, keyStats } from '../../core/hero'
import type { Hero, StatKey } from '../../core/types'

// Aptitude on screen (Docs/growth.md, 2026-12-09): a letter for how fast a
// stat grows, and the two stats a class fights with, so heroes of one level
// can be told apart at a glance.
export function GradeBadge({ value }: { value: number }) {
  const { t } = useTranslation()
  const grade = aptitudeGrade(value)
  return (
    <span className={`apt-grade g-${grade}`} title={t('aptitude.title', { grade, rate: value.toFixed(2) })}>
      {grade}
    </span>
  )
}

export function KeyStats({ hero }: { hero: Hero }) {
  const { t } = useTranslation()
  const aptitude = aptitudeOf(hero)
  return (
    <span className="key-stats">
      {keyStats(hero.classId).map((key: StatKey) => (
        <span key={key} className="key-stat">
          {t(`stat.${key}`)} {hero.stats[key]}
          <GradeBadge value={aptitude[key]} />
        </span>
      ))}
    </span>
  )
}
