import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { dungeonUnlocked, endgameRules, essenceUses, eventDungeonId, vaultSource, type GameState, type VaultKey, type VaultSource } from '../../core'
import type { Essence } from '../../core/types'
import { vaultKinds } from './kit'

// Where a short special resource comes from, and what an essence makes
// (2026-12-08): the smith and the special dungeons point at each other.

export type GoSpecial = (place: VaultSource['place']) => void

function dayNames(days: number[], language: string): string {
  // 2026-01-04 was a Sunday, so day 0 lands on it.
  const format = new Intl.DateTimeFormat(language, { weekday: 'short' })
  return [...days.filter((day) => day > 0), ...days.filter((day) => day === 0)].map((day) => format.format(new Date(2026, 0, 4 + day))).join('·')
}

export function sourceText(t: TFunction, language: string, kind: VaultKey): string | null {
  const source = vaultSource(kind)
  if (!source) return null
  const name = t(`vault.${kind}`)
  return source.place === 'weekday'
    ? t('vaultSource.weekday', { name, days: dayNames(source.days ?? [], language) })
    : t(`vaultSource.${source.place}`, { name })
}

// Whether the place is open yet, and the town level that opens it.
function placeOpen(save: GameState, place: VaultSource['place']): { open: boolean; town?: number } {
  if (place === 'weekday') return { open: dungeonUnlocked(save, 'trial_flame_1'), town: endgameRules.weekday.unlockTown }
  if (place === 'abyss') return { open: dungeonUnlocked(save, 'abyss'), town: endgameRules.abyss.unlockTown }
  if (place === 'raid') return { open: dungeonUnlocked(save, 'raid'), town: endgameRules.raid.unlockTown }
  if (place === 'event') return { open: dungeonUnlocked(save, eventDungeonId(save)), town: endgameRules.event.unlockTown }
  return { open: Boolean(save.squad) }
}

// Under a cost: each special resource that is short, where to get it, and a way there.
export function VaultSources({ cost, save, onGo }: { cost: { level?: number } & Partial<Record<VaultKey, number>>; save: GameState; onGo?: GoSpecial }) {
  const { t, i18n } = useTranslation()
  const short = vaultKinds.filter((kind) => (cost[kind] ?? 0) > (save.vault[kind] ?? 0))
  if (short.length === 0) return null
  return (
    <div className="vault-sources">
      {short.map((kind) => {
        const text = sourceText(t, i18n.language, kind)
        const place = vaultSource(kind)?.place
        if (!text || !place) return null
        const { open, town } = placeOpen(save, place)
        if (!open) return <span key={kind} className="muted small">{text}{town ? ` · ${t('vaultSource.opens', { level: town })}` : ''}</span>
        return onGo ? (
          <button key={kind} type="button" className="advice-row" onClick={() => onGo(place)}>
            <span>{text}</span>
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        ) : <span key={kind} className="muted small">{text}</span>
      })}
    </div>
  )
}

// On the weekday trial: what today's essence goes into, with the progress so far.
export function EssenceUses({ save, elements }: { save: GameState; elements: readonly Essence[] }) {
  const { t } = useTranslation()
  const lines = elements.flatMap((element) => essenceUses(save, element, elements.length > 1 ? 1 : 2).map((use) => ({ element, use })))
  if (lines.length === 0) return null
  return (
    <div className="essence-uses">
      <strong className="small">{t('vaultSource.makes')}</strong>
      <ul className="plain">
        {lines.map(({ element, use }) => {
          const what = use.kind === 'recipe'
            ? t('vaultSource.recipe', { item: t(`item.${use.id}`), stat: t(`vaultSource.${use.stat}`), value: use.value, best: use.best })
            : t('vaultSource.building', { building: t(`building.${use.id}`), level: use.level })
          const wait = use.ready ? '' : use.kind === 'recipe' ? t('vaultSource.needSmith', { level: use.smithLevel, town: use.town }) : t('vaultSource.needTown', { level: use.town })
          return (
            <li key={`${element}-${use.id}`} className={use.have >= use.need ? 'essence-use done' : 'essence-use'}>
              <span>{what}{wait ? <span className="muted"> · {wait}</span> : null}</span>
              <span className="chip">{t(`vault.${element}`)} {Math.min(use.have, use.need)}/{use.need}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
