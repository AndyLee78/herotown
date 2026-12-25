import { ultimateFits } from './ultimates'
import { readBlood } from './blood'
import { readTrials } from './veteran'
import { cleanNickname, readChronicle } from './chronicle'
import { arrivalLevel, growthRules, levelLimit, rollPotential, VISITOR_POTENTIAL_MAX } from './growth'
import { readTitles } from './titles'
import { ageBands, ageMultiplier, bandForAge, classById, classList, giftRules, maxAge, names, personalityRules, progression, traits } from './data'
import { normalizeGear } from './gear'
import { normalizeLearned } from './skills'
import { hashString, isGenes, type Genes } from './genes'
import { createRng, type Rng } from './rng'
import {
  STAT_KEYS,
  type ClassId,
  type Condition,
  type Gear,
  type Gender,
  type Hero,
  type Stats,
  type StatKey,
  type TraitId,
  type PersonalityId,
  type GiftId,
  type GiftStage,
} from './types'
import { readQuest } from './quests'

export type HeroDraft = import('./types').TitleHistory & {
  id: string
  name: string
  gender: Gender
  classId: ClassId
  age: number
  training?: number
  potentials: Stats
  aptitude?: Stats
  aptFrom?: number
  potential?: number
  traitIds?: TraitId[]
  level?: number
  xp?: number
  fatigue?: number
  condition?: Condition
  skillPoints?: number
  learned?: string[]
  ultimate?: string
  morale?: number
  interviewed?: number
  prodigy?: boolean
  school?: Hero['school']
  personality?: Hero['personality']
  gift?: GiftId
  giftStage?: GiftStage
  awakened?: number
  promoted?: true
  prospect?: true
  chronicle?: Hero['chronicle']
  favorite?: true
  nickname?: string
  story?: Hero['story']
  quest?: Hero['quest']
  losses?: number
  benched?: number
  trials?: Hero['trials']
  gear?: Array<Partial<Gear>>
  clears?: string[]
  deaths?: number
  arrivedAt?: number
  resurrectAt?: number
  treatAt?: number
  recoverAt?: number
  family?: string
  parents?: [string, string]
  grandparents?: string[]
  joined?: { from?: string }
  spouseId?: string
  widowedAt?: number
  // 'news': the player has not been told yet (2026-12-12).
  expecting?: { dueAt: number; child: Hero; news?: boolean }
  // A newborn the player has not been told of yet (2026-12-12).
  bornNews?: boolean
  // A new father stays home caring for the baby as long as the mother carried it (2026-12-12).
  nursing?: { untilAt: number }
  genes?: Genes
  blood?: unknown
}

// A stat: what the hero was born with, bent by age, plus training grown at
// the hero's aptitude. Past their prime, age also weighs on part of the
// training, so an old hero is weaker (Docs/growth.md, 2026-12-09).
export function deriveStats(age: number, training: number, potentials: Stats, growth?: { aptitude?: Stats; aptFrom?: number }): Stats {
  const weight = age >= growthRules.aptitude.ageFrom ? growthRules.aptitude.ageWeight : 0
  const from = Math.min(training, growth?.aptitude ? growth.aptFrom ?? 0 : training)
  const stats = {} as Stats
  for (const key of STAT_KEYS) {
    const age_ = ageMultiplier(age, key)
    const trained = (from + (training - from) * (growth?.aptitude?.[key] ?? 1)) * progression.trainingBonus
    stats[key] = Math.max(1, Math.round(potentials[key] * age_ + trained * (1 - weight + weight * age_)))
  }
  return capStats(stats)
}

// A newcomer's aptitude, drawn from the id on its own stream so no other roll
// changes: around 1 a point, better on average with more potential.
export function aptitudeFor(id: string, potential: number): Stats {
  const rules = growthRules.aptitude
  const rng = createRng(hashString(`aptitude:${id}`))
  const mean = rules.mean + (potential - rules.meanAt) * rules.perPotential
  const out = {} as Stats
  for (const key of STAT_KEYS) {
    const value = mean + rules.width * (rng.next() + rng.next() - 1)
    out[key] = roundAptitude(value)
  }
  return out
}

export function aptitudeOf(hero: Pick<Hero, 'id' | 'potential' | 'aptitude'>): Stats {
  return readAptitude(hero.aptitude) ?? aptitudeFor(hero.id, hero.potential)
}

