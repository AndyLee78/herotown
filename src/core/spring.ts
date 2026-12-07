// The hot spring (Docs/spring.md, 2026-12-08): heroes in the village shed
// fatigue faster, and a few times a day one hero may soak it away at once for
// herbs and gold.
import { retirementRules, springRules } from './data'
import { isChild } from './hero'
import type { GameState } from './game'
import { localDateKey } from './game'

export type Soaks = { day: string; used: number }

const at = <T>(table: readonly T[], level: number): T => table[Math.max(0, Math.min(table.length, level) - 1)]!

function kept(state: GameState): boolean {
  return (state.retirees ?? []).some((retiree) => retiree.building === 'spring')
}

// Extra share of rest for heroes in the village; 0 without a spring.
export function springRest(state: Pick<GameState, 'buildings'>): number {
  return state.buildings.spring > 0 ? at(springRules.restBonus, state.buildings.spring) : 0
}

export function soaksPerDay(state: Pick<GameState, 'buildings'>): number {
  return state.buildings.spring > 0 ? at(springRules.soaksPerDay, state.buildings.spring) : 0
}

export function soaksLeft(state: GameState, now: number): number {
  const used = state.soaks?.day === localDateKey(now) ? state.soaks.used : 0
  return Math.max(0, soaksPerDay(state) - used)
}

// Fatigue one soak takes away; a retired keeper makes it stronger.
export function soakAmount(state: GameState): number {
  if (state.buildings.spring < 1) return 0
  return Math.round(at(springRules.soakAmount, state.buildings.spring) * (1 + (kept(state) ? retirementRules.bonus.spring : 0)))
}

export function soakCost(): { gold: number; herb: number } {
  return springRules.soakCost
}

// Heroes who can soak now: grown, alive, in the village and tired at all.
export function canSoak(state: GameState, heroId: string): boolean {
  const hero = state.roster.find((entry) => entry.id === heroId)
  if (!hero || isChild(hero) || hero.condition === 'dead' || hero.fatigue <= 0) return false
  if (state.expeditions.some((trip) => trip.heroIds.includes(heroId))) return false
  return state.scout?.heroId !== heroId
}

export function soak(state: GameState, heroId: string, now: number): GameState {
  if (state.buildings.spring < 1) return { ...state, notice: 'noSpring' }
  if (!canSoak(state, heroId)) return { ...state, notice: 'missing' }
  if (soaksLeft(state, now) < 1) return { ...state, notice: 'noSoaks' }
  const cost = soakCost()
  if (state.gold < cost.gold || state.materials.herb < cost.herb) return { ...state, notice: 'resources' }
  const day = localDateKey(now)
  const used = state.soaks?.day === day ? state.soaks.used : 0
  const amount = soakAmount(state)
  return {
    ...state,
    notice: null,
    gold: state.gold - cost.gold,
    materials: { ...state.materials, herb: state.materials.herb - cost.herb },
    soaks: { day, used: used + 1 },
    roster: state.roster.map((hero) => {
      if (hero.id !== heroId) return hero
      const fatigue = Math.max(0, hero.fatigue - amount)
      // A hero kept 'fatigued' after a wound is well again once rested out.
      return hero.condition === 'fatigued' && fatigue === 0 ? { ...hero, fatigue, condition: 'healthy', recoverAt: undefined } : { ...hero, fatigue }
    }),
  }
}

export function readSoaks(raw: unknown): Soaks | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  return typeof record.day === 'string' && typeof record.used === 'number' && record.used >= 0 ? { day: record.day, used: Math.floor(record.used) } : null
}
