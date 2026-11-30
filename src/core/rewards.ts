import rules from '../data/rewards.json'
import { dungeonById, villageRules } from './data'
import { gainXp } from './dungeon'
import type { GameState, MaterialName } from './game'
import { rollDrop } from './loot'
import { createRng, type Rng } from './rng'
import type { Gear, PotionId } from './types'

// Pick-a-reward after a won expedition sent by hand (2026-11-30). Each win
// leaves a choice of three cards; the choices wait in a short queue until the
// player opens them from the village screen. Auto runs give none.

export const rewardRules = rules

export type RewardOption =
  | { kind: 'gold'; amount: number }
  | { kind: 'material'; material: MaterialName; amount: number }
  | { kind: 'xp'; amount: number }
  | { kind: 'potion'; potionId: PotionId; count: number }
  | { kind: 'gear'; gear: Gear }
  | { kind: 'valor'; amount: number }

export type RewardChoice = { id: string; dungeonId: string; heroIds: string[]; at: number; options: RewardOption[] }

type Kind = keyof typeof rules.weights
const BASIC: MaterialName[] = ['wood', 'stone', 'iron', 'bone']

function weighted(rng: Rng, kinds: Kind[]): Kind {
  let roll = rng.next() * kinds.reduce((sum, kind) => sum + rules.weights[kind], 0)
  return kinds.find((kind) => (roll -= rules.weights[kind]) < 0) ?? kinds[kinds.length - 1]!
}

// The material the village is shortest of leads the material card.
function scarceMaterial(state: GameState, rng: Rng): MaterialName {
  const sorted = [...BASIC].sort((a, b) => state.materials[a] - state.materials[b])
  return rng.next() < 0.7 ? sorted[0]! : rng.pick(BASIC)!
}

function option(state: GameState, kind: Kind, dungeonId: string, rng: Rng, id: string): RewardOption | null {
  const dungeon = dungeonById(dungeonId)
  const drop = villageRules.drops[dungeonId as keyof typeof villageRules.drops]
  switch (kind) {
    case 'gold':
      return { kind, amount: Math.max(5, Math.round(dungeon.gold * rules.goldShare)) }
    case 'material':
      return { kind, material: scarceMaterial(state, rng), amount: Math.max(3, Math.round((drop?.amount ?? 6 + dungeon.tier * 2) * rules.materialShare)) }
    case 'xp':
      return { kind, amount: Math.max(5, Math.round(dungeon.xp * rules.xpShare)) }
    case 'potion':
      return { kind, potionId: rng.pick(['heal', 'antidote', 'tonic', 'clarity'] as PotionId[])!, count: rules.potionCount }
    case 'gear': {
      const gear = rollDrop(Math.max(1, dungeon.tier - rules.gearTierOffset), id, rng)
      return gear ? { kind, gear } : null
    }
  }
}

// Three different cards for a won dungeon; a deep one may show a rare card.
export function rollChoice(state: GameState, dungeonId: string, heroIds: string[], at: number, nonce: number): RewardChoice {
  const rng = createRng(state.seed + nonce * rules.seedStride)
  const id = `${state.seed}-rw${nonce}`
  const options: RewardOption[] = []
  let kinds = Object.keys(rules.weights) as Kind[]
  while (options.length < rules.choices && kinds.length) {
    const kind = weighted(rng, kinds)
    kinds = kinds.filter((entry) => entry !== kind)
    const made = option(state, kind, dungeonId, rng, `${id}-${options.length}`)
    if (made) {
      options.push(made)
    }
  }
  if (dungeonById(dungeonId).tier >= rules.rare.minTier && rng.next() < rules.rare.chance) {
    options[options.length - 1] = { kind: 'valor', amount: rules.rare.valor }
  }
  return { id, dungeonId, heroIds, at, options }
}

function grant(state: GameState, choice: RewardChoice, picked: RewardOption): GameState {
  switch (picked.kind) {
    case 'gold':
      return { ...state, gold: state.gold + picked.amount }
    case 'material':
      return { ...state, materials: { ...state.materials, [picked.material]: state.materials[picked.material] + picked.amount } }
    case 'xp':
      return { ...state, roster: state.roster.map((hero) => (choice.heroIds.includes(hero.id) && hero.condition !== 'dead' ? gainXp(hero, picked.amount) : hero)) }
    case 'potion':
      return { ...state, potions: { ...state.potions, [picked.potionId]: (state.potions[picked.potionId] ?? 0) + picked.count } }
    case 'gear':
      return { ...state, stash: [...state.stash, picked.gear] }
    case 'valor':
      return { ...state, vault: { ...state.vault, valor: state.vault.valor + picked.amount } }
  }
}

// A won trip sent by hand adds a choice; past the cap the oldest takes its
// first card, so nothing is lost.
export function offerReward(state: GameState, dungeonId: string, heroIds: string[], at: number): GameState {
  const special = dungeonById(dungeonId).special
  if (special === 'invasion' || special === 'raid') {
    return state
  }
  const nonce = (state.rewardNonce ?? 0) + 1
  let next: GameState = { ...state, rewardNonce: nonce }
  let queue = [...(state.rewardChoices ?? []), rollChoice(state, dungeonId, heroIds, at, nonce)]
  while (queue.length > rules.maxPending) {
    const oldest = queue[0]!
    next = grant(next, oldest, oldest.options[0]!)
    queue = queue.slice(1)
  }
  return { ...next, rewardChoices: queue }
}

export function claimReward(state: GameState, id: string, index: number): GameState {
  const choice = (state.rewardChoices ?? []).find((entry) => entry.id === id)
  const picked = choice?.options[index]
  if (!choice || !picked) {
    return { ...state, notice: 'missing' }
  }
  return { ...grant(state, choice, picked), notice: null, rewardChoices: (state.rewardChoices ?? []).filter((entry) => entry !== choice) }
}

// From a save: well-formed choices only, at most the cap.
export function readRewardChoices(value: unknown): RewardChoice[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value
    .filter((entry): entry is RewardChoice =>
      entry != null && typeof entry === 'object' && typeof entry.id === 'string' && typeof entry.dungeonId === 'string' && Array.isArray(entry.options) && entry.options.length > 0 && Array.isArray(entry.heroIds),
    )
    .slice(-rules.maxPending)
}
