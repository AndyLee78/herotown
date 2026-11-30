import { topBonds } from '../core/family'
import type { GameState } from '../core/game'
import { isChild } from '../core/hero'
import { warned } from '../core/invasion'
import { moraleOf } from '../core/morale'
import { personalityOf } from '../core/personality'
import type { Hero } from '../core/types'

// Heroes talk in the village (Docs/chatter.md): a short line now and then,
// drawn from how they are and what just happened to them. The line is a
// locale key under `chatter.` plus parameters; the caller translates it.

export type ChatterLine = { key: string; params?: Record<string, string | number> }

// How many lines each key has in the locale files (`chatter.<key>.0` …).
export const LINE_COUNTS = {
  hurt: 3,
  tired: 3,
  levelUp: 3,
  firstClear: 2,
  title: 2,
  promoted: 2,
  married: 2,
  child: 2,
  joined: 3,
  reunion: 2,
  spouse: 3,
  friend: 3,
  low: 3,
  high: 3,
  invasion: 3,
  prospect: 2,
  veteran: 2,
  kid: 3,
  visitor: 4,
  spring: 2,
  summer: 2,
  autumn: 2,
  winter: 2,
  social: 4,
  loner: 4,
  ambitious: 4,
  gentle: 4,
  hotheaded: 4,
  timid: 4,
} as const

export type ChatterKey = keyof typeof LINE_COUNTS

// What happened to a hero this recently still comes up in talk.
const RECENT_MS = 24 * 3_600_000
const EVENT_KEYS: Record<string, ChatterKey> = {
  level: 'levelUp',
  firstClear: 'firstClear',
  title: 'title',
  promoted: 'promoted',
  married: 'married',
  child: 'child',
  joined: 'joined',
  reunion: 'reunion',
}

type Candidate = { key: ChatterKey; weight: number; params?: Record<string, string | number> }

function line(candidate: Candidate, random: () => number): ChatterLine {
  const index = Math.floor(random() * LINE_COUNTS[candidate.key]) % LINE_COUNTS[candidate.key]
  return { key: `${candidate.key}.${index}`, ...(candidate.params ? { params: candidate.params } : {}) }
}

function pick(candidates: Candidate[], random: () => number): Candidate | null {
  const total = candidates.reduce((sum, entry) => sum + entry.weight, 0)
  if (total <= 0) return null
  let roll = random() * total
  for (const entry of candidates) {
    roll -= entry.weight
    if (roll < 0) return entry
  }
  return candidates[candidates.length - 1] ?? null
}

// A line for a hero in the village, or null when they have nothing to say.
export function pickLine(state: GameState, heroId: string, now: number, random: () => number): ChatterLine | null {
  const visitor = state.visitors.find((hero) => hero.id === heroId)
  if (visitor) {
    return line({ key: visitor.prospect ? 'prospect' : 'visitor', weight: 1 }, random)
  }
  const hero = state.roster.find((entry) => entry.id === heroId)
  if (!hero || hero.condition === 'dead') return null
  if (isChild(hero)) return line({ key: 'kid', weight: 1 }, random)
  const urgent = urgentLines(hero, now)
  // Something pressing comes up most of the time, not every time.
  if (urgent.length && random() < 0.7) {
    return line(pick(urgent, random)!, random)
  }
  const chosen = pick([...urgent, ...everydayLines(state, hero, now)], random)
  return chosen ? line(chosen, random) : null
}

function urgentLines(hero: Hero, now: number): Candidate[] {
  const lines: Candidate[] = []
  if (hero.condition === 'injured' || hero.condition === 'critical') lines.push({ key: 'hurt', weight: 3 })
  else if (hero.fatigue >= 60) lines.push({ key: 'tired', weight: 2 })
  const recent = [...(hero.chronicle ?? [])].reverse().find((entry) => now - entry.at <= RECENT_MS && entry.kind in EVENT_KEYS)
  if (recent) {
    const params: Record<string, string | number> = {}
    if (typeof recent.params?.level === 'number') params.level = recent.params.level
    if (typeof recent.params?.dungeon === 'string') params.dungeon = recent.params.dungeon
    if (typeof recent.params?.title === 'string') params.title = recent.params.title
    if (typeof recent.params?.name === 'string') params.name = recent.params.name
    if (typeof recent.params?.spouse === 'string') params.name = recent.params.spouse
    lines.push({ key: EVENT_KEYS[recent.kind]!, weight: 3, params })
  }
  return lines
}

function everydayLines(state: GameState, hero: Hero, now: number): Candidate[] {
  const lines: Candidate[] = [{ key: personalityOf(hero), weight: 3 }, { key: state.calendar.season, weight: 1 }]
  if (warned(state, now)) lines.push({ key: 'invasion', weight: 4 })
  const spouse = hero.spouseId ? state.roster.find((entry) => entry.id === hero.spouseId && entry.condition !== 'dead') : undefined
  if (spouse) lines.push({ key: 'spouse', weight: 2, params: { name: spouse.nickname ?? spouse.name } })
  const friend = topBonds(state, hero.id, 3).find((bond) => bond.stage === 'friend' && bond.id !== hero.spouseId)
  const pal = friend ? state.roster.find((entry) => entry.id === friend.id && entry.condition !== 'dead') : undefined
  if (pal) lines.push({ key: 'friend', weight: 2, params: { name: pal.nickname ?? pal.name } })
  const morale = moraleOf(hero)
  if (morale <= 30) lines.push({ key: 'low', weight: 3 })
  else if (morale >= 80) lines.push({ key: 'high', weight: 2 })
  if (hero.prospect && hero.age < 20) lines.push({ key: 'prospect', weight: 1 })
  if (hero.age >= 40) lines.push({ key: 'veteran', weight: 1 })
  return lines
}
