import { useTranslation } from 'react-i18next'
import type { GameAction, GameState } from '../../core/game'
import { busyHeroIds } from '../../core/game'
import { classById, smithRules } from '../../core/data'
import { canWield, fitType, gearMods, recipeById, salvageYield, splitOrder, type SmithRecipe } from '../../core/gear'
import { isChild } from '../../core/hero'
import type { Gear, Hero } from '../../core/types'
import { gameNow } from '../clock'
import { Chip, CostList, affordable, recipeLabel } from './kit'

// The early smith's job (Docs/smith.md): gear made for a hero who lacks it,
// put on them as soon as it is done, and melting down what nobody needs.

type Need = { hero: Hero; slot: 'weapon' | 'armor'; recipe?: SmithRecipe; stored?: Gear }

const MAX_ROWS = 6
const VAULT_KEYS = ['flame', 'frost', 'light', 'abyss', 'scale', 'crown', 'core', 'valor'] as const

function piecePower(item: Gear): number {
  const mods = gearMods(item)
  return item.slot === 'weapon' ? mods.attack : mods.defense
}

function wornPower(hero: Hero, slot: 'weapon' | 'armor'): number {
  const worn = hero.gear.find((item) => item.slot === slot)
  if (!worn || (slot === 'weapon' && !canWield(hero.classId, worn))) return 0
  return piecePower(worn)
}

// Heroes who would gain from a piece the smith can make now, party first.
export function fitNeeds(save: GameState): Need[] {
  const recipes = (smithRules.recipes as SmithRecipe[]).filter((recipe) => recipe.smithLevel <= save.buildings.smith
    && !VAULT_KEYS.some((key) => (((recipe as Record<string, unknown>)[key] as number | undefined) ?? 0) > 0))
  const party = new Set(save.presets.flatMap((preset) => preset.slots.map((slot) => slot.id)))
  const heroes = save.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead')
    .sort((a, b) => Number(party.has(b.id)) - Number(party.has(a.id)) || b.level - a.level)
  const needs: Need[] = []
  for (const hero of heroes) {
    for (const slot of ['weapon', 'armor'] as const) {
      const stat = slot === 'weapon' ? 'attack' : 'defense'
      const now = wornPower(hero, slot)
      const best = recipes.filter((recipe) => recipe.slot === slot && recipe[stat] > now).sort((a, b) => b[stat] - a[stat])[0]
      // Something already in storage comes first when it is as good.
      const stored = save.stash.filter((item) => item.slot === slot && canWield(hero.classId, item) && piecePower(item) > now
        && !needs.some((need) => need.stored?.id === item.id)).sort((a, b) => piecePower(b) - piecePower(a))[0]
      if (stored && (!best || piecePower(stored) >= best[stat])) needs.push({ hero, slot, stored })
      else if (best) needs.push({ hero, slot, recipe: best })
    }
  }
  return needs.slice(0, MAX_ROWS)
}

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
  const busy = busyHeroIds(save)
  const queueFull = save.smith != null && save.automation.queues.smith.length >= save.buildings.smith
  return (
    <section className="card column smith-fit">
      <strong>{t('smithFit.title')}</strong>
      <span className="muted">{t('smithFit.lead')}</span>
      {needs.length === 0 ? <span className="muted">{t('smithFit.none')}</span> : null}
      {needs.map(({ hero, slot, recipe, stored }) => {
        const type = fitType(hero.classId, classById(hero.classId).role, slot)
        const name = hero.nickname ?? hero.name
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
                </span>
              </div>
              <button type="button" className="btn primary small" disabled={busy.has(hero.id)}
                onClick={() => onAction({ type: 'equip', heroId: hero.id, gearId: stored.id })}>
                {t('smithFit.wear')}
              </button>
            </div>
          )
        }
        if (!recipe) return null
        return (
          <div className="smith-fit-row" key={`${hero.id}-${slot}`}>
            <div className="column grow">
              <span>{t('smithFit.row', { name, item: recipeLabel(t, recipe.id, type) })}</span>
              <span className="chips">
                <Chip>{t(`class.${hero.classId}`)}</Chip>
                <Chip tone="info">{t(slot === 'weapon' ? 'smithFit.attack' : 'smithFit.defense', { from: Math.round(wornPower(hero, slot)), to: slot === 'weapon' ? recipe.attack : recipe.defense })}</Chip>
                {busy.has(hero.id) ? <Chip tone="warn">{t('smithFit.away')}</Chip> : null}
              </span>
              <CostList cost={recipe} save={save} />
            </div>
            <button type="button" className="btn primary small" disabled={making || queueFull || !affordable(recipe, save)}
              onClick={() => onAction({ type: 'craft', recipeId: recipe.id, gearType: type, forHeroId: hero.id, now: gameNow() })}>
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
