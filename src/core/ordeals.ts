import bloodData from '../data/blood.json'
import { classById } from './data'
import type { BloodlineId, ClassId, Hero } from './types'

// Bloodline trials (Docs/bloodline.md 9): the late bosses put tests that
// levels and gear cannot pass. A trial is answered by a hero whose line is
// strong enough, by that trial's bloodline class (grade 2 only), or by a
// house at crest stage 5 (its secret art). An unanswered trial cannot be beaten.
export type OrdealId = 'ironwall' | 'undying' | 'deepCurse' | 'mindControl' | 'shadowVeil' | 'dragonFire'
export type Ordeal = { ids: OrdealId[]; grade: number }
export type Answerer = { hero: Pick<Hero, 'blood' | 'classId'>; house?: { bloodline: BloodlineId; stage: number } }

export const ordealRules = bloodData.ordeals
export const awakenRules = bloodData.awaken
export const ORDEALS = Object.keys(ordealRules.lines) as OrdealId[]
const LINES = ordealRules.lines as Record<OrdealId, BloodlineId[]>
const CLASSES = ordealRules.classes as Record<OrdealId, ClassId[]>

export function isOrdeal(value: unknown): value is OrdealId {
  return typeof value === 'string' && (ORDEALS as string[]).includes(value)
}
export function ordealLines(id: OrdealId): BloodlineId[] {
  return LINES[id]
}
export function ordealClasses(id: OrdealId, grade: number): ClassId[] {
  return grade <= ordealRules.classGrade ? CLASSES[id] : []
}
export function readOrdeal(value: unknown): Ordeal | undefined {
  if (!value || typeof value !== 'object') return undefined
  const record = value as Record<string, unknown>
  const ids = Array.isArray(record.ids) ? record.ids.filter(isOrdeal) : []
  return ids.length && typeof record.grade === 'number' ? { ids, grade: record.grade } : undefined
}

// What one hero answers at this grade, by line: a line answers its trials once a fight.
export function answersOf(member: Answerer, grade: number): { line: BloodlineId; ordeals: OrdealId[] }[] {
  const out: { line: BloodlineId; ordeals: OrdealId[] }[] = []
  const byLine = (line: BloodlineId) => ORDEALS.filter((id) => LINES[id].includes(line))
  for (const strand of [member.hero.blood?.main, member.hero.blood?.side]) {
    if (strand && strand.level >= grade) out.push({ line: strand.id, ordeals: byLine(strand.id) })
  }
  const line = classById(member.hero.classId).bloodline?.line
  if (line && grade <= ordealRules.classGrade) {
    out.push({ line, ordeals: ORDEALS.filter((id) => CLASSES[id].includes(member.hero.classId)) })
  }
  if (member.house && member.house.stage >= ordealRules.secretStage) {
    out.push({ line: member.house.bloodline, ordeals: byLine(member.house.bloodline) })
  }
  return out.filter((entry) => entry.ordeals.length)
}

// The trials this party answers. At grade 3 each line answers one trial, so
// the five trials of the deepest places need five lines (five houses).
export function solvedOrdeals(members: Answerer[], ordeal: Ordeal): OrdealId[] {
  const answers = members.flatMap((member) => answersOf(member, ordeal.grade))
  if (ordeal.grade < 3) {
    return ordeal.ids.filter((id) => answers.some((entry) => entry.ordeals.includes(id)))
  }
  const lines = new Map<BloodlineId, Set<OrdealId>>()
  for (const entry of answers) {
    const set = lines.get(entry.line) ?? new Set<OrdealId>()
    for (const id of entry.ordeals) set.add(id)
    lines.set(entry.line, set)
  }
  // Best matching of trials to distinct lines; small enough to search outright.
  const pool = [...lines.entries()]
  let best: OrdealId[] = []
  const search = (index: number, used: Set<BloodlineId>, solved: OrdealId[]) => {
    if (solved.length > best.length) best = [...solved]
    if (index >= ordeal.ids.length || best.length === ordeal.ids.length) return
    const id = ordeal.ids[index]!
    for (const [line, set] of pool) {
      if (!used.has(line) && set.has(id)) {
        used.add(line)
        search(index + 1, used, [...solved, id])
        used.delete(line)
      }
    }
    search(index + 1, used, solved)
  }
  search(0, new Set(), [])
  return ordeal.ids.filter((id) => best.includes(id))
}

export function unsolvedOrdeals(members: Answerer[], ordeal: Ordeal): OrdealId[] {
  const solved = solvedOrdeals(members, ordeal)
  return ordeal.ids.filter((id) => !solved.includes(id))
}

// All the trials a set of floors puts, at the highest grade any of them asks.
export function floorsOrdeal(floors: readonly { ordeals?: Ordeal }[]): Ordeal | undefined {
  const all = floors.flatMap((floor) => (floor.ordeals ? [floor.ordeals] : []))
  if (!all.length) return undefined
  return { ids: [...new Set(all.flatMap((entry) => entry.ids))], grade: Math.max(...all.map((entry) => entry.grade)) }
}

// Who to bring for the trials: greedily the hero who answers the most still
// open, in the pool's order, until all are answered or nobody adds one.
export function pickAnswerers<T extends Answerer>(pool: readonly T[], ordeal: Ordeal, size: number): T[] {
  const picked: T[] = []
  let solved = 0
  while (picked.length < size && solved < ordeal.ids.length) {
    let best: T | undefined
    let bestCount = solved
    for (const member of pool) {
      if (picked.includes(member)) continue
      const count = solvedOrdeals([...picked, member], ordeal).length
      if (count > bestCount) {
        best = member
        bestCount = count
      }
    }
    if (!best) break
    picked.push(best)
    solved = bestCount
  }
  return picked
}
