import { endgameRules, smithRules, villageRules } from './data'
import { recipeById } from './gear'
import { townLevelOf, type BuildingId, type GameState } from './game'
import type { DungeonDef, Essence, GearGrade, Hero } from './types'

// Linking gear to the special dungeons (2026-12-08). Players had essences and
// abyss stones from the special dungeons but did not feel they needed the
// gear those make. These name the gear a dungeon wants, where a short
// resource comes from, and what today's essence would make.

const GRADE_RANK: Record<GearGrade, number> = { common: 0, fine: 1, rare: 2, epic: 3, legend: 4 }

// The grade a regular dungeon wants on every weapon and armour; null when it wants none.
export function recommendedGrade(dungeon: Pick<DungeonDef, 'tier' | 'special'>): GearGrade | null {
  if (dungeon.special != null) return null
  let grade: GearGrade | null = null
  for (const step of smithRules.gearAdvice) if (dungeon.tier >= step.fromTier) grade = step.grade as GearGrade
  return grade
}

// Uniques and heirlooms always count as ready: the game never asks to replace them.
export function heroGeared(hero: Hero, grade: GearGrade): boolean {
  return (['weapon', 'armor'] as const).every((slot) => {
    const item = hero.gear.find((gear) => gear.slot === slot)
    if (!item) return false
    return Boolean(item.unique || item.heirloom) || GRADE_RANK[item.grade] >= GRADE_RANK[grade]
  })
}

export type GearNeed = { grade: GearGrade; ready: number; total: number; short: Hero[] }

export function gearNeed(dungeon: Pick<DungeonDef, 'tier' | 'special'>, heroes: Hero[]): GearNeed | null {
  const grade = recommendedGrade(dungeon)
  if (!grade || heroes.length === 0) return null
  const short = heroes.filter((hero) => !heroGeared(hero, grade))
  return { grade, ready: heroes.length - short.length, total: heroes.length, short }
}

// The smith level that makes gear of a grade (the lowest recipe of it).
export function smithLevelFor(grade: GearGrade): number {
  return Math.min(...smithRules.recipes.filter((recipe) => recipe.grade === grade).map((recipe) => recipe.smithLevel))
}

// Where each special resource comes from. Essences name the weekdays (getDay()).
export type VaultSource = { place: 'weekday' | 'abyss' | 'raid' | 'squad' | 'event'; days?: number[] }

export function vaultSource(kind: string): VaultSource | null {
  if (kind === 'flame' || kind === 'frost' || kind === 'light') {
    const days = endgameRules.weekday.schedule.flatMap((element, day) => (element === kind || element === 'choice' ? [day] : []))
    return { place: 'weekday', days }
  }
  if (kind === 'abyss') return { place: 'abyss' }
  if (kind === 'scale' || kind === 'crown' || kind === 'core') return { place: 'raid' }
  if (kind === 'valor') return { place: 'squad' }
  if (kind === 'token') return { place: 'event' }
  return null
}

// What an essence goes into: recipes first, then the next level of buildings.
export type EssenceUse =
  | { kind: 'recipe'; id: string; need: number; have: number; smithLevel: number; town: number; ready: boolean; stat: 'attack' | 'defense'; value: number; best: number }
  | { kind: 'building'; id: BuildingId; level: number; need: number; have: number; town: number; ready: boolean }

function bestWorn(state: GameState, slot: 'weapon' | 'armor'): number {
  const stat = slot === 'weapon' ? 'attack' : 'defense'
  const pieces = [...state.roster.flatMap((hero) => hero.gear), ...state.stash].filter((item) => item.slot === slot)
  return Math.max(0, ...pieces.map((item) => recipeById(item.recipeId)?.[stat] ?? 0))
}

export function essenceUses(state: GameState, element: Essence, limit = 2): EssenceUse[] {
  const have = state.vault[element] ?? 0
  const town = townLevelOf(state).level
  const smithTown = (level: number) => (villageRules.buildings.find((building) => building.id === 'smith')!.levels as Record<string, number>[]).find((entry) => entry.level === level)?.town ?? 0
  const recipes: EssenceUse[] = smithRules.recipes
    .filter((recipe) => (recipe.slot === 'weapon' || recipe.slot === 'armor') && ((recipe as Record<string, unknown>)[element] as number | undefined ?? 0) > 0)
    .sort((a, b) => a.smithLevel - b.smithLevel)
    .map((recipe) => {
      const stat: 'attack' | 'defense' = recipe.slot === 'weapon' ? 'attack' : 'defense'
      return {
        kind: 'recipe' as const, id: recipe.id, need: (recipe as Record<string, unknown>)[element] as number, have,
        smithLevel: recipe.smithLevel, town: smithTown(recipe.smithLevel), ready: state.buildings.smith >= recipe.smithLevel,
        stat, value: recipe[stat], best: bestWorn(state, recipe.slot as 'weapon' | 'armor'),
      }
    })
  const buildings = villageRules.buildings.flatMap((building) => {
    const level = (building.levels as Record<string, number>[]).find((entry) => entry.level === state.buildings[building.id as BuildingId] + 1)
    const need = level?.[element] ?? 0
    if (!level || need <= 0) return []
    return [{ kind: 'building' as const, id: building.id as BuildingId, level: level.level, need, have, town: level.town ?? 0, ready: (level.town ?? 0) <= town }]
  }).sort((a, b) => a.town - b.town)
  // Nearest first: a recipe waits for the town level its smith level needs.
  const firstSmith = recipes.length ? (recipes[0] as { smithLevel: number }).smithLevel : 0
  const near = recipes.filter((use) => use.kind === 'recipe' && use.smithLevel === firstSmith).map((use) => ({ use, town: (use as { town: number }).town }))
  return [...near, ...buildings.map((use) => ({ use, town: use.town + 0.5 }))]
    .sort((a, b) => a.town - b.town)
    .slice(0, limit)
    .map((entry) => entry.use)
}

// The smith level a town level opens, and the grade of gear it makes (news of a new town level).
export function smithStepAt(town: number): { level: number; grade: GearGrade } | null {
  const step = (villageRules.buildings.find((building) => building.id === 'smith')!.levels as Record<string, number>[]).find((entry) => entry.town === town)
  const recipe = step ? smithRules.recipes.find((entry) => entry.smithLevel === step.level) : undefined
  return step && recipe ? { level: step.level, grade: recipe.grade as GearGrade } : null
}
