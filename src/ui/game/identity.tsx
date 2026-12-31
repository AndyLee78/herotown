import { Sparkles } from 'lucide-react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { busyHeroIds, canLearn, resetCost, resetCount, canLearnUltimate, forgetUltimateCost, lessonGold, lessonTime, ultimateLevel, ultimateRules, ultimatesOf, type UltimateDef, classById, giftEffect, giftRules, giftStageOf, combatRules, masteries, monsterById, personalityOf, personalityRules, skillPrerequisite, suitedBranches, trainingRules, type DungeonReport, type GameAction, type GameState, type Hero, type SkillEffect } from '../../core'
import { gameNow } from '../clock'
import { affordable, Chip, CostList, Res, useNow, useSideways, waitLabel, Window } from './kit'
import { useState } from 'react'
import { createPortal } from 'react-dom'

export function GiftBadge({ hero, compact = false }: { hero: Hero; compact?: boolean }) {
  const { t } = useTranslation()
  if (!hero.gift) return null
  const stage = giftStageOf(hero)
  const name = giftName(t, hero.gift, stage)
  const description = [t(`gift.${hero.gift}.description`), stage > 1 ? t('gift.stage', { stage, effects: giftStageText(t, hero.gift, stage) }) : ''].filter(Boolean).join(' ')
  const label = <><Sparkles size={13} aria-hidden="true" /> {name}</>
  return compact ? <span className={`chip warn${stage > 1 ? ' gift-strong' : ''}`} title={description}>{label}</span> :
    <details className="gift-details"><summary className={`chip warn${stage > 1 ? ' gift-strong' : ''}`}>{label}</summary><span>{description}</span></details>
}

const ROMAN = ['', '', ' II', ' III']

// A gift's name with its stage: 불굴, 불굴 II, 불굴 III (Docs/bloodline.md 6.3).
export function giftName(t: TFunction, gift: string, stage = 1) {
  return `${t(`gift.${gift}.name`)}${ROMAN[stage] ?? ''}`
}

// What a stronger gift does in full, in words.
function giftStageText(t: TFunction, gift: NonNullable<Hero['gift']>, stage: number) {
  const index = stage - 1
  const extra =
    gift === 'lateBloomer' ? t('gift.bloom', { level: giftRules.lateBloomerLevelByStage[index], percent: Math.round(giftRules.lateBloomerXpByStage[index]! * 100) }) :
    gift === 'heroBlood' ? t('gift.bloodLift', { value: giftRules.heroBloodByStage[index] }) :
    gift === 'guardian' ? t('gift.angelLift', { percent: Math.round(giftRules.guardianHpByStage[index]! * 100) }) : ''
  return [extra, describe(giftEffect(gift, stage), t)].filter(Boolean).join(' · ')
}

// An ultimate in words: what it does, then its extras.
export function describeUltimate(ult: UltimateDef, t: TFunction): string {
  const pct = (value: number | undefined) => Math.round((value ?? 0) * 100)
  const parts = [t(`ultimate.act.${ult.act}`, { power: ult.power, percent: pct(ult.share) })]
  if (ult.stun) parts.push(t('ultimate.extra.stun'))
  if (ult.slow) parts.push(t('ultimate.extra.slow'))
  if (ult.weaken) parts.push(t('ultimate.extra.weaken'))
  if (ult.burn) parts.push(t('ultimate.extra.burn', { value: ult.burn }))
  if (ult.dot) parts.push(t('ultimate.extra.dot', { value: ult.dot }))
  if (ult.execute) parts.push(t('ultimate.extra.execute', { percent: pct(ult.execute) }))
  if (ult.raise) parts.push(t('ultimate.extra.raise', { percent: pct(ult.raise) }))
  if (ult.cleanse) parts.push(t('ultimate.extra.cleanse'))
  if (ult.attack) parts.push(t('ultimate.extra.attack', { percent: pct(ult.attack) }))
  if (ult.crit) parts.push(t('ultimate.extra.crit', { percent: pct(ult.crit) }))
  if (ult.speed) parts.push(t('ultimate.extra.speed', { percent: pct(ult.speed) }))
  if (ult.guard) parts.push(t('ultimate.extra.guard', { percent: pct(ult.guard) }))
  if (ult.taunt) parts.push(t('ultimate.extra.taunt'))
  return parts.join(' · ')
}

function describe(effect: SkillEffect | undefined, t: TFunction) {
  return Object.entries(effect ?? {}).filter(([, value]) => value != null && value !== false).map(([key, value]) =>
    // A drawback (berserk's fury lowers guard) reads as a plus, not "−-3%".
    typeof value === 'number' && value < 0 && key === 'guard'
      ? t('identity.effect.guardDrop', { percent: Math.round(-value * 100) })
      : t(`identity.effect.${key}`, { value, percent: typeof value === 'number' ? Math.round(value * 100) : 0 })).join(' · ')
}

