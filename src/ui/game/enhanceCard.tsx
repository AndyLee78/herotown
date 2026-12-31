import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import type { GameAction, GameState } from '../../core/game'
import { enhanceChance, enhanceCostFor, enhanceLimit } from '../../core/game'
import { smithRules } from '../../core/data'
import { enhanceNeeds, enhancedPower, piecePower } from '../../core/smithFit'
import type { Gear } from '../../core/types'
import { isOpen, isTried } from '../../core/unlocks'
import { gameNow } from '../clock'
import { Chip, CostList, affordable, gearNameClass, itemLabel } from './kit'
import { VaultSources, type GoSpecial } from './vaultSource'
import { clearSmithPart, wantedSmithPart } from './smithPart'

// How enhancing works and what is worth it (Docs/smith.md, 2026-12-21): worn
// gear is enhanced where it is since 2026-12-31.

const round = (value: number) => Math.round(value * 10) / 10

// What one more level gives and how likely it is.
export function EnhanceInfo({ save, item }: { save: GameState; item: Gear }) {
  const { t } = useTranslation()
  if (item.slot === 'trinket' || item.enhance >= enhanceLimit(item)) return null
  return (
    <span className="chips">
      <Chip tone="info">{t(item.slot === 'weapon' ? 'smithFit.attack' : 'smithFit.defense', { from: round(piecePower(item)), to: round(enhancedPower(item)) })}</Chip>
      <Chip>{t('lateSmith.chance', { chance: Math.round(enhanceChance(save, item) * 100) })}</Chip>
    </span>
  )
}

// `heroId`: the piece is on that hero and stays there. The app shows how it
// went (enhanceScene.tsx).
export function EnhanceButton({ save, item, heroId, onAction, onSpecial }: { save: GameState; item: Gear; heroId?: string; onAction: (action: GameAction) => void; onSpecial?: GoSpecial }) {
  const { t } = useTranslation()
  const cost = enhanceCostFor(item)
  return (
    <>
      <CostList cost={cost} save={save} />
      <VaultSources cost={cost} save={save} onGo={onSpecial} />
      <button type="button" className="btn small" disabled={save.buildings.smith < 1 || !affordable(cost, save)}
        onClick={() => onAction({ type: 'enhance', gearId: item.id, ...(heroId ? { heroId } : {}), now: gameNow() })}>{t('lateSmith.enhance', { level: item.enhance + 1 })}</button>
    </>
  )
}

export function EnhanceCard({ save, onAction, onSpecial }: { save: GameState; onAction: (action: GameAction) => void; onSpecial?: GoSpecial }) {
  const { t } = useTranslation()
  useEffect(() => {
    if (wantedSmithPart()) window.setTimeout(() => document.querySelector('.enhance-card')?.scrollIntoView({ block: 'start' }), 150)
    clearSmithPart()
  }, [])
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
          <li>{t('enhanceGuide.chance', { max: smithRules.enhanceMax, from: Math.round(smithRules.enhanceChance[0]! * 100), to: Math.round(smithRules.enhanceChance.at(-1)! * 100), late: smithRules.lateEnhance.max })}</li>
          <li>{t('enhanceGuide.late', { next: smithRules.enhanceMax + 1 })}</li>
        </ul>
      </details>
      {needs.map(({ hero, item }) => (
        <div className="smith-fit-row" key={`${hero.id}-${item.id}`}>
          <div className="column grow">
            <span>{hero.nickname ?? hero.name} · <span className={gearNameClass(item)}>{itemLabel(t, item, hero.classId)}</span></span>
            <EnhanceInfo save={save} item={item} />
            <EnhanceButton save={save} item={item} heroId={hero.id} onAction={onAction} onSpecial={onSpecial} />
          </div>
        </div>
      ))}
      {needs.length === 0 ? <span className="muted">{t('enhanceGuide.none')}</span> : null}
    </section>
  )
}
