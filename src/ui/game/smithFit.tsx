import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { GameAction, GameState } from '../../core/game'
import { classById } from '../../core/data'
import { canWield, fitType, recipeById, salvageYield, splitOrder } from '../../core/gear'
import { fitNeeds, piecePower, wornPower } from '../../core/smithFit'
import { isChild } from '../../core/hero'
import type { Gear } from '../../core/types'
import { gameNow } from '../clock'
import { Chip, CostList, RareConfirm, affordable, recipeLabel, takesVault, useGearWait } from './kit'

// The early smith's job (Docs/smith.md): gear made for a hero who lacks it,
// put on them as soon as it is done, and melting down what nobody needs.

// Whether a piece for this hero and slot is already being made or waiting.
function ordered(save: GameState, heroId: string, slot: 'weapon' | 'armor'): boolean {
  const job = save.smith
  if (job?.kind === 'craft' && job.forHeroId === heroId && recipeById(job.recipeId)?.slot === slot) return true
  return save.automation.queues.smith.some((order) => {
    const parts = splitOrder(order)
    return parts.heroId === heroId && recipeById(parts.recipeId)?.slot === slot
  })
}

export function FitCard({ save, onAction }: { save: GameState; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const needs = fitNeeds(save)
  const gearWait = useGearWait(save)
  const [asking, setAsking] = useState<string | null>(null)
  const queueFull = save.smith != null && save.automation.queues.smith.length >= save.buildings.smith
  return (
    <section className="card column smith-fit">
      <strong>{t('smithFit.title')}</strong>
      <span className="muted">{t('smithFit.lead')}</span>
      {needs.length === 0 ? <span className="muted">{t('smithFit.none')}</span> : null}
      {needs.map(({ hero, slot, recipe, stored }) => {
        const type = fitType(hero.classId, classById(hero.classId).role, slot)
        const name = hero.nickname ?? hero.name
        const wait = gearWait(hero.id)
        const making = ordered(save, hero.id, slot)
        if (stored) {
          return (
            <div className="smith-fit-row" key={`${hero.id}-${slot}`}>
              <div className="column grow">
                <span>{t('smithFit.row', { name, item: recipeLabel(t, stored.recipeId, stored.type) })}</span>
                <span className="chips">
                  <Chip>{t(`class.${hero.classId}`)}</Chip>
                  <Chip tone="info">{t(slot === 'weapon' ? 'smithFit.attack' : 'smithFit.defense', { from: Math.round(wornPower(hero, slot)), to: Math.round(piecePower(stored)) })}</Chip>
                  <Chip tone="good">{t('smithFit.inStash')}</Chip>
                  {wait ? <Chip tone="warn">{wait}</Chip> : null}
                </span>
              </div>
              <button type="button" className="btn primary small" disabled={wait != null}
                onClick={() => onAction({ type: 'equip', heroId: hero.id, gearId: stored.id })}>
                {t('smithFit.wear')}
              </button>
            </div>
          )
        }
        if (!recipe) return null
        const key = `${hero.id}-${slot}-${recipe.id}`
        const make = () => {
          setAsking(null)
          onAction({ type: 'craft', recipeId: recipe.id, gearType: type, forHeroId: hero.id, now: gameNow() })
        }
        return (
          <div className="smith-fit-row" key={`${hero.id}-${slot}`}>
            <div className="column grow">
              <span>{t('smithFit.row', { name, item: recipeLabel(t, recipe.id, type) })}</span>
              <span className="chips">
                <Chip>{t(`class.${hero.classId}`)}</Chip>
                <Chip tone="info">{t(slot === 'weapon' ? 'smithFit.attack' : 'smithFit.defense', { from: Math.round(wornPower(hero, slot)), to: slot === 'weapon' ? recipe.attack : recipe.defense })}</Chip>
                {wait ? <Chip tone="warn">{t('smithFit.away')}</Chip> : null}
              </span>
              <CostList cost={recipe} save={save} />
              {asking === key && !making ? (
                <RareConfirm cost={recipe} save={save} note={t(save.smith ? 'rareCost.queued' : 'rareCost.now')} yes={t('rareCost.make')} disabled={queueFull} onYes={make} onNo={() => setAsking(null)} />
              ) : null}
            </div>
            <button type="button" className="btn primary small" disabled={making || queueFull || !affordable(recipe, save)}
              onClick={() => (takesVault(recipe) ? setAsking(asking === key ? null : key) : make())}>
              {making ? t('smithFit.making') : t('smithFit.make')}
            </button>
          </div>
        )
      })}
    </section>
  )
}

// Melting a stored piece: what it gives back, and whether anyone could use it.
export function SalvageButton({ save, item, onAction }: { save: GameState; item: Gear; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  if (item.slot === 'trinket' || item.unique || item.heirloom) return null
  const back = salvageYield(item)
  const nobody = item.slot === 'weapon' && !save.roster.some((hero) => !isChild(hero) && hero.condition !== 'dead' && canWield(hero.classId, item))
  return (
    <div className="row">
      {nobody ? <Chip tone="warn">{t('smithFit.nobody')}</Chip> : null}
      <button type="button" className="btn small" onClick={() => onAction({ type: 'salvage', gearId: item.id })}>
        {t('smithFit.salvage', { iron: t('resource.iron', { amount: back.iron }), extra: t(back.wood ? 'resource.wood' : 'resource.stone', { amount: back.wood || back.stone }) })}
      </button>
    </div>
  )
}