export function roundAptitude(value: number): number {
  const rules = growthRules.aptitude
  return Math.round(Math.max(rules.min, Math.min(rules.max, value)) * 100) / 100
}

export function readAptitude(value: unknown): Stats | undefined {
  if (!value || typeof value !== 'object') return undefined
  const record = value as Record<string, unknown>
  if (!STAT_KEYS.every((key) => typeof record[key] === 'number' && Number.isFinite(record[key]))) return undefined
  const out = {} as Stats
  for (const key of STAT_KEYS) out[key] = roundAptitude(record[key] as number)
  return out
}

// Aptitude of exactly one point a level: the average hero, for balance
// tools and tests that compare heroes on one thing alone.
export const EVEN_APTITUDE: Stats = { str: 1, agi: 1, vit: 1, int: 1, wil: 1, wis: 1 }

export type AptitudeGrade = 'S' | 'A' | 'B' | 'C'

export function aptitudeGrade(value: number): AptitudeGrade {
  return (growthRules.aptitude.grades.find((entry) => value >= entry.from)?.grade ?? 'C') as AptitudeGrade
}

// The two stats a class leans on in a fight: what it hits with, and what
// keeps it (or the party) standing.
export function keyStats(classId: ClassId): StatKey[] {
  const klass = classById(classId)
  const second: StatKey = klass.role === 'healer' ? 'wis' : 'vit'
  return klass.attackStat === second ? [second, 'agi'] : [klass.attackStat as StatKey, second]
}

// No stat goes past 100; what a stat would gain past it is shared evenly by
// the stats still below, in turn, so nothing earned is lost (2026-12-01).
export function capStats(stats: Stats): Stats {
  const cap = (progression as { statCap?: number }).statCap ?? Infinity
  const capped = { ...stats }
  let spare = 0
  for (const key of STAT_KEYS) {
    if (capped[key] > cap) {
      spare += capped[key] - cap
      capped[key] = cap
    }
  }
  while (spare > 0) {
    const open = STAT_KEYS.filter((key) => capped[key] < cap)
    if (open.length === 0) break
    const each = Math.max(1, Math.floor(spare / open.length))
    for (const key of open) {
      if (spare <= 0) break
      const add = Math.min(each, cap - capped[key], spare)
      capped[key] += add
      spare -= add
    }
  }
  return capped
}

// Every hero has a personality (Docs/personality.md), drawn from the id on its
// own random stream so no other roll changes.
export function personalityFor(id: string): PersonalityId {
  return createRng(hashString(`personality:${id}`)).pick(personalityRules.ids as PersonalityId[])
}

export function isGift(value: unknown): value is GiftId {
  return typeof value === 'string' && giftRules.gifts.some((gift) => gift.id === value)
}

// A newcomer's gift (Docs/identity.md 5a), drawn on its own stream so no other roll changes.
export function rollGift(id: string, chance: number): GiftId | undefined {
  const rng = createRng(hashString(`gift:${id}`))
  return rng.next() < chance ? rng.pick(giftRules.gifts).id : undefined
}

// The hero's blood gift lifts every potential once, when the hero is made.
export function withGiftPotentials(potentials: Stats, gift: GiftId | undefined, stage = 1): Stats {
  if (gift !== 'heroBlood') {
    return potentials
  }
  const lifted = { ...potentials }
  for (const key of STAT_KEYS) {
    lifted[key] += giftRules.heroBloodByStage[Math.max(1, Math.min(giftRules.maxStage, stage)) - 1]
  }
  return lifted
}

