import rules from '../data/growth.json'
import { STAT_KEYS } from './types'
import { classById } from './data'
import type { Rng } from './rng'
import type { ClassId, Hero, SkillEffect, StatKey, Stats } from './types'

// Heroes who grow with the village, and visitors who come as ready veterans
// or young prospects (Docs/growth.md, 2026-11-30).

export const growthRules = rules

// Visitor potential: low is common, high is rare, a few are gifted far beyond.
// Town level plays no part.
export function rollPotential(rng: Rng, talentScale = 1): number {
  const { base, spread, curve, talentChance, talentMin, talentMax } = rules.potential
  const potential = base + spread * Math.pow(rng.next(), curve)
  const talent = rng.next() < talentChance * talentScale ? talentMin + rng.next() * (talentMax - talentMin) : 0
  return Math.round(potential + talent)
}

// Bloodline (Docs/bloodline.md, 2026-12-04): visitors stop at 75, the rest
// of the way up to 130 is only reached through families.
export const VISITOR_POTENTIAL_MAX = rules.potential.visitorMax
export const POTENTIAL_MAX = rules.potential.max

// The level a potential can reach: a hero grows no further (2026-12-01).
// About 40 on average; potential 30 reaches 31, 90 reaches 53.
export function levelLimit(potential: number): number {
  return Math.round(rules.limit.base + potential * rules.limit.perPotential)
}

// Where awakening stopped before the level cap (save 34 and older).
export function oldLevelLimit(potential: number): number {
  return Math.round(rules.oldLimit.base + potential * rules.oldLimit.perPotential)
}

// Visitors come at a share of this, so veterans and their price stay as
// they were when the cap rose (2026-12-01).
function arrivalTop(potential: number): number {
  return Math.round(rules.arrival.base + potential * rules.arrival.perPotential)
}

export function atLevelCap(hero: Pick<Hero, 'level' | 'potential'>): boolean {
  return hero.level >= levelLimit(hero.potential)
}

// How much of that a hero has already reached at an age.
export function realizedShare(age: number): number {
  const table = rules.realized
  if (age <= table[0]!.age) return table[0]!.share
  for (let index = 1; index < table.length; index += 1) {
    const high = table[index]!
    const low = table[index - 1]!
    if (age <= high.age) return low.share + ((age - low.age) / (high.age - low.age)) * (high.share - low.share)
  }
  return table[table.length - 1]!.share
}

// A visitor's level on arrival: always below the potential's limit.
export function arrivalLevel(potential: number, age: number, rng: Rng): number {
  const limit = arrivalTop(potential)
  const share = Math.max(0, realizedShare(age) + (rng.next() * 2 - 1) * rules.realizedNoise)
  return Math.max(1, Math.min(limit - 1, Math.round(limit * share)))
}

// Veterans are a big purchase: the price grows with the square of the level.
export function hireCost(hero: Pick<Hero, 'level'>): number {
  const level = Math.max(1, hero.level)
  return Math.round(rules.hire.base + rules.hire.perLevelSquared * (level * level - 1))
}

// The two stats a class leans on most.
export function mainStats(classId: ClassId): StatKey[] {
  const bias = classById(classId).potentialBias
  return [...STAT_KEYS].sort((a, b) => bias[b] - bias[a]).slice(0, 2)
}

// What reaching one level awakens: the main stats, and in turn one of the others.
function awakenAt(hero: Hero, level: number): Partial<Stats> {
  const { startLevel, prospectStartLevel, main, prospectMain, oldAge } = rules.awaken
  if (level < (hero.prospect ? prospectStartLevel : startLevel)) return {}
  const old = hero.age >= oldAge
  const step = hero.prospect ? prospectMain : old && level % 2 === 1 ? 0 : main
  const gains: Partial<Stats> = {}
  const mains = mainStats(hero.classId)
  for (const key of mains) gains[key] = step
  if (level % 2 === 0) {
    const others = STAT_KEYS.filter((key) => !mains.includes(key))
    const other = others[(level / 2) % others.length]!
    gains[other] = (gains[other] ?? 0) + 1
  }
  return gains
}

// Awakening runs until the level the hero's potential reaches (Docs/growth.md),
// which is also as far as the hero levels.
export function awakenTop(hero: Pick<Hero, 'potential'>): number {
  return levelLimit(hero.potential)
}

