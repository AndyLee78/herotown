import { ageless } from './staff'
import type { Departed } from './departed'
import { chronicle } from './chronicle'
import { lifeStages, stageAt } from './lifeStage'
import { addPassings, passingOf } from './passing'
import { classById, classList, dungeons, familyRules, giftRules, maxAge, moraleRules, names, timeRules, traits, personalityRules, legendsRules } from './data'
import { genesFor, hashString, inheritGenes } from './genes'
import { bloodRules, forecastBlood, inheritBlood, type Blood, type BloodForecast } from './blood'
import { crestPotential, hasBed, houseByName, housing, joinableHouse, libraryExtra, shrineScale, takeBed, withHouse } from './houses'
import { growthRules, POTENTIAL_MAX } from './growth'
import { aptitudeFor, aptitudeOf, createHero, distinctNames, isChild, rollGift, roundAptitude, takenNames, withGiftPotentials } from './hero'
import { cheer, mourn } from './morale'
import { giftStageOf } from './skills'
import { affinityScale, feel, inheritPersonality, partyFit } from './personality'
import { festivalScale, mingle } from './tavern'
import { bequeathed } from './heirloom'
import { createRng, type Rng } from './rng'
import type { GameState, Grave } from './game'
import { STAT_KEYS, type Bond, type BondStage, type ClassId, type Gender, type GiftId, type GiftStage, type Hero, type Proposal, type Stats, type TraitId } from './types'

// Stage 2 families (Docs/generations.md): affinity between heroes, proposals
// the player approves, pregnancies, and children who inherit from both parents.

export type FamilyEvents = {
  births: string[]
  proposals: number
  deaths: string[]
}

export type FamilyView = {
  spouse: Hero | null
  parents: Hero[]
  children: Hero[]
}

export type Population = {
  bands: Record<string, Record<Gender, number>>
  married: number
  single: number
  expecting: number
  beds: { used: number; total: number }
}

// ---------- lookups ----------

export function residents(state: GameState): Hero[] {
  return [...state.roster, ...(state.retirees ?? []).map((retiree) => retiree.hero)]
}

function heroById(state: GameState, id: string): Hero | undefined {
  return residents(state).find((hero) => hero.id === id)
}

function pair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a]
}

function bondFor(bonds: Bond[], a: string, b: string): Bond | undefined {
  const [first, second] = pair(a, b)
  return bonds.find((bond) => bond.a === first && bond.b === second)
}

export function bondOf(state: GameState, a: string, b: string): number {
  return bondFor(state.bonds ?? [], a, b)?.affinity ?? 0
}

function mourning(): number {
  return familyRules.mourningSeasons * timeRules.seasonMs
}

export function isSingle(hero: Hero, now: number): boolean {
  return hero.spouseId == null && (hero.widowedAt == null || now - hero.widowedAt >= mourning())
}

// Parents and children, and children who share a parent.
// No marriage within a house or between kin up to cousins (Docs/bloodline.md,
// 2026-12-04): a bloodline grows by marrying into other houses.
export function isKin(a: Hero, b: Hero): boolean {
  if (a.family != null && a.family === b.family) {
    return true
  }
  const elders = (hero: Hero) => [...(hero.parents ?? []), ...(hero.grandparents ?? [])]
  const aElders = elders(a)
  const bElders = elders(b)
  if (aElders.includes(b.id) || bElders.includes(a.id)) {
    return true
  }
  return aElders.some((id) => bElders.includes(id))
}

// Why two heroes cannot become lovers, or null when they can; the tavern
// shows it so a pair stuck at friends is not a mystery (2026-12-10).
export type CourtBlock = 'sameGender' | 'young' | 'married' | 'mourning' | 'kin'

export function courtBlock(a: Hero, b: Hero, now: number): CourtBlock | null {
  if (a.gender === b.gender) {
    return 'sameGender'
  }
  if (a.age < familyRules.loverMinAge || b.age < familyRules.loverMinAge) {
    return 'young'
  }
  if (a.spouseId != null || b.spouseId != null) {
    return 'married'
  }
  if (!isSingle(a, now) || !isSingle(b, now)) {
    return 'mourning'
  }
  return isKin(a, b) ? 'kin' : null
}

// Whether two heroes could become lovers: living adults of opposite genders,
// both free, and not close family.
export function canCourt(a: Hero, b: Hero, now: number): boolean {
  return (
    a.id !== b.id &&
    a.gender !== b.gender &&
    a.condition !== 'dead' &&
    b.condition !== 'dead' &&
    a.age >= familyRules.loverMinAge &&
    b.age >= familyRules.loverMinAge &&
    isSingle(a, now) &&
    isSingle(b, now) &&
    !isKin(a, b)
  )
}

// Whether anyone here has ever married or been born here.
export function everWed(state: GameState): boolean {
  return [...residents(state), ...state.graveyard, ...(state.departed ?? [])].some((person) => person.spouseId != null || person.parents != null)
    || residents(state).some((hero) => hero.widowedAt != null)
}

const fertile = (hero: Hero) => hero.age >= familyRules.loverMinAge && hero.age <= (hero.gender === 'female' ? familyRules.maxMotherAge : familyRules.maxFatherAge) - familyRules.firstCouple.yearsLeft

// The pair closest to being the village's first couple, among `ids` or the
// whole roster: a man and a woman who may marry, with years left for children
// (2026-12-26). None once anyone has married.
export function firstPair(state: GameState, ids = state.roster.map((hero) => hero.id)): { a: string; b: string; affinity: number } | undefined {
  if (everWed(state)) return undefined
  const now = state.lastTickAt
  const free = state.roster.filter((hero) => ids.includes(hero.id) && fertile(hero) && !state.proposals.some((entry) => entry.a === hero.id || entry.b === hero.id))
  let best: { a: string; b: string; affinity: number; fit: number } | undefined
  for (const man of free.filter((hero) => hero.gender === 'male')) {
    for (const woman of free.filter((hero) => hero.gender === 'female')) {
      const bond = bondFor(state.bonds ?? [], man.id, woman.id)
      if ((bond?.cooldownUntil ?? 0) > now || !canCourt(man, woman, now)) continue
      const affinity = bond?.affinity ?? 0
      const fit = affinityScale(man, woman)
      if (!best || affinity > best.affinity || (affinity === best.affinity && fit > best.fit)) best = { a: man.id, b: woman.id, affinity, fit }
    }
  }
  return best && { a: best.a, b: best.b, affinity: best.affinity }
}