export function SkillTree({ hero, save, editable, onAction }: { hero: Hero; save: GameState; editable: boolean; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const klass = classById(hero.classId)
  const mastered = masteries(hero)
  const suited = suitedBranches(personalityOf(hero))
  const skillName = (id: string) => t(`skill.${id}`, { defaultValue: t(`identity.skill.${id}`) })
  function row(skill: (typeof klass.skills)[number]) {
    const innate = skill.branch == null
    const learned = hero.learned.includes(skill.id)
    const before = skillPrerequisite(hero.classId, skill.id)
    const locked = before != null && !hero.learned.includes(before)
    const when = skill.when
    const effect = describe(skill.effect, t)
    const conditions = when ? [
      when.personality && t(`personality.names.${when.personality}`),
      when.withClass && t('identity.withClass', { name: t(`class.${when.withClass}`) }),
      when.bonded && t('identity.bonded'),
      when.moraleAbove != null && t('identity.moraleAbove', { value: when.moraleAbove }),
      when.moraleBelow != null && t('identity.moraleBelow', { value: when.moraleBelow }),
    ].filter(Boolean).join(' · ') : ''
    return <li key={skill.id} className={locked ? 'skill-row locked' : 'skill-row'}>
      <div className="skill-row-body">
        <strong>{skill.tier ? `${skill.tier}. ` : ''}{skillName(skill.id)}</strong>
        {effect && <span className="muted">{effect}</span>}
        {when && <span className="muted">{t('identity.condition', { condition: conditions, effect: describe(when.bonus, t) })}</span>}
      </div>
      <span className="skill-row-actions">
        {innate ? <Chip tone="info">{t('skill.innate')}</Chip> : learned ? <Chip tone="good">{t('hero.learned')}</Chip> :
          locked ? <Chip>{t('identity.requires', { skill: skillName(before) })}</Chip> :
          <button type="button" className="btn small" disabled={!editable || hero.skillPoints < 1 || !canLearn(hero, skill.id)} onClick={() => onAction({ type: 'learn', id: hero.id, skillId: skill.id })}>{t('action.learn')}</button>}
      </span>
    </li>
  }
  const ultimates = ultimatesOf(hero.classId)
  const sideways = useSideways()
  const now = useNow(save.drills.some((drill) => drill.heroId === hero.id && drill.ultimate))
  // A branch's ultimate (Docs/ultimates.md): one a hero, at Lv30 with the branch finished.
  function ultimateRow(ult: UltimateDef) {
    const held = hero.ultimate === ult.id
    const other = hero.ultimate != null && !held
    // Learning one is a lesson at the training ground (2026-12-08).
    const lesson = save.drills.find((drill) => drill.heroId === hero.id && drill.ultimate)
    const slotFree = save.buildings.training >= 1 && save.drills.length < save.buildings.training && !busyHeroIds(save).has(hero.id)
    const status = held ? <Chip tone="good">{t('hero.learned')}</Chip>
      : other ? <Chip>{t('ultimate.other')}</Chip>
      : lesson?.ultimate === ult.id ? <Chip tone="info">{t('ultimate.studying', { time: waitLabel(Math.max(0, lesson.finishAt - now)) })}</Chip>
      : lesson ? <Chip>{t('ultimate.other')}</Chip>
      : canLearnUltimate(hero, ult.id) ? (save.buildings.training < 1 ? <Chip>{t('ultimate.needsTraining')}</Chip>
        : <button type="button" className="btn small gold" disabled={!editable || !slotFree || save.gold < lessonGold()} title={slotFree ? undefined : t('ultimate.noSlot')}
          onClick={() => onAction({ type: 'learnUltimate', heroId: hero.id, ultimateId: ult.id, now: gameNow() })}>
          {t('ultimate.study', { time: waitLabel(lessonTime(save)) })} <Res kind="gold" amount={lessonGold()} light />
        </button>)
      : <Chip>{t('ultimate.needs', { level: ultimateLevel() })}</Chip>
    return <div className={held ? 'ultimate-row held' : 'ultimate-row'}>
      <div className="skill-row-body">
        <span className="ultimate-tag">{t('ultimate.tag')}</span>
        <strong>{t(`ultimate.name.${ult.id}`)}</strong>
        <span className="muted">{describeUltimate(ult, t)}</span>
        <span className="muted small">{t(`ultimate.when.${ult.act === 'heal' || ult.act === 'shield' ? ult.act : 'turn'}`, { at: ultimateRules.at, heal: Math.round(ultimateRules.healBelow * 100), shield: Math.round(ultimateRules.shieldBelow * 100) })}</span>
      </div>
      <span className="skill-row-actions">
        {status}
        {held && editable && save.buildings.training >= 1 ? <button type="button" className="btn small" disabled={save.gold < forgetUltimateCost()} onClick={() => onAction({ type: 'forgetUltimate', heroId: hero.id })}>
          {t('action.forget')} <Res kind="gold" amount={forgetUltimateCost()} light />
        </button> : null}
      </span>
    </div>
  }
  return <section className="column">
    <h3 className="section-title">{t('label.skills')} <Chip>{t('hero.points', { count: hero.skillPoints })}</Chip></h3>
    <p className="muted">{t('identity.picks', { levels: trainingRules.pickLevels.map((level) => `Lv${level}`).join(' · '), picks: trainingRules.pickLevels.length, total: klass.skills.length - 1 })}</p>
    <ul className="plain">{klass.skills.filter(({ branch }) => branch == null).map(row)}</ul>
    <div className="skill-branches">{klass.branches.map((branch, index) => {
      const skills = klass.skills.filter((skill) => skill.branch === index)
      const name = <strong>{t(`identity.branch.${branch.id}`)}</strong>
      const suits = suited.includes(branch.id) ? <Chip tone="good">{t('identity.affinity', { percent: Math.round((personalityRules.affinityScale - 1) * 100) })}</Chip> : null
      const body = <>
        <ul className="plain">{skills.map(row)}</ul>
        <strong>{t(`identity.mastery.${branch.id}`)}</strong>
        <span>{describe(branch.mastery, t)}</span>
        <Chip tone={mastered.includes(branch.id) ? 'good' : undefined}>{t(mastered.includes(branch.id) ? 'identity.active' : 'identity.completeBranch')}</Chip>
        {ultimates[index] ? ultimateRow(ultimates[index]!) : null}
      </>
      if (!sideways) return <article className="card column" key={branch.id}>{name}{suits}{body}</article>
      // On a sideways phone each branch folds to one line that tells how far
      // it is and whether something can be learned now (2026-12-31).
      const known = skills.filter((skill) => hero.learned.includes(skill.id)).length
      const open = editable && hero.skillPoints > 0 && skills.some((skill) => !hero.learned.includes(skill.id) && canLearn(hero, skill.id))
      return <details className="fold skill-branch" key={branch.id}>
        <summary>{name}<span className="chips">
          {suits}
          {open ? <Chip tone="warn">{t('action.learn')}</Chip> : null}
          <Chip tone={known === skills.length ? 'good' : undefined}>{t('hero.learned')} {known}/{skills.length}</Chip>
        </span></summary>
        <div className="column">{body}</div>
      </details>
    })}</div>
    {editable && save.buildings.training >= 1 ? <SkillReset hero={hero} save={save} onAction={onAction} /> : null}
  </section>
}

// One button under the skills unlearns every pick and the ultimate
// (2026-12-10); what it does and costs is told in a window it opens.
function SkillReset({ hero, save, onAction }: { hero: Hero; save: GameState; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const count = resetCount(hero)
  const cost = resetCost(hero)
  const ok = count > 0 && affordable(cost, save)
  return <div className="skill-reset">
    <button type="button" className="btn small" disabled={count === 0} title={count === 0 ? t('skillReset.none') : undefined} onClick={() => setOpen(true)}>
      {t('skillReset.title')}
    </button>
    {open ? createPortal(<Window title={t('skillReset.title')} onClose={() => setOpen(false)} small>
      <div className="column skill-reset-window">
        <p>{t('skillReset.hint')}</p>
        <p className="muted small">{t('skillReset.source', { tier: trainingRules.reset.drop.fromTier })}</p>
        <p className="small">{t('skillReset.have', { count: save.vault.lethe })}</p>
        <div className="skill-reset-cost"><CostList cost={cost} save={save} /></div>
        <p className="skill-reset-warn">{t('skillReset.confirm', { count })}</p>
        <div className="actions">
          <button type="button" className="btn" onClick={() => setOpen(false)}>{t('skillReset.cancel')}</button>
          <button type="button" className="btn gold" disabled={!ok} onClick={() => { setOpen(false); onAction({ type: 'resetSkills', heroId: hero.id }) }}>{t('skillReset.yes')}</button>
        </div>
      </div>
    </Window>, document.body) : null}
  </div>
}

export function MonsterIdentity({ id }: { id: string }) {
  const { t } = useTranslation()
  const monster = monsterById(id)
  const tags = [...(monster.traits ?? []), ...(monster.boss ? ['steadfast', ...(monster.tier >= combatRules.enrageTier ? ['enrage'] : [])] : [])]
  return <span className="chips">
    {monster.kind && <span className="chip">{t(`monsterKind.${monster.kind}`)}</span>}
    {tags.map((tag) => <span className="chip monster-trait" key={tag} tabIndex={0} title={t(`monsterTrait.${tag}.description`)} aria-label={t(`monsterTrait.${tag}.description`)}>
      <span aria-hidden="true">{({ armor: '◆', evasive: '↝', nodot: '⊘', fireproof: '♨', healer: '✚', thorns: '✦', purge: '↻', steadfast: '⛨', enrage: '⚡' } as Record<string, string>)[tag]}</span> {t(`monsterTrait.${tag}.name`)}
    </span>)}
  </span>
}

export function EliteMonsters({ report }: { report: DungeonReport }) {
  const { t } = useTranslation()
  const elites = [...new Set(report.floors?.flatMap((floor) => floor.filter((unit) => unit.elite).map((unit) => unit.refId)) ?? [])]
  return elites.length ? <span className="chips">{elites.map((id) => <Chip key={id} tone="warn">{t('identity.elite', { name: t(`enemy.${id}`) })}</Chip>)}</span> : null
}
