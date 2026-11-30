import rules from '../data/squad.json'
import { classById, dungeonById, dungeons } from './data'
import type { GameState } from './game'
import { isChild } from './hero'
import { personalityOf } from './personality'
import { raidWeek } from './raid'
import { createRng } from './rng'
import type { ClassId, Hero } from './types'

// Content that needs more than one party (Docs/squad.md): a weekly joint
// expedition, weekly challenges with party rules, and two-front invasions.

export const squadRules = rules

export type ChallengeRule = 'noHealer' | 'small' | 'twoOfClass' | 'young' | 'diverse' | 'underLevel'
export type Challenge = { id: string; dungeonId: string; rule: ChallengeRule; classId?: ClassId; done?: boolean }
export type JointOp = { dungeons: [string, string]; trips?: string[]; wins?: number; done?: boolean }
export type Squad = { week: string; joint: JointOp | null; challenges: Challenge[] }

function weekSeed(state: GameState, week: string): number {
  let hash = state.seed
  for (const char of week) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0
  return hash
}

function clearedRegular(state: GameState): string[] {
  return dungeons.filter((dungeon) => !dungeon.special && state.cleared.includes(dungeon.id)).sort((a, b) => b.tier - a.tier || b.recommendedLevel - a.recommendedLevel).map((dungeon) => dungeon.id)
}

// The week's joint expedition and challenges, drawn once per week.
export function refreshSquad(state: GameState, now: number, slots: number): GameState {
  const week = raidWeek(now)
  if (state.squad?.week === week) {
    return state
  }
  const rng = createRng(weekSeed(state, week))
  const cleared = clearedRegular(state)
  let joint: JointOp | null = null
  if (state.buildings.guild >= 1 && slots >= rules.joint.minSlots && cleared.length >= 2) {
    const pool = cleared.slice(0, rules.joint.pool)
    const first = rng.pick(pool)!
    const second = rng.pick(pool.filter((id) => id !== first))!
    joint = { dungeons: [first, second] }
  }
  const challenges: Challenge[] = []
  if (cleared.length >= rules.challenge.minCleared) {
    const classes = [...new Set(state.roster.filter((hero) => !isChild(hero)).map((hero) => hero.classId))]
    const ruleSet = [...rules.challenge.rules] as ChallengeRule[]
    for (let index = 0; index < rules.challenge.count && ruleSet.length; index += 1) {
      const rule = ruleSet.splice(rng.int(ruleSet.length), 1)[0]!
      const dungeonId = rng.pick(cleared)!
      const classId = rule === 'twoOfClass' ? (rng.pick(classes.length ? classes : (['warrior'] as ClassId[])) as ClassId) : undefined
      challenges.push({ id: `${week}-${index}`, dungeonId, rule, ...(classId ? { classId } : {}) })
    }
  }
  return { ...state, squad: { week, joint, challenges } }
}

// Whether a party meets a challenge's rule as it leaves.
export function meetsRule(challenge: Challenge, party: Hero[]): boolean {
  if (party.length === 0) return false
  switch (challenge.rule) {
    case 'noHealer':
      return party.every((hero) => classById(hero.classId).role !== 'healer')
    case 'small':
      return party.length <= rules.challenge.maxSize
    case 'twoOfClass':
      return party.filter((hero) => hero.classId === challenge.classId).length >= 2
    case 'young':
      return party.every((hero) => hero.age <= rules.challenge.youngAge)
    case 'diverse':
      return new Set(party.map((hero) => personalityOf(hero))).size === party.length
    case 'underLevel':
      return party.every((hero) => hero.level <= dungeonById(challenge.dungeonId).recommendedLevel)
  }
}

// A trip home: counts toward the joint expedition or completes a challenge.
export function settleSquad(state: GameState, trip: { id: string; joint?: string; challenge?: string; dungeonId: string }, victory: boolean): GameState {
  const squad = state.squad
  if (!squad) return state
  if (trip.joint && trip.joint === squad.week && squad.joint && !squad.joint.done && squad.joint.trips?.includes(trip.id)) {
    const wins = (squad.joint.wins ?? 0) + (victory ? 1 : 0)
    const remaining = state.expeditions.some((other) => other.id !== trip.id && squad.joint!.trips!.includes(other.id))
    if (remaining) {
      return { ...state, squad: { ...squad, joint: { ...squad.joint, wins } } }
    }
    const won = wins >= squad.joint.dungeons.length
    const gold = won ? Math.round(squad.joint.dungeons.reduce((sum, id) => sum + dungeonById(id).gold, 0) * rules.joint.goldShare) : 0
    return {
      ...state,
      gold: state.gold + gold,
      fame: state.fame + (won ? rules.joint.fame : 0),
      vault: won ? { ...state.vault, valor: state.vault.valor + rules.joint.valor } : state.vault,
      squad: { ...squad, joint: { ...squad.joint, wins, done: true } },
    }
  }
  if (trip.challenge && victory) {
    const challenge = squad.challenges.find((entry) => entry.id === trip.challenge)
    if (challenge && !challenge.done) {
      return {
        ...state,
        gold: state.gold + Math.round(dungeonById(challenge.dungeonId).gold * rules.challenge.goldShare),
        vault: { ...state.vault, valor: state.vault.valor + rules.challenge.valor },
        squad: { ...squad, challenges: squad.challenges.map((entry) => (entry === challenge ? { ...entry, done: true } : entry)) },
      }
    }
  }
  return state
}

export function readSquad(value: unknown): Squad | undefined {
  if (value == null || typeof value !== 'object') return undefined
  const record = value as Partial<Squad>
  if (typeof record.week !== 'string' || !Array.isArray(record.challenges)) return undefined
  return record as Squad
}
