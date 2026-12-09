import { describe, expect, it } from 'vitest'
import { analyzeDefeat } from './analysis'
import { createHeroUnit, simulateFloor, type BattleUnit } from './combat'
import { monsterById, monsters } from './data'
import { DEFAULT_TACTICS } from './dungeon'
import { createHero, EVEN_APTITUDE } from './hero'
import { createRng } from './rng'
import type { ClassId, DungeonReport, LogEntry, MonsterDef, PartyMember } from './types'

// Boss tests (Docs/combat-depth.md 1): marks, curses, charms, regeneration
// and shells, each with an answer, and the defeat analysis that names them.

const stats = { str: 14, agi: 12, vit: 14, int: 12, wil: 12, wis: 14 }

function member(id: string, classId: ClassId, row: 'front' | 'back' = 'front', level = 14): PartyMember {
  return { row, hero: createHero({ id, name: id, gender: 'male', classId, age: 25, potentials: stats, aptitude: EVEN_APTITUDE, level, training: level - 1 }) }
}

// Puts a test on the bandit chief for one fight, without its sweeps.
function withBoss<T>(patch: Partial<MonsterDef>, run: () => T): T {
  const chief = monsterById('bandit_chief')
  const saved = structuredClone(chief)
  Object.assign(chief, { aoeEvery: 0 }, patch)
  try {
    return run()
  } finally {
    for (const key of Object.keys(chief)) delete (chief as Record<string, unknown>)[key]
    Object.assign(chief, saved)
  }
}

function fight(lineup: PartyMember[], kit?: { stock: Record<string, number>; used: Record<string, number> }, edit?: (heroes: BattleUnit[]) => void, seed = 3) {
  const heroes = lineup.map((entry, index) => createHeroUnit(entry, index))
  edit?.(heroes)
  const log: LogEntry[] = []
  simulateFloor(heroes, ['bandit_chief'], DEFAULT_TACTICS, createRng(seed), log, 1, undefined, 1, kit)
  return { heroes, log }
}

const party = () => [member('w', 'warrior'), member('m', 'mage', 'back'), member('c', 'cleric', 'back')]

describe('boss tests', () => {
  it('marks a frail hero and strikes it hard on its next turn', () => {
    withBoss({ markEvery: 2, markPower: 3 }, () => {
      const { heroes, log } = fight(party())
      const mark = log.findIndex((entry) => entry.key === 'log.mark')
      expect(mark).toBeGreaterThanOrEqual(0)
      const target = String(log[mark]!.params.targetId)
      expect(heroes.find((hero) => hero.id === target)?.role).not.toBe('tank')
      const hit = log.findIndex((entry, index) => index > mark && entry.key === 'log.markHit')
      expect(log[hit]!.params.targetId).toBe(target)
      const blow = log[hit + 1]!
      expect(blow.key).toBe('log.attack')
      const plain = log.find((entry) => entry.key === 'log.attack' && entry.params.actorId === blow.params.actorId && entry.params.targetId === target && entry !== blow)
      if (plain) expect(Number(blow.params.amount)).toBeGreaterThan(Number(plain.params.amount))
    })
  })

  it('lets a guardian take the marked blow for a softened share', () => {
    withBoss({ markEvery: 2, markPower: 3 }, () => {
      const { heroes, log } = fight(party(), undefined, (units) => { units[0]!.intercept = true })
      const hit = log.findIndex((entry) => entry.key === 'log.markHit')
      expect(log[hit]!.params.targetId).toBe(heroes[0]!.id)
      expect(heroes[0]!.markTaken).toBeGreaterThan(0)
    })
  })

  it('curses the party, and a holy potion lifts it', () => {
    withBoss({ curseEvery: 2 }, () => {
      const { log } = fight(party(), { stock: { holy: 1 }, used: {} })
      const curse = log.findIndex((entry) => entry.key === 'log.curse')
      expect(curse).toBeGreaterThanOrEqual(0)
      expect(log.findIndex((entry) => entry.key === 'log.potion' && entry.params.potion === 'holy')).toBeGreaterThan(curse)
    })
  })

  it('charms a hero into striking an ally, unless clarity clears the head', () => {
    withBoss({ charmEvery: 2 }, () => {
      const { log } = fight(party(), undefined, undefined, 5)
      const charm = log.findIndex((entry) => entry.key === 'log.charm')
      expect(charm).toBeGreaterThanOrEqual(0)
      const charmed = log.findIndex((entry, index) => index > charm && entry.key === 'log.charmed')
      expect(log[charmed]!.params.actorId).toBe(log[charm]!.params.targetId)
      expect(log[charmed + 1]!.key).toBe('log.attack')
      const cleared = fight(party(), { stock: { clarity: 4 }, used: {} }, undefined, 5).log
      expect(cleared.some((entry) => entry.key === 'log.potion' && entry.params.potion === 'clarity')).toBe(true)
    })
  })

  it('mends a regenerating boss each turn, less once it is wounded', () => {
    withBoss({ regen: 0.05 }, () => {
      const { log } = fight(party())
      const mends = log.filter((entry) => entry.key === 'log.regen').map((entry) => Number(entry.params.amount))
      expect(mends.length).toBeGreaterThan(0)
      const max = Math.round(monsterById('bandit_chief').hp * 0.05)
      expect(Math.max(...mends)).toBeLessThanOrEqual(max)
      const wounded = fight(party(), undefined, (units) => { units[0]!.wound = 1 }).log
      const cut = wounded.filter((entry) => entry.key === 'log.regen').map((entry) => Number(entry.params.amount))
      expect(Math.min(...cut)).toBeLessThan(max)
    })
  })

  it('turns blows aside with a shell, but not spells', () => {
    const first = (log: LogEntry[], actor: string) => Number(log.find((entry) => entry.key === 'log.attack' && entry.params.actorId === actor)!.params.amount)
    const lineup = () => [member('w', 'warrior'), member('m', 'mage', 'back')]
    const plain = fight(lineup()).log
    const shelled = withBoss({ shell: 0.7 }, () => fight(lineup()).log)
    expect(first(shelled, 'w')).toBeLessThan(first(plain, 'w') * 0.5)
    expect(first(shelled, 'm')).toBe(first(plain, 'm'))
  })
})

