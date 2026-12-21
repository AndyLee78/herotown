import unlockFile from '../data/unlocks.json'
import { dungeons, retirementRules, schoolRules, specialDungeons, villageRules } from './data'
import { specialReached, townLevelOf, type BuildingId, type GameState } from './game'
import { districtOpen } from './houses'
import { isLegend } from './family'
import { livingLegends } from './legends'
import { enhanceNeeds } from './smithFit'
import { isChild } from './hero'
import { defaultLayout, landCount } from './layout'

// Content opens one step at a time (Docs/unlock.md, 2026-12-05).
// A step opens when the steps it follows are tried, its needs are met and
// nothing opened before it still waits to be tried. A step tried before it
// opens (a marriage that came by itself) opens already tried.

type Needs = {
  town?: number
  building?: BuildingId
  cleared?: string
  heroLevel?: number
  hurt?: boolean
  pupil?: boolean
  couple?: boolean
  married?: boolean
  district?: boolean
  special?: 'weekday' | 'endless' | 'raid'
  // A hero of the village has become a legend, living, retired or fallen (2026-12-11).
  legend?: boolean
  elder?: boolean
  // A party hero wears a piece worth enhancing, with the smithy standing (2026-12-21).
  enhanceable?: boolean
}
type Check = 'roster3' | 'returned' | 'twoParties' | 'contract' | 'married' | 'house' | 'trialRun' | 'abyssRun' | 'raidRun' | 'treating' | 'legendHall' | 'enhanced'
type Try = { actions?: string[]; check?: Check; view?: boolean }
export type UnlockStep = { id: string; act: number; after?: string[]; needs: Needs; try: Try; screen?: string; gold: number }
export type UnlockMark = { openedAt?: number; triedAt?: number }
export type Unlocks = Record<string, UnlockMark>

const file = unlockFile as { patienceMin: number; spacingMin: number; steps: UnlockStep[] }
export const unlockSteps: UnlockStep[] = file.steps
export const unlockPatienceMs = file.patienceMin * 60_000
// Past the first act, two steps open at least this far apart (U6).
export const unlockSpacingMs = file.spacingMin * 60_000
export type UnlockId = string

const CHECKS: Check[] = ['roster3', 'returned', 'twoParties', 'contract', 'married', 'house', 'trialRun', 'abyssRun', 'raidRun', 'treating', 'legendHall', 'enhanced']
const NEED_KEYS = ['town', 'building', 'cleared', 'heroLevel', 'hurt', 'pupil', 'couple', 'married', 'district', 'special', 'legend', 'elder', 'enhanceable']
{
  const seen = new Set<string>()
  for (const step of unlockSteps) {
    if (seen.has(step.id)) throw new Error(`Unlock ${step.id} is listed twice`)
    for (const before of step.after ?? []) {
      if (!seen.has(before)) throw new Error(`Unlock ${step.id} follows ${before}, which must come earlier`)
    }
    for (const key of Object.keys(step.needs)) {
      if (!NEED_KEYS.includes(key)) throw new Error(`Unlock ${step.id} has unknown need ${key}`)
    }
    if (step.needs.building && !villageRules.buildings.some((building) => building.id === step.needs.building)) {
      throw new Error(`Unlock ${step.id} needs unknown building ${step.needs.building}`)
    }
    if (step.needs.cleared && !dungeons.some((dungeon) => dungeon.id === step.needs.cleared)) {
      throw new Error(`Unlock ${step.id} needs unknown dungeon ${step.needs.cleared}`)
    }
    if (step.try.check && !CHECKS.includes(step.try.check)) throw new Error(`Unlock ${step.id} has unknown check ${step.try.check}`)
    if (!step.try.actions?.length && !step.try.check && !step.try.view) throw new Error(`Unlock ${step.id} has no way to try it`)
    if (!Number.isInteger(step.gold) || step.gold < 0) throw new Error(`Unlock ${step.id} needs a whole gold reward`)
    seen.add(step.id)
  }
}

export const unlockStep = (id: UnlockId): UnlockStep | undefined => unlockSteps.find((step) => step.id === id)
export const isOpen = (state: Pick<GameState, 'unlocks'>, id: UnlockId): boolean => state.unlocks?.[id]?.openedAt != null
export const isTried = (state: Pick<GameState, 'unlocks'>, id: UnlockId): boolean => state.unlocks?.[id]?.triedAt != null

// Opened but not tried yet, in chain order: what the new-content card shows.
export function waitingUnlocks(state: GameState): UnlockStep[] {
  return unlockSteps.filter((step) => isOpen(state, step.id) && !isTried(state, step.id))
}

// The step the new-content card shows (U4). The first act is the guide's to teach.
// Steps the player put off this visit are passed over.
export function cardUnlock(state: GameState, later: readonly string[] = []): UnlockStep | undefined {
  return waitingUnlocks(state).find((step) => step.act > 1 && !later.includes(step.id))
}

