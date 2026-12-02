import { useTranslation } from 'react-i18next'
import type { Casualty, GameState } from '../../core/game'
import { Chip, Window } from './kit'
import { GrowthAdvice, type GoTo } from './advice'

// Heroes who fell or came home badly hurt since the player last looked
// (2026-12-01): a fallen hero kept being sent out unnoticed.
export function CasualtyAlert({ save, onTemple, onHero, onClose, onGo }: { save: GameState; onTemple: () => void; onHero: (heroId: string) => void; onClose: () => void; onGo: GoTo }) {
  const { t } = useTranslation()
  const list = save.casualties ?? []
  const place = (entry: Casualty) => entry.dungeonId === 'invasion' ? t('casualty.invasion') : t(`dungeon.${entry.dungeonId}.name`)
  const reviving = list.some((entry) => entry.kind === 'dead' || entry.kind === 'critical')
  const report = save.history.find((record) => list.some((entry) => record.dungeonId === entry.dungeonId && ((record.growth ?? []).some((growth) => growth.id === entry.heroId) || record.units.some((unit) => unit.id === entry.heroId))))
  const first = list.find((entry) => entry.kind !== 'lost' && save.roster.some((hero) => hero.id === entry.heroId))
  return (
    <Window title={t('casualty.title')} onClose={onClose} small>
      <ul className="casualty-list">
        {list.map((entry, index) => (
          <li key={`${entry.heroId}:${entry.at}:${index}`}>
            <Chip tone={entry.kind === 'critical' ? 'warn' : 'bad'}>{t(`casualty.kind.${entry.kind}`)}</Chip>
            <span>{t(`casualty.line.${entry.kind}`, { name: entry.name, place: place(entry) })}</span>
          </li>
        ))}
      </ul>
      <p className="muted">{t('casualty.hint')}</p>
      {/* The trip that went wrong, read for how to grow from it (2026-12-02). */}
      {report ? <GrowthAdvice save={save} report={report} onGo={onGo} /> : null}
      <div className="actions">
        {reviving && save.buildings.temple > 0 ? <button type="button" className="btn gold" onClick={onTemple}>{t('casualty.temple')}</button> : null}
        {first ? <button type="button" className="btn" onClick={() => onHero(first.heroId)}>{t('casualty.hero')}</button> : null}
        <button type="button" className="btn" onClick={onClose}>{t('casualty.ok')}</button>
      </div>
    </Window>
  )
}