// The gender the village lacks for a first marriage: everyone who could marry
// is a man, or everyone is a woman.
export function missingGender(state: GameState): Hero['gender'] | undefined {
  if (everWed(state)) return undefined
  const free = state.roster.filter((hero) => hero.condition !== 'dead' && fertile(hero))
  if (free.length < 2 || free.some((hero) => hero.gender !== free[0]!.gender)) return undefined
  return free[0]!.gender === 'male' ? 'female' : 'male'
}

// Beds in use, counting babies on the way (an expecting retiree's baby too).
export function bedsTaken(state: GameState): number {
  return state.roster.length + residents(state).filter((hero) => hero.expecting).length
}

export function bondStage(state: GameState, a: string, b: string): BondStage {
  const first = heroById(state, a)
  const second = heroById(state, b)
  if (first && second && first.spouseId === b && second.spouseId === a) {
    return 'spouse'
  }
  const affinity = bondOf(state, a, b)
  if (first && second && affinity >= familyRules.loverAt && canCourt(first, second, state.lastTickAt)) {
    return 'lover'
  }
  return affinity >= familyRules.friendAt ? 'friend' : 'stranger'
}

const STAGE_RANK: Record<BondStage, number> = { spouse: 3, lover: 2, friend: 1, stranger: 0 }

// The heroes someone is closest to: spouse and lovers first, then by
// affinity, so a lover is not lost among friends tied at 100 (2026-12-10).
export function topBonds(state: GameState, id: string, count: number): { id: string; affinity: number; stage: BondStage }[] {
  return (state.bonds ?? [])
    .filter((bond) => bond.a === id || bond.b === id)
    .map((bond) => (bond.a === id ? bond.b : bond.a))
    .filter((other) => heroById(state, other))
    .map((other) => ({ id: other, affinity: bondOf(state, id, other), stage: bondStage(state, id, other) }))
    .sort((x, y) => STAGE_RANK[y.stage] - STAGE_RANK[x.stage] || y.affinity - x.affinity)
    .slice(0, count)
}

export function familyOf(state: GameState, id: string): FamilyView {
  const hero = heroById(state, id)
  const all = residents(state)
  return {
    spouse: hero?.spouseId ? (all.find((entry) => entry.id === hero.spouseId) ?? null) : null,
    parents: hero?.parents ? all.filter((entry) => hero.parents?.includes(entry.id)) : [],
    children: all.filter((entry) => entry.parents?.includes(id)),
  }
}

export function coupleCount(state: GameState): number {
  return residents(state).filter((hero) => hero.spouseId != null && hero.gender === 'female').length
}

// The existing proposal UI treats zero as a housing block. Marriage uses
// the beds both residents already have, so it has no separate capacity.
export function housingFree(_state: GameState): number {
  return Infinity
}

export function population(state: GameState): Population {
  const bands: Population['bands'] = {}
  for (const band of lifeStages) {
    bands[band.id] = { male: 0, female: 0 }
  }
  const all = residents(state)
  for (const hero of all) {
    const band = bands[stageAt(hero.age).id]
    if (band) {
      band[hero.gender] += 1
    }
  }
  const married = all.filter((hero) => hero.spouseId != null).length
  return {
    bands,
    married,
    single: all.length - married,
    expecting: all.filter((hero) => hero.expecting).length,
    beds: { used: state.roster.length, total: housing(state).common.total },
  }
}

// Each hero's bonus from friends and lovers in the same party.
// How well two personalities get on: some grow close fast, some slowly (Docs/personality.md).
function matchOf(state: GameState, a: string, b: string): number {
  const first = heroById(state, a)
  const second = heroById(state, b)
  return first && second ? affinityScale(first, second) : 1
}

export function partyBonus(state: GameState, ids: string[]): Record<string, number> {
  const parts = partyParts(state, ids)
  return Object.fromEntries(Object.entries(parts).map(([id, part]) => [id, part.total]))
}

// The two halves of a party bonus: bonds (attack and healing) and the
// personality fit on top (attack only, review 49c92da).
export function partyParts(state: GameState, ids: string[]): Record<string, { bond: number; total: number }> {
  const bonus: Record<string, { bond: number; total: number }> = {}
  const members = ids.map((id) => heroById(state, id)).filter((hero): hero is Hero => hero != null)
  for (const id of ids) {
    let total = 0
    for (const other of ids) {
      if (other === id) {
        continue
      }
      const stage = bondStage(state, id, other)
      total += stage === 'spouse' || stage === 'lover' ? familyRules.loverBonus : stage === 'friend' ? familyRules.friendBonus : 0
    }
    // Personalities that clash can pull the total below zero (Docs/personality.md).
    const hero = members.find((entry) => entry.id === id)
    const fit = hero ? partyFit(hero, members) : 0
    bonus[id] = { bond: Math.min(familyRules.maxBonus, total), total: Math.max(personalityRules.partyMin, Math.min(familyRules.maxBonus, total + fit)) }
  }
  return bonus
}

// Village girls and boys arrive more often when the town is lopsided (GDD 6.4).
export function femaleChance(state: GameState): number {
  const adults = state.roster.filter((hero) => hero.age >= familyRules.adultAge)
  if (adults.length === 0) {
    return 0.5
  }
  const missing = missingGender(state)
  if (missing) {
    return missing === 'female' ? familyRules.firstCouple.missingGender : 1 - familyRules.firstCouple.missingGender
  }
  const women = adults.filter((hero) => hero.gender === 'female').length / adults.length
  if (women > familyRules.visitorBalanceAt) {
    return 1 - familyRules.visitorBalanceChance
  }
  if (1 - women > familyRules.visitorBalanceAt) {
    return familyRules.visitorBalanceChance
  }
  return 0.5
}

// One birthday. Children grow faster until they can go out (Docs/generations.md
// 3), but have fewer birthdays than adults (birthdaysAt, 2026-12-12).
export function nextAge(age: number): number {
  return age < familyRules.adultAge ? Math.min(familyRules.adultAge, age + familyRules.childYearsPerYear) : age + 1
}

// The first child ever born in the village, while it grows: it grows faster,
// so a new player soon sees what a new generation is (2026-12-26). Once one
// born here has grown up, or lies in the graveyard, there is none.
export function firstborn(state: GameState): Hero | undefined {
  const gone = [...state.retirees.map((retiree) => retiree.hero), ...state.graveyard, ...(state.departed ?? [])]
  if (gone.some((person) => person.parents)) return undefined
  const born = state.roster.filter((hero) => hero.parents)
  if (born.some((hero) => hero.age >= familyRules.adultAge)) return undefined
  // The oldest; of twins, whoever joined the list first.
  return born.reduce<Hero | undefined>((first, hero) => (first && first.age >= hero.age ? first : hero), undefined)
}