// The next step that will open, for the faint "coming soon" line.
export function nextUnlock(state: GameState): UnlockStep | undefined {
  return unlockSteps.find((step) => !isOpen(state, step.id))
}

const adults = (state: GameState) => state.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead')

function special(state: GameState, kind: Needs['special']): boolean {
  return kind != null && specialReached(state, kind)
}

// Buildings whose first construction waits for their step (U2).
const BUILDING_STEP: Partial<Record<BuildingId, UnlockId>> = {
  guild: 'guild', smith: 'smith', training: 'training', market: 'market', alchemy: 'alchemy',
  tavern: 'tavern', magic: 'magic', school: 'school', legends: 'legends', spring: 'spring', retreat: 'retreat',
}
// A building already standing stays usable and may be raised further.
export function buildingStepOpen(state: GameState, id: BuildingId): boolean {
  const step = BUILDING_STEP[id]
  return step == null || state.buildings[id] > 0 || isOpen(state, step)
}

// What holds a building's step back, for its locked card (2026-12-18): the
// card said only "a little more of the story", so players did not know what
// to do. Followed back through the steps before it to the first thing missing.
export type NeedKey = keyof Needs
export type StepBlock =
  // A step opened earlier waits to be tried first.
  | { kind: 'try'; step: UnlockId }
  // Something the village does not have yet.
  | { kind: 'need'; need: NeedKey; step: UnlockId; value?: number | string; child?: { name: string; age: number } }
  // Everything is there; new things open a few minutes apart.
  | { kind: 'soon'; step: UnlockId }

export function buildingBlock(state: GameState, id: BuildingId, now: number): StepBlock | null {
  const step = BUILDING_STEP[id]
  return step == null || buildingStepOpen(state, id) ? null : stepBlock(state, step, now, new Set())
}

function stepBlock(state: GameState, id: UnlockId, now: number, seen: Set<UnlockId>): StepBlock {
  seen.add(id)
  const unlocks = state.unlocks ?? {}
  const step = unlockStep(id)!
  for (const before of step.after ?? []) {
    const entry = unlocks[before]
    if (entry?.triedAt != null || (entry?.openedAt != null && now - entry.openedAt >= unlockPatienceMs)) continue
    if (entry?.openedAt != null) return { kind: 'try', step: before }
    if (!seen.has(before)) return stepBlock(state, before, now, seen)
  }
  const missing = (Object.keys(step.needs) as NeedKey[]).find((key) => !needsMet(state, { [key]: step.needs[key] } as Needs))
  if (missing) {
    const value = step.needs[missing]
    const block: StepBlock = { kind: 'need', need: missing, step: id, ...(typeof value === 'number' || typeof value === 'string' ? { value } : {}) }
    if (missing === 'building') {
      return { ...block, value: villageRules.buildings.find((building) => building.id === value)?.unlockLevel ?? 1 }
    }
    if (missing === 'elder') return { ...block, value: retirementRules.minAge }
    if (missing === 'pupil') {
      // The oldest child, so the player sees how far off school is.
      const oldest = state.roster.filter((hero) => isChild(hero) && hero.condition !== 'dead').sort((x, y) => y.age - x.age)[0]
      return { ...block, value: schoolRules.minAge, ...(oldest ? { child: { name: oldest.name, age: oldest.age } } : {}) }
    }
    return block
  }
  const waiting = unlockSteps.find((entry) => {
    const mark = unlocks[entry.id]
    return mark?.openedAt != null && mark.triedAt == null && now - mark.openedAt < unlockPatienceMs
  })
  return waiting ? { kind: 'try', step: waiting.id } : { kind: 'soon', step: id }
}

// The one locked building shown faintly as "coming soon": the earliest in the chain.
export function nextBuilding(state: GameState): BuildingId | null {
  const step = unlockSteps.find((entry) => !isOpen(state, entry.id) && Object.values(BUILDING_STEP).includes(entry.id))
  const id = step ? (Object.keys(BUILDING_STEP) as BuildingId[]).find((key) => BUILDING_STEP[key] === step.id) : undefined
  return id && state.buildings[id] === 0 ? id : null
}

// Materials show in the top bar once the step that brings them opens (U3).
const MATERIAL_STEP: Record<string, UnlockId> = { wood: 'build', stone: 'build', iron: 'smith', bone: 'market', herb: 'alchemy', crystal: 'magic' }
export function materialShown(state: Pick<GameState, 'unlocks'>, kind: string): boolean {
  const step = MATERIAL_STEP[kind]
  return step == null || isOpen(state, step)
}

