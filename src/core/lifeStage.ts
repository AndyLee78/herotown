import { ageBands, ageMultiplier, familyRules } from './data'
import { playLeftToGrow } from './family'
import type { GameState } from './game'
import { keyStats, withAge } from './hero'
import { STAT_KEYS, type Hero, type StatKey } from './types'

// The stages of a life as players see them (Docs/growth.md, 2026-12-13): the
// age bands that bend stats, with the last one split where old age can take a hero.

export type LifeStage = { id: string; min: number; max: number; physical: number; mental: number }

export const lifeStages: readonly LifeStage[] = ageBands.flatMap(({ id, min, max, physical, mental }) => {
  const cut = familyRules.oldAgeFrom
  return min < cut && max > cut
    ? [{ id, min, max: cut - 1, physical, mental }, { id: 'old', min: cut, max, physical, mental }]
    : [{ id, min, max, physical, mental }]
})

export const stageAt = (age: number): LifeStage => lifeStages.find((stage) => age <= stage.max) ?? lifeStages[lifeStages.length - 1]!
export const nextStage = (age: number): LifeStage | null => lifeStages[lifeStages.indexOf(stageAt(age)) + 1] ?? null

// When the stat a class leans on most is at its height.
export function peakStage(classId: Hero['classId']): { stat: StatKey; stage: LifeStage } {
  const stat = keyStats(classId)[0]!
  const stage = lifeStages.reduce((best, entry) => (ageMultiplier(entry.min, stat) > ageMultiplier(best.min, stat) ? entry : best))
  return { stat, stage }
}

// What the next stage will do to this hero as they are now, stat by stat.
export function stageChange(hero: Hero): { stat: StatKey; by: number }[] {
  const next = nextStage(hero.age)
  if (!next) return []
  // Rebuilt at both ages, so nothing but the age tells them apart.
  const now = withAge(hero, hero.age).stats
  const then = withAge(hero, next.min).stats
  return STAT_KEYS.map((stat) => ({ stat, by: then[stat] - now[stat] })).filter(({ by }) => by !== 0)
}

// Play left, in milliseconds, until the next stage.
export function playUntilStage(state: GameState, hero: Hero): number {
  const { age } = hero
  const next = nextStage(age)
  if (!next) return 0
  if (age < familyRules.adultAge) return playLeftToGrow(state, hero)
  return (next.min - age) * familyRules.ageEveryMs - state.aging.ms
}
