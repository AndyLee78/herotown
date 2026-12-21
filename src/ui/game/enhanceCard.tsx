import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { GameAction, GameState } from '../../core/game'
import { enhanceChance, enhanceCostFor, enhanceLimit } from '../../core/game'
import { smithRules } from '../../core/data'
import { enhanceNeeds, enhancedPower, piecePower } from '../../core/smithFit'
import type { Gear } from '../../core/types'
import { isOpen, isTried } from '../../core/unlocks'
import { gameNow } from '../clock'
import { Chip, CostList, affordable, gearNameClass, itemLabel, useGearWait, waitLabel } from './kit'
import { VaultSources, type GoSpecial } from './vaultSource'
import { clearSmithPart, wantedSmithPart } from './smithPart'

// How enhancing works and what is worth it (Docs/smith.md, 2026-12-21): worn
// gear has to come off first, and nothing said so.

const round = (value: number) => Math.round(value * 10) / 10

// What one more level gives, how likely it is and how long it takes.
export function EnhanceInfo({ save, item }: { save: GameState; item: Gear }) {
  const { t } = useTranslation()
  if (item.slot === 'trinket' || item.enhance >= enhanceLimit(item)) return null
  return (
    <span className="chips">
      <Chip tone="info">{t(item.slot === 'weapon' ? 'smithFit.attack' : 'smithFit.defense', { from: round(piecePower(item)), to: round(enhancedPower(item)) })}</Chip>
      <Chip>{t('lateSmith.chance', { chance: Math.round(enhanceChance(save, item) * 100) })}</Chip>
      <Chip>{waitLabel(enhanceCostFor(item).ms)}</Chip>
    </span>
  )
}

export function EnhanceButton({ save, item, onAction, onSpecial }: { save: GameState; item: Gear; onAction: (action: GameAction) => void; onSpecial?: GoSpecial }) {
  const { t } = useTranslation()
  const cost = enhanceCostFor(item)
  return (
    <>
      <CostList cost={cost} save={save} />
      <VaultSources cost={cost} save={save} onGo={onSpecial} />
      <button type="button" className="btn small" disabled={save.smith != null || save.buildings.smith < 1 || !affordable(cost, save)}
        onClick={() => onAction({ type: 'enhance', gearId: item.id, now: gameNow() })}>{t('lateSmith.enhance', { level: item.enhance + 1 })}</button>
      {save.smith != null ? <span className="muted small">{t('enhanceGuide.busy')}</span> : null}
    </>
  )
}

export function EnhanceCard({ save, onAction, onSpecial }: { save: GameState; onAction: (action: GameAction) => void; onSpecial?: GoSpecial }) {
  const { t } = useTranslation()
  const gearWait = useGearWait(save)
  // Taken off here: the piece stays in this card, ready to enhance.
  const [taken, setTaken] = useState<string[]>([])
  useEffect(() => {
    if (wantedSmithPart()) window.setTimeout(() => document.querySelector('.enhance-card')?.scrollIntoView({ block: 'start' }), 150)
    clearSmithPart()
  }, [])
  const off = save.stash.filter((item) => taken.includes(item.id) && item.enhance < enhanceLimit(item))
  // Still to be put back on: in storage or on the workbench.
  const bare = save.stash.some((item) => taken.includes(item.id)) || (save.smith?.gear != null && taken.includes(save.smith.gear.id))
  // While it is being introduced: the steps lie open and there is always a piece to try.
  const fresh = isOpen(save, 'enhance') && !isTried(save, 'enhance')
  const best = enhanceNeeds(save)
  const needs = fresh && best.length === 0 ? enhanceNeeds(save, true) : best
  return (
    <section className="card column smith-fit enhance-card">
      <strong>{t('enhanceGuide.title')}</strong>
      <span className="muted">{t('enhanceGuide.lead', { percent: Math.round(smithRules.enhanceBonus * 100) })}</span>
      <details className="fold" open={fresh || undefined}>
        <summary>{t('enhanceGuide.how')}</summary>
        <ul className="enhance-how">
          <li>{t('enhanceGuide.worn')}</li>
          <li>{t('enhanceGuide.fail')}</li>
          <li>{t('enhanceGuide.limit', { max: smithRules.enhanceMax, late: smithRules.lateEnhance.max })}</li>
          <li>{t('enhanceGuide.chance', { max: smithRules.enhanceMax, next: smithRules.enhanceMax + 1 })}</li>
          <li>{t('enhanceGuide.late', { next: smithRules.enhanceMax + 1 })}</li>
        </ul>
      </details>
      {off.map((item) => (
        <div className="smith-fit-row" key={item.id}>
          <div className="column grow">
            <span className={gearNameClass(item)}>{itemLabel(t, item, 'warrior')}</span>
            <EnhanceInfo save={save} item={item} />
            <EnhanceButton save={save} item={item} onAction={onAction} onSpecial={onSpecial} />
          </div>
        </div>
      ))}
      {bare ? <span className="muted small">{t('enhanceGuide.wearAgain')}</span> : null}
      {needs.map(({ hero, item }) => {
        const wait = gearWait(hero.id)
        return (
          <div className="smith-fit-row" key={item.id}>
            <div className="column grow">
              <span>{hero.nickname ?? hero.name} · <span className={gearNameClass(item)}>{itemLabel(t, item, hero.classId)}</span></span>
              <EnhanceInfo save={save} item={item} />
              <CostList cost={enhanceCostFor(item)} save={save} />
              {wait ? <Chip tone="warn">{wait}</Chip> : null}
            </div>
            <button type="button" className="btn small" disabled={wait != null} onClick={() => {
              setTaken((list) => [...list, item.id])
              onAction({ type: 'unequip', heroId: hero.id, slot: item.slot, gearId: item.id })
            }}>{t('ui.unequip')}</button>
          </div>
        )
      })}
      {needs.length === 0 && !bare ? <span className="muted">{t('enhanceGuide.none')}</span> : null}
    </section>
  )
}
