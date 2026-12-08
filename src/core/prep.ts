import { classById, dungeonById } from './data'
import type { GameState, PartyPreset } from './game'
import { gearNeed } from './gearAdvice'
import { VISITOR_POTENTIAL_MAX, levelLimit } from './growth'
import { ordealChecks, scoutReport } from './intel'
import { isNest } from './nest'
import type { GearGrade, Hero } from './types'

// Readiness for a regular dungeon (2026-12-08). The checks the game already
// made in different places (party roles, gear, the scouting report, bloodline
// trials) gather into one short list, each with the screen that fixes it.
// More items join as the tiers climb, so the list also teaches what matters.

export type PrepScreen = 'training' | 'editor' | 'smith' | 'scout' | 'houses' | 'alchemy'
export type PrepItem = {
  id: 'ordeals' | 'potential' | 'level' | 'roles' | 'gear' | 'threats' | 'potion'
  done: boolean
  have: number
  need: number
  screen: PrepScreen
  grade?: GearGrade
}

export const PREP_MAX = 5

export function dungeonPrep(state: GameState, dungeonId: string, heroes: readonly Hero[], preset?: PartyPreset): PrepItem[] {
  const dungeon = dungeonById(dungeonId)
  if (dungeon.special != null || heroes.length === 0) return []
  const items: PrepItem[] = []
  const ordeals = ordealChecks(state, dungeonId, heroes)
  if (ordeals.length) {
    const solved = ordeals.filter((entry) => entry.solved).length
    items.push({ id: 'ordeals', done: solved === ordeals.length, have: solved, need: ordeals.length, screen: 'houses' })
  }
  // Past what an inn hero can reach, the level asks for a family's potential (Docs/tiers-20.md).
  if (dungeon.recommendedLevel > levelLimit(VISITOR_POTENTIAL_MAX)) {
    const able = heroes.filter((hero) => levelLimit(hero.potential) >= dungeon.recommendedLevel).length
    items.push({ id: 'potential', done: able === heroes.length, have: able, need: heroes.length, screen: 'houses' })
  }
  const average = Math.floor(heroes.reduce((sum, hero) => sum + hero.level, 0) / heroes.length)
  items.push({ id: 'level', done: average >= dungeon.recommendedLevel, have: average, need: dungeon.recommendedLevel, screen: 'training' })
  const roles = new Set(heroes.map((hero) => classById(hero.classId).role))
  const covered = Number(roles.has('tank')) + Number(roles.has('healer'))
  items.push({ id: 'roles', done: covered === 2, have: covered, need: 2, screen: 'editor' })
  const gear = gearNeed(dungeon, [...heroes])
  if (gear) items.push({ id: 'gear', done: gear.ready === gear.total, have: gear.ready, need: gear.total, screen: 'smith', grade: gear.grade })
  // Only threats the village knows and can answer: the rest stay a surprise.
  // The nest changes every season and has its own readiness card.
  const threats = isNest(dungeonId) ? [] : scoutReport(state, dungeonId, heroes, preset).filter((entry) => entry.known && entry.answers.length > 0)
  if (threats.length) {
    const ready = threats.filter((entry) => entry.readiness !== 'bad').length
    items.push({ id: 'threats', done: ready === threats.length, have: ready, need: threats.length, screen: 'scout' })
  }
  if (state.buildings.alchemy > 0) {
    const carried = Math.min(preset?.supplies?.heal ?? 0, state.potions?.heal ?? 0)
    items.push({ id: 'potion', done: carried > 0, have: carried, need: 1, screen: 'alchemy' })
  }
  // At most five: what is missing first, keeping the order above.
  const keep = new Set([...items.filter((item) => !item.done), ...items.filter((item) => item.done)].slice(0, PREP_MAX))
  return items.filter((item) => keep.has(item))
}

export function prepScore(items: readonly PrepItem[]): { done: number; total: number } {
  return { done: items.filter((item) => item.done).length, total: items.length }
}
