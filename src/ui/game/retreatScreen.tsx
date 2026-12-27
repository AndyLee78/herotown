// The retirees' retreat (Docs/retreat.md, 2026-12-21): where retired heroes
// live, how many rooms it has, and the building each one looks after.
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { isChild, retirementRules, retreatRoom, type GameAction, type GameState } from '../../core'
import { isOpen, isTried } from '../../core/unlocks'
import { Chip } from './kit'
import { Retirees } from './heroScreens'
import { MayorSeat } from './mayor'

export function Retreat({ save, onAction, onSelect }: { save: GameState; onAction: (action: GameAction) => void; onSelect: (id: string) => void }) {
  const { t } = useTranslation()
  // Seeing the screen once counts as trying the new building.
  const see = isOpen(save, 'retreat') && !isTried(save, 'retreat')
  useEffect(() => {
    if (see) onAction({ type: 'seeUnlock', id: 'retreat' })
  }, [see, onAction])
  const room = retreatRoom(save)
  const ready = save.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead' && hero.age >= retirementRules.minAge).length
  if (save.buildings.retreat < 1 && save.retirees.length === 0) return <p className="banner">{t('retreat.unbuilt')}</p>
  return (
    <div className="column">
      <div className="banner">
        <Chip tone={room.used >= room.total ? 'warn' : 'good'}>{t('retreat.rooms', { used: room.used, total: room.total })}</Chip>
        {ready > 0 ? <Chip>{t('retreat.ready', { count: ready, age: retirementRules.minAge })}</Chip> : null}
      </div>
      {room.total > 0 && room.used >= room.total ? <p className="muted small">{t('retreat.sendOff.full')}</p> : null}
      {room.used > room.total ? <p className="muted small">{t('retreat.over')}</p> : null}
      {save.retirees.length > 0 ? <MayorSeat save={save} onAction={onAction} /> : null}
      {save.retirees.length > 0 ? <Retirees save={save} onAction={onAction} onSelect={onSelect} /> : <p className="muted">{t('retreat.empty')}</p>}
    </div>
  )
}