export function firstbornAge(age: number): number {
  return Math.min(familyRules.adultAge, age + familyRules.firstborn.yearsPerTurn)
}

// Play left until this child may go out, the firstborn's pace included.
export function playLeftToGrow(state: GameState, hero: Hero): number {
  return playUntilGrown(state, hero.age, firstborn(state)?.id === hero.id)
}

// Play left, in milliseconds, until a child of this age may go out.
// Turn by turn, as growOlder in game.ts: the very young every turn, older
// children every childAgeTurns-th (2026-12-18).
export function playUntilGrown(state: GameState, age: number, first = false): number {
  let current = age
  let turn = state.aging.turns
  let turns = 0
  while (current < familyRules.adultAge) {
    turn += 1
    turns += 1
    if (first) current = firstbornAge(current)
    else if (current < familyRules.fastGrowUntil || turn % familyRules.childAgeTurns === 0) current = nextAge(current)
  }
  return turns === 0 ? 0 : turns * familyRules.ageEveryMs - state.aging.ms
}

export function wageCount(state: GameState): number {
  return state.roster.filter((hero) => hero.age >= familyRules.adultAge).length
}

// ---------- changes ----------

export function addAffinity(bonds: Bond[], a: string, b: string, amount: number): Bond[] {
  const [first, second] = pair(a, b)
  const found = bonds.find((bond) => bond.a === first && bond.b === second)
  if (!found) {
    return amount > 0 ? [...bonds, { a: first, b: second, affinity: Math.min(100, amount) }] : bonds
  }
  return bonds.map((bond) => (bond === found ? { ...bond, affinity: clamp(bond.affinity + amount, 0, 100) } : bond))
}

function festiveSeason(state: GameState): boolean {
  return state.festival?.kind === 'spring' && state.festival.season === `${state.calendar.year}-${state.calendar.season}`
}

// Trips make comrades: past friendship only the tavern, the seasons and a
// spring festival bring heroes closer (Docs/tavern.md, 2026-12-08). This
// holds for anything on an expedition, the road's events too (2026-12-10).
export function addTripAffinity(state: GameState, bonds: Bond[], a: string, b: string, amount: number): Bond[] {
  const cap = festiveSeason(state) ? 100 : familyRules.tripAffinityCap
  const room = Math.max(0, cap - (bondFor(bonds, a, b)?.affinity ?? 0))
  return addAffinity(bonds, a, b, Math.min(room, amount))
}

// Heroes who came home from the same expedition grow closer.
export function bondParty(state: GameState, ids: string[], victory: boolean): GameState {
  const present = ids.filter((id) => state.roster.some((hero) => hero.id === id))
  // A spring festival this season doubles what a trip brings (Docs/morale.md).
  const festive = festiveSeason(state)
  const amount = (familyRules.affinityPerTrip + (victory ? familyRules.affinityWinBonus : 0)) * (festive ? moraleRules.festival.bondBoost * festivalScale(state) : 1)
  let bonds = state.bonds ?? []
  // Before the first marriage one pair in the party may go on past friendship.
  // A poor fit does not slow them: the first wedding should not hang on luck.
  const pairUp = firstPair(state, present)
  if (pairUp && pairUp.affinity >= familyRules.tripAffinityCap) {
    bonds = addAffinity(bonds, pairUp.a, pairUp.b, amount * familyRules.firstCouple.tripScale * Math.max(1, matchOf(state, pairUp.a, pairUp.b)))
  }
  for (let i = 0; i < present.length; i += 1) {
    for (let j = i + 1; j < present.length; j += 1) {
      const a = present[i] as string
      const b = present[j] as string
      bonds = addTripAffinity(state, bonds, a, b, amount * matchOf(state, a, b))
    }
  }
  return { ...state, bonds }
}

function familyRng(state: GameState): Rng {
  return createRng(state.seed + 7_000_003 + state.familyNonce * 7919)
}

// When a season turns, neighbours grow closer.
export function turnSeason(state: GameState, _now: number, _events: FamilyEvents): GameState {
  return growTogether(state)
}

// The odds an hour that add up to 'chance' rolled 'perSeason' times a season.
function hourly(chance: number, perSeason: number): number {
  const hours = timeRules.seasonMs / familyRules.eventEveryMs
  return 1 - Math.pow(1 - chance, perSeason / hours)
}

// Every hour one couple at most proposes or conceives (2026-12-12). They all
// rolled at once when a season turned, so weddings and babies came a day's
// worth at a time; now they come along one by one. They are there to be seen:
// with the game open ('live') every hour rolls the full odds; away, the odds
// are thin and only 'awayEvents' happen until the player is back (a day, with
// a mayor: Docs/mayor.md).
export function familyHour(state: GameState, at: number, events: FamilyEvents, live: boolean, awayEvents = familyRules.awayEvents): GameState {
  const away = state.familyAway ?? 0
  if (!live && away >= awayEvents) {
    return state
  }
  const rng = familyRng(state)
  const next: GameState = { ...state, familyNonce: state.familyNonce + 1 }
  const asked = events.proposals
  const proposed = raiseProposals(next, rng, at, events, live ? familyRules.proposeChance : hourly(familyRules.proposeChance, 2))
  const after = events.proposals > asked ? proposed : conceive(next, rng, at, live ? familyRules.birthChance : hourly(familyRules.birthChance, 1))
  const happened = events.proposals > asked || after.familyNonce > next.familyNonce
  return happened && !live ? { ...after, familyAway: away + 1 } : after
}

function growTogether(state: GameState): GameState {
  // Neighbours mingle more with a tavern in town (Docs/tavern.md).
  const amount = familyRules.affinityPerSeason + state.buildings.house * familyRules.affinityPerHouseLevel + mingle(state)
  let bonds = state.bonds
  const ids = state.roster.filter((hero) => hero.age >= familyRules.adultAge).map((hero) => hero.id)
  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) {
      bonds = addAffinity(bonds, ids[i] as string, ids[j] as string, amount * matchOf(state, ids[i] as string, ids[j] as string))
    }
  }
  return { ...state, bonds }
}

