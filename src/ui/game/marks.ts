import { achievementProgress } from '../../core/codex'
import { fountainWishes } from '../../core/fountain'
import type { BuildingId, GameState } from '../../core/game'
import { townLevelOf } from '../../core/game'
import { isOpen } from '../../core/unlocks'
import { roadless } from '../../core/layout'

// Icons above buildings (Docs/layout.md 5C, 2026-12-05): what waits to be
// taken shows over the building that gives it, and a tap on it does the same
// as a tap on the building (the fountain wishes, the rest open their screen).

export type MarkKind = 'wish' | 'claim' | 'deliver' | 'done' | 'noRoad' | 'treat'
export type Mark = { kind: MarkKind; count?: number }
export type Marks = Partial<Record<BuildingId, Mark>>

type Job = { finishAt: number } | null | undefined

// A timed job that ran to its end between two states (not one cancelled early).
function ended(before: Job, after: Job, now: number): boolean {
  return before != null && before.finishAt <= now && (after == null || after.finishAt !== before.finishAt)
}

// Buildings whose work finished between two states: workshops, the training
// ground and the building that was going up.
export function finishedWork(before: GameState, after: GameState, now: number): BuildingId[] {
  const done: BuildingId[] = []
  if (ended(before.construction, after.construction, now) && before.construction) done.push(before.construction.id)
  if (ended(before.smith, after.smith, now)) done.push('smith')
  if (ended(before.alchemy, after.alchemy, now)) done.push('alchemy')
  if (ended(before.magic, after.magic, now)) done.push('magic')
  const drilling = new Set(after.drills.map((drill) => `${drill.heroId}:${drill.finishAt}`))
  if (before.drills.some((drill) => drill.finishAt <= now && !drilling.has(`${drill.heroId}:${drill.finishAt}`))) done.push('training')
  // A special lesson that ended raised its stat; one given up did not (2026-12-20).
  const taught = before.roster.some((hero) => {
    const special = hero.school?.special
    const now = special && after.roster.find((other) => other.id === hero.id)
    return !!now && !now.school?.special && now.potentials[special.stat] > hero.potentials[special.stat]
  })
  if (taught) done.push('school')
  return [...new Set(done)]
}

function deliverable(state: GameState): number {
  const board = state.guild
  if (!board) return 0
  return [...board.seasonal, ...(board.repeat ? [board.repeat] : [])].filter(
    (contract) => contract.kind === 'deliver' && !contract.done && !!contract.material && state.materials[contract.material] >= contract.need - contract.progress,
  ).length
}

// What each building shows. Something to take comes before work that is done.
export function buildingMarks(state: GameState, now: number, done: readonly BuildingId[]): Marks {
  const marks: Marks = {}
  for (const id of done) {
    if ((state.buildings[id] ?? 0) > 0) marks[id] = { kind: 'done' }
  }
  const wishes = isOpen(state, 'wish') ? fountainWishes(state, now) : 0
  if (wishes > 0) marks.fountain = { kind: 'wish', count: wishes }
  const delivers = state.buildings.guild > 0 ? deliverable(state) : 0
  if (delivers > 0) marks.guild = { kind: 'deliver', count: delivers }
  const claims = isOpen(state, 'achievements') ? achievementProgress(state, townLevelOf(state).level).filter(({ ready }) => ready).length : 0
  if (claims > 0) marks.hall = { kind: 'claim', count: claims }
  // Heroes under treatment or being raised at the temple (2026-12-11).
  const patients = state.roster.filter((hero) => hero.treatAt != null || hero.resurrectAt != null).length
  if (patients > 0 && state.buildings.temple > 0) marks.temple = { kind: 'treat', count: patients }
  // A building no road reaches says so above everything else (Docs/layout.md L2).
  for (const id of roadless(state)) marks[id] = { kind: 'noRoad' }
  return marks
}
