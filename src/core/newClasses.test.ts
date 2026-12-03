import { describe, expect, it } from 'vitest'
import { takeSupplies, tripRoom } from './alchemy'
import { createHeroUnit, simulateFloor, type BattleUnit } from './combat'
import { ANSWERS, answerOpen } from './analysis'
import { alchemyRules, classById, monsterById, testsOf } from './data'
import { DEFAULT_TACTICS } from './dungeon'
import { freshState } from './game'
import { scoutReport } from './intel'
import { BASE_CLASSES, createHero, generateHero, openClasses } from './hero'
import { createRng } from './rng'
import type { ClassId, LogEntry, MonsterDef, PartyMember } from './types'

// The paladin and the alchemist (Docs/combat-depth.md 7): a tank who mends
// and strikes holy, and a support who packs more potions, makes them
// stronger and throws bombs of its own.

const stats = { str: 14, agi: 12, vit: 14, int: 14, wil: 12, wis: 14 }
const member = (id: string, classId: ClassId, row: 'front' | 'back', learned: string[] = []): PartyMember =>
  ({ row, hero: { ...createHero({ id, name: id, gender: 'male', classId, age: 25, potentials: stats, level: 16, training: 15 }), learned: [classById(classId).skills[0]!.id, ...learned] } })

function fight(lineup: PartyMember[], monsters: string[], kit?: { stock: Record<string, number>; used: Record<string, number> }, edit?: (heroes: BattleUnit[]) => void) {
  const heroes = lineup.map((entry, index) => createHeroUnit(entry, index))
  edit?.(heroes)
  const log: LogEntry[] = []
  simulateFloor(heroes, monsters, DEFAULT_TACTICS, createRng(5), log, 1, undefined, 1, kit)
  return { heroes, log }
}

function withMonster<T>(id: string, patch: Partial<MonsterDef>, run: () => T): T {
  const monster = monsterById(id)
  const saved = structuredClone(monster)
  Object.assign(monster, patch)
  try {
    return run()
  } finally {
    for (const key of Object.keys(monster)) delete (monster as Record<string, unknown>)[key]
    Object.assign(monster, saved)
  }
}

describe('new classes', () => {
  it('come to the inn only once the village reaches their mark', () => {
    expect(BASE_CLASSES).toHaveLength(7)
    const state = freshState(1, 0)
    expect(openClasses(state)).toEqual(BASE_CLASSES)
    expect(openClasses({ ...state, chapter: 5 })).toContain('paladin')
    expect(openClasses({ ...state, chapter: 5 })).not.toContain('alchemist')
    expect(openClasses({ ...state, buildings: { ...state.buildings, alchemy: 4 } })).toContain('alchemist')
    const drawn = Array.from({ length: 300 }, (_, index) => generateHero(createRng(index), `v${index}`).classId)
    expect(drawn.some((id) => id === 'paladin' || id === 'alchemist')).toBe(false)
    const open = Array.from({ length: 300 }, (_, index) => generateHero(createRng(index), `v${index}`, 0, 0.5, undefined, 0, false, false, 1, [...BASE_CLASSES, 'paladin', 'alchemist']).classId)
    expect(open).toContain('paladin')
    expect(open).toContain('alchemist')
  })

  it('let a paladin mend the weakest ally and strike holy', () => {
    const paladin = createHeroUnit(member('p', 'paladin', 'front'), 0)
    expect(paladin.holy).toBe(true)
    expect(paladin.mendEvery).toBe(4)
    expect(createHeroUnit(member('p', 'paladin', 'front', ['paladin.mend']), 0).mendEvery).toBe(2)
    const lineup = [member('p', 'paladin', 'front', ['paladin.mend']), member('m', 'mage', 'back')]
    const { log } = fight(lineup, ['bandit_chief'], undefined, (heroes) => { heroes[1]!.hp = Math.round(heroes[1]!.maxHp * 0.3) })
    expect(log.some((entry) => entry.key === 'log.heal' && entry.params.actorId === 'p')).toBe(true)
  })

  it('let a party with an alchemist carry two more potions', () => {
    expect(tripRoom(['warrior', 'cleric'])).toBe(alchemyRules.potionsPerTrip)
    expect(tripRoom(['warrior', 'alchemist', 'alchemist'])).toBe(alchemyRules.potionsPerTrip + 2)
    const { taken } = takeSupplies({ heal: 20 }, { heal: 20 }, tripRoom(['alchemist']))
    expect(taken.heal).toBe(alchemyRules.potionsPerTrip + 2)
  })

  it('make healing potions stronger beside an alchemist', () => {
    const drink = (classId: ClassId) => {
      const kit = { stock: { heal: 1 }, used: {} }
      const { log } = fight([member('w', 'warrior', 'front'), member('x', classId, 'back')], ['bandit_chief'], kit, (heroes) => { heroes[0]!.hp = Math.round(heroes[0]!.maxHp * 0.2) })
      const healed = log.find((entry) => entry.key === 'log.heal' && entry.params.targetId === 'w' && entry.params.actorId === 'w')
      return Number(healed?.params.amount ?? 0)
    }
    expect(drink('alchemist')).toBeGreaterThan(drink('bard'))
  })

  it('let an alchemist throw acid on a shell without spending the stock', () => {
    const lineup = [member('w', 'warrior', 'front'), member('a', 'alchemist', 'back', ['alchemist.flask', 'alchemist.bomb'])]
    const { log } = withMonster('bandit_chief', { shell: 0.4, markEvery: 0 }, () => fight(lineup, ['bandit_chief']))
    const brew = log.find((entry) => entry.key === 'log.brew')
    expect(brew?.params.potion).toBe('acid')
    expect(log.some((entry) => entry.key === 'log.potion')).toBe(false)
  })

  it('suggest a new class’s answers only once it comes to the inn', () => {
    const shelter = { kind: 'skill' as const, id: 'paladin.shelter' }
    expect(ANSWERS.mark).toContainEqual(shelter)
    expect(answerOpen(shelter, BASE_CLASSES)).toBe(false)
    expect(answerOpen(shelter, [...BASE_CLASSES, 'paladin'])).toBe(true)
    expect(answerOpen({ kind: 'potion', id: 'ward' }, BASE_CLASSES)).toBe(true)
    const state = { ...freshState(1, 0), cleared: ['frost_pass'] }
    const marks = (chapter: number) => scoutReport({ ...state, chapter }, 'bandit_fort').find((threat) => threat.id === 'mark')!.answers.map(({ answer }) => answer.id)
    expect(marks(0)).not.toContain('paladin.shelter')
    expect(marks(5)).toContain('paladin.shelter')
  })

  it('give the forge tyrant a heated shell from its second phase', () => {
    const tyrant = monsterById('forge_tyrant')
    expect(tyrant.shell ?? 0).toBe(0)
    expect(tyrant.phases![0]!.tests?.shell).toBeGreaterThan(0)
    expect(testsOf(tyrant).shell).toBeGreaterThan(0)
  })
})