function raiseProposals(state: GameState, rng: Rng, now: number, events: FamilyEvents, chance: number): GameState {
  const proposals = [...state.proposals]
  const taken = new Set(proposals.flatMap((proposal) => [proposal.a, proposal.b]))
  const firstWed = !everWed(state)
  const ordered = [...state.bonds].sort((x, y) => y.affinity - x.affinity || (x.a + x.b).localeCompare(y.a + y.b))
  for (const bond of ordered) {
    if (bond.affinity < familyRules.proposeAt || (bond.cooldownUntil ?? 0) > now || taken.has(bond.a) || taken.has(bond.b)) {
      continue
    }
    const a = heroById(state, bond.a)
    const b = heroById(state, bond.b)
    // Nobody has married yet: the first pair ready asks without waiting on luck.
    if (!a || !b || !canCourt(a, b, now) || (rng.next() >= chance && !firstWed)) {
      continue
    }
    proposals.push({ a: bond.a, b: bond.b, at: now })
    events.proposals += 1
    break
  }
  return { ...state, proposals }
}

// Heroes out of the village or busy: on an expedition, scouting the nest
// (review f47daff) or training (review 8e25753).
function awayIds(state: GameState): Set<string> {
  const away = new Set(state.expeditions.flatMap((expedition) => expedition.heroIds))
  if (state.scout) {
    away.add(state.scout.heroId)
  }
  // Heroes at the training ground are busy too (review 8e25753).
  for (const drill of state.drills ?? []) {
    away.add(drill.heroId)
  }
  return away
}

function conceive(state: GameState, rng: Rng, now: number, chance: number): GameState {
  const away = awayIds(state)
  // A baby sleeps in its father's estate if there is room, else in the village houses (Docs/bloodline.md 5.1).
  const plan = housing(state)
  let nonce = state.familyNonce
  const named = new Set<string>()
  let done = false
  const attempt = (mother: Hero): Hero => {
    if (done || mother.gender !== 'female' || !mother.spouseId || mother.expecting || mother.condition === 'dead' || away.has(mother.id)) {
      return mother
    }
    const father = state.roster.find((hero) => hero.id === mother.spouseId)
    if (!father || father.condition === 'dead' || away.has(father.id)) {
      return mother
    }
    if (mother.age > familyRules.maxMotherAge || father.age > familyRules.maxFatherAge) {
      return mother
    }
    const children = residents(state).filter((hero) => hero.parents?.includes(mother.id) && hero.parents.includes(father.id)).length
    const home = houseByName(state, father.family ?? father.name)
    if (children >= familyRules.maxChildren || !hasBed(state, home, plan)) {
      return mother
    }
    if (rng.next() >= chance) {
      return mother
    }
    done = true
    nonce += 1
    takeBed(plan, home)
    const born = makeChild(rng, `${state.seed}-c${nonce}`, mother, father, houseBonus(state, home, father), libraryExtra(home))
    // A baby never takes a name already in the village (2026-12-02).
    const [child] = distinctNames([born], new Set([...takenNames(state), ...named]), state.seed + nonce * 13 + 401)
    named.add(child!.name)
    return { ...mother, expecting: { dueAt: now + timeRules.seasonMs, child: child!, news: true } }
  }
  // Only one couple an hour: ask from a random place in the roster, so those
  // who joined first do not always go first.
  const roster = [...state.roster]
  const first = Math.floor(rng.next() * roster.length)
  for (let step = 0; step < roster.length && !done; step += 1) {
    const index = (first + step) % roster.length
    roster[index] = attempt(roster[index]!)
  }
  return { ...state, roster, familyNonce: nonce }
}

// Children whose time has come join the village.
// A new father cares for the baby as long as the mother carried it, and is
// free again after (2026-12-12).
export function deliverBirths(state: GameState, now: number, events: FamilyEvents): GameState {
  const freed = (hero: Hero): Hero => (hero.nursing && hero.nursing.untilAt <= now ? createHero({ ...hero, nursing: undefined }) : hero)
  if (state.roster.some((hero) => hero.nursing && hero.nursing.untilAt <= now)) {
    state = { ...state, roster: state.roster.map(freed) }
  }
  const born: Hero[] = []
  const leave = new Map<string, number>()
  const deliver = (hero: Hero): Hero => {
    if (!hero.expecting || hero.expecting.dueAt > now) {
      return hero
    }
    born.push(hero.expecting.child)
    events.births.push(hero.expecting.child.name)
    const father = hero.expecting.child.parents?.[1]
    if (father) leave.set(father, hero.expecting.dueAt + timeRules.seasonMs)
    return createHero({ ...hero, expecting: undefined })
  }
  const roster = state.roster.map(deliver).map((hero) => {
    const untilAt = leave.get(hero.id)
    return untilAt != null && untilAt > now && hero.condition !== 'dead' ? createHero({ ...hero, nursing: { untilAt } }) : hero
  })
  const retirees = state.retirees.map((retiree) => ({ ...retiree, hero: deliver(retiree.hero) }))
  if (born.length === 0) {
    return state
  }
  // New parents are glad (Docs/morale.md).
  const parents = born.flatMap((child) => child.parents ?? [])
  // Both enter the chronicle: the child's first line, and the parents' (2026-11-30).
  const babies = born.map((child): Hero => ({ ...chronicle(child, 'born', now), bornNews: true }))
  const marked = roster.map((hero) => born.filter((child) => child.parents?.includes(hero.id)).reduce((entry, child) => chronicle(entry, 'child', now, { name: child.name }), hero))
  return { ...state, roster: cheer([...marked, ...babies], parents, moraleRules.joy.birth), retirees }
}

// A parent's gift passes down often; otherwise a child may be born with a
// fresh one (Docs/identity.md 5a). Its own stream, so other rolls stay put.
// A passed-down gift grows a stage each generation: the child's stage is the
// carrying parent's (the stronger, if both carry it) + 1, up to 3
// (Docs/bloodline.md 6.3). A fresh gift is stage 1.
export function inheritGift(id: string, mother: Hero, father: Hero): { gift?: GiftId; stage: GiftStage } {
  const rng = createRng(hashString(`gift-inherit:${id}`))
  const passed = [mother.gift, father.gift].filter((gift): gift is GiftId => gift != null && rng.next() < giftRules.inherit)
  if (passed.length) {
    const gift = rng.pick(passed)
    return { gift, stage: passedGiftStage(mother, father, gift) }
  }
  return { gift: rollGift(id, giftRules.chance), stage: 1 }
}

function passedGiftStage(mother: Hero, father: Hero, gift: GiftId): GiftStage {
  const carried = [mother, father].filter((parent) => parent.gift === gift).map(giftStageOf)
  return Math.min(giftRules.maxStage, Math.max(0, ...carried) + 1) as GiftStage
}

// The parents' gifts a child may carry, with the odds of each (the rare fresh gift left out).
export type GiftForecast = { gift: GiftId; stage: GiftStage; chance: number }

