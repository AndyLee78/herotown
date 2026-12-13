import { dungeonById } from './data'
import type { GameState } from './game'

// The special dungeons share one screen, which opens on the kind the player
// last sent a party to (2026-12-13).
export const SPECIAL_KINDS = ['weekday', 'abyss', 'event', 'squad'] as const
export type SpecialKind = (typeof SPECIAL_KINDS)[number]

export function readSpecialKind(value: unknown): SpecialKind | undefined {
  return SPECIAL_KINDS.find((kind) => kind === value)
}

export function specialKindOf(dungeonId: string): SpecialKind | undefined {
  const special = dungeonById(dungeonId).special
  return special === 'endless' ? 'abyss' : special === 'weekday' || special === 'event' ? special : undefined
}

// Saves from before it was noted go by the trips still out, then the records.
export function lastSpecial(state: Pick<GameState, 'lastSpecial' | 'expeditions' | 'history'>): SpecialKind | undefined {
  if (state.lastSpecial) return state.lastSpecial
  for (const trip of [...state.expeditions].reverse()) {
    const kind = trip.joint || trip.challenge ? 'squad' : specialKindOf(trip.dungeonId)
    if (kind) return kind
  }
  for (const report of state.history) {
    const kind = report.dungeonId ? specialKindOf(report.dungeonId) : undefined
    if (kind) return kind
  }
  return undefined
}
