import { forecastBlood } from './blood'
import { dungeons, familyRules } from './data'
import { isLegend } from './family'
import type { GameState } from './game'
import { canFound, districtOpen, foundingLines, houseMembers, withMain } from './houses'
import { floorsOrdeal, ORDEALS, ordealLines, type OrdealId } from './ordeals'
import type { BloodlineId, Hero } from './types'

// The way from a wedding to a won bloodline trial, one step at a time
// (Docs/bloodline.md, 2026-12-12): players did not find out how to found a
// house, which line to pick or what to do with it afterwards.

export type HouseStep = 'open' | 'marry' | 'found' | 'estate' | 'child' | 'grow' | 'trial'
export const HOUSE_STEPS: HouseStep[] = ['open', 'marry', 'found', 'estate', 'child', 'grow', 'trial']

// Strong enough to answer the first trials.
const ANSWER_LEVEL = 2
const strong = (hero: Pick<Hero, 'blood'>) => Math.max(hero.blood?.main?.level ?? 0, hero.blood?.side?.level ?? 0) >= ANSWER_LEVEL

// The dungeons with bloodline trials, easiest first.
const TRIALS = dungeons
  .flatMap((dungeon) => {
    const ordeal = floorsOrdeal(dungeon.floors)
    return ordeal ? [{ id: dungeon.id, tier: dungeon.tier, ids: ordeal.ids }] : []
  })
  .sort((a, b) => a.tier - b.tier)
export const FIRST_TRIAL = TRIALS[0]!

export function houseHeirs(state: GameState): Hero[] {
  return (state.houses ?? []).flatMap((house) => {
    const { living, retired } = houseMembers(state, house)
    return [...living, ...retired].filter((hero) => hero.parents != null && strong(hero))
  })
}

export type HouseGuide = { steps: { id: HouseStep; done: boolean }[]; current: HouseStep | null; heir?: Hero; expecting?: Hero }

export function houseGuide(state: GameState): HouseGuide {
  const houses = state.houses ?? []
  const heirs = houseHeirs(state)
  const founded = houses.length > 0
  const names = new Set(houses.map((house) => house.name))
  const done: Record<HouseStep, boolean> = {
    open: founded || districtOpen(state),
    marry: founded || state.roster.some((hero) => canFound(state, hero)),
    found: founded,
    estate: houses.some((house) => house.estate > 0),
    child: heirs.length > 0,
    grow: heirs.some((hero) => hero.age >= familyRules.adultAge),
    trial: TRIALS.some((trial) => state.cleared.includes(trial.id)),
  }
  const steps = HOUSE_STEPS.map((id) => ({ id, done: done[id] }))
  // The oldest heir is the first to be ready.
  const heir = [...heirs].sort((a, b) => b.age - a.age)[0]
  const expecting = state.roster.find((hero) => hero.expecting && hero.expecting.child.family != null && names.has(hero.expecting.child.family) && strong(hero.expecting.child))
  return { steps, current: done.trial ? null : steps.find((step) => !step.done)?.id ?? null, ...(heir ? { heir } : {}), ...(expecting ? { expecting } : {}) }
}

export function trialsOf(line: BloodlineId): OrdealId[] {
  return ORDEALS.filter((id) => ordealLines(id).includes(line))
}

// The line that answers most of the first trials the village's houses do not cover yet.
export function bestLine(state: GameState, lines: readonly BloodlineId[]): { line: BloodlineId; dungeonId: string; ids: OrdealId[] } | null {
  const covered = new Set((state.houses ?? []).flatMap((house) => trialsOf(house.bloodline)))
  for (const trial of TRIALS) {
    const open = trial.ids.filter((id) => !covered.has(id))
    const best = lines
      .map((line) => ({ line, dungeonId: trial.id, ids: open.filter((id) => trialsOf(line).includes(id)) }))
      .reduce<{ line: BloodlineId; dungeonId: string; ids: OrdealId[] } | null>((top, entry) => (entry.ids.length > (top?.ids.length ?? 0) ? entry : top), null)
    if (best) return best
  }
  return null
}

// Whether the couple can still have a child, by the same rules as births.
export function canHaveChild(state: GameState, father: Hero): boolean {
  const mother = state.roster.find((hero) => hero.id === father.spouseId)
  if (!mother || mother.condition === 'dead' || mother.age > familyRules.maxMotherAge || father.age > familyRules.maxFatherAge) return false
  const children = [...state.roster, ...state.retirees.map((entry) => entry.hero)].filter((hero) => hero.parents?.includes(mother.id) && hero.parents.includes(father.id)).length
  return children < familyRules.maxChildren
}

// The line level the couple's next child is sure of, if he founds on this line.
export function firstChildLevel(state: GameState, founder: Hero, line: BloodlineId): number {
  const wife = state.roster.find((hero) => hero.id === founder.spouseId)
  const father = { ...founder, blood: withMain(founder, line) }
  if (!wife) return father.blood?.main?.level ?? 1
  const mother = wife.blood?.main ? wife : { ...wife, blood: withMain(wife, line) }
  const forecast = forecastBlood(mother, father, isLegend(mother))
  return Math.min(3, (forecast.main?.level ?? 1) + (forecast.raise >= 1 ? 1 : 0))
}

// Those who may found a house, the one whose child helps most first.
export function foundersByPromise(state: GameState): Hero[] {
  const score = (hero: Hero) => {
    const lines = foundingLines(hero)
    const line = bestLine(state, lines)?.line ?? lines[0]!
    return (canHaveChild(state, hero) ? 10 : 0) + firstChildLevel(state, hero, line) + (bestLine(state, lines)?.ids.length ?? 0) / 10
  }
  return state.roster.filter((hero) => canFound(state, hero)).sort((a, b) => score(b) - score(a))
}
