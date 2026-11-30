import { describe, expect, it } from 'vitest'
import { chronicle } from './chronicle'
import { exportSave, freshState, importSave, reduce, type GameState } from './game'
import { createHero } from './hero'
import { bossSlayers, FIRST_BOSS_DUNGEON, loreDue } from './lore'
import en from '../locales/en.json'
import ko from '../locales/ko.json'

const now = 1_700_000_000_000

function hero(id: string) {
  return createHero({ id, name: id, gender: 'female', classId: 'warrior', age: 22, potentials: { str: 14, agi: 12, vit: 14, int: 10, wil: 10, wis: 10 }, level: 2, training: 1, personality: 'gentle' })
}

describe('the cave boss story (Docs/lore.md)', () => {
  const base: GameState = { ...freshState(3, now), roster: [hero('a')], firstHero: null }

  it('warns once a hero is hired and nothing else is open', () => {
    expect(loreDue({ ...base, roster: [] })).toBeNull()
    expect(loreDue({ ...base, firstHero: 'a' })).toBeNull()
    expect(loreDue(base)).toBe('cave.before')
    const told = reduce(base, { type: 'lore', id: 'cave.before' })
    expect(told.lore).toEqual(['cave.before'])
    expect(loreDue(told)).toBeNull()
    expect(reduce(told, { type: 'lore', id: 'cave.before' }).lore).toEqual(['cave.before'])
    expect(reduce(told, { type: 'lore', id: 'nonsense' }).lore).toEqual(['cave.before'])
  })

  it('thanks the heroes who cleared the cave, and only after the warning', () => {
    const slayer = chronicle(hero('b'), 'firstClear', now, { dungeon: FIRST_BOSS_DUNGEON })
    const won = { ...base, roster: [hero('a'), slayer], cleared: [FIRST_BOSS_DUNGEON], lore: ['cave.before' as const] }
    expect(loreDue(won)).toBe('cave.after')
    expect(bossSlayers(won).map((entry) => entry.id)).toEqual(['b'])
    expect(loreDue(reduce(won, { type: 'lore', id: 'cave.after' }))).toBeNull()
    // A save that cleared the cave before the story existed hears nothing.
    expect(loreDue({ ...won, lore: undefined })).toBeNull()
  })

  it('keeps what was told in a save', () => {
    const told = reduce(base, { type: 'lore', id: 'cave.before' })
    expect(importSave(exportSave(told), now).lore).toEqual(['cave.before'])
  })

  it('has a reply for every personality in both languages', () => {
    for (const locale of [ko, en]) {
      for (const beat of ['before', 'after'] as const) {
        for (const personality of ['social', 'loner', 'ambitious', 'gentle', 'hotheaded', 'timid']) {
          expect((locale.lore[beat].reply as Record<string, string>)[personality]).toBeTruthy()
        }
      }
    }
  })
})
