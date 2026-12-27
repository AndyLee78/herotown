import { Landmark } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { GameAction, GameState } from '../../core'
import { familyRules, mayorRules } from '../../core/data'
import { MAYOR_DUTIES, mayorCandidates, mayorOf, mayorRank, mayorTarget, type MayorReport } from '../../core/mayor'
import { Chip, Portrait, Window } from './kit'

// The mayor's seat (Docs/mayor.md, 2026-12-27): who keeps the village going
// while the player is away, how well, and with how much gold.
export function MayorSeat({ save, onAction }: { save: GameState; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const mayor = mayorOf(save)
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
          <select value={mayor?.id ?? ''} onChange={(event) => onAction({ type: 'setMayor', heroId: event.target.value || null })}>
            <option value="">{t('mayor.none')}</option>
            {mayorCandidates(save).map((hero) => (
              <option key={hero.id} value={hero.id}>{t('mayor.option', { name: hero.nickname ?? hero.name, rank: mayorRank(hero).rank, max: ranks })}</option>
            ))}
          </select>
        </label>
      </div>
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