describe('defeat analysis of boss tests', () => {
  it('names marked blows, regeneration and curses', () => {
    const report = {
      dungeonId: 'bandit_fort',
      party: [{ id: 'h1', classId: 'warrior' }, { id: 'h2', classId: 'cleric' }],
      units: [],
      floors: [[{ id: 'boss-1', side: 'enemy', hp: 1000, maxHp: 1000, boss: true }]],
      log: [
        { tick: 0, key: 'log.floor', params: { floor: 1 } },
        { tick: 5, key: 'log.markHit', params: { actorId: 'boss-1', targetId: 'h1' } },
        { tick: 5, key: 'log.attack', params: { actorId: 'boss-1', targetId: 'h1', amount: 80 } },
        { tick: 6, key: 'log.attack', params: { actorId: 'boss-1', targetId: 'h1', amount: 20 } },
        { tick: 7, key: 'log.regen', params: { actorId: 'boss-1', amount: 300 } },
        { tick: 8, key: 'log.curse', params: { actorId: 'boss-1' } },
        { tick: 9, key: 'log.curse', params: { actorId: 'boss-1' } },
        { tick: 10, key: 'log.down', params: { actorId: 'h1' } },
        { tick: 11, key: 'log.defeat', params: {} },
      ],
    } as unknown as DungeonReport
    const analysis = analyzeDefeat(report)!
    expect(analysis.damage.mark).toBe(80)
    expect(analysis.damage.attack).toBe(20)
    expect(analysis.bossRegen).toBe(300)
    expect(analysis.curses).toBe(2)
    expect(analysis.causes.map((cause) => cause.id)).toEqual(expect.arrayContaining(['mark', 'regen']))
  })
})

describe('boss phases', () => {
  // attackUp multiplies attack, so a phase that hits harder is above 1; eight
  // bosses had the increase alone (0.15) and hit a quarter as hard (2026-12-03).
  it('make a boss hit harder, never softer', () => {
    const ups = monsters.flatMap((monster) => (monster.phases ?? []).flatMap((phase) => phase.attackUp === undefined ? [] : [[monster.id, phase.attackUp] as const]))
    expect(ups.length).toBeGreaterThan(10)
    for (const [id, up] of ups) {
      expect(up, id).toBeGreaterThan(1)
      expect(up, id).toBeLessThan(2)
    }
  })
})