// Singles who share a gift and may court: the surest way to pass it on
// (64% against 40%; Docs/bloodline.md 6.3). Strongest stage first, then the higher-stage parents.
export type GiftMatch = { manId: string; womanId: string; gift: GiftId; stage: GiftStage }

export function giftMatches(state: Pick<GameState, 'roster' | 'proposals'>, now: number): GiftMatch[] {
  const busy = new Set(state.proposals.flatMap((proposal) => [proposal.a, proposal.b]))
  const singles = state.roster.filter((hero) => hero.gift && !busy.has(hero.id))
  const matches: (GiftMatch & { weight: number })[] = []
  for (const man of singles.filter((hero) => hero.gender === 'male')) {
    for (const woman of singles.filter((hero) => hero.gender === 'female')) {
      if (man.gift !== woman.gift || !canCourt(man, woman, now)) continue
      matches.push({ manId: man.id, womanId: woman.id, gift: man.gift!, stage: passedGiftStage(woman, man, man.gift!), weight: giftStageOf(man) + giftStageOf(woman) })
    }
  }
  return matches.sort((a, b) => b.stage - a.stage || b.weight - a.weight).map(({ weight: _weight, ...match }) => match)
}

export function forecastGift(mother: Hero, father: Hero): GiftForecast[] {
  const p = giftRules.inherit
  if (mother.gift && mother.gift === father.gift) {
    return [{ gift: mother.gift, stage: passedGiftStage(mother, father, mother.gift), chance: 1 - (1 - p) ** 2 }]
  }
  const both = mother.gift != null && father.gift != null
  return [mother.gift, father.gift].filter((gift): gift is GiftId => gift != null)
    .map((gift) => ({ gift, stage: passedGiftStage(mother, father, gift), chance: both ? p * (1 - p) + p * p / 2 : p }))
}

// What the father's house adds to a child's potential: its legends (more with a
// shrine annex) and its crest stage (Docs/bloodline.md 5.1, 6.1).
function houseBonus(state: GameState, home: ReturnType<typeof houseByName>, father: Hero): number {
  return Math.round(legendBonus(state, father.family ?? father.name) * shrineScale(home)) + crestPotential(state, home)
}

// The classes a parent counts as for a bloodline class's parents rule: a
// bloodline-class parent counts as the classes it was born of.
function countsAs(classId: ClassId): ClassId[] {
  const line = classById(classId).bloodline
  return line ? [classId, ...line.parents.flat()] : [classId]
}

function parentsFit(parents: ClassId[][], a: ClassId, b: ClassId): boolean {
  const [first = [], second = []] = parents
  const fits = (list: ClassId[], classId: ClassId) => list.length === 0 || countsAs(classId).some((id) => list.includes(id))
  return (fits(first, a) && fits(second, b)) || (fits(first, b) && fits(second, a))
}

// The bloodline class a child's line could open, given the parents' classes
// (Docs/bloodline.md 8): the main line first, else the side line.
export function bloodClassFor(blood: Blood | undefined, mother: Hero, father: Hero, level = bloodRules.classLevel): ClassId | undefined {
  for (const strand of [blood?.main, blood?.side]) {
    if (!strand || strand.level < level) continue
    const klass = classList.find((entry) => entry.bloodline?.line === strand.id)
    if (klass && parentsFit(klass.bloodline!.parents, mother.classId, father.classId)) return klass.id
  }
  return undefined
}

// Whose line leads the child's blood: the father's, or the mother's when he
// joined her house (Docs/bloodline.md, 2026-12-25). [leading, other].
function lineParents(mother: Hero, father: Hero): [Hero, Hero] {
  return father.joined && father.family != null && father.family === mother.family && mother.blood?.main ? [mother, father] : [father, mother]
}

export function makeChild(rng: Rng, id: string, mother: Hero, father: Hero, bonus = 0, bloodExtra = 0): Hero {
  const gender: Gender = rng.next() < 0.5 ? 'male' : 'female'
  const genius = rng.next() < familyRules.geniusChance
  let classId = rng.next() < 0.5 ? mother.classId : father.classId
  const [line, other] = lineParents(mother, father)
  const blood = inheritBlood(id, other, line, isLegend(other), bloodExtra)
  if (classById(classId).femaleOnly && gender === 'male') {
    classId = father.classId
  }
  if (classById(classId).femaleOnly && gender === 'male') {
    classId = 'bard'
  }
  // A bloodline class passes down only with its line; otherwise the child takes the class it counts as.
  const inherited = classById(classId).bloodline
  if (inherited && blood?.main?.id !== inherited.line && blood?.side?.id !== inherited.line) {
    classId = inherited.base
  }
  // Now and then a strong line with the right parents opens its bloodline class (own stream).
  const opened = bloodClassFor(blood, mother, father)
  if (opened && createRng(hashString(`bloodclass:${id}`)).next() < bloodRules.classChance) {
    classId = opened
  }
  // Leaning toward the stronger parent (Docs/bloodline.md 6.1): a line can be
  // bred upward instead of settling on the average.
  const lean = (a: number, b: number, high: number) => Math.max(a, b) * high + Math.min(a, b) * (1 - high)
  const potentials = {} as Stats
  for (const key of STAT_KEYS) {
    const average = lean(mother.potentials[key], father.potentials[key], familyRules.statHigh)
    const drift = 1 + (rng.next() * 2 - 1) * familyRules.statSpread
    potentials[key] = Math.max(1, Math.round(average * drift * (genius ? familyRules.geniusScale : 1)))
  }
  const spread = (rng.next() * 2 - 1) * familyRules.potentialSpread
  const potential = clamp(Math.round(lean(mother.potential, father.potential, familyRules.potentialHigh) + spread + (genius ? familyRules.geniusPotential : 0) + bonus), 0, POTENTIAL_MAX)
  // A trait both parents share is rolled once, not twice.
  const traitIds: TraitId[] = []
  for (const trait of new Set([...mother.traitIds, ...father.traitIds])) {
    if (rng.next() < familyRules.traitInherit) {
      traitIds.push(trait)
    }
  }
  if (rng.next() < familyRules.traitMutation) {
    const fresh = traits.map((trait) => trait.id).filter((trait) => !traitIds.includes(trait))
    if (fresh.length > 0) {
      traitIds.push(rng.pick(fresh))
    }
  }
  const genes = inheritGenes(rng, gender, genesFor(mother), genesFor(father))
  const { gift, stage: giftStage } = inheritGift(id, mother, father)
  // Aptitude runs in families too: half the parents' (the stronger leading),
  // half the child's own draw (Docs/growth.md, 2026-12-09).
  const own = aptitudeFor(id, potential)
  const aptitude = {} as Stats
  for (const key of STAT_KEYS) {
    const parents = lean(aptitudeOf(mother)[key], aptitudeOf(father)[key], familyRules.statHigh)
    aptitude[key] = roundAptitude(parents * growthRules.aptitude.inherit + own[key] * (1 - growthRules.aptitude.inherit))
  }
  return createHero({
    id,
    name: rng.pick(names[gender]),
    gender,
    classId,
    age: 0,
    potentials: withGiftPotentials(potentials, gift, giftStage),
    aptitude,
    potential,
    traitIds: traitIds.slice(0, familyRules.maxTraits),
    gift,
    ...(gift && giftStage > 1 ? { giftStage } : {}),
    // Children usually take after a parent (Docs/personality.md).
    personality: inheritPersonality(id, mother, father),
    family: father.family ?? father.name,
    parents: [mother.id, father.id],
    grandparents: [...(mother.parents ?? []), ...(father.parents ?? [])],
    genes,
    blood,
  })
}

