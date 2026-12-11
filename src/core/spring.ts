// The hot spring (Docs/spring.md, 2026-12-08): heroes in the village shed
// fatigue faster, and a few times a day one hero may soak it away at once for
// herbs and gold.
import { retirementRules, springRules } from './data'
import { isChild } from './hero'
import type { GameState } from './game'
import { localDateKey } from './game'

export type Soaks = { day: string; used: number }
// A hero in the water: busy until finishAt, when the soak takes `amount`
// fatigue away (2026-12-08: soaks became a stay, not a click).
export type Bath = { heroId: string; finishAt: number; amount: number }

const at = <T>(table: readonly T[], level: number): T => table[Math.max(0, Math.min(table.length, level) - 1)]!

function kept(state: GameState): boolean {
  return (state.retirees ?? []).some((retiree) => retiree.building === 'spring')
}

// Extra share of rest for heroes in the village; 0 without a spring.
export function springRest(state: Pick<GameState, 'buildings'>): number {
  return state.buildings.spring > 0 ? at(springRules.restBonus, state.buildings.spring) : 0
}

export function soaksPerDay(state: Pick<GameState, 'buildings'>): number {
  return state.buildings.spring > 0 ? at(springRules.soaksPerDay, state.buildings.spring) : 0
}

export function soaksLeft(state: GameState, now: number): number {
  const used = state.soaks?.day === localDateKey(now) ? state.soaks.used : 0
  return Math.max(0, soaksPerDay(state) - used)
}

// Fatigue one soak takes away; a retired keeper makes it stronger.
export function soakAmount(state: GameState): number {
  if (state.buildings.spring < 1) return 0
  return Math.round(at(springRules.soakAmount, state.buildings.spring) * (1 + (kept(state) ? retirementRules.bonus.spring : 0)))
}

export function soakCost(): { gold: number; herb: number } {
  return springRules.soakCost
}

// How many heroes fit in the water at once (2026-12-10): the pool's seats.
export function springCapacity(): number {
  return springRules.capacity
}

export function springFull(state: GameState): boolean {
  return (state.baths ?? []).length >= springCapacity()
}

// How long one soak keeps a hero in the water.
export function soakTime(state: Pick<GameState, 'buildings'>): number {
  return state.buildings.spring > 0 ? at(springRules.soakMinutes, state.buildings.spring) * 60_000 : 0
}

// Heroes who can soak now: grown, alive, tired at all and not busy elsewhere
// (away, scouting, training or already in the water).
export function canSoak(state: GameState, heroId: string, busy: ReadonlySet<string> = new Set()): boolean {
  const hero = state.roster.find((entry) => entry.id === heroId)
  if (!hero || isChild(hero) || hero.condition === 'dead' || hero.fatigue <= 0) return false
  if (busy.has(heroId) || (state.baths ?? []).some((bath) => bath.heroId === heroId)) return false
  if (state.expeditions.some((trip) => trip.heroIds.includes(heroId))) return false
  return state.scout?.heroId !== heroId
}

export function soak(state: GameState, heroId: string, now: number, busy: ReadonlySet<string> = new Set()): GameState {
  if (state.buildings.spring < 1) return { ...state, notice: 'noSpring' }
  if (!canSoak(state, heroId, busy)) return { ...state, notice: 'missing' }
  if (soaksLeft(state, now) < 1) return { ...state, notice: 'noSoaks' }
  if (springFull(state)) return { ...state, notice: 'springFull' }
  const cost = soakCost()
  if (state.gold < cost.gold || state.materials.herb < cost.herb) return { ...state, notice: 'resources' }
  const day = localDateKey(now)
  const used = state.soaks?.day === day ? state.soaks.used : 0
  const amount = soakAmount(state)
  return {
    ...state,
    notice: null,
    gold: state.gold - cost.gold,
    materials: { ...state.materials, herb: state.materials.herb - cost.herb },
    soaks: { day, used: used + 1 },
    baths: [...(state.baths ?? []), { heroId, finishAt: now + soakTime(state), amount }],
  }
}

export function rushCost(): { gold: number; herb: number } {
  return springRules.rushCost
}

// A rush bath (2026-12-11): very dear in gold and herbs, but all of a free
// hero's fatigue goes at once, with no seat taken and no soak of the day used.
export function rushSoak(state: GameState, heroId: string, busy: ReadonlySet<string> = new Set()): GameState {
  if (state.buildings.spring < 1) return { ...state, notice: 'noSpring' }
  if (!canSoak(state, heroId, busy)) return { ...state, notice: 'missing' }
  const cost = rushCost()
  if (state.gold < cost.gold || state.materials.herb < cost.herb) return { ...state, notice: 'resources' }
  return {
    ...state,
    notice: null,
    gold: state.gold - cost.gold,
    materials: { ...state.materials, herb: state.materials.herb - cost.herb },
    roster: state.roster.map((hero) =>
      hero.id !== heroId ? hero : hero.condition === 'fatigued' ? { ...hero, fatigue: 0, condition: 'healthy', recoverAt: undefined } : { ...hero, fatigue: 0 }),
  }
}

// Soaks over by `until` take their fatigue away; a hero who left town in the
// meantime just leaves the water.
export function finishBaths(state: GameState, until: number): GameState {
  const baths = state.baths ?? []
  const done = baths.filter((bath) => bath.finishAt <= until)
  if (!done.length) return state
  return {
    ...state,
    baths: baths.filter((bath) => bath.finishAt > until),
    roster: state.roster.map((hero) => {
      const bath = done.find((entry) => entry.heroId === hero.id)
      if (!bath) return hero
      const fatigue = Math.max(0, hero.fatigue - bath.amount)
      // A hero kept 'fatigued' after a wound is well again once rested out.
      return hero.condition === 'fatigued' && fatigue === 0 ? { ...hero, fatigue, condition: 'healthy', recoverAt: undefined } : { ...hero, fatigue }
    }),
  }
}

export function readBaths(raw: unknown): Bath[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return []
    const record = entry as Record<string, unknown>
    return typeof record.heroId === 'string' && typeof record.finishAt === 'number' && typeof record.amount === 'number' && record.amount >= 0
      ? [{ heroId: record.heroId, finishAt: record.finishAt, amount: record.amount }] : []
  })
}

export function readSoaks(raw: unknown): Soaks | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  return typeof record.day === 'string' && typeof record.used === 'number' && record.used >= 0 ? { day: record.day, used: Math.floor(record.used) } : null
}
