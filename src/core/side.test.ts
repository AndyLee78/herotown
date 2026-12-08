import { describe, expect, it } from 'vitest'
import en from '../locales/en.json'
import ko from '../locales/ko.json'
import { dungeons, monsterById, villageRules } from './data'
import { dungeonUnlocked, freshState } from './game'

// Side dungeons (Docs/dungeons.md, 2026-12-03): one more dungeon on each tier
// from 4 to 11 that opens with its tier and never holds the next one back.

const now = 1_800_000_000_000
const sides = dungeons.filter((entry) => entry.side)

describe('side dungeons', () => {
  it('adds one to every tier from 4 to 20', () => {
    expect(sides.map((entry) => entry.tier)).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20])
    for (const side of sides) {
      const main = dungeons.find((entry) => entry.tier === side.tier && !entry.side)!
      expect(side.recommendedLevel).toBe(main.recommendedLevel)
      expect(side.unlockTown).toBe(main.unlockTown)
    }
  })

  it('opens with its tier and is not needed for the next', () => {
    const base = freshState(3, now)
    const tier3 = dungeons.filter((entry) => entry.tier <= 3).map((entry) => entry.id)
    const state = { ...base, cleared: tier3, clears: Object.fromEntries(tier3.map((id) => [id, 3])) }
    expect(dungeonUnlocked(state, 'venom_marsh')).toBe(true)
    expect(dungeonUnlocked(state, 'goblin_warren')).toBe(true)
    expect(dungeonUnlocked({ ...state, cleared: [...tier3, 'venom_marsh'] }, 'bandit_fort')).toBe(true)
    expect(dungeonUnlocked({ ...state, cleared: [...tier3, 'goblin_warren'] }, 'bandit_fort')).toBe(false)
  })

  it('has names, drops and known monsters', () => {
    for (const side of sides) {
      expect(villageRules.drops[side.id as keyof typeof villageRules.drops], side.id).toBeDefined()
      for (const locale of [ko, en]) {
        const text = (locale.dungeon as Record<string, { name?: string; hint?: string }>)[side.id]
        expect(text?.name && text.hint, side.id).toBeTruthy()
      }
      const ids = side.floors.flatMap((floor) => floor.monsters)
      expect(ids.some((id) => monsterById(id).boss), side.id).toBe(true)
      for (const id of ids) {
        expect(monsterById(id).tier).toBe(side.tier)
        for (const locale of [ko, en]) expect((locale.enemy as Record<string, string>)[id], id).toBeTruthy()
      }
    }
  })
})