const SPECIAL_STEP: Record<string, UnlockId> = { weekday: 'trials', event: 'trials', endless: 'abyss', raid: 'raid' }
export function specialStepOpen(state: Pick<GameState, 'unlocks'>, kind: string): boolean {
  const step = SPECIAL_STEP[kind]
  return step == null || isOpen(state, step)
}

export function needsMet(state: GameState, needs: Needs): boolean {
  if (needs.town != null && townLevelOf(state).level < needs.town) return false
  if (needs.building) {
    const unlockLevel = villageRules.buildings.find((building) => building.id === needs.building)?.unlockLevel ?? 1
    if (townLevelOf(state).level < unlockLevel) return false
  }
  if (needs.cleared && !state.cleared.includes(needs.cleared)) return false
  if (needs.heroLevel != null && !state.roster.some((hero) => hero.level >= needs.heroLevel!)) return false
  if (needs.hurt && !state.roster.some((hero) => hero.condition === 'injured' || hero.condition === 'critical')) return false
  if (needs.pupil && !state.roster.some((hero) => isChild(hero) && hero.age >= schoolRules.minAge)) return false
  if (needs.couple) {
    const single = adults(state).filter((hero) => !hero.spouseId)
    if (!single.some((hero) => single.some((other) => other.gender !== hero.gender))) return false
  }
  if (needs.married && !state.roster.some((hero) => hero.spouseId)) return false
  if (needs.district && !districtOpen(state)) return false
  if (needs.special && !special(state, needs.special)) return false
  if (needs.legend && !hasLegend(state)) return false
  // Someone old enough to retire (Docs/retreat.md).
  if (needs.elder && !state.roster.some((hero) => hero.age >= retirementRules.minAge && hero.condition !== 'dead')) return false
  if (needs.enhanceable && (state.buildings.smith < 1 || enhanceNeeds(state, true).length === 0)) return false
  return true
}

// The hall of fame waits for someone to honour (2026-12-11: legends became rare).
function hasLegend(state: GameState): boolean {
  return state.roster.some((hero) => hero.condition !== 'dead' && !isChild(hero) && isLegend(hero))
    || (state.retirees ?? []).some((retiree) => isLegend(retiree.hero))
    || state.graveyard.some((grave) => grave.legend)
}

// Gates that only depend on how far the town has come, not on luck:
// what an older save already had open before this chain existed.
function reachedBefore(state: GameState, needs: Needs): boolean {
  const { town, building, cleared, district, special: kind } = needs
  return needsMet(state, { town, building, cleared, district, special: kind })
}

function checkMet(before: GameState, after: GameState, check: Check): boolean {
  switch (check) {
    case 'roster3':
      return after.roster.length >= 3
    case 'returned':
      return after.history.length > 0
    case 'twoParties':
      return after.expeditions.length >= 2
    case 'contract':
      return (after.guild?.record ?? 0) > 0
    case 'married':
      return after.roster.some((hero) => hero.spouseId)
    case 'house':
      return (after.houses ?? []).length > 0
    case 'abyssRun':
      return after.abyss.best > 0
    case 'trialRun':
      return (after.trials?.used ?? 0) > 0 || (after.event?.used ?? 0) > 0 || newRun(before, after, ['weekday', 'event'])
    case 'raidRun':
      return after.raidKills > 0 || after.invasion?.last != null || newRun(before, after, ['raid'])
    // A name in the hall, retired or fallen (2026-12-21): heirlooms took too
    // long to come by for a first goal.
    case 'legendHall':
      return after.buildings.legends > 0 && (livingLegends(after).length > 0 || after.graveyard.some((grave) => grave.legend))
    // Someone who already enhanced something needs no introduction.
    case 'enhanced':
      return after.stash.some((item) => item.enhance > 0) || after.roster.some((hero) => hero.gear.some((item) => item.enhance > 0))
    // The temple at work, however it started: with care on in automation it
    // treats the wounded unasked, so no "treat" ever comes (2026-12-10).
    case 'treating':
      return after.roster.some((hero) => hero.treatAt != null || hero.resurrectAt != null)
  }
}

function newRun(before: GameState, after: GameState, kinds: string[]): boolean {
  if (after.history === before.history) return false
  const id = after.history[0]?.dungeonId
  const kind = specialDungeons.find((dungeon) => dungeon.id === id)?.special
  return kind != null && kinds.includes(kind)
}

function mark(unlocks: Unlocks, id: UnlockId, field: keyof UnlockMark, at: number): Unlocks {
  return { ...unlocks, [id]: { ...unlocks[id], [field]: at } }
}

