import trailFile from '../data/trail.json'
import { addSupplies } from './alchemy'
import { classById, dungeonById, lifeRules, villageRules } from './data'
import { gainXp } from './dungeon'
import { addTripAffinity, bondOf, femaleChance } from './family'
import { townLevelOf, visitorCap, type Expedition, type GameState, type MaterialName } from './game'
import { distinctNames, generateHero, openClasses, takenNames } from './hero'
import { shiftMorale } from './morale'
import { createRng } from './rng'
import { arrive } from './scouting'
import type { ClassId, DungeonReport, Hero, PotionId, Role } from './types'

// Something on the road (Docs/trail.md, 2026-12-02): a party sent by hand
// sometimes meets a chest, a wounded stranger or a hidden path on the way
// in. The player picks what to do while the party walks; the fight is
// already decided, so the choice only adds or costs something when the
// party comes home. Left alone, the party passes by.

export type TrailEffect =
  | { kind: 'gold'; amount: number }
  | { kind: 'material'; amount: number }
  | { kind: 'xp'; amount: number }
  | { kind: 'morale'; amount: number }
  | { kind: 'fatigue'; amount: number }
  | { kind: 'affinity'; amount: number }
  | { kind: 'potion'; potion: PotionId; amount: number }
  | { kind: 'injure' }
  | { kind: 'visitor' }

export type TrailOption = {
  id: string
  need?: { class?: ClassId; role?: Role }
  chance?: number
  cost?: number
  good?: TrailEffect[]
  bad?: TrailEffect[]
}
export type TrailEvent = { id: string; options: TrailOption[] }

// On the trip: which event, when it shows, and what the player picked.
export type TripTrail = { event: string; appearAt: number; choice?: string }
// On the report: what came of it, with the effects as they landed.
export type TrailOutcome = { event: string; option: string; result: 'good' | 'bad' | 'none'; effects: TrailLanded[]; chosen: boolean }
export type TrailLanded =
  | { kind: 'gold' | 'xp' | 'morale' | 'fatigue' | 'affinity'; amount: number }
  | { kind: 'material'; material: MaterialName; amount: number }
  | { kind: 'potion'; potion: PotionId; amount: number }
  | { kind: 'injure'; name: string }
  | { kind: 'visitor'; name: string }
  | { kind: 'cost'; amount: number }

export const trailRules = trailFile as { chance: number; firstTrips: number; appearMs: number; events: TrailEvent[] }

for (const event of trailRules.events) {
  if (event.options.length < 2 || !defaultOption(event)) {
    throw new Error(`Trail event ${event.id} needs a safe default option`)
  }
}

export function trailEvent(id: string): TrailEvent | undefined {
  return trailRules.events.find((event) => event.id === id)
}

// What the party does if the player never picks: pass by, or the option with no risk or cost.
export function defaultOption(event: TrailEvent): TrailOption | undefined {
  return event.options.find((option) => option.id === 'pass') ?? event.options.find((option) => (option.chance ?? 1) >= 1 && !option.cost && !option.bad)
}

// Whether the party has what makes this option certain.
export function needMet(option: TrailOption, party: Hero[]): boolean {
  if (!option.need) return false
  return party.some((hero) => (option.need!.class ? hero.classId === option.need!.class : true) && (option.need!.role ? classById(hero.classId).role === option.need!.role : true))
}

// Rolled as a hand-sent party leaves for a normal dungeon. The first few
// trips always meet something, so a new player sees it early.
export function rollTrail(state: GameState, dungeonId: string, seed: number, now: number): TripTrail | undefined {
  if (dungeonById(dungeonId).special) return undefined
  const rng = createRng(seed + 4111)
  const always = state.expeditionNonce < trailRules.firstTrips
  if (!always && rng.next() >= trailRules.chance) return undefined
  const event = rng.pick(trailRules.events)!
  return { event: event.id, appearAt: now + trailRules.appearMs }
}

// The player's pick, while the party is still out and after the event showed.
export function chooseTrail(state: GameState, tripId: string, optionId: string, now: number): GameState {
  const trip = state.expeditions.find((entry) => entry.id === tripId)
  const event = trip?.trail ? trailEvent(trip.trail.event) : undefined
  if (!trip?.trail || !event || trip.trail.choice || now < trip.trail.appearAt || now >= trip.returnAt) {
    return { ...state, notice: 'missing' }
  }
  const option = event.options.find((entry) => entry.id === optionId)
  if (!option) return { ...state, notice: 'missing' }
  const cost = (option.cost ?? 0) * dungeonById(trip.dungeonId).tier
  if (state.gold < cost) return { ...state, notice: 'poor' }
  return {
    ...state,
    notice: null,
    gold: state.gold - cost,
    expeditions: state.expeditions.map((entry) => (entry.id === tripId ? { ...entry, trail: { ...entry.trail!, choice: optionId } } : entry)),
  }
}

