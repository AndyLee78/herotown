import { describe, expect, it } from 'vitest'
import { dungeonById } from './data'
import { DEFAULT_TACTICS, runDungeon } from './dungeon'
import { autoFormation } from './formation'
import { createHero } from './hero'
import { solvedOrdeals, unsolvedOrdeals, type Answerer, type OrdealId } from './ordeals'
import { raidOrdeal } from './raid'
import { abyssOrdeal } from './trials'
import { preparedLoadout, starterParties, starterWinRates } from '../../tools/curve'
import type { BloodlineId, ClassId, Hero, PartyMember, Row } from './types'

// Bloodline trials (Docs/bloodline.md 9, stage G6).

const stats = { str: 60, agi: 60, vit: 60, int: 60, wil: 60, wis: 60 }
const strand = (id: BloodlineId, level: number) => ({ id, level })
const answerer = (classId: ClassId, blood?: Hero['blood'], house?: Answerer['house']): Answerer => ({ hero: { classId, blood }, ...(house ? { house } : {}) })

function party(blood: Partial<Record<number, Hero['blood']>> = {}): PartyMember[] {
  const lineup: [ClassId, Row][] = [['warrior', 'front'], ['paladin', 'front'], ['mage', 'back'], ['cleric', 'back'], ['archer', 'back']]
  return lineup.map(([classId, row], index) => ({
    row,
    hero: { ...createHero({ id: `h${index}`, name: `h${index}`, gender: 'male', classId, age: 25, level: 40, potentials: stats, potential: 90 }), ...(blood[index] ? { blood: blood[index] } : {}) },
  }))
}

// An easy boss with one trial: the strong party wins only when it answers.
function fight(members: PartyMember[], ids: OrdealId[], grade = 2) {
  const result = runDungeon(members, 'hill_cave', DEFAULT_TACTICS, 7, {}, { floors: [{ monsters: ['cave_boss'], scale: 3, ordeals: { ids, grade } }], raid: { hpScale: 15, hp: null } })
  if (!result.ok) throw new Error(result.error)
  return result.report
}

