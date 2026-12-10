import { Crown, Repeat } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { autoStatus, type GameState } from '../../core/game'
import type { Row } from '../../core/types'

// The parties a hero stands in, for the hero window and the roster line
// (2026-12-10). A hero may be kept in more than one party.
export type HeroParty = { id: string; number: number; row: Row; captain: boolean; away: string | null; auto: boolean }

export function heroParties(save: GameState, heroId: string): HeroParty[] {
  const autoIds = new Set(autoStatus(save).statuses.map((entry) => entry.presetId))
  return save.presets.flatMap((preset, index) => {
    const slot = preset.slots.find((entry) => entry.id === heroId)
    if (!slot) return []
    const trip = save.expeditions.find((expedition) => expedition.presetId === preset.id && expedition.heroIds.includes(heroId))
    return [{ id: preset.id, number: index + 1, row: slot.row, captain: preset.captainId === heroId, away: trip?.dungeonId ?? null, auto: autoIds.has(preset.id) }]
  })
}

// One chip a party under the hero's name; a tap opens that party on the
// expedition screen.
export function PartyChips({ save, heroId, onParty }: { save: GameState; heroId: string; onParty?: (presetId: string) => void }) {
  const { t } = useTranslation()
  const parties = heroParties(save, heroId)
  if (parties.length === 0) return <span className="chips hero-parties"><span className="chip party-chip none">{t('hero.party.none')}</span></span>
  return (
    <span className="chips hero-parties">
      {parties.map((party) => {
        const body = (
          <>
            {party.captain ? <Crown size={12} aria-hidden /> : null}
            {t('battle.preset', { number: party.number })} · {t(`row.${party.row}`)}
            {party.captain ? ` · ${t('hero.party.captain')}` : null}
            {party.away ? ` · ${t('hero.party.away', { dungeon: t(`dungeon.${party.away}.name`) })}` : null}
            {party.auto ? <Repeat size={12} aria-label={t('hero.party.auto')} /> : null}
          </>
        )
        return onParty ? (
          <button key={party.id} type="button" className={party.away ? 'chip party-chip info' : 'chip party-chip'} title={t('hero.party.go', { number: party.number })} onClick={() => onParty(party.id)}>
            {body}
          </button>
        ) : (
          <span key={party.id} className={party.away ? 'chip party-chip info' : 'chip party-chip'}>{body}</span>
        )
      })}
    </span>
  )
}

// The small mark on a roster line: P1, P2...
export function PartyMark({ save, heroId }: { save: GameState; heroId: string }) {
  const { t } = useTranslation()
  const parties = heroParties(save, heroId)
  if (parties.length === 0) return null
  return (
    <span className="party-mark" title={parties.map((party) => t('battle.preset', { number: party.number })).join(', ')}>
      {parties.map((party) => `P${party.number}`).join('·')}
    </span>
  )
}
