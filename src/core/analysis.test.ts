import { describe, expect, it } from 'vitest'
import en from '../locales/en.json'
import ko from '../locales/ko.json'
import { ANSWERS, analyzeDefeat, attemptOf, ATTEMPTS_KEPT, DAMAGE_KINDS, readResearch, recordAttempt } from './analysis'
import { classById, combatRules } from './data'
import { DEFAULT_TACTICS, runDungeon } from './dungeon'
import { createHero } from './hero'
import type { ClassId, PartyMember, Row } from './types'

// Defeat analysis and research notes (Docs/combat-depth.md 3, 2026-12-03).

const stats = { str: 16, agi: 14, vit: 16, int: 14, wil: 14, wis: 16 }

function party(level: number, lineup: [ClassId, Row][]): PartyMember[] {
  return lineup.map(([classId, row], index) => {
    const starter = classById(classId).skills[0]!.id
    const hero = createHero({ id: `h${index}`, name: `h${index}`, gender: 'female', classId, age: 25, potentials: stats, potential: 60, level, training: level - 1, learned: [starter], personality: 'gentle' })
    return { hero, row }
  })
}

const full: [ClassId, Row][] = [['warrior', 'front'], ['rogue', 'front'], ['archer', 'back'], ['mage', 'back'], ['cleric', 'back']]

function lose(dungeonId: string, level: number, lineup = full, wipe = false) {
  for (let seed = 1; seed < 40; seed += 1) {
    const result = runDungeon(party(level, lineup), dungeonId, DEFAULT_TACTICS, seed)
    if (result.ok && !result.report.victory && (!wipe || result.report.ticks < combatRules.maxTicks)) return { ...result.report, dungeonId }
  }
  throw new Error('no defeat')
}

describe('defeat analysis', () => {
  it('reads where the party broke and adds up the damage it took', () => {
    const report = lose('sunken_crypt', 3, full, true)
    const analysis = analyzeDefeat(report)!
    expect(analysis.floor).toBeGreaterThan(0)
    expect(analysis.firstDown?.hero.id).toMatch(/^h/)
    const taken = report.units.filter((unit) => unit.side === 'hero').reduce((sum, unit) => sum + unit.taken, 0)
    expect(analysis.taken).toBe(taken)
    expect(analysis.causes.length).toBeGreaterThan(0)
    expect(analysis.causes.length).toBeLessThanOrEqual(3)
    expect([...analysis.causes].sort((a, b) => b.score - a.score)).toEqual(analysis.causes)
  })

  it('names a missing healer first', () => {
    const report = lose('barrow', 5, [['warrior', 'front'], ['rogue', 'front'], ['archer', 'back'], ['mage', 'back'], ['archer', 'back']])
    expect(analyzeDefeat(report)!.causes[0]!.id).toBe('noHealer')
  })

  it('sees the boss left standing', () => {
    const report = lose('hill_cave', 1, [['mage', 'back']])
    const analysis = analyzeDefeat(report)!
    if (analysis.boss) expect(analysis.boss.left).toBeGreaterThan(0)
    expect(analysis.outcome).not.toBe('retreat')
  })

  it('tells a clock run out from a wipe', () => {
    const report = lose('sunken_crypt', 5)
    const analysis = analyzeDefeat(report)!
    if (report.log.at(-1)!.tick >= combatRules.maxTicks) expect(analysis.outcome).toBe('timeout')
  })

  it('gives nothing for a win', () => {
    const result = runDungeon(party(10, full), 'hill_cave', DEFAULT_TACTICS, 1)
    expect(result.ok && analyzeDefeat(result.report)).toBe(null)
  })

  it('has words for every cause, answer and damage kind', () => {
    for (const locale of [ko, en]) {
      const text = locale.analysis as unknown as { cause: Record<string, string>; damage: Record<string, string>; tactic: Record<string, string>; place: Record<string, string> }
      for (const [cause, answers] of Object.entries(ANSWERS)) {
        expect(text.cause[cause], cause).toBeTruthy()
        for (const answer of answers) {
          if (answer.kind === 'tactic') expect(text.tactic[answer.id], answer.id).toBeTruthy()
          if (answer.kind === 'place') expect(text.place[answer.id], answer.id).toBeTruthy()
        }
      }
      for (const kind of DAMAGE_KINDS) expect(text.damage[kind], kind).toBeTruthy()
    }
  })
})

describe('research notes', () => {
  it('keeps the last tries at each dungeon and survives a save', () => {
    const report = lose('sunken_crypt', 5)
    let research = {}
    for (let i = 0; i < ATTEMPTS_KEPT + 2; i += 1) research = recordAttempt(research, 'sunken_crypt', attemptOf(report, i))
    const list = readResearch(JSON.parse(JSON.stringify(research))).sunken_crypt!
    expect(list).toHaveLength(ATTEMPTS_KEPT)
    expect(list[0]!.at).toBe(ATTEMPTS_KEPT + 1)
    expect(list[0]!.victory).toBe(false)
    expect(list[0]!.classes).toEqual(full.map(([classId]) => classId))
    expect(readResearch({ x: [{ at: 'no' }], y: 3 })).toEqual({})
  })
})
