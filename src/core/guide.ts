import guideFile from '../data/guide.json'
import { dungeons, villageRules } from './data'
import type { BuildingId, GameState, MaterialName } from './game'

// The first-play guide: a short chain of goals that walks a new player
// through hiring, the first expedition, building and auto runs. Each goal
// pays a small reward when the player claims it.

export type GuideGoal =
  | { type: 'roster'; target: number }
  | { type: 'cleared'; dungeon: string }
  | { type: 'build' }
  | { type: 'auto' }
  | { type: 'building'; building: BuildingId; target: number }
  | { type: 'wish' }
  // 2026-11-30: gear, skills, contracts and hero level.
  | { type: 'equip' }
  // Docs/smith.md: an order for a hero, or a hero wearing a smith-made piece.
  | { type: 'fitCraft' }
  | { type: 'skill' }
  | { type: 'contract'; target: number }
  | { type: 'heroLevel'; target: number }

export type GuideReward = Partial<Record<'gold' | MaterialName, number>>

export type GuideStep = {
  id: string
  goal: GuideGoal
  screen: 'inn' | 'battle' | 'town' | 'roster' | 'guild'
  reward: GuideReward
}

export type GuideStatus = {
  index: number
  total: number
  step: GuideStep | null
  current: number
  target: number
  done: boolean
}

export const guideSteps = guideFile.steps as GuideStep[]

const REWARD_KEYS = new Set(['gold', 'wood', 'stone', 'iron', 'bone'])
const BUILDING_IDS = new Set(villageRules.buildings.map((building) => building.id))
const DUNGEON_IDS = new Set(dungeons.map((dungeon) => dungeon.id))
for (const step of guideSteps) {
  for (const [key, amount] of Object.entries(step.reward)) {
    if (!REWARD_KEYS.has(key) || !Number.isInteger(amount) || (amount ?? 0) <= 0) {
      throw new Error(`Guide step ${step.id} has a bad reward ${key}`)
    }
  }
  if (step.goal.type === 'cleared' && !DUNGEON_IDS.has(step.goal.dungeon)) {
    throw new Error(`Guide step ${step.id} names a missing dungeon`)
  }
  if (step.goal.type === 'building' && !BUILDING_IDS.has(step.goal.building)) {
    throw new Error(`Guide step ${step.id} names a missing building`)
  }
}

function progress(state: GameState, goal: GuideGoal): { current: number; target: number } {
  switch (goal.type) {
    case 'roster':
      return { current: Math.min(state.roster.length, goal.target), target: goal.target }
    case 'cleared':
      return { current: state.cleared.includes(goal.dungeon) ? 1 : 0, target: 1 }
    case 'build': {
      // Any construction counts: one under way, or any building above where it started.
      const built = state.construction != null || villageRules.buildings.some((building) => state.buildings[building.id as BuildingId] > building.startLevel)
      return { current: built ? 1 : 0, target: 1 }
    }
    case 'auto':
      return { current: state.auto.enabled ? 1 : 0, target: 1 }
    case 'building':
      return { current: Math.min(state.buildings[goal.building], goal.target), target: goal.target }
    case 'wish':
      return { current: Math.min(1, state.fountain?.made ?? 0), target: 1 }
    case 'equip':
      return { current: state.roster.some((hero) => hero.gear.some((item) => item.recipeId !== 'starter')) ? 1 : 0, target: 1 }
    case 'fitCraft': {
      const ordered = state.smith?.forHeroId != null || state.automation.queues.smith.some((order) => order.includes('>'))
      const made = new RegExp(`^${state.seed}-g\\d+$`)
      const worn = state.roster.some((hero) => hero.gear.some((item) => made.test(item.id)))
      return { current: ordered || worn ? 1 : 0, target: 1 }
    }
    case 'skill':
      return { current: state.roster.some((hero) => hero.learned.length >= 2) ? 1 : 0, target: 1 }
    case 'contract':
      return { current: Math.min(state.guild?.record ?? 0, goal.target), target: goal.target }
    case 'heroLevel':
      return { current: Math.min(Math.max(0, ...state.roster.map((hero) => hero.level)), goal.target), target: goal.target }
  }
}

// The guide before save 40 (Docs/unlock.md U5): feature steps moved to the
// unlock chain's cards, and the wish waits for the first trip home.
export const GUIDE_BEFORE_40 = ['hire', 'wish', 'team', 'cave', 'build', 'guild', 'auto', 'mine', 'smith', 'equip', 'skill', 'house', 'barrow', 'contract', 'training', 'level10', 'crypt', 'market', 'alchemy', 'marsh']

// Where an older save stands in the new guide: the first step it had not claimed.
export function guideIndexFromOld(oldIndex: number): number {
  const claimed = new Set(GUIDE_BEFORE_40.slice(0, Math.max(0, oldIndex)))
  const next = guideSteps.findIndex((step) => !claimed.has(step.id))
  return next < 0 ? guideSteps.length : next
}

export function guideStatus(state: GameState): GuideStatus {
  const index = Math.max(0, Math.min(state.guideStep, guideSteps.length))
  const step = guideSteps[index] ?? null
  if (!step) {
    return { index, total: guideSteps.length, step: null, current: 0, target: 0, done: false }
  }
  const { current, target } = progress(state, step.goal)
  return { index, total: guideSteps.length, step, current, target, done: current >= target }
}

// Pays the current step's reward and moves to the next one. Does nothing
// if the goal is not met yet.
export function claimGuide(state: GameState): GameState {
  const status = guideStatus(state)
  if (!status.step || !status.done) {
    return state
  }
  const reward = status.step.reward
  return {
    ...state,
    notice: null,
    guideStep: status.index + 1,
    gold: state.gold + (reward.gold ?? 0),
    materials: {
      wood: state.materials.wood + (reward.wood ?? 0),
      stone: state.materials.stone + (reward.stone ?? 0),
      iron: state.materials.iron + (reward.iron ?? 0),
      bone: state.materials.bone + (reward.bone ?? 0),
      herb: state.materials.herb,
      crystal: state.materials.crystal,
    },
  }
}