// Matchmaking (Docs/bloodline.md 10): the player pays to bring two singles
// together. Only by hand, so only while the player is here. Once the bond is
// high enough the pair proposes at once.
export function matchmake(state: GameState, a: string, b: string, now: number): GameState {
  const first = heroById(state, a)
  const second = heroById(state, b)
  if (!first || !second || !canCourt(first, second, now) || state.proposals.some((proposal) => [proposal.a, proposal.b].some((id) => id === a || id === b))) {
    return { ...state, notice: 'missing' }
  }
  if (state.gold < bloodRules.match.gold) {
    return { ...state, notice: 'poor' }
  }
  const bonds = addAffinity(state.bonds, a, b, bloodRules.match.affinity)
  const [x, y] = pair(a, b)
  const ready = (bondFor(bonds, a, b)?.affinity ?? 0) >= familyRules.proposeAt
  return { ...state, notice: null, gold: state.gold - bloodRules.match.gold, bonds, proposals: ready ? [...state.proposals, { a: x, b: y, at: now }] : state.proposals }
}

// What a couple's child could be: its blood and its potential range.
export type ChildForecast = { blood: BloodForecast; potential: [number, number]; bloodClass?: { classId: ClassId; chance: number }; gifts: GiftForecast[] }

// `join`: as if he joins her house.
export function forecastChild(state: GameState, a: Hero, b: Hero, join = false): ChildForecast {
  const mother = a.gender === 'female' ? a : b
  const man = mother === a ? b : a
  const into = join ? joinableHouse(state, man, mother) : undefined
  const father = into ? withHouse(man, into) : man
  const [line, other] = lineParents(mother, father)
  const home = houseByName(state, father.family ?? father.name)
  const bonus = houseBonus(state, home, father)
  const base = Math.max(mother.potential, father.potential) * familyRules.potentialHigh + Math.min(mother.potential, father.potential) * (1 - familyRules.potentialHigh) + bonus
  const low = clamp(Math.round(base - familyRules.potentialSpread), 0, POTENTIAL_MAX)
  const high = clamp(Math.round(base + familyRules.potentialSpread), 0, POTENTIAL_MAX)
  const blood = forecastBlood(other, line, isLegend(other), libraryExtra(home))
  // The bloodline class: the main line first (sure at level 2, else only if it rises), then the side line.
  const need = bloodRules.classLevel
  const mainOdds = blood.main ? (blood.main.level >= need ? 1 : blood.main.level + 1 >= need ? blood.raise : 0) : 0
  const viaMain = blood.main && mainOdds > 0 ? bloodClassFor({ main: { id: blood.main.id, level: need } }, mother, father) : undefined
  const viaSide = !viaMain && blood.side && blood.side.level >= need ? bloodClassFor({ side: blood.side }, mother, father) : undefined
  const bloodClass = viaMain ? { classId: viaMain, chance: mainOdds * bloodRules.classChance } : viaSide ? { classId: viaSide, chance: blood.sideChance * bloodRules.classChance } : undefined
  return { blood, potential: [low, high], ...(bloodClass ? { bloodClass } : {}), gifts: forecastGift(mother, father) }
}

// The singles most likely to have a strong child (2026-12-11), for the
// tavern: the child's likely potential, plus its chances at a bloodline class,
// a gift and a stronger line. Only pairs who may court and still have children.
export type MatchPick = { manId: string; womanId: string; score: number; forecast: ChildForecast }
export function matchPicks(state: GameState, now: number, count = 3): MatchPick[] {
  const singles = state.roster.filter((hero) => hero.condition !== 'dead' && !isChild(hero))
  const women = singles.filter((hero) => hero.gender === 'female' && hero.age <= familyRules.maxMotherAge)
  const men = singles.filter((hero) => hero.gender === 'male' && hero.age <= familyRules.maxFatherAge)
  const picks: MatchPick[] = []
  for (const woman of women) {
    for (const man of men) {
      if (!canCourt(man, woman, now)) continue
      const forecast = forecastChild(state, woman, man)
      const potential = (forecast.potential[0] + forecast.potential[1]) / 2
      const line = forecast.blood.main ? forecast.blood.main.level + forecast.blood.raise : 0
      const gifts = forecast.gifts.reduce((sum, entry) => sum + entry.chance * entry.stage, 0)
      const score = potential + 20 * (forecast.bloodClass?.chance ?? 0) + 10 * gifts + 5 * line
      picks.push({ manId: man.id, womanId: woman.id, score, forecast })
    }
  }
  return picks.sort((a, b) => b.score - a.score || a.manId.localeCompare(b.manId) || a.womanId.localeCompare(b.womanId)).slice(0, count)
}

// Singles whose personalities get on, so a tavern round brings them closer
// faster (2026-12-15). Those fewest rounds from a proposal come first: the
// room left to 85 over the fit. Pairs already at
// the proposal line or with a proposal waiting need no round and are left out.
export type FitPick = { manId: string; womanId: string; fit: number; affinity: number }
export function fitPicks(state: GameState, now: number, count = 4): FitPick[] {
  const singles = state.roster.filter((hero) => hero.condition !== 'dead' && !isChild(hero))
  const asked = new Set(state.proposals.flatMap((proposal) => [proposal.a, proposal.b]))
  const picks: FitPick[] = []
  for (const woman of singles.filter((hero) => hero.gender === 'female' && !asked.has(hero.id))) {
    for (const man of singles.filter((hero) => hero.gender === 'male' && !asked.has(hero.id))) {
      if (!canCourt(man, woman, now)) continue
      const fit = affinityScale(man, woman)
      const affinity = bondOf(state, man.id, woman.id)
      if (fit > 1 && affinity < familyRules.proposeAt) picks.push({ manId: man.id, womanId: woman.id, fit, affinity })
    }
  }
  const rounds = (pick: FitPick) => (familyRules.proposeAt - pick.affinity) / pick.fit
  return picks.sort((a, b) => rounds(a) - rounds(b) || a.manId.localeCompare(b.manId) || a.womanId.localeCompare(b.womanId)).slice(0, count)
}

