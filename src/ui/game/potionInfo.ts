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
    turns: id === 'tonic' ? combatRules.tests.tonicImmune : combatRules.immuneActions,
    hallow: combatRules.tests.hallowActions,
    hallowHurt: Math.round(combatRules.tests.hallowHurt * 100),
    might: Math.round(combatRules.tests.mightAttack * 100),
    markGuard: Math.round(combatRules.tests.markGuardCut * 100),
    adds: combatRules.tests.firebombAt,
    bomb: Math.round(combatRules.tests.firebombShare * 100),
    immune: combatRules.tests.holyImmune,
    corrode: combatRules.tests.corrodeActions,
    corrodeCut: Math.round(combatRules.tests.corrodeCut * 100),
    acid: combatRules.tests.acidActions,
  })
}
