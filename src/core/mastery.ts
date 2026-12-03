import rules from '../data/mastery.json'
import { dungeonById, monsterById } from './data'
import { runDungeon } from './dungeon'
import { meetsRule, type ChallengeRule } from './squad'
import type { DungeonReport, Hero, PartyMember, Supplies, Tactics } from './types'

// Dungeon mastery stars and the war room's mock fight (Docs/combat-depth.md 8-3, 8-5).

export const masteryRules = rules
export type Star = 1 | 2 | 3
// Stars won at each dungeon; the last mock fight and this season's uses.
export type Mastery = Record<string, Star[]>
export type MockResult = { dungeonId: string; bossId: string; passed: boolean; dealt: number; at: number }
export type MockState = { season: string; used: number; last?: MockResult }

export function starRule(dungeonId: string): ChallengeRule | undefined {
  return (rules.rules as Record<string, ChallengeRule>)[dungeonId]
}

// ★ a clear; ★★ a clear with nobody falling; ★★★ a clear under the dungeon's rule.
export function starsOf(report: Pick<DungeonReport, 'victory' | 'log' | 'party'>, dungeonId: string, party: Hero[]): Star[] {
  if (!report.victory) return []
  const stars: Star[] = [1]
  const heroIds = new Set((report.party ?? []).map((hero) => hero.id).concat(party.map((hero) => hero.id)))
  if (!report.log.some((entry) => entry.key === 'log.down' && heroIds.has(String(entry.params.actorId)))) stars.push(2)
  const rule = starRule(dungeonId)
  if (rule && meetsRule({ id: '', dungeonId, rule }, party)) stars.push(3)
  return stars
}

// New stars and what each one pays, once.
export function awardStars(mastery: Mastery | undefined, dungeonId: string, earned: Star[]) {
  const had = mastery?.[dungeonId] ?? []
  const fresh = earned.filter((star) => !had.includes(star))
  const gold = fresh.reduce((sum, star) => sum + Math.round(dungeonById(dungeonId).gold * rules.stars.goldShare[star - 1]!), 0)
  const fame = fresh.reduce((sum, star) => sum + rules.stars.fame[star - 1]!, 0)
  const next = fresh.length ? { ...(mastery ?? {}), [dungeonId]: [...had, ...fresh].sort() as Star[] } : mastery
  return { mastery: next, fresh, gold, fame }
}

export function totalStars(mastery: Mastery | undefined): number {
  return Object.values(mastery ?? {}).reduce((sum, stars) => sum + stars.length, 0)
}

export function readMastery(value: unknown): Mastery | undefined {
  if (!value || typeof value !== 'object') return undefined
  const out: Mastery = {}
  for (const [id, stars] of Object.entries(value as Record<string, unknown>)) {
    if (!Array.isArray(stars)) continue
    const kept = [...new Set(stars.filter((star): star is Star => star === 1 || star === 2 || star === 3))].sort() as Star[]
    if (kept.length) out[id] = kept
  }
  return Object.keys(out).length ? out : undefined
}

export function readMock(value: unknown): MockState | undefined {
  if (!value || typeof value !== 'object') return undefined
  const record = value as Record<string, unknown>
  if (typeof record.season !== 'string' || typeof record.used !== 'number') return undefined
  const last = record.last as Record<string, unknown> | undefined
  const kept = last && typeof last.dungeonId === 'string' && typeof last.bossId === 'string' && typeof last.passed === 'boolean' && typeof last.dealt === 'number' && typeof last.at === 'number'
    ? { dungeonId: last.dungeonId, bossId: last.bossId, passed: last.passed, dealt: last.dealt, at: last.at }
    : undefined
  return { season: record.season, used: Math.max(0, Math.floor(record.used)), ...(kept ? { last: kept } : {}) }
}

// The boss floor of a dungeon: its last floor with a boss on it.
export function bossFloorOf(dungeonId: string) {
  const floors = dungeonById(dungeonId).floors
  for (let index = floors.length - 1; index >= 0; index -= 1) {
    const bossId = floors[index]!.monsters.find((id) => monsterById(id).boss)
    if (bossId) return { floor: floors[index]!, bossId }
  }
  return null
}

export function mockCost(dungeonId: string): number {
  return Math.round(dungeonById(dungeonId).gold * rules.mock.goldShare)
}

// The boss's first phase, fought on paper: no rewards, no wear, potions
// counted as packed. Passing means bringing the boss down to its first phase
// line (or down, if it has none).
export function mockFight(party: PartyMember[], dungeonId: string, tactics: Tactics, supplies: Supplies, seed: number): { passed: boolean; dealt: number; bossId: string } | { error: string } {
  const plan = bossFloorOf(dungeonId)
  if (!plan) return { error: 'missing' }
  const stopAt = monsterById(plan.bossId).phases?.[0]?.at ?? 0
  const result = runDungeon(party, dungeonId, tactics, seed, supplies, { floors: [{ ...plan.floor, trapChance: 0 }], stopAt })
  if (!result.ok) return { error: result.error }
  const boss = result.report.floors?.[0]?.find((unit) => unit.side === 'enemy' && unit.refId === plan.bossId)
  let hp = boss?.hp ?? 0
  for (const entry of result.report.log) {
    if (!boss) break
    if (entry.key === 'log.attack' && entry.params.targetId === boss.id) hp -= Number(entry.params.amount ?? 0)
    if ((entry.key === 'log.dot' || entry.key === 'log.burn') && entry.params.actorId === boss.id) hp -= Number(entry.params.amount ?? 0)
    if ((entry.key === 'log.regen' && entry.params.actorId === boss.id) || (entry.key === 'log.heal' && entry.params.targetId === boss.id)) hp += Number(entry.params.amount ?? 0)
  }
  const max = boss?.maxHp ?? 1
  const dealt = Math.max(0, Math.min(1, 1 - Math.max(0, Math.min(max, hp)) / max))
  return { passed: result.report.victory, dealt, bossId: plan.bossId }
}
