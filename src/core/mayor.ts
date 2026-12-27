import { combatRules, familyRules, mayorRules, progression } from './data'
import { drillGold, startDrill, trainable } from './drill'
import { acceptProposal, canCourt, wageCount } from './family'
import type { GameState } from './game'
import { hireCost } from './growth'
import { guildLevel } from './guild'
import { homeOf, houseByName, housing } from './houses'
import { createRng } from './rng'
import { trustStaff } from './staff'
import type { ClassId, Hero } from './types'

// The mayor (Docs/mayor.md, 2026-12-27): a retiree who looks after the village
// while the player is away. They say yes to proposals, hire and train, one
// thing an hour, within a daily budget; worse than the player would, but the
// village does not empty out.

export const MAYOR_DUTIES = ['wed', 'hire', 'drill'] as const
export type MayorDuty = (typeof MAYOR_DUTIES)[number]
export type MayorReport = { hired: string[]; wed: [string, string][]; trained: string[]; spent: number }
export type Mayor = {
  id: string | null
  // Gold the mayor may spend a day.
  budget: number
  off: MayorDuty[]
  // What they did on the day `day`.
  day: string
  jobs: number
  hires: number
  spent: number
  nonce: number
  // Since the player last read it.
  report?: MayorReport
}

export type MayorRank = { rank: number; jobs: number; events: number; misjudge: number }

export function freshMayor(): Mayor {
  return { id: null, budget: mayorRules.budget, off: [], day: '', jobs: 0, hires: 0, spent: 0, nonce: 0 }
}

type Seat = Pick<GameState, 'mayor' | 'retirees'>

export function mayorOf(state: Seat): Hero | undefined {
  const id = state.mayor?.id
  return id ? state.retirees.find((retiree) => retiree.hero.id === id)?.hero : undefined
}

export function mayorAbility(hero: Hero): number {
  return mayorRules.stats.reduce((sum, key) => sum + (hero.stats[key as keyof Hero['stats']] ?? 0), 0) / mayorRules.stats.length
}

export function mayorRank(hero: Hero): MayorRank {
  const { from, to, ranks } = mayorRules
  const share = Math.max(0, Math.min(1, (mayorAbility(hero) - from) / (to - from)))
  const index = Math.min(ranks.length - 1, Math.floor(share * ranks.length))
  return { rank: index + 1, ...ranks[index]! }
}

// Retirees for the seat, the most able first.
export function mayorCandidates(state: Pick<GameState, 'retirees'>): Hero[] {
  return state.retirees.map(({ hero }) => hero).sort((a, b) => mayorAbility(b) - mayorAbility(a))
}

export function setMayor(state: GameState, heroId: string | null): GameState {
  if (heroId && !state.retirees.some(({ hero }) => hero.id === heroId)) return { ...state, notice: 'missing' }
  return { ...state, notice: null, mayor: { ...(state.mayor ?? freshMayor()), id: heroId } }
}

export function planMayor(state: GameState, plan: { budget?: number; duty?: MayorDuty; on?: boolean }): GameState {
  const mayor = state.mayor ?? freshMayor()
  const budget = plan.budget != null && mayorRules.budgets.includes(plan.budget) ? plan.budget : mayor.budget
  const off = plan.duty ? [...mayor.off.filter((duty) => duty !== plan.duty), ...(plan.on ? [] : [plan.duty])] : mayor.off
  return { ...state, notice: null, mayor: { ...mayor, budget, off } }
}

export function heardMayor(state: GameState): GameState {
  return state.mayor?.report ? { ...state, mayor: { ...state.mayor, report: undefined } } : state
}

// How many heroes of serving age the mayor keeps the village at.
export function mayorTarget(state: GameState): number {
  const guild = guildLevel(state.buildings.guild)
  return combatRules.maxParty * Math.max(1, guild.expeditions, guild.autoParties) + mayorRules.hire.spare
}

export type MayorTools = {
  hire: (state: GameState, id: string, at: number) => GameState
  busy: (state: GameState) => Set<string>
  reserved: (state: GameState) => Set<string>
  needed: (state: GameState) => ClassId[]
}

