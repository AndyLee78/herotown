import { useMemo } from 'react'
import { FlaskConical, NotebookPen, Search, Star, Swords } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { ANSWERS, analyzeDefeat, answerOpen, DAMAGE_KINDS, timelineOf, type Answer, type Attempt, type CauseId, type UnitRef } from '../../core/analysis'
import { BASE_CLASSES, openClasses } from '../../core/hero'
import { dungeonById, monsterById } from '../../core/data'
import type { PartyPreset } from '../../core/game'
import { intelCost, intelRules, monsterStage, ordealChecks, scoutReport } from '../../core/intel'
import { plannedFloors } from '../../core/plan'
import { bossFloorOf, masteryRules, mockCost, starRule, totalStars, type Star as StarCount } from '../../core/mastery'
import { starTotal } from '../../core/codex'
import { seasonKey } from '../../core/nest'
import { squadRules } from '../../core/squad'
import type { DungeonReport, GameState, Hero } from '../../core'
import { Chip, Res } from './kit'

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
  // New classes' answers show once the class comes to the inn (Docs/combat-depth.md 7).
  const open = save ? openClasses(save) : BASE_CLASSES
  const answersFor = (id: CauseId) => ANSWERS[id].filter((answer) => answerOpen(answer, open))
  const nextAnswer = top ? (save ? answersFor(top.id).find((answer) => answerAtHand(save, answer)) : undefined) ?? answersFor(top.id)[0] : undefined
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
                  {answersFor(cause.id).map((answer) => {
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

// The scouting report before a trip (Docs/combat-depth.md 2).
export function ScoutReport({ save, dungeonId, heroes, preset, partyLabel, onBuy, now }: {
  save: GameState
  dungeonId: string
  // With the time, the raid and the abyss show the floors this run will meet.
  now?: number
  heroes: Hero[]
  preset?: PartyPreset
  partyLabel?: string
  onBuy?: () => void
}) {
  const { t } = useTranslation()
  const planned = now != null ? plannedFloors(save, dungeonId, now) : undefined
  const checks = scoutReport(save, dungeonId, heroes, preset, planned)
  const ordeals = ordealChecks(save, dungeonId, heroes, planned)
  const monsterIds = [...new Set((planned ?? dungeonById(dungeonId).floors).flatMap((floor) => floor.monsters))]
  const hidden = monsterIds.filter((id) => monsterStage(save, id, dungeonId) < 3).length
  const known = checks.filter((check) => check.known)
  const order: Record<string, number> = { bad: 0, warn: 1, good: 2, info: 3 }
  known.sort((a, b) => order[a.readiness]! - order[b.readiness]!)
  const bought = (save.intel ?? []).includes(dungeonId)
  return (
    <section className="card scout-report">
      <strong><Search size={15} aria-hidden="true" /> {t('intel.heading')}</strong>
      {heroes.length ? (partyLabel ? <span className="muted small">{t('intel.partyFor', { party: partyLabel })}</span> : null) : <span className="muted small">{t('intel.noParty')}</span>}
      {ordeals.length ? (
        <ul className="plain column ordeal-list">
          {ordeals.map((check) => {
            const tone = check.solved == null ? 'info' : check.solved ? 'good' : 'bad'
            const names = check.village.map((id) => save.roster.find((hero) => hero.id === id)?.name ?? '').filter(Boolean)
            return (
              <li key={`${check.id}-${check.grade}`} className={`threat threat-${tone}`}>
                <span className="threat-head">
                  <Chip tone={tone}>{t('ordeal.heading')} · {t(`ordeal.${check.id}.name`)}</Chip>
                  <span className="muted small">{t('ordeal.grade', { grade: check.grade })}</span>
                  {check.solved != null ? <span className="small">{t(check.solved ? 'ordeal.solved' : 'ordeal.unsolved')}</span> : null}
                </span>
                <span className="muted small">{t(`ordeal.${check.id}.open`)}</span>
                <span className="chips">
                  {check.lines.map((line) => <span key={line} className="answer">{t(`bloodline.${line}.name`)} {check.grade}</span>)}
                  {check.classes.map((id) => <span key={id} className="answer">{t(`class.${id}`)}</span>)}
                </span>
                <span className="muted small">{names.length ? t('ordeal.village', { names: names.join(', ') }) : t('ordeal.nobody')}</span>
              </li>
            )
          })}
          {ordeals.some((check) => check.grade >= 3) ? <li className="muted small">{t('ordeal.distinct')} · {t('ordeal.secret')}</li> : <li className="muted small">{t('ordeal.secret')}</li>}
        </ul>
      ) : null}
      <ul className="plain column">
        {known.map((check) => (
          <li key={check.id} className={`threat threat-${check.readiness}`}>
            <span className="threat-head">
              <Chip tone={check.readiness === 'good' ? 'good' : check.readiness === 'warn' ? 'warn' : check.readiness === 'bad' ? 'bad' : 'info'}>
                {t(`intel.threat.${check.id}.name`)}
              </Chip>
              {heroes.length && check.readiness !== 'info' ? <span className="small">{t(`intel.readiness.${check.readiness}`)}</span> : null}
              {check.monsters.length ? <span className="muted small">{check.monsters.map((id) => t(`enemy.${id}`)).join(', ')}</span> : null}
            </span>
            <span className="muted small">{t(`intel.threat.${check.id}.hint`)}</span>
            {check.answers.length ? (
              <span className="chips">
                {check.answers.map(({ answer, ready }) => (
                  <span key={`${answer.kind}-${answer.id}`} className={ready ? 'answer ready' : 'answer'}>
                    {ready ? '✓ ' : ''}{answerLabel(t, answer)}
                  </span>
                ))}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      {hidden > 0 && !bought ? (
        <>
          <p className="muted small">{t('intel.hiddenCount', { count: hidden })} · {t('intel.unknown')}</p>
          {onBuy && (save.buildings.guild ?? 0) >= intelRules.intelGuild ? (
            <button type="button" className="btn small" disabled={save.gold < intelCost(dungeonId)} onClick={onBuy}>
              {t('intel.buy')} <Res kind="gold" amount={intelCost(dungeonId)} light />
            </button>
          ) : onBuy ? <span className="muted small">{t('intel.needGuild')}</span> : null}
        </>
      ) : <p className="muted small">{t('intel.allKnown')}</p>}
    </section>
  )
}

export function StageChip({ save, id, dungeonId }: { save: GameState; id: string; dungeonId: string }) {
  const { t } = useTranslation()
  const stage = monsterStage(save, id, dungeonId)
  const study = save.bestiary?.[id] ?? { fights: 0, kills: 0 }
  const boss = monsterById(id).boss
  const hint = boss
    ? t('intel.stageHint.boss', { fights: study.fights })
    : t('intel.stageHint.regular', { kills: study.kills, known: intelRules.regular.known, studied: intelRules.regular.studied })
  return <span className={`chip stage stage-${stage}`} title={hint} tabIndex={0} aria-label={`${t(`intel.stage.${stage}`)} · ${hint}`}>{t(`intel.stage.${stage}`)}</span>
}

// Mastery stars at one dungeon (Docs/combat-depth.md 8-5).
export function MasteryCard({ save, dungeonId }: { save: GameState; dungeonId: string }) {
  const { t } = useTranslation()
  const rule = starRule(dungeonId)
  const have = save.mastery?.[dungeonId] ?? []
  const dungeon = dungeonById(dungeonId)
  const ruleText = rule ? t(`squad.rule.${rule}`, { age: squadRules.challenge.youngAge, size: squadRules.challenge.maxSize, level: dungeon.recommendedLevel, class: '' }) : ''
  const rows: { star: StarCount; text: string }[] = [
    { star: 1, text: t('mastery.star1') },
    { star: 2, text: t('mastery.star2') },
    ...(rule ? [{ star: 3 as StarCount, text: t('mastery.star3', { rule: ruleText }) }] : []),
  ]
  return (
    <section className="card mastery-card">
      <strong><Star size={15} aria-hidden="true" /> {t('mastery.heading')} <span className="muted small">· {t('mastery.village', { count: totalStars(save.mastery), total: starTotal() })}</span></strong>
      <ul className="plain column">
        {rows.map(({ star, text }) => (
          <li key={star} className={have.includes(star) ? 'done' : undefined}>
            <span className="stars">{'★'.repeat(star)}</span> {text}
            <span className="muted small"> · {have.includes(star) ? t('mastery.won') : t('mastery.reward', { fame: masteryRules.stars.fame[star - 1] })}</span>
          </li>
        ))}
      </ul>
      {rule && !have.includes(3) ? <span className="muted small">{t('mastery.conquerorHint', { title: t('deeds.names.conqueror'), count: 3 })}</span> : null}
    </section>
  )
}

// The war room: the boss's first phase on paper (Docs/combat-depth.md 8-3).
export function MockCard({ save, dungeonId, preset, partyLabel, onMock }: { save: GameState; dungeonId: string; preset?: PartyPreset; partyLabel?: string; onMock: () => void }) {
  const { t } = useTranslation()
  const plan = bossFloorOf(dungeonId)
  if (!plan) return null
  const stage = monsterStage(save, plan.bossId, dungeonId)
  const season = seasonKey(save.calendar)
  const used = save.mock?.season === season ? save.mock.used : 0
  const free = Math.max(0, save.buildings.guild - used)
  const cost = free > 0 ? 0 : mockCost(dungeonId)
  const last = save.mock?.last?.dungeonId === dungeonId ? save.mock.last : undefined
  const ready = save.buildings.guild >= 1 && stage >= masteryRules.mock.minStage && Boolean(preset?.slots.length)
  return (
    <section className="card mock-card">
      <strong><Swords size={15} aria-hidden="true" /> {t('mastery.mock.heading')}</strong>
      <span className="muted small">{t('mastery.mock.hint')}</span>
      {save.buildings.guild < 1 ? <span className="muted small">{t('mastery.mock.needGuild')}</span>
        : stage < masteryRules.mock.minStage ? <span className="muted small">{t('mastery.mock.needStage')}</span> : null}
      {last ? (
        <p className={last.passed ? 'mock-result good' : 'mock-result bad'}>
          {last.passed ? t('mastery.mock.passed', { boss: t(`enemy.${last.bossId}`) }) : t('mastery.mock.failed', { boss: t(`enemy.${last.bossId}`), dealt: Math.round(last.dealt * 100) })}
        </p>
      ) : null}
      <button type="button" className="btn small" disabled={!ready || save.gold < cost} onClick={onMock}>
        {t('mastery.mock.run', { party: partyLabel ?? '' })}{' '}
        {cost > 0 ? <Res kind="gold" amount={cost} light /> : <span className="small">{t('mastery.mock.free', { count: free })}</span>}
      </button>
    </section>
  )
}
