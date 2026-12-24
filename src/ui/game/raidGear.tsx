import { useTranslation } from 'react-i18next'
import type { GameState, RaidOutcome, VaultKey } from '../../core'
import { endgameRules, isChild } from '../../core'
import { lootRules } from '../../core/data'
import { exchangeCost, uniqueById, uniqueGear, type UniqueDef } from '../../core/loot'
import { piecePower, wornPower } from '../../core/smithFit'
import { effectLine } from './gearDetails'
import { Bar, Chip, VaultAmount } from './kit'
import { ownedGear } from './lootScreens'

// How good the raid's own gear is, and what a raid trip came to
// (Docs/endgame.md, 2026-12-25). Players could not tell what they were after.

// The party hero whose weapon or armour it would improve most.
function bestWearer(save: GameState, slot: 'weapon' | 'armor', power: number) {
  const party = new Set(save.presets.flatMap((preset) => preset.slots.map((entry) => entry.id)))
  return save.roster
    .filter((hero) => party.has(hero.id) && !isChild(hero) && hero.condition !== 'dead')
    .map((hero) => ({ hero, from: wornPower(hero, slot) }))
    .filter(({ from }) => Math.round(from) < Math.round(power))
    .sort((a, b) => a.from - b.from)[0]
}

function Unique({ save, def }: { save: GameState; def: UniqueDef }) {
  const { t } = useTranslation()
  const item = uniqueGear(def, def.id)
  const owned = ownedGear(save)
  const power = Math.round(piecePower(item))
  const slot = item.slot === 'trinket' ? null : item.slot
  const wearer = slot ? bestWearer(save, slot, power) : undefined
  const set = lootRules.sets.find((entry) => entry.id === def.set)
  const pieces = lootRules.uniques.filter((entry) => entry.set === def.set)
  const have = pieces.filter((entry) => owned.some((gear) => gear.unique === entry.id)).length
  return (
    <article className="raid-unique">
      <div className="chips">
        <strong className="gear-unique">{t(`unique.${def.id}`)}</strong>
        <Chip>{t(`grade.${item.grade}`)}</Chip>
        <Chip>{t(`raid.slot.${item.slot}`)}</Chip>
        {owned.some((gear) => gear.unique === def.id) ? <Chip tone="good">{t('raid.have')}</Chip> : null}
      </div>
      <span className="raid-unique-main">
        {[slot ? t(slot === 'weapon' ? 'raid.attack' : 'raid.defense', { value: power }) : '', effectLine(t, def.effect)].filter(Boolean).join(' · ')}
      </span>
      {slot && wearer ? <Chip tone="good">{wearer.hero.nickname ?? wearer.hero.name} · {t(slot === 'weapon' ? 'smithFit.attack' : 'smithFit.defense', { from: Math.round(wearer.from), to: power })}</Chip> : null}
      {slot && !wearer ? <span className="muted small">{t('raid.sameBase')}</span> : null}
      {set ? (
        <span className="raid-set small">
          <b>{t('raid.set', { name: t(`gearSet.${set.id}`), have, total: pieces.length })}</b>
          <span>{t('raid.pieces', { count: 2 })} {effectLine(t, set.two)}</span>
          <span>{t('raid.pieces', { count: 3 })} {effectLine(t, set.three)}</span>
        </span>
      ) : null}
      <span className="raid-trade small">{t('raid.trade')} {Object.entries(exchangeCost(def)).map(([key, amount]) => {
        const kind = key as VaultKey
        return <VaultAmount key={key} kind={kind} amount={`${save.vault[kind]}/${amount}`} short={save.vault[kind] < amount} />
      })}</span>
    </article>
  )
}

export function RaidUniques({ save, bossId }: { save: GameState; bossId: string }) {
  const { t } = useTranslation()
  return (
    <div className="column">
      <strong>{t('loot.raidUnique')}</strong>
      {lootRules.uniques.filter((def) => 'raid' in def && def.raid === bossId).map((def) => <Unique key={def.id} save={save} def={def} />)}
    </div>
  )
}

// In the return report: how far the boss was worn down, and why there are
// spoils or none.
export function RaidResult({ outcome }: { outcome: RaidOutcome }) {
  const { t } = useTranslation()
  const { kind, tier, dealt, hp, max } = outcome
  const def = uniqueById(outcome.unique)
  return (
    <section className={kind === 'felled' ? 'raid-result felled' : 'raid-result'}>
      <strong>{t(`raid.result.${kind === 'hit' && dealt <= 0 ? 'none' : kind}`, { tier, dealt: dealt.toLocaleString() })}</strong>
      {kind === 'hit' ? (
        <>
          <Bar value={hp} max={max} tone="bad" />
          <span>{t('raid.hp', { hp: hp.toLocaleString(), max: max.toLocaleString() })}</span>
          <span className="muted small">{t('raid.result.keep')}</span>
        </>
      ) : null}
      {kind === 'unmet' ? <span className="muted small">{t('raid.result.unmetHint')}</span> : null}
      {kind === 'late' ? <span className="muted small">{t('raid.result.lateHint')}</span> : null}
      {def ? <span>{t('raid.result.unique')} <strong className="gear-unique">{t(`unique.${def.id}`)}</strong> · {effectLine(t, def.effect)}</span> : null}
      {outcome.valor ? <span>{t('raid.result.missed')} <VaultAmount kind="valor" amount={`+${outcome.valor}`} /></span> : null}
      {kind === 'felled' && tier < endgameRules.raid.tiers.length ? <span className="muted small">{t('raid.unlocked', { tier: tier + 1 })}</span> : null}
    </section>
  )
}