// `join`: the groom joins the bride's house, if he may.
export function acceptProposal(state: GameState, a: string, b: string, now: number, join = false): GameState {
  const proposal = findProposal(state.proposals, a, b)
  if (!proposal) {
    return { ...state, notice: 'missing' }
  }
  const first = heroById(state, proposal.a)
  const second = heroById(state, proposal.b)
  // A hero waiting to be revived keeps the proposal open but cannot wed yet.
  if (first?.condition === 'dead' || second?.condition === 'dead') {
    return { ...state, notice: 'dead' }
  }
  if (!first || !second || !canCourt(first, second, now)) {
    return { ...state, notice: 'missing', proposals: dropProposal(state.proposals, proposal) }
  }
  const [bride, groom] = first.gender === 'female' ? [first, second] : [second, first]
  const house = join ? joinableHouse(state, groom, bride) : undefined
  if (join && !house) {
    return { ...state, notice: 'missing' }
  }
  // A widower who had joined a house takes his old name back for a new marriage.
  const named = (hero: Hero): Hero => {
    if (hero.id !== groom.id) return hero
    const own = hero.joined ? { ...hero, family: hero.joined.from, joined: undefined } : hero
    return house ? withHouse(own, house) : own
  }
  const wed = (hero: Hero): Hero =>
    hero.id === first.id || hero.id === second.id
      ? chronicle(feel({ ...named(hero), spouseId: hero.id === first.id ? second.id : first.id, widowedAt: undefined }, 'joy', moraleRules.joy.marriage), 'married', now, { spouse: hero.id === first.id ? second.name : first.name })
      : hero
  return {
    ...state,
    notice: null,
    roster: state.roster.map(wed),
    retirees: state.retirees.map((retiree) => ({ ...retiree, hero: wed(retiree.hero) })),
    proposals: state.proposals.filter((entry) => ![entry.a, entry.b].some((id) => id === first.id || id === second.id)),
  }
}

// The player has read that this couple expects a child.
export function heardExpecting(state: GameState, heroId: string): GameState {
  return {
    ...state,
    roster: state.roster.map((hero) => (hero.id === heroId && hero.expecting?.news ? { ...hero, expecting: { ...hero.expecting, news: undefined } } : hero)),
  }
}

// The player has met the newborns.
export function heardBirths(state: GameState): GameState {
  return { ...state, roster: state.roster.map((hero) => (hero.bornNews ? { ...hero, bornNews: undefined } : hero)) }
}

export function declineProposal(state: GameState, a: string, b: string, now: number): GameState {
  const proposal = findProposal(state.proposals, a, b)
  if (!proposal) {
    return { ...state, notice: 'missing' }
  }
  const bonds = addAffinity(state.bonds, proposal.a, proposal.b, -familyRules.declineAffinity).map((bond) =>
    bond.a === proposal.a && bond.b === proposal.b ? { ...bond, cooldownUntil: now + familyRules.declineCooldownSeasons * timeRules.seasonMs } : bond,
  )
  return { ...state, notice: null, bonds, proposals: dropProposal(state.proposals, proposal) }
}

function findProposal(proposals: Proposal[], a: string, b: string): Proposal | undefined {
  const [first, second] = pair(a, b)
  return proposals.find((proposal) => proposal.a === first && proposal.b === second)
}

function dropProposal(proposals: Proposal[], drop: Proposal): Proposal[] {
  return proposals.filter((proposal) => proposal !== drop)
}

// Clears bonds, proposals and marriages that point at heroes who left town.
export function tidyFamily(state: GameState, now: number): GameState {
  const ids = new Set(residents(state).map((hero) => hero.id))
  const bonds = state.bonds ?? []
  const proposals = state.proposals ?? []
  const keepBonds = bonds.filter((bond) => ids.has(bond.a) && ids.has(bond.b))
  const keepProposals = proposals.filter((proposal) => ids.has(proposal.a) && ids.has(proposal.b))
  const lost = (hero: Hero) => hero.spouseId != null && !ids.has(hero.spouseId)
  const widowed = residents(state).some(lost)
  if (keepBonds.length === bonds.length && keepProposals.length === proposals.length && !widowed) {
    return state
  }
  const widow = (hero: Hero): Hero => (lost(hero) ? { ...hero, spouseId: undefined, widowedAt: now } : hero)
  return {
    ...state,
    bonds: keepBonds,
    proposals: keepProposals,
    roster: widowed ? state.roster.map(widow) : state.roster,
    retirees: widowed ? state.retirees.map((retiree) => ({ ...retiree, hero: widow(retiree.hero) })) : state.retirees,
  }
}

// ---------- old age, graves and the hall of fame ----------

// Whether a hero who leaves for the graveyard is remembered as a legend.
export function isLegend(hero: Hero): boolean {
  // Clears of dungeons no longer in the data are kept on the grave but do not count.
  return hero.level >= familyRules.legendLevel || hero.clears.some((id) => (dungeons.find((dungeon) => dungeon.id === id)?.tier ?? 0) >= familyRules.legendTier)
}

export function graveFor(hero: Hero, cause: 'battle' | 'oldAge', year?: number): Grave {
  const grave: Grave = {
    id: hero.id,
    name: hero.name,
    classId: hero.classId,
    level: hero.level,
    clears: [...hero.clears],
    cause,
    age: hero.age,
    gender: hero.gender,
    genes: genesFor(hero),
  }
  if (year != null) grave.year = year
  if (hero.family != null) grave.family = hero.family
  if (hero.deeds) grave.deeds = hero.deeds
  if (hero.titles) { grave.titles = hero.titles; grave.titleDates = hero.titleDates }
  if (hero.gift != null) grave.gift = hero.gift
  if (hero.parents) grave.parents = [hero.parents[0], hero.parents[1]]
  if (hero.spouseId != null) grave.spouseId = hero.spouseId
  if (isLegend(hero)) grave.legend = true
  // Their story stays on the stone (2026-12-24).
  if (hero.personality) grave.personality = hero.personality
  if (hero.nickname) grave.nickname = hero.nickname
  if (hero.chronicle?.length) grave.chronicle = hero.chronicle
  return grave
}

