import data from '../data/quests.json'
import { chronicle } from './chronicle'
import { dungeonById } from './data'
import type { GameState, MaterialName } from './game'
import { levelLimit } from './growth'
import { deriveStats, isChild } from './hero'
import { feel } from './personality'
import { STAT_KEYS, type Hero } from './types'

// A hero's own story (Docs/quests.md, 2026-12-03): from level 6 every grown
// hero carries one personal quest of three steps. Wins, a hard fight, a level
// to reach, or something the village hands over. The last step lifts every
// potential, so the heroes the player keeps grow a little further.

export type QuestCost = Partial<Record<'gold' | MaterialName, number>>
export type QuestGoal =
  | { type: 'wins'; count: number }
  | { type: 'hardWin'; count: number }
  | { type: 'level'; offset: number }
  | { type: 'deliver'; cost: QuestCost }
export type QuestDef = { id: string; steps: QuestGoal[] }
// On the hero: which story, which step, how far along it, and, for a level
// step, the level to reach (set when the step begins).
export type HeroQuest = { id: string; step: number; progress: number; target?: number; startedAt: number; doneAt?: number }
// What a trip or a hand-over moved, for the return report.
export type QuestEvent = { heroId: string; name: string; quest: string; kind: 'started' | 'step' | 'done'; step: number }

export const questRules = data as { startLevel: number; hardMargin: number; reward: { potentials: number; morale: number }; quests: QuestDef[] }

export function questById(id: string): QuestDef | undefined {
  return questRules.quests.find((quest) => quest.id === id)
}

export function questGoal(quest: HeroQuest | undefined): QuestGoal | undefined {
  if (!quest || quest.doneAt != null) return undefined
  return questById(quest.id)?.steps[quest.step]
}

export function readQuest(value: unknown): HeroQuest | undefined {
  if (!value || typeof value !== 'object') return undefined
  const raw = value as Partial<HeroQuest>
  const quest = typeof raw.id === 'string' ? questById(raw.id) : undefined
  const count = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
  if (!quest || !count(raw.step) || raw.step >= quest.steps.length || !count(raw.progress) || !count(raw.startedAt)) return undefined
  return {
    id: quest.id, step: raw.step, progress: raw.progress, startedAt: raw.startedAt,
    ...(count(raw.target) ? { target: raw.target } : {}),
    ...(count(raw.doneAt) ? { doneAt: raw.doneAt } : {}),
  }
}

// How far the current step has come, out of how much.
export function questProgress(hero: Hero): { now: number; need: number } | null {
  const goal = questGoal(hero.quest)
  if (!goal || !hero.quest) return null
  if (goal.type === 'level') return { now: Math.min(hero.level, hero.quest.target ?? hero.level), need: hero.quest.target ?? hero.level }
  if (goal.type === 'deliver') return { now: 0, need: 1 }
  return { now: hero.quest.progress, need: goal.count }
}

function enterStep(hero: Hero, quest: HeroQuest, step: number): HeroQuest {
  const goal = questById(quest.id)!.steps[step]!
  const { target: _old, ...rest } = quest
  return {
    ...rest,
    step,
    progress: 0,
    ...(goal.type === 'level' ? { target: Math.min(hero.level + goal.offset, levelLimit(hero.potential)) } : {}),
  }
}

function hash(text: string): number {
  let value = 0
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) >>> 0
  return value
}

// The story a hero draws: by their id, skipping stories other heroes are
// living through right now when another is free.
function pickQuest(state: GameState, hero: Hero): QuestDef {
  const busy = new Set(state.roster.filter((other) => other.quest && other.quest.doneAt == null).map((other) => other.quest!.id))
  const all = questRules.quests
  const start = hash(hero.id) % all.length
  for (let offset = 0; offset < all.length; offset += 1) {
    const quest = all[(start + offset) % all.length]!
    if (!busy.has(quest.id)) return quest
  }
  return all[start]!
}

// A step that is already met moves on at once (a level reached, say).
function settle(hero: Hero, at: number, events: QuestEvent[]): Hero {
  let next = hero
  for (let guard = 0; guard < 4; guard += 1) {
    const quest = next.quest
    const goal = questGoal(quest)
    if (!quest || !goal) return next
    const met = goal.type === 'level' ? next.level >= (quest.target ?? Infinity)
      : goal.type === 'deliver' ? false
        : quest.progress >= goal.count
    if (!met) return next
    next = completeStep(next, at, events)
  }
  return next
}

