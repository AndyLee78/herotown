import { describe, expect, it } from 'vitest'
import { classById, giftRules } from './data'
import { gainXp } from './dungeon'
import { forecastGift, giftMatches, inheritGift } from './family'
import { freshState, migrate } from './game'
import { createHero, withGiftPotentials } from './hero'
import { giftEffect, giftStageOf, heroSkillEffects } from './skills'
import type { ClassId, GiftId, GiftStage, Hero } from './types'

// Docs/bloodline.md 6.3: a gift both parents carry comes down a stage stronger.

const now = 1_700_000_000_000
const stats = { str: 16, agi: 14, vit: 16, int: 14, wil: 14, wis: 16 }

function hero(id: string, classId: ClassId, gift?: GiftId, giftStage?: GiftStage, extra: Partial<Hero> = {}): Hero {
  const starter = classById(classId).skills[0]!.id
  return createHero({ id, name: id, gender: 'female', classId, age: 25, potentials: stats, level: 12, training: 11, learned: [starter], personality: 'loner', gift, giftStage, ...extra })
}

describe('gift stages', () => {
  it('every gift has a stage 2 and 3 that keeps its stage-1 flags', () => {
    for (const entry of giftRules.gifts) {
      expect(entry.stages).toHaveLength(2)
      for (const [key, value] of Object.entries(entry.effect)) {
        if (typeof value === 'boolean') {
          expect(entry.stages.every((stage) => (stage as Record<string, unknown>)[key] === value)).toBe(true)
        }
      }
    }
    expect(giftEffect('twinStrike', 1)?.twinStrike).toBe(0.1)
    expect(giftEffect('twinStrike', 2)?.twinStrike).toBe(0.15)
    expect(giftEffect('twinStrike', 3)?.critDamage).toBe(0.2)
  })

  it('a stronger gift shows in the hero’s effects', () => {
    const one = heroSkillEffects(hero('a', 'archer', 'marksman'))
    const three = heroSkillEffects(hero('b', 'archer', 'marksman', 3))
    expect(three.crit).toBeGreaterThan(one.crit)
    expect(three.pierce).toBeGreaterThan(one.pierce)
  })

  it('a stage is kept through a save, and dropped without a gift', () => {
    const state = { ...freshState(5, now), roster: [hero('a', 'mage', 'lucky', 3), { ...hero('b', 'mage'), giftStage: 2 as GiftStage }] }
    const opened = migrate(JSON.parse(JSON.stringify(state)), now)
    expect(opened.roster[0]?.giftStage).toBe(3)
    expect(opened.roster[1]?.giftStage).toBeUndefined()
    expect(giftStageOf(opened.roster[1]!)).toBe(0)
  })

  it('a passed-down gift comes a stage higher than the parent’s', () => {
    const mother = hero('m', 'cleric', 'undying', 2)
    const father = { ...hero('f', 'warrior', 'undying'), gender: 'male' as const }
    const kids = Array.from({ length: 300 }, (_, index) => inheritGift(`kid-${index}`, mother, father)).filter((kid) => kid.gift === 'undying')
    // A rare fresh roll of the same gift stays at stage 1; every inherited one is stage 3.
    expect(kids.filter((kid) => kid.stage === 3).length).toBeGreaterThan(150)
    expect(kids.every((kid) => kid.stage === 3 || kid.stage === 1)).toBe(true)
    expect(kids.filter((kid) => kid.stage === 1).length).toBeLessThan(10)
    // From one parent it still grows a stage each generation.
    const single = Array.from({ length: 300 }, (_, index) => inheritGift(`kid-${index}`, mother, hero('g', 'warrior'))).filter((kid) => kid.gift === 'undying')
    expect(single.filter((kid) => kid.stage === 3).length).toBeGreaterThan(80)
    expect(single.every((kid) => kid.stage === 3 || kid.stage === 1)).toBe(true)
    const fromOne = Array.from({ length: 300 }, (_, index) => inheritGift(`kid-${index}`, hero('h', 'cleric', 'lucky'), hero('g', 'warrior'))).filter((kid) => kid.gift === 'lucky')
    expect(fromOne.filter((kid) => kid.stage === 2).length).toBeGreaterThan(80)
    const capped = inheritGift('kid-1', hero('x', 'cleric', 'lucky', 3), hero('y', 'cleric', 'lucky', 3))
    if (capped.gift === 'lucky') expect(capped.stage).toBe(3)
  })

  it('the matchmaking forecast names the gift, its stage and the odds', () => {
    const shared = forecastGift(hero('m', 'cleric', 'songbird'), hero('f', 'warrior', 'songbird'))
    expect(shared).toEqual([{ gift: 'songbird', stage: 2, chance: expect.closeTo(0.64, 5) }])
    const split = forecastGift(hero('m', 'cleric', 'songbird'), hero('f', 'warrior', 'lucky'))
    expect(split.map((entry) => entry.stage)).toEqual([2, 2])
    expect(split[0]!.chance).toBeCloseTo(0.32, 5)
    expect(forecastGift(hero('m', 'cleric'), hero('f', 'warrior'))).toEqual([])
    expect(forecastGift(hero('m', 'cleric', 'lucky', 2), hero('f', 'warrior'))).toEqual([{ gift: 'lucky', stage: 3, chance: giftRules.inherit }])
  })

  it('late bloomer and hero’s blood grow with the stage', () => {
    const late = (stage?: GiftStage) => gainXp({ ...hero('l', 'archer', 'lateBloomer', stage), level: 11 }, 100).xp
    // Stage 3 blooms from level 10, so already at 11.
    expect(late(3)).toBeGreaterThan(late(1))
    expect(withGiftPotentials(stats, 'heroBlood', 3).str).toBe(stats.str + giftRules.heroBloodByStage[2]!)
    expect(withGiftPotentials(stats, 'heroBlood').str).toBe(stats.str + giftRules.heroBloodByStage[0]!)
  })

  it('lists singles who share a gift, strongest child first', () => {
    const male = (id: string, gift?: GiftId, stage?: GiftStage, family?: string) => ({ ...hero(id, 'warrior', gift, stage), gender: 'male' as const, family })
    const female = (id: string, gift?: GiftId, stage?: GiftStage, family?: string) => hero(id, 'cleric', gift, stage, { family })
    const roster = [male('m1', 'lucky', undefined, 'A'), male('m2', 'songbird', 2, 'B'), female('f1', 'songbird', undefined, 'C'), female('f2', 'lucky', undefined, 'D'), female('f3', 'marksman', undefined, 'E')]
    const matches = giftMatches({ roster, proposals: [] }, now)
    expect(matches).toEqual([
      { manId: 'm2', womanId: 'f1', gift: 'songbird', stage: 3 },
      { manId: 'm1', womanId: 'f2', gift: 'lucky', stage: 2 },
    ])
    // Someone already proposing is left out.
    expect(giftMatches({ roster, proposals: [{ a: 'm2', b: 'f3', at: now }] }, now).map((match) => match.manId)).toEqual(['m1'])
  })
})
