import { useMemo } from 'react'
import { FlaskConical, NotebookPen, Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { ANSWERS, analyzeDefeat, DAMAGE_KINDS, timelineOf, type Answer, type Attempt, type UnitRef } from '../../core/analysis'
import type { DungeonReport, GameState } from '../../core'
import { Chip } from './kit'

// Defeat analysis, research notes and the replay timeline
// (Docs/combat-depth.md 3 and 8-2, 2026-12-03).

function unitLabel(t: TFunction, unit: UnitRef | undefined): string {
  if (!unit) return ''
  if (unit.name) return unit.name
  if (unit.key) return unit.index ? t('unit.indexed', { name: t(unit.key), index: unit.index }) : t(unit.key)
  return unit.id
}

export function answerLabel(t: TFunction, answer: Answer): string {
  switch (answer.kind) {
    case 'potion': return t(`potion.${answer.id}`)
    case 'trinket': return t(`item.trinket.${answer.id}`)
    case 'skill': {
      const [classId] = answer.id.split('.')
      return `${t(`class.${classId}`)} · ${t(`skill.${answer.id}`, { defaultValue: t(`identity.skill.${answer.id}`) })}`
    }
    case 'class': return t(`class.${answer.id}`)
    case 'tactic': return t(`analysis.tactic.${answer.id}`)
    case 'place': return t(`analysis.place.${answer.id}`)
  }
}

// Whether the village already has this answer at hand.
export function answerAtHand(save: GameState, answer: Answer): boolean {
  switch (answer.kind) {
    case 'potion': return (save.potions?.[answer.id] ?? 0) > 0
    case 'trinket': {
      const recipe = `trinket.${answer.id}`
      return save.stash.some((item) => item.recipeId === recipe) || save.roster.some((hero) => hero.gear.some((item) => item.recipeId === recipe))
    }
    case 'skill': return save.roster.some((hero) => hero.learned.includes(answer.id))
    case 'class': return save.roster.some((hero) => hero.classId === answer.id)
    case 'tactic': return true
    case 'place': return (save.buildings[answer.id as keyof GameState['buildings']] ?? 0) > 0
  }
}

export function DefeatAnalysisCard({ save, report, compact = false, onJump }: { save?: GameState; report: DungeonReport; compact?: boolean; onJump?: (log: number) => void }) {
  const { t } = useTranslation()
  const analysis = useMemo(() => analyzeDefeat(report), [report])
  if (!analysis) return null
  const { floor, floors } = analysis
  const where = analysis.outcome === 'retreat' ? 'retreated' : analysis.outcome === 'timeout' ? 'timedOut' : analysis.bossFloor && floor === floors ? 'whereBoss' : 'where'
  const down = analysis.firstDown
  const top = analysis.causes[0]
  const nextAnswer = top ? (save ? ANSWERS[top.id].find((answer) => answerAtHand(save, answer)) : undefined) ?? ANSWERS[top.id][0] : undefined
  const kinds = DAMAGE_KINDS.filter((kind) => analysis.damage[kind] > 0).sort((a, b) => analysis.damage[b] - analysis.damage[a])
  return (
    <section className="card defeat-analysis">
      <strong><Search size={15} aria-hidden="true" /> {t('analysis.heading')}</strong>
      <p>{t(`analysis.${where}`, { floor, floors })}</p>
      {down ? (
        <p>
          {t(down.by && down.by.id !== down.hero.id ? 'analysis.firstDown' : 'analysis.firstDownSelf', {
            hero: unitLabel(t, down.hero), by: unitLabel(t, down.by), kind: t(`analysis.damage.${down.kind}`), amount: down.amount,
          })}
          {onJump ? <> <button type="button" className="btn tiny" onClick={() => onJump(down.log)}>{t('analysis.jump')}</button></> : null}
        </p>
      ) : null}
      {analysis.boss ? <p>{t('analysis.bossLeft', { boss: unitLabel(t, analysis.boss.ref), left: Math.round(analysis.boss.left * 100) })}</p>
        : analysis.enemiesLeft > 0 ? <p>{t('analysis.enemiesLeft', { left: Math.round(analysis.enemiesLeft * 100) })}</p> : null}
      {!compact && analysis.taken > 0 ? (
        <div className="damage-split">
          <span className="muted small">{t('analysis.damageHeading')}</span>
          <span className="damage-bar" role="img" aria-label={kinds.map((kind) => `${t(`analysis.damage.${kind}`)} ${Math.round((analysis.damage[kind] / analysis.taken) * 100)}%`).join(', ')}>
            {kinds.map((kind) => <span key={kind} className={`dmg-${kind}`} style={{ width: `${(analysis.damage[kind] / analysis.taken) * 100}%` }} />)}
          </span>
          <span className="chips">
            {kinds.map((kind) => <span key={kind} className="dmg-legend"><i className={`dmg-${kind}`} />{t(`analysis.damage.${kind}`)} {Math.round((analysis.damage[kind] / analysis.taken) * 100)}%</span>)}
          </span>
          <span className="muted small">{t('analysis.healed', { healed: analysis.healed, taken: analysis.taken, dealt: analysis.dealt })}</span>
          {analysis.lostTurns > 0 ? <span className="muted small">{t('analysis.lostTurns', { turns: analysis.lostTurns })}</span> : null}
        </div>
      ) : null}
      {analysis.causes.length ? (
        <>
          <span className="muted small">{t('analysis.causesHeading')}</span>
          <ol className="cause-list">
            {analysis.causes.map((cause) => (
              <li key={cause.id}>
                <span>{t(`analysis.cause.${cause.id}`, cause.params)}</span>
                <span className="chips">
                  {ANSWERS[cause.id].map((answer) => {
                    const have = save ? answerAtHand(save, answer) : false
                    return (
                      <Chip key={`${answer.kind}-${answer.id}`} tone={have ? 'good' : undefined}>
                        {t(`analysis.kind.${answer.kind}`)}: {answerLabel(t, answer)}{have && answer.kind !== 'tactic' ? ` ✓` : ''}
                      </Chip>
                    )
                  })}
                </span>
              </li>
            ))}
          </ol>
        </>
      ) : null}
      {nextAnswer ? <p className="next-try"><FlaskConical size={13} aria-hidden="true" /> {t('analysis.next', { answer: answerLabel(t, nextAnswer) })}</p> : null}
    </section>
  )
}

function compare(t: TFunction, now: Attempt, before: Attempt): string {
  if (now.bossLeft != null && before.bossLeft != null) {
    const diff = before.bossLeft - now.bossLeft
    if (diff >= 3) return t('analysis.notes.better', { diff })
    if (diff <= -3) return t('analysis.notes.worse', { diff: -diff })
    return t('analysis.notes.same')
  }
  if (now.floor !== before.floor) {
    return now.floor > before.floor ? t('analysis.notes.deeper', { diff: now.floor - before.floor }) : t('analysis.notes.same')
  }
  return t('analysis.notes.same')
}

export function ResearchNotes({ save, dungeonId }: { save: GameState; dungeonId: string }) {
  const { t } = useTranslation()
  const attempts = save.research?.[dungeonId] ?? []
  return (
    <section className="card research-notes">
      <strong><NotebookPen size={15} aria-hidden="true" /> {t('analysis.notes.heading')}</strong>
      {attempts.length === 0 ? <p className="muted">{t('analysis.notes.empty')}</p> : null}
      {attempts.length >= 2 && !attempts[0]!.victory ? <p>{compare(t, attempts[0]!, attempts[1]!)}</p> : null}
      <ul className="plain column">
        {attempts.map((attempt) => (
          <li key={attempt.at} className="attempt">
            <Chip tone={attempt.victory ? 'good' : 'bad'}>{t(attempt.victory ? 'analysis.notes.win' : 'analysis.notes.loss')}</Chip>
            <span className="muted small">{t('analysis.notes.level', { level: attempt.level })}</span>
            <span className="muted small">{attempt.classes.map((id) => t(`class.${id}`)).join(' · ')}</span>
            {!attempt.victory ? <span className="muted small">{attempt.bossLeft != null ? t('analysis.notes.boss', { left: attempt.bossLeft }) : t('analysis.notes.floor', { floor: attempt.floor, floors: attempt.floors })}</span> : null}
            {attempt.potions ? <span className="muted small">{Object.entries(attempt.potions).map(([id, count]) => `${t(`potion.${id}`)} ${count}`).join(' · ')}</span> : null}
            {attempt.causes.length ? <span className="small">{attempt.causes.map((cause) => t(`analysis.short.${cause}`)).join(' · ')}</span> : null}
          </li>
        ))}
      </ul>
    </section>
  )
}

const HERO_COLORS = ['#e0a33a', '#5fa8d3', '#8fc46a', '#c77dd6', '#e46f6f']

export function ReplayTimeline({ report, onJump }: { report: DungeonReport; onJump: (log: number) => void }) {
  const { t } = useTranslation()
  const line = useMemo(() => timelineOf(report), [report])
  if (!line.points.length || !line.heroes.length) return null
  const width = 600
  const height = 80
  const x = (log: number) => (line.length > 1 ? (log / (line.length - 1)) * width : 0)
  const y = (ratio: number) => 6 + (1 - ratio) * (height - 12)
  const names = new Map(report.units.map((unit) => [unit.id, unit.name]))
  const classes = new Map((report.party ?? []).map((hero) => [hero.id, hero.classId]))
  const pick = (event: React.MouseEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width))
    onJump(Math.round(ratio * (line.length - 1)))
  }
  return (
    <div className="replay-timeline">
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label={t('analysis.timeline')} onClick={pick}>
        {line.marks.map((mark, index) => (
          <line key={index} x1={x(mark.log)} x2={x(mark.log)} y1={0} y2={height} className={`tl-mark tl-${mark.kind}`}>
            <title>{t(`analysis.mark.${mark.kind}`, { name: mark.heroId ? names.get(mark.heroId) ?? '' : '' })}</title>
          </line>
        ))}
        {line.heroes.map((id, i) => (
          <polyline key={id} fill="none" stroke={HERO_COLORS[i % HERO_COLORS.length]} strokeWidth={1.6} vectorEffect="non-scaling-stroke"
            points={line.points.map((point) => `${x(point.log).toFixed(1)},${y(point.hp[i] ?? 0).toFixed(1)}`).join(' ')} />
        ))}
      </svg>
      <span className="tl-legend">
        {line.heroes.map((id, i) => (
          <span key={id}><i style={{ background: HERO_COLORS[i % HERO_COLORS.length] }} />{names.get(id) ?? id}{classes.get(id) ? ` (${t(`class.${classes.get(id)}`)})` : ''}</span>
        ))}
      </span>
      <span className="tl-marks">
        {line.marks.filter((mark) => mark.kind !== 'potion').slice(0, 12).map((mark, index) => (
          <button key={index} type="button" className={`btn tiny tl-chip tl-${mark.kind}`} onClick={() => onJump(mark.log)}>
            {t(`analysis.mark.${mark.kind}`, { name: mark.heroId ? names.get(mark.heroId) ?? '' : '' })}
          </button>
        ))}
      </span>
    </div>
  )
}
