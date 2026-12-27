import { Check, Landmark, Wand2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { GameAction, GameState } from '../../core'
import { familyRules, mayorRules } from '../../core/data'
import { MAYOR_DUTIES, mayorCandidates, mayorOf, mayorRank, mayorTarget, type MayorReport } from '../../core/mayor'
import { restMs, restsAfter, staffCost, staffMade } from '../../core/staff'
import { Chip, CostList, Portrait, Window, affordable, useNow } from './kit'

const DAYS = Math.round(restMs / 86_400_000)

// The mayor's staff (Docs/mayor.md, 2026-12-27): three steps, then who holds
// it, and whoever laid it down and has not long to live.
function StaffQuest({ save, onAction }: { save: GameState; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const now = useNow((save.staff?.resting ?? []).length > 0)
  const { step, wins, dungeonId } = save.staff ?? { step: 1, wins: 0, dungeonId: undefined }
  const { jobs, wins: need, firstDungeon } = mayorRules.staff
  const mayor = mayorOf(save)
  const old = mayor != null && mayor.age >= familyRules.oldAgeFrom
  const resting = (save.staff?.resting ?? []).flatMap(({ id, at }) => {
    const hero = save.retirees.find((retiree) => retiree.hero.id === id)?.hero
    return hero ? [{ hero, hours: Math.max(1, Math.ceil((at - now) / 3_600_000)) }] : []
  })
  const steps = [
    t('mayor.staff.trust', { count: Math.min(jobs, save.mayor?.nonce ?? 0), need: jobs }),
    step === 1 ? t('mayor.staff.branchLater') : t('mayor.staff.branch', { dungeon: t(`dungeon.${dungeonId ?? firstDungeon}.name`), count: Math.min(need, wins), need }),
    t('mayor.staff.carve'),
  ]
  return (
    <div className="mayor-staff">
      <strong><Wand2 size={16} aria-hidden="true" /> {t('mayor.staff.title')}</strong>
      {staffMade(save) ? (
        <span className="small">{!mayor ? t('mayor.staff.idle') : `${t('mayor.staff.held', { name: mayor.nickname ?? mayor.name })} ${t(old ? 'mayor.staff.heldOld' : 'mayor.staff.heldYoung', { days: DAYS, age: familyRules.oldAgeFrom })}`}</span>
      ) : (
        <>
          <span className="small">{t('mayor.staff.about')}</span>
          <ol>
            {steps.map((text, index) => (
              <li key={index} className={index + 1 < step ? 'done' : index + 1 === step ? 'now' : 'muted'} aria-current={index + 1 === step ? 'step' : undefined}>
                {index + 1 < step ? <Check size={14} aria-label={t('mayor.staff.done')} /> : null} {text}
                {index + 1 === step && step === 2 ? <span className="muted small"> {t('mayor.staff.branchNote')}</span> : null}
              </li>
            ))}
          </ol>
          {step === 3 ? (
            <div className="chips">
              <CostList cost={staffCost} save={save} />
              <button type="button" className="btn gold small" disabled={!affordable(staffCost, save) || !mayor} onClick={() => onAction({ type: 'carveStaff' })}>{t('mayor.staff.make')}</button>
            </div>
          ) : null}
        </>
      )}
      {resting.map(({ hero, hours }) => (
        <span key={hero.id} className="small mayor-resting">{t('mayor.staff.resting', { name: hero.nickname ?? hero.name, left: hours >= 48 ? t('mayor.staff.days', { count: Math.ceil(hours / 24) }) : t('mayor.staff.hours', { count: hours }) })}</span>
      ))}
    </div>
  )
}

// The mayor's seat (Docs/mayor.md, 2026-12-27): who keeps the village going
// while the player is away, how well, and with how much gold.
export function MayorSeat({ save, onAction }: { save: GameState; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const mayor = mayorOf(save)
  // Someone else picked while an old mayor holds the staff: asked first.
  const [asking, setAsking] = useState<string | null>(null)
  const pick = (id: string) => (restsAfter(save) && id !== mayor?.id ? setAsking(id) : onAction({ type: 'setMayor', heroId: id || null }))
  const off = save.mayor?.off ?? []
  const rank = mayor ? mayorRank(mayor) : null
  const ranks = mayorRules.ranks.length
  const stats = mayorRules.stats.map((key) => t(`stat.${key}`)).join(' · ')
  return (
    <section className="card column mayor-seat">
      <h3 className="section-title"><Landmark size={18} aria-hidden="true" /> {t('mayor.title')}</h3>
      <p className="muted small">{t('mayor.hint', { minutes: mayorRules.awayAfterMs / 60_000 })}</p>
      <div className="mayor-who">
        {mayor ? <Portrait hero={mayor} /> : null}
        <label className="field">
          <span>{t('mayor.pick')}</span>
          <select value={asking ?? mayor?.id ?? ''} onChange={(event) => pick(event.target.value)}>
            <option value="">{t('mayor.none')}</option>
            {mayorCandidates(save).map((hero) => (
              <option key={hero.id} value={hero.id}>{t('mayor.option', { name: hero.nickname ?? hero.name, rank: mayorRank(hero).rank, max: ranks })}</option>
            ))}
          </select>
        </label>
      </div>
      {asking != null && mayor && restsAfter(save) ? (
        <div className="column rare-confirm" role="group" aria-label={t('mayor.staff.ask', { name: mayor.nickname ?? mayor.name })}>
          <strong>{t('mayor.staff.ask', { name: mayor.nickname ?? mayor.name })}</strong>
          <span className="small">{t('mayor.staff.askNote', { days: DAYS })}</span>
          <div className="chips">
            <button type="button" className="btn small" onClick={() => { setAsking(null); onAction({ type: 'setMayor', heroId: asking || null }) }}>{t('mayor.staff.askYes')}</button>
            <button type="button" className="btn primary small" onClick={() => setAsking(null)}>{t('mayor.staff.askNo')}</button>
          </div>
        </div>
      ) : null}
      {mayor || save.staff ? <StaffQuest save={save} onAction={onAction} /> : null}
      {mayor && rank ? (
        <>
          <div className="chips">
            <Chip tone="info">{t('mayor.rank', { rank: rank.rank, max: ranks })}</Chip>
            <Chip>{t('mayor.jobs', { count: rank.jobs })}</Chip>
            <Chip>{t(`mayor.eye.${rank.rank}`)}</Chip>
          </div>
          {MAYOR_DUTIES.map((duty) => (
            <label key={duty} className="toggle">
              <input type="checkbox" role="switch" checked={!off.includes(duty)} onChange={(event) => onAction({ type: 'planMayor', duty, on: event.currentTarget.checked })} />
              <span>{t(`mayor.duty.${duty}`, { count: mayorTarget(save), day: mayorRules.hire.perDay })}</span>
            </label>
          ))}
          <label className="field">
            <span>{t('mayor.budget')}</span>
            <select value={save.mayor?.budget ?? mayorRules.budget} onChange={(event) => onAction({ type: 'planMayor', budget: Number(event.target.value) })}>
              {mayorRules.budgets.map((gold) => <option key={gold} value={gold}>{t('mayor.gold', { gold: gold.toLocaleString() })}</option>)}
            </select>
          </label>
          <p className="muted small">{t('mayor.limits')}</p>
        </>
      ) : null}
      <p className="muted small">{t('mayor.stats', { stats })}</p>
      <p className="muted small">{t('mayor.ageing', { years: mayorRules.awayAdultTurns, hours: familyRules.ageEveryMs / 3_600_000 })}</p>
    </section>
  )
}

function reportOf(save: GameState): MayorReport | null {
  return save.mayor?.report ?? null
}

// What the mayor did, inside the absence report or a window of its own.
export function MayorReportCard({ save }: { save: GameState }) {
  const { t } = useTranslation()
  const report = reportOf(save)
  if (!report) return null
  const mayor = mayorOf(save)
  return (
    <section className="card column mayor-report">
      <strong>{mayor ? t('mayor.reportBy', { name: mayor.nickname ?? mayor.name }) : t('mayor.report')}</strong>
      {report.wed.length ? <span>{t('mayor.did.wed', { names: report.wed.map((pair) => pair.join(' ♥ ')).join(', ') })}</span> : null}
      {report.hired.length ? <span>{t('mayor.did.hire', { names: report.hired.join(', ') })}</span> : null}
      {report.trained.length ? <span>{t('mayor.did.drill', { names: report.trained.join(', ') })}</span> : null}
      {report.spent > 0 ? <span>{t('mayor.spent', { gold: report.spent.toLocaleString() })}</span> : null}
      {save.staff?.step === 2 && save.staff.wins === 0 ? <span className="mayor-tale"><Wand2 size={15} aria-hidden="true" /> {t('mayor.staff.tale', { dungeon: t(`dungeon.${save.staff.dungeonId ?? mayorRules.staff.firstDungeon}.name`), need: mayorRules.staff.wins })}</span> : null}
    </section>
  )
}

// With the game left open there is no absence report, so this tells it.
export function MayorWindow({ save, onSeat, onClose }: { save: GameState; onSeat: () => void; onClose: () => void }) {
  const { t } = useTranslation()
  return (
    <Window title={t('mayor.newsTitle')} icon={<Landmark size={22} color="#6b4a7a" aria-hidden="true" />} onClose={onClose} small>
      <div className="column">
        <MayorReportCard save={save} />
        <div className="actions">
          <button type="button" className="btn" onClick={onSeat}>{t('mayor.seat')}</button>
          <button type="button" className="btn primary" onClick={onClose}>{t('mayor.ok')}</button>
        </div>
      </div>
    </Window>
  )
}
