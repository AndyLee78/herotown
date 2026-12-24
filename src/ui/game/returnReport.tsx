import { xpToNext } from '../../core/hero'
import { useTranslation } from 'react-i18next'
import { dungeonById, dungeons, gearNeed, type DungeonReport, type GameState, type HeroGrowth, type VaultKey } from '../../core'
import { atLevelCap } from '../../core/growth'
import { Bar, Chip, Portrait, Res, VaultAmount, Window } from './kit'
import { GrowthAdvice, MissedChance, type GoTo } from './advice'
import { ChevronRight } from 'lucide-react'
import { TrailResult } from './trailCard'
import { QuestReport } from './questPanel'
import { RaidResult } from './raidGear'
import { DefeatAnalysisCard } from './analysisViews'
import { gameNow } from '../clock'

// The report a hand-sent party brings home (2026-12-01): how each hero grew,
// what the trip earned, and the way to the reward it left to pick.

export function pendingReturn(save: GameState): DungeonReport | null {
  for (const id of save.returns ?? []) {
    const record = save.history.find((entry) => entry.tripId === id)
    if (record) return record
  }
  return null
}

function GrowthLine({ save, entry, xp, strain = false }: { save: GameState; entry: HeroGrowth; xp: number; strain?: boolean }) {
  const { t } = useTranslation()
  const hero = save.roster.find((member) => member.id === entry.id)
  const max = xpToNext(entry.levelTo)
  const up = entry.levelTo > entry.levelFrom
  return (
    <li className={up ? 'growth-line up' : 'growth-line'}>
      {hero ? <Portrait hero={hero} /> : <span className="portrait" />}
      <span className="growth-main">
        <strong>{entry.name}</strong>
        <span className="growth-level">
          {up ? <>{t('ui.level', { level: entry.levelFrom })} → <b>{t('ui.level', { level: entry.levelTo })}</b> <span className="growth-up">{t('returnReport.levelUp')}</span></> : t('ui.level', { level: entry.levelTo })}
        </span>
        {entry.lost ? null : (
          <span className="growth-xp">
            {hero && atLevelCap(hero) ? <Bar value={1} max={1} tone="good" /> : <Bar value={entry.xpTo} max={max} tone="info" />}
            <span className="muted">{hero && atLevelCap(hero) ? t('returnReport.mentor') : t('returnReport.xp', { xp })}</span>
          </span>
        )}
      </span>
      <span className="growth-side">
        {entry.skillPoints > 0 ? <Chip tone="good">{t('returnReport.skill', { count: entry.skillPoints })}</Chip> : null}
        {entry.lost ? <Chip tone="bad">{t('casualty.kind.lost')}</Chip>
          : entry.condition === 'dead' ? <Chip tone="bad">{t('casualty.kind.dead')}</Chip>
          : entry.condition !== 'healthy' ? <Chip tone={entry.condition === 'fatigued' ? 'warn' : 'bad'}>{t(strain && entry.condition === 'injured' ? 'condition.strained' : `condition.${entry.condition}`)}</Chip> : null}
      </span>
    </li>
  )
}

// A lost trip whose party wore less than the dungeon wants: send them to the smith (2026-12-08).
function GearShort({ save, record, onGo }: { save: GameState; record: DungeonReport; onGo: GoTo }) {
  const { t } = useTranslation()
  if (!record.dungeonId || !dungeons.some((entry) => entry.id === record.dungeonId)) return null
  const ids = new Set((record.growth ?? []).map((entry) => entry.id))
  const need = gearNeed(dungeonById(record.dungeonId), save.roster.filter((hero) => ids.has(hero.id)))
  if (!need || need.short.length === 0) return null
  return (
    <section className="growth-advice">
      <button type="button" className="advice-row" onClick={() => onGo('smith')}>
        <span>{t('returnReport.gearShort', { grade: t(`grade.${need.grade}`), count: need.short.length })}</span>
        <ChevronRight size={15} aria-hidden="true" />
      </button>
    </section>
  )
}

export function ReturnReport({ save, record, left, onRewards, onClose, onGo }: { save: GameState; record: DungeonReport; left: number; onRewards: (() => void) | null; onClose: () => void; onGo: GoTo }) {
  const { t } = useTranslation()
  const gained = record.gained
  const trial = record.defeatReason === 'ordeal'
  // Two raid parties can bring the boss down together though neither won alone.
  const won = record.victory || record.raid?.kind === 'felled'
  const materials = Object.entries(gained?.materials ?? {}).filter(([, amount]) => (amount ?? 0) > 0) as [keyof GameState['materials'], number][]
  return (
    <Window title={t('returnReport.title', { dungeon: t(`dungeon.${record.dungeonId}.name`) })} onClose={onClose} small>
      <div className="row">
        <Chip tone={won ? 'good' : 'bad'}>{t(won ? 'returnReport.win' : 'returnReport.lose')}</Chip>
        {gained ? (
          <span className="growth-gained">
            <Res kind="gold" amount={gained.gold} light />
            {materials.map(([kind, amount]) => <Res key={kind} kind={kind} amount={amount} light />)}
            {gained.fame > 0 ? <span className="muted">{t('returnReport.fame', { fame: gained.fame })}</span> : null}
            {(Object.entries(gained.vault ?? {}) as [VaultKey, number][]).filter(([, amount]) => amount > 0).map(([kind, amount]) => <VaultAmount key={kind} kind={kind} amount={`+${amount}`} />)}
          </span>
        ) : null}
      </div>
      {record.raid ? <RaidResult outcome={record.raid} /> : null}
      <ul className="growth-list">
        {(record.growth ?? []).map((entry) => <GrowthLine key={entry.id} save={save} entry={entry} xp={record.xp} strain={record.conditions.some((item) => item.id === entry.id && item.strain)} />)}
      </ul>
      {record.stars?.length ? <p className="stars-earned">{record.stars.map((star) => <span key={star}><span className="stars">{'★'.repeat(star)}</span> {t(`mastery.short${star}`)}</span>)}</p> : null}
      {record.tests?.length ? <p className="muted small">{t('mastery.testsMet', { tests: record.tests.map((id) => t(`intel.threat.${id}.name`)).join(', ') })}</p> : null}
      {/* A bloodline trial lost the trip: gear and tactics would not have helped, so only its answer is named (2026-12-12). */}
      {trial ? <p>{t('defeat.ordeal', { ordeals: (record.openOrdeals?.ids ?? []).map((id) => t(`ordeal.${id}.name`)).join(', ') })}</p> : null}
      {!won && !trial ? <DefeatAnalysisCard save={save} report={record} compact /> : null}
      {!won && !trial ? <GearShort save={save} record={record} onGo={onGo} /> : null}
      {record.trail ? <TrailResult outcome={record.trail} /> : null}
      {record.quests?.length ? <QuestReport events={record.quests} /> : null}
      {/* A hero lost or badly hurt: how to grow from it; otherwise what the haul is for (2026-12-02). */}
      {trial || (record.growth ?? []).some((entry) => entry.lost || entry.condition === 'dead' || entry.condition === 'critical')
        ? <GrowthAdvice save={save} report={record} onGo={onGo} />
        : <MissedChance save={save} now={gameNow()} onGo={onGo} />}
      <div className="actions">
        {onRewards ? <button type="button" className="btn gold" onClick={onRewards}>{t('returnReport.rewards')}</button> : null}
        <button type="button" className="btn" onClick={onClose}>{left > 0 ? t('returnReport.next', { count: left }) : t('returnReport.ok')}</button>
      </div>
    </Window>
  )
}
