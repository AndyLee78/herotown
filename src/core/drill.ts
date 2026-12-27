import { atLevelCap, canHoldPost, postRules } from './growth'
import { statueXp } from './monuments'
import { automationRules, lifeRules, trainingRules, ultimateRules } from './data'
import { retireeBonus } from './retiree'
import { gainXp } from './dungeon'
import type { GameState } from './game'
import { neighbourBonus } from './charm'
import { canDeploy, isChild, xpToNext } from './hero'
import { normalizeLearned, starterSkill } from './skills'
import { canLearnUltimate } from './ultimates'
import { annexOf, houseRules } from './houses'
import type { Hero } from './types'

// The training ground (Docs/skills.md): heroes behind the party catch up,
// and learned skills can be swapped.

// A drill trains experience; a lesson (`ultimate` set) teaches an ultimate
// instead, and `gold` is what it cost, given back if it is called off.
// `repeat`: the hero trains again as soon as a session ends, while gold lasts
// and the hero can (2026-12-11).
export type Drill = { heroId: string; finishAt: number; xp: number; ultimate?: string; gold?: number; repeat?: true }

// The level the village fights at: the average of its five best heroes.
export function partyLevel(state: GameState): number {
  const levels = state.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead').map((hero) => hero.level).sort((a, b) => b - a).slice(0, 5)
  return levels.length ? levels.reduce((sum, level) => sum + level, 0) / levels.length : 1
}

export function drillXp(state: GameState, hero: Hero): number {
  const gap = partyLevel(state) - hero.level
  const share = trainingRules.shares.find((entry) => gap >= entry.gap)?.share ?? 0
  // A house with a training hall annex trains harder (Docs/bloodline.md 5.1).
  const hall = annexOf(state, hero) === 'hall' ? houseRules.annexes.hall.drillXp : 0
  // Training beside the guild teaches a little more (Docs/layout.md L5).
  return Math.round(xpToNext(hero.level) * share * (1 + coaching(state, hero.id) * postRules.coach.xp) * (1 + hall) * (1 + neighbourBonus(state, 'drillXp')) * (1 - drillFatigueCut(hero)))
}

// A tired hero learns less at the training ground (2026-12-11).
export function drillFatigueCut(hero: Hero): number {
  const rules = trainingRules.drillFatigue
  if (hero.fatigue >= lifeRules.fatigue.exhaustedAt) return rules.exhaustedCut
  if (hero.fatigue >= lifeRules.fatigue.tiredAt) return rules.tiredCut
  return 0
}

// Training is for catching up: a hero within a level of the party learns
// only a sliver (2026-12-11).
export function drillCaughtUp(state: GameState, hero: Hero): boolean {
  return partyLevel(state) - hero.level < automationRules.drillGap
}

// Why a repeating drill does not start again, or null (2026-12-11).
export function repeatStop(state: GameState, hero: Hero): 'cap' | 'caughtUp' | 'exhausted' | null {
  if (atLevelCap(hero)) return 'cap'
  if (drillCaughtUp(state, hero)) return 'caughtUp'
  if (hero.fatigue >= lifeRules.fatigue.exhaustedAt) return 'exhausted'
  return null
}

// The coach, a retired hero, helps everyone training (Docs/growth.md;
// retirees only since 2026-12-01).
function coaching(state: GameState, heroId?: string): number {
  const id = state.posts?.coach
  const coach = id ? (state.retirees ?? []).find((entry) => entry.hero.id === id)?.hero : undefined
  return coach && coach.id !== heroId && canHoldPost(coach, 'coach') ? 1 : 0
}

export function drillGold(hero: Hero): number {
  return trainingRules.goldBase + trainingRules.goldPerLevel * hero.level
}

export function drillTime(state: GameState): number {
  const level = Math.max(1, Math.min(trainingRules.sessionMs.length, state.buildings.training))
  return Math.round((trainingRules.sessionMs[level - 1] ?? 0) * (1 - retireeBonus(state, 'training')) * (1 - coaching(state) * postRules.coach.time))
}

// Calling a hero back from training returns the gold paid (2026-11-30).
export function cancelDrill(state: GameState, heroId: string): GameState {
  const drill = state.drills.find((entry) => entry.heroId === heroId)
  const hero = state.roster.find((entry) => entry.id === heroId)
  if (!drill) {
    return { ...state, notice: 'missing' }
  }
  const refund = drill.ultimate ? (drill.gold ?? 0) : hero ? drillGold(hero) : 0
  return { ...state, notice: null, gold: state.gold + refund, drills: state.drills.filter((entry) => entry !== drill) }
}

// Keeps a hero's training going session after session, or stops that (2026-12-11).
export function setDrillRepeat(state: GameState, heroId: string, on: boolean): GameState {
  const drill = state.drills.find((entry) => entry.heroId === heroId)
  if (!drill || drill.ultimate) {
    return { ...state, notice: 'missing' }
  }
  const next: Drill = on ? { ...drill, repeat: true } : { heroId: drill.heroId, finishAt: drill.finishAt, xp: drill.xp, ...(drill.gold != null ? { gold: drill.gold } : {}) }
  return { ...state, notice: null, drills: state.drills.map((entry) => (entry === drill ? next : entry)) }
}