export function recordGraveFriends(state: GameState, grave: Grave, diedAt: number): Grave {
  const friends = state.bonds.flatMap(({ a, b, affinity }) => affinity < familyRules.friendAt ? []
    : a === grave.id ? [b] : b === grave.id ? [a] : [])
  return { ...grave, diedAt, ...(friends.length ? { friends } : {}) }
}

// Chance that a hero of this age passes away on that year's birthday.
export function oldAgeChance(age: number): number {
  if (age >= maxAge) {
    return 1
  }
  return age < familyRules.oldAgeFrom ? 0 : Math.min(1, (age - familyRules.oldAgeFrom + 1) * familyRules.oldAgeChancePerYear)
}

// Run after each round of adult birthdays: the old at home (not on an expedition) may pass away.
export function passAway(state: GameState, events: FamilyEvents, now = state.lastTickAt): GameState {
  const rng = createRng(state.seed + 9_100_019 + state.aging.turns * 7907)
  const away = awayIds(state)
  // The mayor with the staff, and whoever laid it down, are spared (Docs/mayor.md).
  const spared = ageless(state)
  const gone = new Set<string>()
  const dies = (hero: Hero) => {
    const chance = oldAgeChance(hero.age)
    // A hero already fallen in battle waits for revival; old age does not take them.
    if (chance <= 0 || spared.has(hero.id) || hero.condition === 'dead' || away.has(hero.id) || rng.next() >= chance) {
      return false
    }
    return true
  }
  for (const hero of [...state.roster, ...state.retirees.map((retiree) => retiree.hero)]) {
    if (dies(hero)) gone.add(hero.id)
  }
  return gone.size ? bury(state, gone, events, now) : state
}

// These people pass away of old age now.
export function bury(state: GameState, departed: Set<string>, events: FamilyEvents, now: number): GameState {
  const roster = state.roster.filter((hero) => !departed.has(hero.id))
  const retirees = state.retirees.filter((retiree) => !departed.has(retiree.hero.id))
  // What they leave behind goes to the stash as heirlooms (Docs/tavern.md).
  const leaving = [...state.roster, ...state.retirees.map((retiree) => retiree.hero)].filter((hero) => departed.has(hero.id))
  const graves = leaving.map((hero) => recordGraveFriends(state, graveFor(hero, 'oldAge', state.calendar.year), now))
  events.deaths.push(...leaving.map((hero) => hero.name))
  const left = leaving.map((hero) => ({ hero, gear: bequeathed(state, hero, hero.gear) }))
  const heirlooms = left.flatMap(({ gear }) => gear)
  const passings = addPassings(state, left.map(({ hero, gear }) => passingOf(state, hero, now, gear)))
  // Leaving the roster also takes them out of saved parties.
  const presets = state.presets.map((preset) => ({ ...preset, slots: preset.slots.filter((slot) => !departed.has(slot.id)) }))
  const auto = { ...state.auto, party: state.auto.party.filter((slot) => !departed.has(slot.id)) }
  // The family grieves at once (Docs/morale.md).
  return { ...state, roster: mourn(roster, graves, state.bonds), retirees, presets, auto, graveyard: [...state.graveyard, ...graves], stash: [...state.stash, ...heirlooms], passings }
}

export function hallOfFame(state: GameState): Grave[] {
  return state.graveyard.filter((grave) => grave.legend).reverse()
}

export function familyLegends(state: GameState, family: string): Grave[] {
  return state.graveyard.filter((grave) => grave.legend && (grave.family ?? grave.name) === family)
}

// Potential a newborn of this family gets from its legends.
export function legendBonus(state: GameState, family: string): number {
  // With the hall of fame built, retired legends count too and each counts for
  // more (Docs/legends.md).
  const hall = Math.min(legendsRules.legendPotential.length, state.buildings.legends ?? 0)
  if (hall < 1) {
    return Math.min(familyRules.legendPotentialMax, familyLegends(state, family).length * familyRules.legendPotential)
  }
  const living = (state.retirees ?? []).filter((retiree) => isLegend(retiree.hero) && (retiree.hero.family ?? retiree.hero.name) === family).length
  return Math.min(legendsRules.legendPotentialMax[hall - 1]!, (familyLegends(state, family).length + living) * legendsRules.legendPotential[hall - 1]!)
}

export type Ancestor = { id: string; name: string; gender?: Gender; living: boolean; hero?: Hero; grave?: Grave; departed?: Departed; generation: number }

// Parents, grandparents and so on, living, in the graveyard or gone from town (nearest first).
export function ancestorsOf(state: GameState, id: string, depth = 3): Ancestor[] {
  const living = residents(state)
  const find = (key: string): { parents?: [string, string]; ancestor: Ancestor | null } => {
    const hero = living.find((entry) => entry.id === key)
    if (hero) {
      return { parents: hero.parents, ancestor: { id: hero.id, name: hero.name, gender: hero.gender, living: true, hero, generation: 0 } }
    }
    const grave = state.graveyard.find((entry) => entry.id === key)
    if (grave) {
      return { parents: grave.parents, ancestor: { id: grave.id, name: grave.name, gender: grave.gender, living: false, grave, generation: 0 } }
    }
    const departed = state.departed?.find((entry) => entry.id === key)
    if (departed) {
      return { parents: departed.parents, ancestor: { id: departed.id, name: departed.name, gender: departed.gender, living: false, departed, generation: 0 } }
    }
    return { ancestor: null }
  }
  const result: Ancestor[] = []
  let frontier: string[] = [...(find(id).parents ?? [])]
  for (let generation = 1; generation <= depth && frontier.length > 0; generation += 1) {
    const next: string[] = []
    for (const key of frontier) {
      const found = find(key)
      if (found.ancestor) {
        result.push({ ...found.ancestor, generation })
      }
      next.push(...(found.parents ?? []))
    }
    frontier = next
  }
  return result
}

export function readBonds(value: unknown): Bond[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.filter(
    (bond): bond is Bond => bond != null && typeof bond.a === 'string' && typeof bond.b === 'string' && typeof bond.affinity === 'number',
  )
}

export function readProposals(value: unknown): Proposal[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.filter(
    (proposal): proposal is Proposal =>
      proposal != null && typeof proposal.a === 'string' && typeof proposal.b === 'string' && typeof proposal.at === 'number',
  )
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}
