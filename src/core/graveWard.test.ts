import { describe, expect, it } from 'vitest'
import { createHeroUnit, simulateFloor, type Kit } from './combat'
import { combatRules, monsterById } from './data'
import { DEFAULT_TACTICS } from './dungeon'
import { createHero, EVEN_APTITUDE } from './hero'
import { scoutReport } from './intel'
import { freshState } from './game'
import { createRng } from './rng'
import type { ClassId, LogEntry, PartyMember } from './types'

// Holy water and the tonic, reworked (Docs/combat-depth.md, 2026-12-13).

const stats = { str: 14, agi: 12, vit: 14, int: 12, wil: 12, wis: 14 }
const member = (id: string, classId: ClassId, learned: string[] = [], row: 'front' | 'back' = 'front'): PartyMember => ({
  row,
  hero: createHero({ id, name: id, gender: 'male', classId, age: 25, potentials: stats, aptitude: EVEN_APTITUDE, level: 50, training: 49, learned }),
})
const fight = (party: PartyMember[], monsters: string[], stock: Kit['stock'] = {}, seed = 1, scale = 1) => {
  const log: LogEntry[] = []
  const heroes = party.map(createHeroUnit)
  const kit: Kit = { stock: { ...stock }, used: {} }
  const result = simulateFloor(heroes, monsters, DEFAULT_TACTICS, createRng(seed), log, 1, undefined, scale, kit)
  return { log, kit, result, heroes }
}
const count = (log: LogEntry[], key: string) => log.filter((entry) => entry.key === key).length
const plain = [member('w', 'warrior'), member('m', 'mage', [], 'back'), member('a', 'archer', [], 'back')]

describe("the grave's ward", () => {
  it('raises each warded minion once', () => {
    const { log, result } = fight(plain, ['drowned_guard', 'drowned_guard'])
    expect(result.outcome).toBe('victory')
    expect(count(log, 'log.graveWard')).toBe(1)
    expect(count(log, 'log.rise')).toBe(2)
    expect(count(log, 'log.down')).toBe(2)
  })

  it('is lifted by a judgment paladin, but not by any paladin', () => {
    const smite = member('p', 'paladin', ['paladin.strike', 'paladin.smite'])
    expect(smite.hero.learned).toContain('paladin.smite')
    const lifted = fight([smite, ...plain], ['drowned_guard']).log
    expect(count(lifted, 'log.graveLift')).toBe(1)
    expect(count(lifted, 'log.rise')).toBe(0)
    expect(count(fight([member('p', 'paladin'), ...plain], ['drowned_guard']).log, 'log.rise')).toBe(1)
  })

  it('spends spare holy water on minions but keeps the last flasks for a boss', () => {
    const few = fight(plain, ['drowned_guard'], { holy: combatRules.tests.holyReserve })
    expect(few.kit.used.holy ?? 0).toBe(0)
    const many = fight(plain, ['drowned_guard'], { holy: combatRules.tests.holyReserve + 1 })
    expect(many.kit.used.holy).toBe(1)
    const boss = fight(plain, ['drowned_king'], { holy: 1 })
    expect(boss.kit.used.holy).toBe(1)
    expect(count(boss.log, 'log.hallow')).toBe(1)
  })

  it('leaves the early undead as they were', () => {
    for (const id of ['barrow_lord', 'crypt_lord', 'citadel_lord', 'lich_scholar']) expect(monsterById(id).graveWard, id).toBeUndefined()
    expect(count(fight(plain, ['skeleton', 'zombie']).log, 'log.rise')).toBe(0)
  })

  it('shows in the scouting report with its answers', () => {
    const grave = scoutReport(freshState(1, 0), 'sunken_capital').find((entry) => entry.id === 'grave')
    expect(grave?.answers.some((entry) => entry.answer.kind === 'potion' && entry.answer.id === 'holy')).toBe(true)
  })
})

describe('the tonic', () => {
  it('frees the whole party without costing the drinker a turn', () => {
    const log: LogEntry[] = []
    const heroes = plain.map(createHeroUnit)
    for (const hero of heroes) hero.paralyzed = true
    const kit: Kit = { stock: { tonic: 1 }, used: {} }
    simulateFloor(heroes, ['cave_boss'], DEFAULT_TACTICS, createRng(1), log, 1, undefined, 1, kit)
    expect(kit.used.tonic).toBe(1)
    expect(count(log, 'log.paralyzed')).toBe(0)
    const at = log.findIndex((entry) => entry.key === 'log.potion')
    const next = log[at + 1]!
    expect(next.params.actorId).toBe(log[at]!.params.actorId)
    expect(next.tick).toBe(log[at]!.tick)
  })

  it('answers the shock that paralyses everyone', () => {
    const lost = (stock: Kit['stock']) => {
      let turns = 0
      for (let seed = 1; seed <= 8; seed += 1) turns += count(fight(plain, ['thunder_titan'], stock, seed, 3).log, 'log.paralyzed')
      return turns
    }
    expect(count(fight(plain, ['thunder_titan'], {}, 1, 3).log, 'log.shock')).toBeGreaterThan(0)
    expect(lost({ tonic: 4 })).toBeLessThan(lost({}) / 2)
  })
})