// Why a hero cannot take a training slot now, or null.
function slotRefusal(state: GameState, hero: Hero | undefined, busy: Set<string>): GameState['notice'] {
  if (state.buildings.training < 1) return 'noTraining'
  if (!hero || isChild(hero) || !canDeploy(hero) || hero.condition === 'injured' || hero.condition === 'critical') return 'drillHero'
  if (busy.has(hero.id)) return 'busyHero'
  if (state.drills.length >= state.buildings.training) return 'trainingFull'
  return null
}

export function lessonGold(): number {
  return ultimateRules.lessonGold
}

export function lessonTime(state: GameState): number {
  return drillTime(state) * ultimateRules.lessonSessions
}

// An ultimate is learned at the training ground over a few sessions (2026-12-08).
export function startLesson(state: GameState, heroId: string, ultimateId: string, now: number, busy: Set<string>): GameState {
  const hero = state.roster.find((entry) => entry.id === heroId)
  const refused = slotRefusal(state, hero, busy)
  if (refused) {
    return { ...state, notice: refused }
  }
  if (!canLearnUltimate(hero!, ultimateId)) {
    return { ...state, notice: 'skill' }
  }
  const gold = lessonGold()
  if (state.gold < gold) {
    return { ...state, notice: 'resources' }
  }
  return { ...state, notice: null, gold: state.gold - gold, drills: [...state.drills, { heroId, finishAt: now + lessonTime(state), xp: 0, ultimate: ultimateId, gold }] }
}

export function startDrill(state: GameState, heroId: string, now: number, busy: Set<string>): GameState {
  const hero = state.roster.find((entry) => entry.id === heroId)
  const refused = slotRefusal(state, hero, busy)
  if (refused || !hero) {
    return { ...state, notice: refused ?? 'drillHero' }
  }
  const gold = drillGold(hero)
  if (state.gold < gold) {
    return { ...state, notice: 'resources' }
  }
  return { ...state, notice: null, gold: state.gold - gold, drills: [...state.drills, { heroId, finishAt: now + drillTime(state), xp: drillXp(state, hero) }] }
}

// Auto training (Docs/automation.md): drills finish one by one in time
// order, and each freed slot goes to the hero furthest behind.
export function runDrills(state: GameState, from: number, until: number, busy: (state: GameState) => Set<string>, reservedFor: (state: GameState) => Set<string>): GameState {
  if (!state.automation?.drill) {
    return finishDrills(state, until, busy)
  }
  let next = fillDrills(finishDrills(state, from, busy), from, busy, reservedFor)
  for (let guard = 0; guard < 200; guard += 1) {
    const due = next.drills.filter((drill) => drill.finishAt <= until).sort((a, b) => a.finishAt - b.finishAt)[0]
    if (!due) {
      break
    }
    next = finishDrills(next, due.finishAt, busy)
    next = fillDrills(next, due.finishAt, busy, reservedFor)
  }
  return next
}

// Heroes free to train who have fallen behind the party, the furthest first.
export function trainable(state: GameState, away: Set<string>, reserved: Set<string>, target = partyLevel(state)): Hero[] {
  return state.roster
    .filter((hero) => !reserved.has(hero.id) && !away.has(hero.id) && !isChild(hero) && canDeploy(hero) && hero.condition !== 'injured' && hero.condition !== 'critical')
    // A hero at the level cap gains nothing; gold went on them while others waited (G7).
    .filter((hero) => target - hero.level >= automationRules.drillGap && !atLevelCap(hero) && hero.fatigue < lifeRules.fatigue.exhaustedAt)
    .sort((a, b) => a.level - b.level || a.id.localeCompare(b.id))
}

function fillDrills(state: GameState, at: number, busy: (state: GameState) => Set<string>, reservedFor: (state: GameState) => Set<string>): GameState {
  let next = state
  const target = partyLevel(state)
  // Heroes in the selected party and in the parties auto runs use stay free to go out.
  const reserved = reservedFor(state)
  while (next.drills.length < next.buildings.training) {
    const away = busy(next)
    const pick = trainable(next, away, reserved, target).find((hero) => next.gold >= drillGold(hero))
    if (!pick) {
      break
    }
    const started = startDrill(next, pick.id, at, away)
    if (started.notice) {
      break
    }
    next = started
  }
  return next
}

// Away heroes when no list is given: out on a trip, scouting or soaking.
function awayOf(state: GameState): Set<string> {
  const away = new Set(state.expeditions.flatMap((trip) => trip.heroIds))
  if (state.scout) away.add(state.scout.heroId)
  for (const bath of state.baths ?? []) away.add(bath.heroId)
  for (const drill of state.drills) away.add(drill.heroId)
  return away
}