export function createHero(draft: HeroDraft): Hero {
  const age = clampAge(draft.age)
  const training = clampTraining(draft.training ?? 0)
  const potentials = { ...draft.potentials }
  const aptitude = readAptitude(draft.aptitude) ?? aptitudeFor(draft.id, draft.potential ?? 50)
  const aptFrom = typeof draft.aptFrom === 'number' && draft.aptFrom > 0 ? Math.min(training, Math.round(draft.aptFrom)) : 0
  const skills = normalizeLearned(draft.classId, draft.learned, draft.level ?? 1)
  return {
    ...readTitles(draft),
    id: draft.id,
    name: draft.name,
    gender: draft.gender,
    classId: draft.classId,
    age,
    training,
    potentials,
    stats: deriveStats(age, training, potentials, { aptitude, aptFrom }),
    aptitude,
    ...(aptFrom > 0 ? { aptFrom } : {}),
    potential: draft.potential ?? 50,
    traitIds: [...(draft.traitIds ?? [])],
    level: draft.level ?? 1,
    xp: draft.xp ?? 0,
    // Points follow the level: two picks, at the levels in training.json (Docs/skills.md).
    skillPoints: skills.skillPoints,
    learned: skills.learned,
    ...(draft.ultimate && ultimateFits({ classId: draft.classId, learned: skills.learned, level: draft.level ?? 1 }, draft.ultimate) ? { ultimate: draft.ultimate } : {}),
    ...(draft.morale != null ? { morale: Math.max(0, Math.min(100, draft.morale)) } : {}),
    ...(draft.interviewed ? { interviewed: draft.interviewed } : {}),
    ...(draft.prodigy ? { prodigy: true } : {}),
    ...(draft.school ? { school: draft.school } : {}),
    personality: draft.personality ?? personalityFor(draft.id),
    ...(isGift(draft.gift) ? { gift: draft.gift } : {}),
    ...(isGift(draft.gift) && (draft.giftStage === 2 || draft.giftStage === 3) ? { giftStage: draft.giftStage } : {}),
    ...(draft.awakened ? { awakened: Math.max(0, Math.round(draft.awakened)) } : {}),
    ...(draft.promoted ? { promoted: true as const } : {}),
    ...(draft.prospect ? { prospect: true as const } : {}),
    ...(readChronicle(draft.chronicle) ? { chronicle: readChronicle(draft.chronicle) } : {}),
    ...(draft.favorite ? { favorite: true as const } : {}),
    ...(draft.story && typeof draft.story.heroId === 'string' && ['sibling', 'friend', 'mentor', 'rival'].includes(draft.story.kind) ? { story: { heroId: draft.story.heroId, kind: draft.story.kind } } : {}),
    ...(readQuest(draft.quest) ? { quest: readQuest(draft.quest) } : {}),
    ...(cleanNickname(draft.nickname) ? { nickname: cleanNickname(draft.nickname) } : {}),
    ...(draft.losses ? { losses: draft.losses } : {}),
    ...(draft.benched ? { benched: draft.benched } : {}),
    ...(readTrials(draft.trials) ? { trials: readTrials(draft.trials) } : {}),
    gear: draft.gear ? draft.gear.map((item) => normalizeGear(item, draft.classId)) : [normalizeGear(undefined, draft.classId)],
    clears: [...(draft.clears ?? [])],
    deaths: draft.deaths ?? 0,
    fatigue: draft.fatigue ?? 0,
    condition: draft.condition ?? 'healthy',
    arrivedAt: draft.arrivedAt,
    resurrectAt: draft.resurrectAt,
    treatAt: draft.treatAt,
    recoverAt: draft.recoverAt,
    ...familyFields(draft),
  }
}

// Family fields are only written when set, so older heroes stay unchanged.
function familyFields(draft: HeroDraft): Partial<Hero> {
  const fields: Partial<Hero> = {}
  if (typeof draft.family === 'string') {
    fields.family = draft.family
  }
  if (Array.isArray(draft.parents) && draft.parents.length === 2) {
    fields.parents = [draft.parents[0], draft.parents[1]]
  }
  if (Array.isArray(draft.grandparents) && draft.grandparents.length) {
    fields.grandparents = draft.grandparents.filter((id): id is string => typeof id === 'string')
  }
  if (draft.joined && typeof draft.joined === 'object') {
    fields.joined = typeof draft.joined.from === 'string' ? { from: draft.joined.from } : {}
  }
  if (typeof draft.spouseId === 'string') {
    fields.spouseId = draft.spouseId
  }
  if (typeof draft.widowedAt === 'number') {
    fields.widowedAt = draft.widowedAt
  }
  if (draft.bornNews === true) {
    fields.bornNews = true
  }
  if (draft.expecting && typeof draft.expecting.dueAt === 'number' && draft.expecting.child) {
    fields.expecting = { dueAt: draft.expecting.dueAt, child: createHero(draft.expecting.child), ...(draft.expecting.news === true ? { news: true } : {}) }
  }
  if (draft.nursing && typeof draft.nursing.untilAt === 'number') {
    fields.nursing = { untilAt: draft.nursing.untilAt }
  }
  if (isGenes(draft.genes)) {
    fields.genes = { ...draft.genes }
  }
  const blood = readBlood(draft.blood)
  if (blood) {
    fields.blood = blood
  }
  return fields
}

