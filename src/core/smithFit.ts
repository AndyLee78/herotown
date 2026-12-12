import type { GameState } from './game'
import { canWield, craftableRecipes, gearMods, type SmithRecipe } from './gear'
import { isChild } from './hero'
import type { Gear, Hero } from './types'

// Who would gain from what the smith can make (Docs/smith.md). The smith's
// card and the "worth doing" suggestion both read this, so they never disagree.

export type FitNeed = { hero: Hero; slot: 'weapon' | 'armor'; recipe?: SmithRecipe; stored?: Gear }

const MAX_ROWS = 6
const VAULT_KEYS = ['flame', 'frost', 'light', 'abyss', 'scale', 'crown', 'core', 'valor'] as const

export function piecePower(item: Gear): number {
  const mods = gearMods(item)
  return item.slot === 'weapon' ? mods.attack : mods.defense
}

export function wornPower(hero: Hero, slot: 'weapon' | 'armor'): number {
  const worn = hero.gear.find((item) => item.slot === slot)
  if (!worn || (slot === 'weapon' && !canWield(hero.classId, worn))) return 0
  return piecePower(worn)
}

// Recipes that need raid spoils count only once those are in the vault.
function haveSpoils(state: GameState, recipe: SmithRecipe): boolean {
  return VAULT_KEYS.every((key) => state.vault[key] >= (((recipe as Record<string, unknown>)[key] as number | undefined) ?? 0))
}

// Heroes who would gain from a piece the smith can make now, party first.
export function fitNeeds(state: GameState): FitNeed[] {
  const recipes = craftableRecipes().filter((recipe) => recipe.smithLevel <= state.buildings.smith && haveSpoils(state, recipe))
  const party = new Set(state.presets.flatMap((preset) => preset.slots.map((slot) => slot.id)))
  const heroes = state.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead')
    .sort((a, b) => Number(party.has(b.id)) - Number(party.has(a.id)) || b.level - a.level)
  const needs: FitNeed[] = []
  for (const hero of heroes) {
    for (const slot of ['weapon', 'armor'] as const) {
      const stat = slot === 'weapon' ? 'attack' : 'defense'
      const now = wornPower(hero, slot)
      const best = recipes.filter((recipe) => recipe.slot === slot && recipe[stat] > now).sort((a, b) => b[stat] - a[stat])[0]
      // Something already in storage comes first when it is as good.
      const stored = state.stash.filter((item) => item.slot === slot && canWield(hero.classId, item) && piecePower(item) > now
        && !needs.some((need) => need.stored?.id === item.id)).sort((a, b) => piecePower(b) - piecePower(a))[0]
      if (stored && (!best || piecePower(stored) >= best[stat])) needs.push({ hero, slot, stored })
      else if (best) needs.push({ hero, slot, recipe: best })
    }
  }
  return needs.slice(0, MAX_ROWS)
}
