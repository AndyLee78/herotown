import { combatRules, retirementRules, tavernRules } from './data'
import type { GameState } from './game'
import { isChild } from './hero'
import { seasonKey } from './nest'
import { lowMorale } from './morale'
import { affinityScale, feel } from './personality'
import type { Bond, Hero, PartyMember } from './types'

// The tavern (Docs/tavern.md): drinks the player sets up, a little more
// mingling every season, and a bigger festival out front.

// `last` is the latest round, for the village scene to show (Docs/tavern.md).
// `cheers`: parties fired up by a party round, by preset (2026-12-11).
export type Cheer = { trips: number; power: number }
export type TavernState = { season: string; used: number; last?: { heroIds: string[]; at: number }; cheers?: Record<string, Cheer> }

function level(state: GameState): number {
  return Math.min(tavernRules.sessionsPerSeason.length, state.buildings.tavern)
}

// A round's gold and base affinity at this tavern's level (2026-12-10).
export function tavernCost(state: GameState): number {
  return tavernRules.cost[Math.max(0, level(state) - 1)]!
}

export function tavernAffinity(state: GameState): number {
  return tavernRules.affinity[Math.max(0, level(state) - 1)]!
}

export function gatherLeft(state: GameState): number {
  const lvl = level(state)
  if (lvl < 1) {
    return 0
  }
  const used = state.tavern && state.tavern.season === seasonKey(state.calendar) ? state.tavern.used : 0
  return Math.max(0, tavernRules.sessionsPerSeason[lvl - 1]! - used)
}

// What each pair would gain from a round together.
export function gatherPreview(state: GameState, heroIds: string[]): { a: string; b: string; affinity: number }[] {
  const heroes = heroIds.map((id) => state.roster.find((hero) => hero.id === id)).filter((hero): hero is Hero => hero != null)
  const kept = (state.retirees ?? []).some((retiree) => retiree.building === 'tavern')
  const base = tavernAffinity(state) * (1 + (kept ? retirementRules.bonus.tavern : 0))
  const pairs: { a: string; b: string; affinity: number }[] = []
  for (let i = 0; i < heroes.length; i += 1) {
    for (let j = i + 1; j < heroes.length; j += 1) {
      pairs.push({ a: heroes[i]!.id, b: heroes[j]!.id, affinity: base * affinityScale(heroes[i]!, heroes[j]!) })
    }
  }
  return pairs
}

function raise(bonds: Bond[], a: string, b: string, amount: number): Bond[] {
  const [first, second] = a < b ? [a, b] : [b, a]
  const found = bonds.find((bond) => bond.a === first && bond.b === second)
  if (!found) {
    return [...bonds, { a: first, b: second, affinity: Math.min(100, amount) }]
  }
  return bonds.map((bond) => (bond === found ? { ...bond, affinity: Math.min(100, bond.affinity + amount) } : bond))
}

// What a party round would give at this tavern's level (2026-12-11).
export function cheerFor(state: GameState): Cheer {
  const index = Math.max(0, level(state) - 1)
  return { trips: tavernRules.cheer.trips[index]!, power: tavernRules.cheer.power[index]! }
}

// A party's lift from a party round, while trips are left.
export function cheerOf(state: GameState, presetId: string): Cheer | null {
  const cheer = state.tavern?.cheers?.[presetId]
  return cheer && cheer.trips > 0 ? cheer : null
}

export function withCheer(state: GameState, presetId: string, members: PartyMember[]): PartyMember[] {
  const cheer = cheerOf(state, presetId)
  return cheer ? members.map((member) => ({ ...member, cheer: cheer.power })) : members
}

// A departure of a fired-up party uses one of its trips.
export function spendCheer(state: GameState, presetId: string): GameState {
  const cheer = cheerOf(state, presetId)
  if (!cheer || !state.tavern) return state
  const { [presetId]: _spent, ...rest } = state.tavern.cheers ?? {}
  const cheers = cheer.trips > 1 ? { ...rest, [presetId]: { ...cheer, trips: cheer.trips - 1 } } : rest
  return { ...state, tavern: { ...state.tavern, cheers } }
}

// The members of a party who would drink in a party round: grown and alive.
export function partyDrinkers(state: GameState, presetId: string): string[] {
  const preset = state.presets.find((entry) => entry.id === presetId)
  return (preset?.slots ?? []).map((slot) => state.roster.find((hero) => hero.id === slot.id)).filter((hero): hero is Hero => hero != null && !isChild(hero) && hero.condition !== 'dead').map((hero) => hero.id)
}

// An ad round (extra) comes on top of the season's rounds: it skips their
// count and does not use one up; the daily ad cap limits it (2026-12-10).
// With presetId the whole party drinks and fires up for its next trips (2026-12-11).
export function gather(state: GameState, heroIds: string[], busy: Set<string>, extra = false, presetId?: string): GameState {
  if (level(state) < 1) {
    return { ...state, notice: 'noTavern' }
  }
  const ids = presetId ? partyDrinkers(state, presetId) : [...new Set(heroIds)]
  if (ids.length < tavernRules.minPeople || ids.length > (presetId ? combatRules.maxParty : tavernRules.maxPeople)) {
    return { ...state, notice: 'gatherSize' }
  }
  const heroes = ids.map((id) => state.roster.find((hero) => hero.id === id))
  if (heroes.some((hero) => !hero || isChild(hero) || hero.condition === 'dead')) {
    return { ...state, notice: 'missing' }
  }
  if (ids.some((id) => busy.has(id))) {
    return { ...state, notice: 'busyHero' }
  }
  if (!extra && gatherLeft(state) < 1) {
    return { ...state, notice: 'tavernFull' }
  }
  if (state.gold < tavernCost(state)) {
    return { ...state, notice: 'poor' }
  }
  let bonds = state.bonds ?? []
  for (const pair of gatherPreview(state, ids)) {
    bonds = raise(bonds, pair.a, pair.b, pair.affinity)
  }
  const together = new Set(ids)
  const roster = state.roster.map((hero) =>
    // A hero in grief finds comfort over a drink (2026-12-11).
    together.has(hero.id) ? { ...feel(hero, 'joy', lowMorale(hero) ? tavernRules.comfort : tavernRules.joy), fatigue: Math.min(100, hero.fatigue + tavernRules.fatigue) } : hero,
  )
  const season = seasonKey(state.calendar)
  const used = (state.tavern && state.tavern.season === season ? state.tavern.used : 0) + (extra ? 0 : 1)
  // Two rounds between ticks still get different stamps, so the scene sees both (review 161d1d1).
  const at = Math.max(state.lastTickAt, (state.tavern?.last?.at ?? 0) + 1)
  const cheers = { ...(state.tavern?.cheers ?? {}), ...(presetId ? { [presetId]: cheerFor(state) } : {}) }
  return { ...state, notice: null, gold: state.gold - tavernCost(state), bonds, roster, tavern: { season, used, last: { heroIds: ids, at }, ...(Object.keys(cheers).length ? { cheers } : {}) } }
}

// Extra affinity each season for neighbours who mingle at the tavern.
export function mingle(state: GameState): number {
  return level(state) * tavernRules.minglePerLevel
}

// How much bigger a festival is with the tavern hosting it.
export function festivalScale(state: GameState): number {
  const lvl = level(state)
  return lvl < 1 ? 1 : tavernRules.festivalScale[lvl - 1]!
}
