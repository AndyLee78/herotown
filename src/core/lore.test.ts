import { describe, expect, it } from 'vitest'
import { chronicle } from './chronicle'
import { exportSave, freshState, importSave, migrate, reduce, type GameState } from './game'
import { createHero } from './hero'
import { beatFor, bossSlayers, FIRST_BOSS_DUNGEON, loreArchive, loreDue, slayersOf, STORY_DUNGEONS } from './lore'
import en from '../locales/en.json'
import ko from '../locales/ko.json'

const now = 1_700_000_000_000

function hero(id: string) {
  return createHero({ id, name: id, gender: 'female', classId: 'warrior', age: 22, potentials: { str: 14, agi: 12, vit: 14, int: 10, wil: 10, wis: 10 }, level: 2, training: 1, personality: 'gentle' })
}

describe('the village story (Docs/lore.md)', () => {
  const base: GameState = { ...freshState(3, now), roster: [hero('a')], firstHero: null, lore: [] }

  it('warns of the cave once a hero is hired and nothing else is open', () => {
    expect(loreDue({ ...base, roster: [] })).toBeNull()
    expect(loreDue({ ...base, firstHero: 'a' })).toBeNull()
    expect(loreDue(base)).toBe('cave.before')
    const told = reduce(base, { type: 'lore', id: 'cave.before' })
    expect(told.lore).toEqual(['cave.before'])
    expect(loreDue(told)).toBeNull()
    expect(reduce(told, { type: 'lore', id: 'cave.before' }).lore).toEqual(['cave.before'])
    expect(reduce(told, { type: 'lore', id: 'nonsense' }).lore).toEqual(['cave.before'])
  })

  it('tells each first clear in story order, one at a time', () => {
    const slayer = chronicle(hero('b'), 'firstClear', now, { dungeon: FIRST_BOSS_DUNGEON })
    let state: GameState = { ...base, roster: [hero('a'), slayer], cleared: ['abandoned_mine', FIRST_BOSS_DUNGEON, 'moss_path'], lore: ['cave.before'] }
    expect(loreDue(state)).toBe('cave.after')
    expect(bossSlayers(state).map((entry) => entry.id)).toEqual(['b'])
    state = reduce(state, { type: 'lore', id: 'cave.after' })
    expect(loreDue(state)).toBe('clear.moss_path')
    state = reduce(state, { type: 'lore', id: 'clear.moss_path' })
    expect(loreDue(state)).toBe('clear.abandoned_mine')
    state = reduce(state, { type: 'lore', id: 'clear.abandoned_mine' })
    expect(loreDue(state)).toBeNull()
    expect(slayersOf(state, 'moss_path').map((entry) => entry.id)).toEqual(['a'])
  })

  it('counts what an older save had cleared as told, but keeps it to read', () => {
    const old = JSON.parse(JSON.stringify({ ...base, lore: undefined, cleared: [FIRST_BOSS_DUNGEON, 'moss_path'], version: 34 }))
    const loaded = migrate(old, now)
    expect(loaded.lore).toEqual(['cave.before', 'cave.after', 'clear.moss_path'])
    expect(loreDue(loaded)).toBeNull()
    expect(loreDue({ ...loaded, cleared: [...loaded.cleared, 'abandoned_mine'] })).toBe('clear.abandoned_mine')
    expect(loreArchive({ ...loaded, lore: [] })).toEqual(['cave.before', 'cave.after', 'clear.moss_path'])
    expect(migrate(JSON.parse(JSON.stringify({ ...base, lore: undefined, version: 34 })), now).lore).toEqual([])
  })

  it('keeps what was told in a save', () => {
    const told = reduce(base, { type: 'lore', id: 'cave.before' })
    expect(importSave(exportSave(told), now).lore).toEqual(['cave.before'])
  })

  it('has every scene, rumour and reply in both languages', () => {
    const personalities = ['social', 'loner', 'ambitious', 'gentle', 'hotheaded', 'timid']
    for (const locale of [ko, en]) {
      const lore = locale.lore as unknown as {
        before: { reply: Record<string, string> }
        clear: Record<string, { title: string; rumor: string; lines: Record<string, string> }>
        replies: Record<string, Record<string, string>>
      }
      for (const personality of personalities) {
        expect(lore.before.reply[personality]).toBeTruthy()
        for (const index of ['0', '1', '2']) expect(lore.replies[personality]?.[index]).toBeTruthy()
      }
      for (const id of STORY_DUNGEONS) {
        const scene = lore.clear[id]
        expect(scene?.title && scene.rumor && scene.lines['0'] && scene.lines['1'], `${id}`).toBeTruthy()
        expect(beatFor(id)).toBe(id === FIRST_BOSS_DUNGEON ? 'cave.after' : `clear.${id}`)
      }
    }
  })
})
