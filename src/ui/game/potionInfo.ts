import type { TFunction } from 'i18next'
import { alchemyRules, combatRules, potionById } from '../../core/data'
import type { PotionId } from '../../core/types'

// What a potion does and when a hero drinks it, from the battle rules
// (src/core/combat.ts drinkPotion), so the text never drifts from the numbers.
export function potionDetail(t: TFunction, id: PotionId, healBelow: number = alchemyRules.potionBelow): string {
  return t(`potion.detail.${id}`, {
    below: healBelow,
    heal: Math.round((potionById('heal')?.heal ?? 0) * 100),
    stacks: alchemyRules.antidoteAt,
    turns: combatRules.immuneActions,
  })
}