// Sessions end in time order; a repeating one starts again for the same hero
// the moment it ends, while gold lasts and the hero can train (2026-12-11).
export function finishDrills(state: GameState, until: number, busy: (state: GameState) => Set<string> = awayOf): GameState {
  let next = state
  for (let guard = 0; guard < 500; guard += 1) {
    const due = next.drills.filter((drill) => drill.finishAt <= until).sort((a, b) => a.finishAt - b.finishAt)[0]
    if (!due) return guard === 0 ? finishDue(next, until) : next
    const at = due.finishAt
    const again = next.drills.filter((drill) => drill.finishAt <= at && drill.repeat && !drill.ultimate).map((drill) => drill.heroId)
    next = finishDue(next, at)
    for (const heroId of again) {
      const hero = next.roster.find((entry) => entry.id === heroId)
      if (!hero || repeatStop(next, hero)) continue
      const started = startDrill(next, heroId, at, busy(next))
      if (started.notice) continue
      next = { ...started, drills: started.drills.map((drill) => (drill.heroId === heroId ? { ...drill, repeat: true } : drill)) }
    }
  }
  return next
}

function finishDue(state: GameState, until: number): GameState {
  // A hero who left the roster (old age, dismissal) frees the slot at once (review 8e25753).
  const present = new Set(state.roster.filter((hero) => hero.condition !== 'dead').map((hero) => hero.id))
  const kept = state.drills.filter((drill) => present.has(drill.heroId))
  if (kept.length !== state.drills.length) {
    state = { ...state, drills: kept }
  }
  const done = state.drills.filter((drill) => drill.finishAt <= until)
  if (!done.length) {
    return state
  }
  const gains = new Map(done.filter((drill) => !drill.ultimate).map((drill) => [drill.heroId, drill.xp]))
  const lessons = new Map(done.filter((drill) => drill.ultimate).map((drill) => [drill.heroId, drill]))
  // A lesson that no longer fits (a step forgotten meanwhile) gives its gold back.
  let refund = 0
  const roster = state.roster.map((hero) => {
    const lesson = lessons.get(hero.id)
    if (lesson && hero.condition !== 'dead') {
      if (canLearnUltimate(hero, lesson.ultimate!)) return { ...hero, ultimate: lesson.ultimate }
      refund += lesson.gold ?? 0
      return hero
    }
    if (!gains.has(hero.id) || hero.condition === 'dead') return hero
    // A session tires the hero like a short trip would (2026-12-11).
    const trained = gainXp(hero, Math.round(gains.get(hero.id)! * (1 + statueXp(state))))
    return { ...trained, fatigue: Math.min(100, trained.fatigue + trainingRules.drillFatigue.perSession) }
  })
  return { ...state, gold: state.gold + refund, drills: state.drills.filter((drill) => drill.finishAt > until), roster }
}

// Unlearning (2026-12-10): one button takes back every learned pick and the
// ultimate, priced by how many there are, in gold and lethe blooms.
export function resetCount(hero: Hero): number {
  return hero.learned.filter((id) => id !== starterSkill(hero.classId)).length + (hero.ultimate ? 1 : 0)
}

export function resetCost(hero: Hero): { gold: number; lethe: number } {
  const count = resetCount(hero)
  return { gold: count * trainingRules.reset.gold, lethe: count * trainingRules.reset.lethe }
}

export function resetSkills(state: GameState, heroId: string): GameState {
  if (state.buildings.training < 1) {
    return { ...state, notice: 'noTraining' }
  }
  const hero = state.roster.find((entry) => entry.id === heroId)
  if (!hero || resetCount(hero) === 0) {
    return { ...state, notice: 'skill' }
  }
  const cost = resetCost(hero)
  if (state.gold < cost.gold || state.vault.lethe < cost.lethe) {
    return { ...state, notice: 'resources' }
  }
  return {
    ...state,
    notice: null,
    gold: state.gold - cost.gold,
    vault: { ...state.vault, lethe: state.vault.lethe - cost.lethe },
    roster: state.roster.map((entry) => {
      if (entry.id !== heroId) return entry
      const { ultimate: _dropped, ...rest } = entry
      // The points follow the level, as when they were earned.
      return { ...rest, ...normalizeLearned(entry.classId, [], entry.level) }
    }),
  }
}

// Lethe blooms from a won dungeon of the middle tiers on: one, more deeper
// in, and a few on a first clear.
export function letheDrop(tier: number, first: boolean, luck = 0): number {
  const drop = trainingRules.reset.drop
  if (tier < drop.fromTier) return 0
  const base = 1 + Math.floor((tier - drop.fromTier) / drop.perTiers)
  return Math.max(1, Math.floor(base * (first ? drop.firstClear : 1) * (1 + luck)))
}

export function readDrills(value: unknown): Drill[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.flatMap((entry) => {
    const drill = entry as Drill
    if (entry == null || typeof drill.heroId !== 'string' || typeof drill.finishAt !== 'number' || typeof drill.xp !== 'number') return []
    const lesson = typeof drill.ultimate === 'string' ? { ultimate: drill.ultimate, gold: typeof drill.gold === 'number' ? drill.gold : 0 } : {}
    return [{ heroId: drill.heroId, finishAt: drill.finishAt, xp: drill.xp, ...lesson, ...(drill.repeat === true && !lesson.ultimate ? { repeat: true as const } : {}) }]
  })
}
