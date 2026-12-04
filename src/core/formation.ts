import { classById, combatRules, dungeonById } from './data'
import type { PartySlot } from './game'
import { canDeploy } from './hero'
import { floorsOrdeal, pickAnswerers, type Answerer } from './ordeals'
import type { Hero, Role } from './types'

const formationRules = { answerLevelGap: 4 }

const preferredRoles: readonly Role[] = ['tank', 'dps', 'dps', 'support', 'healer']

function frontPriority(hero: Hero): number {
  const { role, reach } = classById(hero.classId)
  if (role === 'tank') return 0
  if (role === 'healer' || role === 'support') return 3
  return reach === 'melee' ? 1 : 2
}

// For a dungeon with bloodline trials, the heroes who answer them go first (Docs/bloodline.md 9).
export function autoFormation(roster: readonly Hero[], busy: ReadonlySet<string>, dungeonId?: string, houseOf?: (hero: Hero) => Answerer['house']): PartySlot[] {
  const recommended = dungeonId ? dungeonById(dungeonId).recommendedLevel : 0
  const available = roster
    .filter((hero) => canDeploy(hero) && hero.condition !== 'critical' && !busy.has(hero.id))
    .sort((a, b) => Number(b.level >= recommended) - Number(a.level >= recommended) || b.level - a.level || a.fatigue - b.fatigue)
  const selected: Hero[] = []
  const roles = [...preferredRoles.slice(0, combatRules.maxParty)]
  const ordeal = dungeonId ? floorsOrdeal(dungeonById(dungeonId).floors) : undefined
  if (ordeal) {
    // Only heroes near the dungeon's level: a young heir would only fall there.
    const pool = available.filter((hero) => hero.level >= recommended - formationRules.answerLevelGap).map((hero) => ({ hero, house: houseOf?.(hero) }))
    for (const { hero } of pickAnswerers(pool, ordeal, combatRules.maxParty)) {
      available.splice(available.indexOf(hero), 1)
      selected.push(hero)
      const role = roles.indexOf(classById(hero.classId).role)
      if (role >= 0) roles.splice(role, 1)
    }
  }
  for (const role of roles) {
    if (selected.length >= combatRules.maxParty) break
    const index = available.findIndex(({ classId }) => classById(classId).role === role)
    if (index >= 0) selected.push(available.splice(index, 1)[0]!)
  }
  selected.push(...available.slice(0, combatRules.maxParty - selected.length))

  // Keep healers and supports behind attackers when a ranged hero must fill the front.
  const rowOrder = [...selected].sort((a, b) => frontPriority(a) - frontPriority(b))
  const preferredFrontSize = selected.filter((hero) => frontPriority(hero) < 2).length
  const frontSize = Math.min(combatRules.frontRowSize, Math.max(preferredFrontSize, selected.length - combatRules.backRowSize))
  const front = new Set(rowOrder.slice(0, frontSize).map(({ id }) => id))
  return selected.map(({ id }) => ({ id, row: front.has(id) ? 'front' : 'back' }))
}