// Applied once the party is home and settled. Heroes who did not come back
// are left out; a hurt hero is not hurt again.
export function settleTrail(state: GameState, trip: Expedition, report: DungeonReport): { state: GameState; outcome?: TrailOutcome } {
  const event = trip.trail ? trailEvent(trip.trail.event) : undefined
  if (!trip.trail || !event) return { state }
  const chosen = trip.trail.choice != null
  const option = event.options.find((entry) => entry.id === trip.trail!.choice) ?? defaultOption(event)!
  const rng = createRng(trip.seed + 4127)
  const home = state.roster.filter((hero) => trip.heroIds.includes(hero.id) && hero.condition !== 'dead')
  const tier = dungeonById(trip.dungeonId).tier
  const landed: TrailLanded[] = []
  if (option.cost) landed.push({ kind: 'cost', amount: option.cost * tier })
  if (!option.good && !option.bad) return { state, outcome: { event: event.id, option: option.id, result: 'none', effects: landed, chosen } }
  const good = needMet(option, home) || rng.next() < (option.chance ?? 1)
  const effects = (good ? option.good : option.bad) ?? []
  let next = state
  const ids = new Set(home.map((hero) => hero.id))
  const touch = (change: (hero: Hero) => Hero) => {
    next = { ...next, roster: next.roster.map((hero) => (ids.has(hero.id) ? change(hero) : hero)) }
  }
  for (const effect of effects) {
    switch (effect.kind) {
      case 'gold': {
        const amount = effect.amount * tier
        next = { ...next, gold: next.gold + amount }
        landed.push({ kind: 'gold', amount })
        break
      }
      case 'material': {
        const material = (villageRules.drops[trip.dungeonId as keyof typeof villageRules.drops]?.material ?? 'wood') as MaterialName
        const amount = effect.amount * tier
        next = { ...next, materials: { ...next.materials, [material]: next.materials[material] + amount } }
        landed.push({ kind: 'material', material, amount })
        break
      }
      case 'xp': {
        const amount = Math.round(report.xp * effect.amount)
        if (amount > 0) {
          touch((hero) => gainXp(hero, amount))
          landed.push({ kind: 'xp', amount })
        }
        break
      }
      case 'morale':
        touch((hero) => shiftMorale(hero, effect.amount))
        landed.push({ kind: 'morale', amount: effect.amount })
        break
      case 'fatigue':
        touch((hero) => ({ ...hero, fatigue: Math.max(0, Math.min(100, hero.fatigue + effect.amount)) }))
        landed.push({ kind: 'fatigue', amount: effect.amount })
        break
      case 'affinity': {
        let bonds = next.bonds
        const list = [...ids]
        // Capped like any trip: friends at most outside a spring festival (2026-12-10).
        let gained = 0
        for (let a = 0; a < list.length; a += 1) {
          for (let b = a + 1; b < list.length; b += 1) {
            const before = bondOf({ ...next, bonds }, list[a]!, list[b]!)
            bonds = addTripAffinity(next, bonds, list[a]!, list[b]!, effect.amount)
            gained = Math.max(gained, bondOf({ ...next, bonds }, list[a]!, list[b]!) - before)
          }
        }
        next = { ...next, bonds }
        if (gained > 0) landed.push({ kind: 'affinity', amount: effect.amount })
        break
      }
      case 'potion':
        next = { ...next, potions: addSupplies(next.potions, { [effect.potion]: effect.amount }) }
        landed.push({ kind: 'potion', potion: effect.potion, amount: effect.amount })
        break
      case 'injure': {
        const healthy = next.roster.filter((hero) => ids.has(hero.id) && (hero.condition === 'healthy' || hero.condition === 'fatigued'))
        const victim = healthy.length ? healthy[rng.int(healthy.length)]! : null
        if (victim) {
          next = { ...next, roster: next.roster.map((hero) => (hero.id === victim.id ? { ...hero, condition: 'injured' as const, recoverAt: trip.returnAt + lifeRules.injury.recoverMs } : hero)) }
          landed.push({ kind: 'injure', name: victim.nickname ?? victim.name })
        }
        break
      }
      case 'visitor': {
        if (next.visitors.length >= visitorCap(next.buildings.inn)) break
        const nonce = next.visitorNonce + 1
        const level = townLevelOf(next)
        const [drawn] = distinctNames([generateHero(rng, `${next.seed}-t${nonce}`, level.visitorPotential, femaleChance(next), undefined, 0, false, false, 1, openClasses(next))], takenNames(next), next.seed + nonce * 11 + 401)
        const visitor = { ...arrive(drawn!, rng, level.level), arrivedAt: trip.returnAt }
        next = { ...next, visitorNonce: nonce, visitors: [...next.visitors, visitor] }
        landed.push({ kind: 'visitor', name: visitor.name })
        break
      }
    }
  }
  return { state: next, outcome: { event: event.id, option: option.id, result: good ? 'good' : 'bad', effects: landed, chosen } }
}