// Raises potentials for every level from `from` (exclusive) to `to`, up to the limit.
export function awaken(hero: Hero, from: number, to: number): Hero {
  to = Math.min(to, awakenTop(hero))
  if (to <= from) return hero
  const potentials = { ...hero.potentials }
  let added = 0
  for (let level = from + 1; level <= to; level += 1) {
    for (const [key, amount] of Object.entries(awakenAt(hero, level)) as [StatKey, number][]) {
      potentials[key] += amount
      added += amount
    }
  }
  return added ? { ...hero, potentials, awakened: (hero.awakened ?? 0) + added } : hero
}

// Takes back what a save from before the limit awakened past it (save 33).
export function trimAwakening(hero: Hero): Hero {
  const top = awakenTop(hero)
  if (!hero.awakened || hero.level <= top) return hero
  const potentials = { ...hero.potentials }
  let removed = 0
  for (let level = Math.max(top, 1) + 1; level <= hero.level; level += 1) {
    for (const [key, amount] of Object.entries(awakenAt(hero, level)) as [StatKey, number][]) {
      const taken = Math.min(amount, potentials[key] - 1)
      potentials[key] -= taken
      removed += taken
    }
  }
  return removed ? { ...hero, potentials, awakened: Math.max(0, hero.awakened - removed) } : hero
}

// A title lifts every potential a little.
export function awakenTitle(hero: Hero): Hero {
  const potentials = { ...hero.potentials }
  for (const key of STAT_KEYS) potentials[key] += rules.awaken.titleBonus
  return { ...hero, potentials, awakened: (hero.awakened ?? 0) + rules.awaken.titleBonus * STAT_KEYS.length }
}

export function canPromote(hero: Hero): boolean {
  return !hero.promoted && hero.level >= rules.promotion.level && (hero.deeds?.bossKills ?? 0) >= rules.promotion.bossKills
}

export function promotionEffect(hero: Pick<Hero, 'classId' | 'promoted'>): SkillEffect | undefined {
  return hero.promoted ? (rules.promotion.effects[hero.classId as keyof typeof rules.promotion.effects] as SkillEffect | undefined) : undefined
}

export function promote(hero: Hero): Hero {
  const potentials = { ...hero.potentials }
  for (const key of STAT_KEYS) potentials[key] += rules.promotion.potentials
  return { ...hero, potentials, promoted: true, awakened: (hero.awakened ?? 0) + rules.promotion.potentials * STAT_KEYS.length }
}

// The inn's day starts at dawn on the player's clock.
export function innDayKey(now: number): string {
  const date = new Date(now - rules.inn.dayStartHour * 3_600_000)
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

export function nextInnDay(now: number): number {
  const date = new Date(now - rules.inn.dayStartHour * 3_600_000)
  date.setHours(24 + rules.inn.dayStartHour, 0, 0, 0)
  return date.getTime()
}

export type RefreshPrice = { gold: number; ad: boolean; daily: number }

// Calling new visitors costs what fits the village: free while it is small,
// gold as it fills, an ad once the roster is full (Docs/growth.md).
export function refreshPrice(adults: number): RefreshPrice {
  const tier = rules.inn.refresh.find((entry) => adults <= entry.maxAdults) ?? rules.inn.refresh[rules.inn.refresh.length - 1]!
  const extra = 'perAdult' in tier && tier.perAdult && 'fromAdults' in tier ? Math.max(0, adults - (tier.fromAdults as number)) * tier.perAdult : 0
  return { gold: ('gold' in tier ? (tier.gold as number) : 0) + extra, ad: 'ad' in tier && tier.ad === true, daily: tier.daily }
}

// Village posts for seasoned heroes (Docs/growth.md): a captain for each
// party, a coach at the training ground, a talent manager at the inn. A post
// does not keep a hero home; it only pauses while the hero is away.
export type Post = 'coach' | 'talent'
export const postRules = rules.posts

export function canHoldPost(hero: Pick<Hero, 'level' | 'condition'>, post: Post | 'captain'): boolean {
  return hero.condition !== 'dead' && hero.level >= rules.posts[post].minLevel
}

// The class's own gift out of the promotion line, which opens with the potential all classes gain.
export function promotionGift(line: string): string {
  return line.split(' · ').slice(1).join(' · ') || line
}
