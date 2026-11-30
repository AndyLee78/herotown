import { describe, expect, it } from 'vitest'
import { CHRONICLE_CAP, chronicle, chronicleTrip } from './chronicle'
import { freshState, migrate, reduce } from './game'
import { createHero } from './hero'
import type { Hero } from './types'

// A hero's chronicle, star and nickname (2026-11-30).

const now = 1_700_000_000_000

function hero(id: string, level = 4): Hero {
  return createHero({ id, name: id, gender: 'female', classId: 'warrior', age: 22, potentials: { str: 14, agi: 12, vit: 14, int: 10, wil: 10, wis: 10 }, level, training: level - 1, personality: 'loner' })
}

describe('chronicle', () => {
  it('writes the day a hero joined', () => {
    const start = freshState(3, now)
    const hired = reduce(start, { type: 'hire', id: start.visitors[0]!.id, now })
    expect(hired.roster[0]!.chronicle?.[0]).toMatchObject({ kind: 'joined', at: now })
  })

  it('writes a first clear, a level milestone and a fall from one trip', () => {
    const before = hero('a', 9)
    const after = { ...before, clears: ['barrow'], level: 10, condition: 'dead' as const }
    const kinds = chronicleTrip(before, after, 'barrow', now).chronicle?.map((entry) => entry.kind)
    expect(kinds).toEqual(['firstClear', 'level', 'fell'])
    expect(chronicleTrip(before, before, 'barrow', now).chronicle).toBeUndefined()
  })

  it('keeps the last entries only, and survives a save', () => {
    let entry = hero('b')
    for (let index = 0; index < CHRONICLE_CAP + 5; index += 1) entry = chronicle(entry, 'level', now + index, { level: index })
    expect(entry.chronicle).toHaveLength(CHRONICLE_CAP)
    const state = { ...freshState(2, now), roster: [entry] }
    expect(migrate(JSON.parse(JSON.stringify(state)), now).roster[0]!.chronicle).toEqual(entry.chronicle)
  })
})

describe('star and nickname', () => {
  it('marks a favourite and names a hero, trimmed and short', () => {
    const state = { ...freshState(2, now), roster: [hero('c')] }
    const starred = reduce(state, { type: 'favorite', heroId: 'c', on: true })
    expect(starred.roster[0]!.favorite).toBe(true)
    expect(reduce(starred, { type: 'favorite', heroId: 'c', on: false }).roster[0]!.favorite).toBeUndefined()
    const named = reduce(state, { type: 'nickname', heroId: 'c', nickname: '  철벽의 방패지기 수호자님  ' })
    expect(named.roster[0]!.nickname).toBe('철벽의 방패지기 수호자님'.slice(0, 12))
    expect(reduce(named, { type: 'nickname', heroId: 'c', nickname: '   ' }).roster[0]!.nickname).toBeUndefined()
    const loaded = migrate(JSON.parse(JSON.stringify({ ...starred, roster: [{ ...starred.roster[0]!, nickname: 'Rock' }] })), now)
    expect(loaded.roster[0]).toMatchObject({ favorite: true, nickname: 'Rock' })
    expect(reduce(state, { type: 'favorite', heroId: 'nobody', on: true }).notice).toBe('missing')
  })
})