// A hero from a save before aptitude keeps the stats trained so far; only
// training from now on grows at the new aptitude.
export function normalizeHero(hero: Hero): Hero {
  if (!readAptitude(hero.aptitude)) return createHero({ ...hero, aptFrom: hero.training })
  return createHero(hero)
}

// The first age that may go out on expeditions.
export function deployAge(): number {
  return ageBands.find((band) => band.canDeploy)?.min ?? 14
}

// Too young to fight: lists leave children out until they come of age.
export function isChild(hero: Hero): boolean {
  return !bandForAge(clampAge(hero.age)).canDeploy
}

export function canDeploy(hero: Hero | number): boolean {
  if (typeof hero === 'number') {
    return bandForAge(clampAge(hero)).canDeploy
  }
  return hero.condition !== 'dead' && hero.expecting == null && hero.nursing == null && bandForAge(clampAge(hero.age)).canDeploy
}

export function withAge(hero: Hero, age: number): Hero {
  return createHero({ ...hero, age })
}

export function ageUp(hero: Hero): Hero {
  return withAge(hero, hero.age + 1)
}

export function train(hero: Hero): Hero {
  return createHero({ ...hero, training: hero.training + 1 })
}

// How sure the village is of a visitor's stats: the guild narrows it (Docs/guild.md).
export function statRange(value: number, share = 0.25): { min: number; max: number } {
  if (share <= 0) {
    return { min: value, max: value }
  }
  const spread = Math.max(1, Math.round(value * share))
  return { min: Math.max(1, value - spread), max: value + spread }
}

export function potentialBand(potential: number): 'low' | 'mid' | 'high' | 'noble' {
  if (potential < 45) {
    return 'low'
  }
  if (potential < 70) {
    return 'mid'
  }
  return potential > VISITOR_POTENTIAL_MAX ? 'noble' : 'high'
}

export function hireCost(): number {
  return progression.hireCost
}

// Experience one level takes: steeper the higher the level, so the first
// hour stays quick and the last levels before the cap take their time
// (2026-12-01; was a flat 20 x level).
export function xpToNext(level: number): number {
  const growth = (progression as { xpGrowth?: number }).xpGrowth ?? 0
  return Math.round(progression.xpPerLevel * level * (1 + level * growth))
}

// Experience from level 1 up to the start of `level`.
export function xpToReach(level: number): number {
  let total = 0
  for (let at = 1; at < level; at += 1) total += xpToNext(at)
  return total
}

export function grantXp(hero: Hero, amount: number): Hero {
  let xp = hero.xp + amount
  let level = hero.level
  const cap = levelLimit(hero.potential)
  while (level < cap && xp >= xpToNext(level)) {
    xp -= xpToNext(level)
    level += 1
  }
  return { ...hero, xp: level >= cap ? 0 : xp, level }
}

export function restHero(hero: Hero, bonus = 0): Hero {
  if (hero.condition === 'dead') {
    return hero
  }
  const fatigue = Math.max(0, hero.fatigue - progression.restFatigue - bonus)
  if (hero.condition === 'fatigued' && fatigue === 0) {
    return { ...hero, fatigue, condition: 'healthy' }
  }
  return { ...hero, fatigue }
}

// Classes that come to the inn from the start; the rest wait for the village
// to reach their mark (Docs/combat-depth.md 7).
// Bloodline classes never come to the inn (Docs/bloodline.md 8).
export const BASE_CLASSES: ClassId[] = classList.filter((klass) => !klass.unlock && !klass.bloodline).map((klass) => klass.id)

// Classes that may come to the inn: the first seven, and the rest once the
// village reaches their mark.
export function openClasses(state: { chapter?: number; buildings: { alchemy: number } }): ClassId[] {
  return classList.filter(({ unlock, bloodline }) => !bloodline && (!unlock
    || ((unlock.chapter == null || (state.chapter ?? 0) >= unlock.chapter) && (unlock.alchemy == null || state.buildings.alchemy >= unlock.alchemy))))
    .map(({ id }) => id)
}