// One hour of the mayor's day: at most one thing done. `day` names the season
// (one real day) the hour belongs to.
export function mayorHour(state: GameState, at: number, day: string, tools: MayorTools): GameState {
  const hero = mayorOf(state)
  if (!hero || !state.mayor) return state
  let next = state
  if (state.mayor.day !== day) {
    // With a mayor, life goes on out of sight day after day, not once an absence.
    next = { ...state, familyAway: 0, mayor: { ...state.mayor, day, jobs: 0, hires: 0, spent: 0 } }
  }
  const mayor = next.mayor!
  const rank = mayorRank(hero)
  if (mayor.jobs >= rank.jobs) return next
  // Next season's wages are never spent.
  const purse = Math.min(mayor.budget - mayor.spent, next.gold - progression.wage * wageCount(next))
  const doing = (duty: MayorDuty) => !mayor.off.includes(duty)
  const done = (doing('wed') && wed(next, at))
    || (doing('hire') && mayor.hires < mayorRules.hire.perDay && hire(next, at, purse, rank, tools))
    || (doing('drill') && drill(next, at, purse, tools))
    || null
  if (!done) return next
  const spent = Math.max(0, next.gold - done.state.gold)
  const report = mayor.report ?? { hired: [], wed: [], trained: [], spent: 0 }
  const keep = <T,>(list: T[]) => list.slice(-mayorRules.reportKeep)
  return trustStaff({
    ...done.state,
    notice: state.notice,
    mayor: {
      ...mayor,
      jobs: mayor.jobs + 1,
      hires: mayor.hires + (done.hired ? 1 : 0),
      spent: mayor.spent + spent,
      nonce: mayor.nonce + 1,
      report: {
        hired: keep([...report.hired, ...(done.hired ? [done.hired] : [])]),
        wed: keep([...report.wed, ...(done.wed ? [done.wed] : [])]),
        trained: keep([...report.trained.filter((name) => name !== done.trained), ...(done.trained ? [done.trained] : [])]),
        spent: report.spent + spent,
      },
    },
  })
}

type Done = { state: GameState; hired?: string; wed?: [string, string]; trained?: string }

// Whom a founded house marries is the player's to decide.
export function mayorMayWed(state: GameState, a: Hero, b: Hero): boolean {
  return [a, b].every((hero) => !homeOf(state, hero) && !houseByName(state, hero.family))
}

function wed(state: GameState, at: number): Done | null {
  for (const proposal of state.proposals) {
    const a = state.roster.find((hero) => hero.id === proposal.a)
    const b = state.roster.find((hero) => hero.id === proposal.b)
    if (!a || !b || a.condition === 'dead' || b.condition === 'dead' || !canCourt(a, b, at) || !mayorMayWed(state, a, b)) continue
    const next = acceptProposal(state, a.id, b.id, at)
    if (next.notice == null) return { state: next, wed: [a.name, b.name] }
  }
  return null
}

function hire(state: GameState, at: number, purse: number, rank: MayorRank, tools: MayorTools): Done | null {
  const rules = mayorRules.hire
  const serving = state.roster.filter((hero) => hero.age >= familyRules.adultAge && hero.age < rules.serveUntil && hero.condition !== 'dead').length
  const beds = housing(state).common
  if (serving >= mayorTarget(state) || beds.total - beds.used <= rules.bedsLeft) return null
  const needed = new Set(tools.needed(state))
  const rng = createRng(state.seed + 7_300_001 + state.mayor!.nonce * 131)
  const pick = state.visitors
    // Each is judged once, in order, so the rolls do not depend on the purse.
    .map((hero) => ({
      hero,
      score: hero.potential + (rng.next() * 2 - 1) * rank.misjudge
        + (needed.has(hero.classId) ? rules.neededBonus : 0)
        - Math.max(0, hero.age - rules.primeAge) * rules.agePenalty,
    }))
    .filter(({ hero }) => hero.age <= rules.maxAge && hireCost(hero) <= purse)
    .sort((a, b) => b.score - a.score)[0]
  if (!pick) return null
  const next = tools.hire(state, pick.hero.id, at)
  return next.notice == null ? { state: next, hired: pick.hero.name } : null
}

function drill(state: GameState, at: number, purse: number, tools: MayorTools): Done | null {
  // Auto training already fills the ground.
  if (state.automation.drill || state.drills.length >= state.buildings.training) return null
  const away = tools.busy(state)
  const pick = trainable(state, away, tools.reserved(state)).find((hero) => drillGold(hero) <= purse)
  if (!pick) return null
  const next = startDrill(state, pick.id, at, away)
  return next.notice == null ? { state: next, trained: pick.name } : null
}

export function readMayor(value: unknown): Mayor | undefined {
  if (value == null || typeof value !== 'object') return undefined
  const raw = value as Partial<Mayor>
  const count = (entry: unknown) => (typeof entry === 'number' && Number.isFinite(entry) && entry > 0 ? Math.floor(entry) : 0)
  const names = (entry: unknown) => (Array.isArray(entry) ? entry.filter((name): name is string => typeof name === 'string') : [])
  const report = raw.report
  return {
    id: typeof raw.id === 'string' ? raw.id : null,
    budget: mayorRules.budgets.includes(raw.budget as number) ? raw.budget! : mayorRules.budget,
    off: MAYOR_DUTIES.filter((duty) => Array.isArray(raw.off) && raw.off.includes(duty)),
    day: typeof raw.day === 'string' ? raw.day : '',
    jobs: count(raw.jobs),
    hires: count(raw.hires),
    spent: count(raw.spent),
    nonce: count(raw.nonce),
    ...(report && typeof report === 'object' ? {
      report: {
        hired: names(report.hired),
        wed: Array.isArray(report.wed) ? report.wed.filter((pair) => Array.isArray(pair) && names(pair).length === 2) : [],
        trained: names(report.trained),
        spent: count(report.spent),
      },
    } : {}),
  }
}
