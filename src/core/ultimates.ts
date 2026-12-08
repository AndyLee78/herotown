// Ultimates (Docs/ultimates.md, 2026-12-08): each branch ends in a
// once-a-fight move. A hero who has learned all three steps of a branch and
// reached the level may take that branch's ultimate; one per hero.
import { classById, trainingRules, ultimateRules } from './data'
import type { ClassId, Hero, UltimateDef } from './types'

export function ultimatesOf(classId: ClassId): UltimateDef[] {
  return ultimateRules.ultimates.filter((entry) => entry.classId === classId).sort((a, b) => a.branch - b.branch)
}

export function ultimateById(id: string | undefined): UltimateDef | undefined {
  return id ? ultimateRules.ultimates.find((entry) => entry.id === id) : undefined
}

export function ultimateLevel(): number {
  return ultimateRules.level
}

// Whether every step of the branch is learned.
export function branchDone(classId: ClassId, learned: string[], branch: number): boolean {
  const steps = classById(classId).skills.filter((skill) => skill.branch === branch)
  return steps.length > 0 && steps.every((skill) => learned.includes(skill.id))
}

// An ultimate the hero may hold: their class's, its branch finished, the level reached.
export function ultimateFits(hero: Pick<Hero, 'classId' | 'learned' | 'level'>, id: string | undefined): boolean {
  const entry = ultimateById(id)
  return entry != null && entry.classId === hero.classId && hero.level >= ultimateRules.level && branchDone(hero.classId, hero.learned, entry.branch)
}

export function canLearnUltimate(hero: Hero, id: string): boolean {
  return hero.ultimate == null && ultimateFits(hero, id)
}

// The ultimate the hero fights with, if it still fits.
export function heroUltimate(hero: Hero): UltimateDef | undefined {
  return ultimateFits(hero, hero.ultimate) ? ultimateById(hero.ultimate) : undefined
}

// A branch's last step cannot be forgotten while its ultimate is held.
export function holdsBranch(hero: Pick<Hero, 'ultimate' | 'classId'>, skillId: string): boolean {
  const entry = ultimateById(hero.ultimate)
  if (!entry || entry.classId !== hero.classId) return false
  const skill = classById(hero.classId).skills.find((step) => step.id === skillId)
  return skill?.branch === entry.branch
}

export function forgetUltimateCost(): number {
  return trainingRules.forgetGold
}