// `forced` sets the class (the inn sending what the village lacks); the
// draws stay the same so other visitors from the seed are unchanged.
// `open` is every class that may come; by default the first seven.
export function generateHero(rng: Rng, id: string, potentialBonus = 0, femaleChance = 0.5, forced?: ClassId, giftBonus = 0, prospect = false, fresh = false, talentScale = 1, open: ClassId[] = BASE_CLASSES, maxLevel = Number.POSITIVE_INFINITY): Hero {
  const drawn: Gender = rng.next() < 1 - femaleChance ? 'male' : 'female'
  const gender: Gender = forced && classById(forced).femaleOnly ? 'female' : drawn
  const pool = classList.filter((klass) => open.includes(klass.id) && (gender === 'female' || !klass.femaleOnly))
  const picked = rng.pick(pool).id
  const classId = forced ?? picked
  const classDef = classById(classId)
  const span = progression.visitorAgeMax - progression.visitorAgeMin
  const drawnAge = progression.visitorAgeMin + rng.int(span)
  // A prospect is young (Docs/growth.md); the draw above still happens so other rolls keep their place.
  const age = prospect ? growthRules.prospect.ageMin + (drawnAge % (growthRules.prospect.ageMax - growthRules.prospect.ageMin + 1)) : drawnAge
  // Potential does not follow the town level any more: only player-earned bonuses add.
  const potential = Math.min(VISITOR_POTENTIAL_MAX, rollPotential(rng, talentScale) + potentialBonus)
  const scale = 0.75 + potential / 200
  const potentials = {} as Stats
  for (const key of STAT_KEYS) {
    potentials[key] = Math.max(1, Math.round(classDef.potentialBias[key] * scale) + rng.int(progression.potentialSpread))
  }
  const traitIds = [rng.pick(traits).id]
  const gift = rollGift(id, giftRules.chance + giftBonus)
  // Older visitors come with experience; the young come low and grow (Docs/growth.md).
  // The village's opening day draws only newcomers at Lv1, and a small town
  // draws no veterans it could not pay for (the town level's visitorMaxLevel).
  const rolled = arrivalLevel(potential, age, rng)
  const level = fresh ? 1 : Math.max(1, Math.min(rolled, maxLevel))
  return createHero({
    level,
    training: level - 1,
    ...(prospect ? { prospect: true as const } : {}),
    id,
    name: rng.pick(names[gender]),
    gender,
    classId,
    age,
    potentials: withGiftPotentials(potentials, gift),
    potential,
    traitIds,
    gift,
  })
}

// Names already in the village: heroes, retirees, visitors at the inn and
// babies on the way (2026-12-02). A newcomer never shares one.
export function takenNames(state: { roster: Hero[]; retirees: { hero: Hero }[]; visitors?: Hero[] }): Set<string> {
  const heroes = [...state.roster, ...state.retirees.map((retiree) => retiree.hero), ...(state.visitors ?? [])]
  const taken = new Set<string>()
  for (const hero of heroes) {
    taken.add(hero.name)
    if (hero.expecting) taken.add(hero.expecting.child.name)
  }
  return taken
}

// Gives each hero a name nobody in `taken` has, nor anyone earlier in the
// list, drawing from its own stream so the other rolls keep their place.
export function distinctNames(heroes: Hero[], taken: Set<string>, seed: number): Hero[] {
  const rng = createRng(seed)
  const used = new Set(taken)
  return heroes.map((hero) => {
    if (!used.has(hero.name)) {
      used.add(hero.name)
      return hero
    }
    const free = names[hero.gender].filter((name) => !used.has(name))
    if (free.length === 0) return hero
    const name = rng.pick(free)!
    used.add(name)
    return { ...hero, name }
  })
}

export function generateVisitors(
  seed: number,
  count = progression.visitorCount,
  potentialBonus = 0,
  femaleChance = 0.5,
  forced: ClassId[] = [],
  giftBonus = 0,
  fresh = false,
  talentScale = 1,
  open: ClassId[] = BASE_CLASSES,
  maxLevel = Number.POSITIVE_INFINITY,
): Hero[] {
  const rng = createRng(seed)
  return Array.from({ length: count }, (_, index) => generateHero(rng, `${seed}-${index}`, potentialBonus, femaleChance, forced[index], giftBonus, false, fresh, talentScale, open, maxLevel))
}

function clampAge(age: number): number {
  return Math.max(0, Math.min(maxAge, Math.round(age)))
}

function clampTraining(training: number): number {
  return Math.max(0, Math.min(progression.maxTraining, Math.round(training)))
}