function completeStep(hero: Hero, at: number, events: QuestEvent[]): Hero {
  const quest = hero.quest!
  const def = questById(quest.id)!
  const name = hero.nickname ?? hero.name
  if (quest.step + 1 < def.steps.length) {
    events.push({ heroId: hero.id, name, quest: quest.id, kind: 'step', step: quest.step })
    return { ...hero, quest: enterStep(hero, quest, quest.step + 1) }
  }
  events.push({ heroId: hero.id, name, quest: quest.id, kind: 'done', step: quest.step })
  const bonus = questRules.reward.potentials
  const potentials = { ...hero.potentials }
  for (const key of STAT_KEYS) potentials[key] += bonus
  const lifted: Hero = {
    ...hero,
    potentials,
    stats: deriveStats(hero.age, hero.training, potentials, hero),
    awakened: (hero.awakened ?? 0) + bonus * STAT_KEYS.length,
    quest: { ...quest, progress: 0, doneAt: at },
  }
  return chronicle(feel(lifted, 'pride', questRules.reward.morale), 'quest', at, { quest: quest.id })
}

// Grown heroes from the start level on who have no story yet draw one.
export function startQuests(state: GameState, at: number, events: QuestEvent[] = []): GameState {
  let next = state
  for (const hero of state.roster) {
    if (hero.quest || hero.condition === 'dead' || isChild(hero) || hero.level < questRules.startLevel) continue
    const def = pickQuest(next, hero)
    const quest = enterStep(hero, { id: def.id, step: 0, progress: 0, startedAt: at }, 0)
    events.push({ heroId: hero.id, name: hero.nickname ?? hero.name, quest: def.id, kind: 'started', step: 0 })
    next = { ...next, roster: next.roster.map((entry) => (entry.id === hero.id ? settle({ ...entry, quest }, at, events) : entry)) }
  }
  return next
}

// After a trip: wins and hard wins count for the heroes who went; then every
// hero's level steps are checked, and new stories begin.
export function advanceQuests(state: GameState, heroIds: string[], dungeonId: string, victory: boolean, before: GameState, at: number): { state: GameState; events: QuestEvent[] } {
  const events: QuestEvent[] = []
  const dungeon = dungeonById(dungeonId)
  const went = new Set(heroIds)
  const roster = state.roster.map((hero) => {
    let next = hero
    const goal = questGoal(hero.quest)
    if (goal && went.has(hero.id) && hero.condition !== 'dead' && victory) {
      const levelBefore = before.roster.find((entry) => entry.id === hero.id)?.level ?? hero.level
      const hard = !dungeon.special && dungeon.recommendedLevel >= Math.min(levelBefore, levelLimit(hero.potential)) - questRules.hardMargin
      if (goal.type === 'wins' || (goal.type === 'hardWin' && hard)) {
        next = { ...next, quest: { ...next.quest!, progress: next.quest!.progress + 1 } }
      }
    }
    return settle(next, at, events)
  })
  return { state: startQuests({ ...state, roster }, at, events), events }
}

// The village hands over what a deliver step asks for.
export function deliverQuest(state: GameState, heroId: string, at: number): GameState {
  const hero = state.roster.find((entry) => entry.id === heroId)
  const goal = questGoal(hero?.quest)
  if (!hero || hero.condition === 'dead' || goal?.type !== 'deliver') return { ...state, notice: 'missing' }
  const cost = goal.cost
  if (state.gold < (cost.gold ?? 0)) return { ...state, notice: 'poor' }
  if ((Object.keys(cost) as (keyof QuestCost)[]).some((key) => key !== 'gold' && state.materials[key] < (cost[key] ?? 0))) {
    return { ...state, notice: 'resources' }
  }
  const materials = { ...state.materials }
  for (const key of Object.keys(cost) as (keyof QuestCost)[]) if (key !== 'gold') materials[key] -= cost[key] ?? 0
  const events: QuestEvent[] = []
  const moved = settle(completeStep(hero, at, events), at, events)
  return { ...state, notice: null, gold: state.gold - (cost.gold ?? 0), materials, roster: state.roster.map((entry) => (entry.id === heroId ? moved : entry)) }
}
