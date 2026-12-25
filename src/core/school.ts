import { classById, familyRules, schoolRules } from './data'
import { retireeBonus } from './retiree'
import { firstborn, playLeftToGrow } from './family'
import { POTENTIAL_MAX } from './growth'
import type { GameState } from './game'
import { createHero, isChild } from './hero'
import { STAT_KEYS, type ClassId, type Hero, type StatKey } from './types'

// The school (Docs/school.md): children grow their potential, may choose a
// career they take at their coming of age, and take special lessons in a stat
// for gold. There is room for every child old enough (2026-12-20).

// A special lesson under way: the play left, what it gives and what was paid.
export type SpecialLesson = { stat: StatKey; left: number; gain: number; paid: number }
export type Schooling = { career?: ClassId; seasons: number; special?: SpecialLesson }

function discounted(state: GameState, gold: number): number {
  return Math.round(gold * (1 - retireeBonus(state, 'school')))
}

export function tuition(state: GameState): number {
  return discounted(state, schoolRules.tuition)
}

// What a special lesson costs and gives at the school's level.
export function specialLesson(state: GameState): { gold: number; gain: number } {
  const { gold, gain } = schoolRules.special
  const level = Math.max(1, Math.min(gain.length, state.buildings.school)) - 1
  return { gold: discounted(state, gold[level]!), gain: gain[level]! }
}

// The village's first child learns as fast as it grows (2026-12-26).
function lessonPace(state: GameState, heroId: string): number {
  return firstborn(state)?.id === heroId ? familyRules.firstborn.lessonsPerTurn : 1
}

// The play a stretch of special study takes this child.
export function specialPlay(state: GameState, hero: Hero, study: number): number {
  return study / lessonPace(state, hero.id)
}

// Whether a special lesson would end before the child comes of age.
export function timeForSpecial(state: GameState, hero: Hero): boolean {
  return playLeftToGrow(state, hero) >= specialPlay(state, hero, schoolRules.special.durationMs)
}

function eligible(hero: Hero): boolean {
  return isChild(hero) && hero.condition !== 'dead' && hero.age >= schoolRules.minAge
}

export function pupils(state: GameState): Hero[] {
  return state.roster.filter((hero) => hero.school != null)
}

export function enroll(state: GameState, heroId: string, career: ClassId | null): GameState {
  if (state.buildings.school < 1) {
    return { ...state, notice: 'noSchool' }
  }
  const child = state.roster.find((hero) => hero.id === heroId)
  if (!child || !isChild(child) || child.condition === 'dead') {
    return { ...state, notice: 'missing' }
  }
  if (child.age < schoolRules.minAge) {
    return { ...state, notice: 'tooYoung' }
  }
  // Bloodline classes come only by birth (Docs/bloodline.md 8).
  if (career && (classById(career).bloodline || (classById(career).femaleOnly && child.gender !== 'female'))) {
    return { ...state, notice: 'career' }
  }
  // Changing the career keeps the lessons already taken.
  const { career: _old, ...studied } = child.school ?? { seasons: 0 }
  const school: Schooling = { ...studied, ...(career ? { career } : {}) }
  return { ...state, notice: null, roster: state.roster.map((hero) => (hero.id === heroId ? { ...hero, school } : hero)) }
}

// Every child old enough starts school, keeping the class they were born to.
export function enrollAll(state: GameState): GameState {
  if (state.buildings.school < 1) return { ...state, notice: 'noSchool' }
  if (!state.roster.some((hero) => eligible(hero) && !hero.school)) return { ...state, notice: 'missing' }
  return { ...state, notice: null, roster: state.roster.map((hero) => (eligible(hero) && !hero.school ? { ...hero, school: { seasons: 0 } } : hero)) }
}

// Leaving in the middle of a special lesson gives its gold back.
export function unenroll(state: GameState, heroId: string): GameState {
  const refund = state.roster.find((hero) => hero.id === heroId)?.school?.special?.paid ?? 0
  return { ...state, notice: null, gold: state.gold + refund, roster: state.roster.map((hero) => (hero.id === heroId && hero.school ? { ...hero, school: undefined } : hero)) }
}

export function startSpecial(state: GameState, heroId: string, stat: StatKey): GameState {
  if (state.buildings.school < 1) return { ...state, notice: 'noSchool' }
  const child = state.roster.find((hero) => hero.id === heroId)
  if (!child?.school || !isChild(child) || child.condition === 'dead' || !STAT_KEYS.includes(stat)) return { ...state, notice: 'missing' }
  if (child.school.special) return { ...state, notice: 'specialBusy' }
  if (!timeForSpecial(state, child)) return { ...state, notice: 'specialLate' }
  const { gold, gain } = specialLesson(state)
  if (state.gold < gold) return { ...state, notice: 'poor' }
  const school: Schooling = { ...child.school, special: { stat, left: schoolRules.special.durationMs, gain, paid: gold } }
  return { ...state, notice: null, gold: state.gold - gold, roster: state.roster.map((hero) => (hero.id === heroId ? { ...hero, school } : hero)) }
}

// Special lessons run on the same play people age by; one that ends raises
// its stat for good.
export function runSpecials(state: GameState, played: number): GameState {
  if (!state.roster.some((hero) => hero.school?.special)) return state
  const roster = state.roster.map((hero) => {
    if (!hero.school?.special) return hero
    const { special, ...rest } = hero.school
    const left = special.left - played * lessonPace(state, hero.id)
    if (left > 0) return { ...hero, school: { ...rest, special: { ...special, left } } }
    const potentials = { ...hero.potentials, [special.stat]: hero.potentials[special.stat] + special.gain }
    return createHero({ ...hero, potentials, school: rest })
  })
  return { ...state, roster }
}

// A season of lessons for every pupil whose tuition the village can pay.
export function teachSeason(state: GameState, { only, first = firstborn(state)?.id }: { only?: Set<string>; first?: string | undefined } = {}): GameState {
  if (state.buildings.school < 1) {
    return state
  }
  const level = Math.min(schoolRules.potentialPerSeason.length, state.buildings.school) - 1
  const fee = tuition(state)
  let gold = state.gold
  const roster = state.roster.map((hero) => {
    if (!hero.school || gold < fee || (only && !only.has(hero.id))) {
      return hero
    }
    // The firstborn takes several lessons a turn, as many as can be paid.
    const lessons = hero.id === first ? Math.min(familyRules.firstborn.lessonsPerTurn, fee > 0 ? Math.floor(gold / fee) : Infinity) : 1
    gold -= fee * lessons
    const school = { ...hero.school, seasons: hero.school.seasons + lessons }
    // Up to 130, never below what the child already has.
    const potential = Math.max(hero.potential, Math.min(POTENTIAL_MAX, hero.potential + schoolRules.potentialPerSeason[level]! * lessons))
    return { ...createHero({ ...hero, potential }), school }
  })
  return { ...state, gold, roster }
}

// At the coming of age a pupil leaves school, taking up the chosen career
// after enough seasons of study.
export function graduate(hero: Hero): Hero {
  if (!hero.school) {
    return hero
  }
  const career = hero.school.career
  const switched = career && career !== hero.classId && hero.school.seasons >= schoolRules.careerSeasons
  // The gear stays: weapons and armour are not tied to a class (review 62e7837).
  const next = switched ? createHero({ ...hero, classId: career }) : hero
  return { ...next, school: undefined }
}
