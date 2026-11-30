import { progression } from './data'
import { gainXp } from './dungeon'
import type { GameState } from './game'
import { isChild } from './hero'
import type { Hero } from './types'

// Passing on experience (2026-11-30): a hero who retires or is dismissed can
// hand part of everything they learned to another hero, so a gifted newcomer
// from the inn can take a veteran's place without starting over.

export const PASS_ON_SHARE = progression.passOnShare

// All the experience a hero has earned: every level reached plus the bar now.
export function totalXp(hero: Hero): number {
  let total = hero.xp
  for (let level = 1; level < hero.level; level += 1) {
    total += level * progression.xpPerLevel
  }
  return total
}

export function passOnXp(hero: Hero): number {
  return Math.round(totalXp(hero) * PASS_ON_SHARE)
}

// Who may receive: another living grown-up on the roster.
export function canInherit(state: GameState, fromId: string, toId: string): boolean {
  if (fromId === toId) {
    return false
  }
  const to = state.roster.find((hero) => hero.id === toId)
  return to != null && !isChild(to) && to.condition !== 'dead'
}

export function passOn(state: GameState, fromId: string, toId: string): GameState {
  const from = state.roster.find((hero) => hero.id === fromId)
  if (!from || !canInherit(state, fromId, toId)) {
    return state
  }
  const amount = passOnXp(from)
  return { ...state, roster: state.roster.map((hero) => (hero.id === toId ? gainXp(hero, amount, { gear: false }) : hero)) }
}