// The step that may open now, if any. Only one opens at a time.
export function openable(state: GameState, now: number): UnlockStep | undefined {
  const unlocks = state.unlocks ?? {}
  const waiting = unlockSteps.some((step) => {
    const entry = unlocks[step.id]
    return entry?.openedAt != null && entry.triedAt == null && now - entry.openedAt < unlockPatienceMs
  })
  if (waiting) return undefined
  // A step left untried past the patience time no longer holds back the
  // steps after it: nobody is stuck because they skipped one (U6).
  const passed = (id: UnlockId) => {
    const entry = unlocks[id]
    return entry?.triedAt != null || (entry?.openedAt != null && now - entry.openedAt >= unlockPatienceMs)
  }
  const lastOpened = Math.max(-Infinity, ...unlockSteps.filter((step) => step.act > 1).map((step) => unlocks[step.id]?.openedAt ?? -Infinity))
  const step = unlockSteps.find((entry) => unlocks[entry.id]?.openedAt == null && (entry.after ?? []).every(passed) && needsMet(state, entry.needs))
  return step && step.act > 1 && now - lastOpened < unlockSpacingMs ? undefined : step
}

// Called after every action: records tries, then opens the next step.
export function noteUnlocks(before: GameState, after: GameState, actionType: string, viewId?: UnlockId): GameState {
  const now = after.lastTickAt
  let unlocks = after.unlocks ?? {}
  let gold = 0
  for (const step of unlockSteps) {
    if (unlocks[step.id]?.triedAt != null) continue
    const viewed = step.try.view && viewId === step.id
    const acted = after !== before && after.notice == null && step.try.actions?.includes(actionType)
    if (viewed || acted || (step.try.check && checkMet(before, after, step.try.check))) {
      // A first try of an opened step pays a little; one done before it opened does not (U4).
      if (unlocks[step.id]?.openedAt != null) gold += step.gold
      unlocks = mark(unlocks, step.id, 'triedAt', now)
    }
  }
  const next = unlocks === after.unlocks ? after : { ...after, unlocks, gold: after.gold + gold }
  const step = openable(next, now)
  return step ? { ...next, unlocks: mark(next.unlocks ?? {}, step.id, 'openedAt', now) } : next
}

// Saves from before the chain (save 39): what the town had reached is open
// and counts as tried, so nobody loses a building they were using.
export function legacyUnlocks(state: GameState): GameState {
  const now = state.lastTickAt
  let unlocks: Unlocks = { ...(state.unlocks ?? {}) }
  for (const step of unlockSteps) {
    if (reachedBefore(state, step.needs)) {
      unlocks = mark(mark(unlocks, step.id, 'openedAt', unlocks[step.id]?.openedAt ?? now), step.id, 'triedAt', unlocks[step.id]?.triedAt ?? now)
    }
  }
  return { ...state, unlocks }
}

// A town already laid out by hand (placement came before its steps, L7)
// keeps what it was using: moved buildings, own roads or lodges open
// 'arrange', decor opens 'decor', cleared land opens 'land'.
export function layoutUnlocks(state: GameState): GameState {
  const layout = state.layout
  const start = defaultLayout()
  const key = (cells: [number, number][]) => cells.map(([x, z]) => `${x},${z}`).sort().join(';')
  const arranged = JSON.stringify(layout.buildings) !== JSON.stringify(start.buildings) || key(layout.roads) !== key(start.roads) || layout.lodges.length > 0
  const used: [UnlockId, boolean][] = [
    ['arrange', arranged || layout.decor.length > 0 || landCount(layout.land) > 0],
    ['decor', layout.decor.length > 0],
    ['land', landCount(layout.land) > 0],
  ]
  const now = state.lastTickAt
  let unlocks: Unlocks = state.unlocks ?? {}
  for (const [id, yes] of used) {
    if (!yes || unlocks[id]?.triedAt != null) continue
    unlocks = mark(mark(unlocks, id, 'openedAt', unlocks[id]?.openedAt ?? now), id, 'triedAt', now)
  }
  return unlocks === state.unlocks ? state : { ...state, unlocks }
}

// For tests and the settings "open everything" switch.
export function openAll(state: GameState): GameState {
  const now = state.lastTickAt
  return { ...state, unlocks: Object.fromEntries(unlockSteps.map((step) => [step.id, { openedAt: now, triedAt: now }])) }
}

// Saved marks, cleaned: unknown steps dropped, times kept only when numbers.
export function readUnlocks(raw: unknown): Unlocks {
  if (raw == null || typeof raw !== 'object') return {}
  const out: Unlocks = {}
  for (const step of unlockSteps) {
    const entry = (raw as Record<string, unknown>)[step.id]
    if (entry == null || typeof entry !== 'object') continue
    const { openedAt, triedAt } = entry as Record<string, unknown>
    const mark: UnlockMark = {}
    if (typeof openedAt === 'number' && Number.isFinite(openedAt)) mark.openedAt = openedAt
    if (typeof triedAt === 'number' && Number.isFinite(triedAt)) mark.triedAt = triedAt
    if (mark.openedAt != null || mark.triedAt != null) out[step.id] = mark
  }
  return out
}
