import { Play } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { busyHeroIds, dungeons, type GameState } from '../../core'
import { canDeploy } from '../../core/hero'
import { expeditionSlots } from '../../core/game'
import { Chip, needsWarning } from './kit'

export type QuickRow = { presetId: string; number: number; dungeonId: string; warn: boolean; members: number }

// Parties at home that went somewhere before: send each back to the same
// dungeon in one tap from the village (2026-12-01).
export function quickRows(save: GameState): QuickRow[] {
  const away = busyHeroIds(save)
  const known = new Set(dungeons.map(({ id }) => id))
  return save.presets.flatMap((preset, index) => {
    const heroes = preset.slots.map((slot) => save.roster.find((hero) => hero.id === slot.id)).filter((hero) => hero != null)
    const fit = heroes.filter((hero) => hero.condition !== 'dead')
    if (fit.length === 0 || preset.slots.some((slot) => away.has(slot.id))) return []
    const last = save.history.find((report) => report.presetId === preset.id && report.dungeonId && known.has(report.dungeonId))
    if (!last?.dungeonId) return []
    return [{ presetId: preset.id, number: index + 1, dungeonId: last.dungeonId, warn: heroes.some((hero) => !canDeploy(hero) || needsWarning(hero)), members: fit.length }]
  })
}

export function QuickDepartCard({ save, onGo }: { save: GameState; onGo: (presetId: string, dungeonId: string) => void }) {
  const { t } = useTranslation()
  const rows = quickRows(save)
  if (rows.length === 0) return null
  const full = save.expeditions.length >= expeditionSlots(save.buildings.guild)
  return (
    <aside className="guide quick-depart">
      <span className="guide-tag">{t('quick.tag')}</span>
      {rows.map((row) => (
        <div key={row.presetId} className="quick-row">
          <span className="quick-name">
            <strong>{t('battle.preset', { number: row.number })}</strong>
            <span className="muted">{t(`dungeon.${row.dungeonId}.name`)}</span>
          </span>
          {row.warn ? <Chip tone="warn">{t('quick.warn')}</Chip> : null}
          <button type="button" className="btn tiny gold" disabled={full} title={full ? t('quick.full') : undefined} onClick={() => onGo(row.presetId, row.dungeonId)}>
            <Play size={12} aria-hidden="true" /> {t('quick.go')}
          </button>
        </div>
      ))}
      {full ? <span className="muted quick-full">{t('quick.full')}</span> : null}
    </aside>
  )
}