describe('bloodline trials', () => {
  it('are answered by a line at the grade, a bloodline class at grade 2, or a stage-5 house', () => {
    const wall = { ids: ['ironwall' as const], grade: 2 }
    expect(solvedOrdeals([answerer('warrior', { main: strand('steel', 1) })], wall)).toEqual([])
    expect(solvedOrdeals([answerer('warrior', { main: strand('steel', 2) })], wall)).toEqual(['ironwall'])
    expect(solvedOrdeals([answerer('warrior', { side: strand('arcane', 2) })], wall)).toEqual(['ironwall'])
    expect(solvedOrdeals([answerer('guardian')], wall)).toEqual(['ironwall'])
    // At grade 3 the class is not enough; strength 3 or the secret art is.
    const deep = { ids: ['ironwall' as const], grade: 3 }
    expect(solvedOrdeals([answerer('guardian', { main: strand('steel', 2) })], deep)).toEqual([])
    expect(solvedOrdeals([answerer('warrior', { main: strand('steel', 3) })], deep)).toEqual(['ironwall'])
    expect(solvedOrdeals([answerer('warrior', undefined, { bloodline: 'steel', stage: 5 })], deep)).toEqual(['ironwall'])
    expect(solvedOrdeals([answerer('warrior', undefined, { bloodline: 'steel', stage: 4 })], deep)).toEqual([])
  })

  it('need a separate line for each trial at grade 3', () => {
    const pair = { ids: ['ironwall' as const, 'mindControl' as const], grade: 3 }
    const arcane = answerer('mage', { main: strand('arcane', 3) })
    expect(solvedOrdeals([arcane], pair)).toHaveLength(1)
    expect(solvedOrdeals([arcane, answerer('warrior', { main: strand('steel', 3) })], pair)).toEqual(['ironwall', 'mindControl'])
    // At grade 2 one line answers every trial it fits.
    expect(solvedOrdeals([answerer('mage', { main: strand('arcane', 2) })], { ...pair, grade: 2 })).toEqual(['ironwall', 'mindControl'])
    // The deepest dungeons ask five lines.
    const root = dungeonById('hollow_throne').floors.at(-1)!.ordeals!
    expect(root).toMatchObject({ grade: 3 })
    expect(root.ids).toHaveLength(5)
    const five: Answerer[] = (['steel', 'melody', 'hawk', 'radiance', 'shadow'] as BloodlineId[]).map((line) => answerer('warrior', { main: strand(line, 3) }))
    expect(unsolvedOrdeals(five, root)).toEqual([])
    expect(unsolvedOrdeals(five.slice(1), root)).toHaveLength(1)
  })

  it('mark the fight log, and fall to an answer', () => {
    const open = fight(party(), ['ironwall'])
    expect(open.victory).toBe(false)
    expect(open.log.some((entry) => entry.key === 'log.ordealOpen' && entry.params.ordeal === 'ironwall')).toBe(true)
    expect(open.log.some((entry) => entry.key === 'log.ordealOpen')).toBe(true)
    // The defeat names the trial, not the level (2026-12-12).
    expect(open.defeatReason).toBe('ordeal')
    expect(open.openOrdeals).toEqual({ ids: ['ironwall'], grade: 2 })
    const answered = fight(party({ 2: { main: strand('steel', 2) } }), ['ironwall'])
    expect(answered.openOrdeals).toBeUndefined()
    expect(answered.victory).toBe(true)
    expect(answered.log.some((entry) => entry.key === 'log.ordealAnswered')).toBe(true)
  })

  // A prepared party at the recommended level that answers every trial but one never wins.
  it('cannot be beaten with any one trial unanswered', () => {
    const parties = starterParties(2)
    const cases: [string, OrdealId][] = [['sunken_capital', 'undying'], ['sunken_capital', 'deepCurse'], ['coral_prison', 'mindControl'], ['coral_prison', 'ironwall'], ['starfall_forest', 'shadowVeil'], ['time_tomb', 'dragonFire']]
    for (const [id, drop] of cases) {
      const dungeon = dungeonById(id)
      const ordeal = dungeon.floors.at(-1)!.ordeals!
      const floors = dungeon.floors.map((floor, index, all) => index === all.length - 1 ? { ...floor, ordeals: { ...ordeal, ids: ordeal.ids.filter((entry) => entry !== drop) } } : floor)
      expect(starterWinRates(parties, id, dungeon.recommendedLevel, preparedLoadout(id, dungeon.recommendedLevel, floors), 2).mean, `${id} ${drop}`).toBe(0)
    }
  }, 120_000)

  it('bring their answerers in the auto formation, even below the strongest', () => {
    const strong = party().map(({ hero }) => ({ ...hero, level: 50 }))
    const extra = (id: string, classId: ClassId, blood: Hero['blood'], level = 41) => ({ ...createHero({ id, name: id, gender: 'female', classId, age: 25, level, potentials: stats, potential: 60 }), blood })
    const roster = [...strong, extra('g', 'cleric', { main: strand('grove', 2) }), extra('w', 'warrior', { main: strand('steel', 1) })]
    const slots = autoFormation(roster, new Set(), 'sunken_capital')
    expect(slots.map(({ id }) => id)).toContain('g')
    expect(slots.map(({ id }) => id)).not.toContain('w')
    // A young heir far below the dungeon is not dragged along.
    const young = autoFormation([...strong, extra('k', 'cleric', { main: strand('grove', 2) }, 15)], new Set(), 'sunken_capital')
    expect(young.map(({ id }) => id)).not.toContain('k')
    expect(slots).toHaveLength(5)
  })

  it('go on the late raid tiers and the deep abyss', () => {
    expect(raidOrdeal('lich', 2)).toEqual({})
    expect(raidOrdeal('lich', 3).ordeals).toMatchObject({ grade: 3 })
    expect(raidOrdeal('lich', 3).ordeals!.ids).toHaveLength(5)
    expect(abyssOrdeal(39)).toEqual({})
    expect(abyssOrdeal(41).ordeals).toMatchObject({ grade: 2 })
    expect(abyssOrdeal(41).ordeals!.ids).toHaveLength(1)
    expect(abyssOrdeal(45).ordeals!.ids).toHaveLength(2)
    expect(abyssOrdeal(60).ordeals!.grade).toBe(3)
    expect(abyssOrdeal(45)).toEqual(abyssOrdeal(45))
  })

  it('awaken lines at strength 3: shadow is never marked, melody keeps heads clear', () => {
    const report = runDungeon(party({ 0: { main: strand('shadow', 3) }, 1: { main: strand('shadow', 3) }, 2: { main: strand('shadow', 3) }, 3: { main: strand('shadow', 3) }, 4: { main: strand('melody', 3) } }), 'hill_cave', DEFAULT_TACTICS, 3, {}, {
      floors: [{ monsters: ['cave_boss'], scale: 3, bossTests: { markEvery: 2, markPower: 2, charmEvery: 3 } }],
    })
    if (!report.ok) throw new Error(report.error)
    expect(report.report.log.some((entry) => entry.key === 'log.mark')).toBe(false)
    expect(report.report.log.some((entry) => entry.key === 'log.charm')).toBe(false)
  })
})
