import { ladderTier, familyRules, mayorRules } from './data'
import { bury, type FamilyEvents } from './family'
import { affordable, pay, type Cost, type GameState } from './game'
import { mayorOf } from './mayor'

// The mayor's staff (Docs/mayor.md, 2026-12-27): a quest of the village's in
// three steps. Whoever holds it as mayor does not age; an old mayor who lays
// it down passes away a few real days later, unless they take it up again.

export type Resting = { id: string; at: number }
export type Staff = {
  // 1 the village's trust, 2 the branch, 3 the carving, 4 made.
  step: 1 | 2 | 3 | 4
  wins: number
  // The dungeon the branch is looked for in, or any of a higher tier.
  dungeonId?: string
  resting?: Resting[]
}

const rules = mayorRules.staff
export const staffCost = rules.cost as Cost
export const staffMade = (state: Pick<GameState, 'staff'>) => state.staff?.step === 4

// Moves on once the mayors have done enough; begins with the first mayor.
export function trustStaff(state: GameState): GameState {
  if (!mayorOf(state) && !state.staff) return state
  const staff: Staff = state.staff ?? { step: 1, wins: 0 }
  if (staff.step !== 1 || (state.mayor?.nonce ?? 0) < rules.jobs) return staff === state.staff ? state : { ...state, staff }
  // The hardest place the village has beaten, so it is a real trip and never out of reach.
  const best = state.cleared.filter((id) => ladderTier(id) > 0).sort((a, b) => ladderTier(b) - ladderTier(a) || a.localeCompare(b))[0]
  return { ...state, staff: { ...staff, step: 2, dungeonId: best ?? rules.firstDungeon } }
}

export function staffWin(state: GameState, dungeonId: string, victory: boolean): GameState {
  const staff = state.staff
  if (!victory || staff?.step !== 2 || ladderTier(dungeonId) < ladderTier(staff.dungeonId ?? rules.firstDungeon)) return state
  const wins = staff.wins + 1
  return { ...state, staff: { ...staff, wins, step: wins >= rules.wins ? 3 : 2 } }
}

export function carveStaff(state: GameState): GameState {
  if (state.staff?.step !== 3) return { ...state, notice: 'locked' }
  if (!affordable(state, staffCost)) return { ...state, notice: 'resources' }
  return { ...pay(state, staffCost), staff: { ...state.staff, step: 4 } }
}

// The mayor with the staff, and those who laid it down, do not age.
export function ageless(state: Pick<GameState, 'staff' | 'mayor' | 'retirees'>): Set<string> {
  const ids = new Set((state.staff?.resting ?? []).map(({ id }) => id))
  const holder = staffMade(state) ? mayorOf(state) : undefined
  if (holder) ids.add(holder.id)
  return ids
}

// Whether this mayor would pass away for giving up the seat.
export function restsAfter(state: GameState): boolean {
  const holder = staffMade(state) ? mayorOf(state) : undefined
  return holder != null && holder.age >= familyRules.oldAgeFrom
}

export const restMs = rules.restMs

// `before` is the town with the old mayor, `after` with the new one seated.
export function handStaff(before: GameState, after: GameState, now: number): GameState {
  const old = mayorOf(before)
  const next = mayorOf(after)
  if (!after.staff || old?.id === next?.id) return trustStaff(after)
  const resting = (after.staff.resting ?? []).filter(({ id }) => id !== next?.id)
  if (old && restsAfter(before)) resting.push({ id: old.id, at: now + restMs })
  return trustStaff({ ...after, staff: { ...after.staff, resting: resting.length ? resting : undefined } })
}

// Those whose days are up pass away; the news keeps who they were, for the
// farewell in the village.
export function restMayors(state: GameState, until: number, events: FamilyEvents): GameState {
  const due = (state.staff?.resting ?? []).filter(({ at }) => at <= until)
  if (!state.staff || !due.length) return state
  const left = state.staff.resting!.filter(({ at }) => at > until)
  let next: GameState = { ...state, staff: { ...state.staff, resting: left.length ? left : undefined } }
  for (const { id, at } of due) {
    const hero = next.retirees.find((retiree) => retiree.hero.id === id)?.hero
    if (!hero) continue
    next = bury(next, new Set([id]), events, at)
    next = { ...next, passings: next.passings?.map((entry) => (entry.id === id ? { ...entry, rest: hero } : entry)) }
  }
  return next
}

export function readStaff(value: unknown): Staff | undefined {
  if (value == null || typeof value !== 'object') return undefined
  const raw = value as Partial<Staff>
  if (raw.step !== 1 && raw.step !== 2 && raw.step !== 3 && raw.step !== 4) return undefined
  const resting = Array.isArray(raw.resting) ? raw.resting.filter((entry) => entry != null && typeof entry.id === 'string' && Number.isFinite(entry.at)) : []
  return {
    step: raw.step,
    wins: typeof raw.wins === 'number' && raw.wins > 0 ? Math.floor(raw.wins) : 0,
    ...(raw.step > 1 ? { dungeonId: typeof raw.dungeonId === 'string' && ladderTier(raw.dungeonId) > 0 ? raw.dungeonId : rules.firstDungeon } : {}),
    ...(resting.length ? { resting } : {}),
  }
}
