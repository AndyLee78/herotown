import rules from '../data/mastery.json'
import { monsterById, testsOf } from './data'
import type { DungeonReport, Hero, MonsterDef, TestId } from './types'

// What heroes learn from boss tests (Docs/combat-depth.md 8-4): each test a
// hero lives through, won or lost, takes a little off it next time, up to a
// small cap so it never stands in for preparing.

export const TEST_IDS: TestId[] = ['mark', 'curse', 'charm', 'regen', 'shell', 'enrage']
const LOG_TEST: Record<string, TestId> = {
  'log.mark': 'mark', 'log.markHit': 'mark', 'log.curse': 'curse', 'log.charm': 'charm', 'log.charmResist': 'charm', 'log.regen': 'regen',
}

export function hasTest(monster: MonsterDef | undefined): boolean {
  if (!monster) return false
  const tests = testsOf(monster)
  return Boolean(tests.markEvery || tests.curseEvery || tests.charmEvery || tests.regen || tests.shell || monster.enrage)
}

export function seasonedOf(hero: Pick<Hero, 'trials'>): Partial<Record<TestId, number>> {
  const out: Partial<Record<TestId, number>> = {}
  for (const id of TEST_IDS) {
    const count = hero.trials?.[id] ?? 0
    if (count > 0) out[id] = Math.min(rules.veteran.cap, count * rules.veteran.per)
  }
  return out
}

export function veteranCap(): number {
  return Math.round(rules.veteran.cap / rules.veteran.per)
}

// The tests a trip's bosses put to the party, read from its log.
export function testsMet(report: Pick<DungeonReport, 'log' | 'floors'>): TestId[] {
  const met = new Set<TestId>()
  for (const entry of report.log) {
    const test = LOG_TEST[entry.key]
    if (test) met.add(test)
    if (entry.key === 'log.enrage') {
      const key = String(entry.params.actorKey ?? '').replace(/^enemy\./, '')
      if (safeMonster(key)?.enrage) met.add('enrage')
    }
  }
  // A shell is met by meeting its boss.
  for (const floor of report.floors ?? []) {
    for (const unit of floor) {
      const monster = unit.side === 'enemy' ? safeMonster(unit.refId) : undefined
      if (monster && (testsOf(monster).shell ?? 0) > 0) met.add('shell')
    }
  }
  return TEST_IDS.filter((id) => met.has(id))
}

export function addTrials(hero: Hero, tests: TestId[]): Hero {
  if (!tests.length) return hero
  const trials = { ...(hero.trials ?? {}) }
  for (const id of tests) trials[id] = (trials[id] ?? 0) + 1
  return { ...hero, trials }
}

export function readTrials(value: unknown): Partial<Record<TestId, number>> | undefined {
  if (!value || typeof value !== 'object') return undefined
  const out: Partial<Record<TestId, number>> = {}
  for (const id of TEST_IDS) {
    const count = (value as Record<string, unknown>)[id]
    if (typeof count === 'number' && Number.isFinite(count) && count > 0) out[id] = Math.floor(count)
  }
  return Object.keys(out).length ? out : undefined
}

function safeMonster(id: string | undefined) {
  if (!id) return undefined
  try {
    return monsterById(id)
  } catch {
    return undefined
  }
}
