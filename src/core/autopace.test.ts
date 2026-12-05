import { describe, expect, it } from 'vitest'
import { dungeonById, lifeRules, villageRules } from './data'
import { tripFatigue } from './dungeon'
import { autoRunMs, freshState, reduce, type GameState } from './game'
import { createHero } from './hero'
import type { ClassId, Hero } from './types'
import { openAll } from './unlocks'

// Feature tests start with the whole unlock chain open (Docs/unlock.md).
const openFresh = (seed: number, at: number) => openAll(freshState(seed, at))

// Deeper dungeons tire heroes more, and an auto run there takes longer
// (2026-12-01).

const now = 1_700_000_000_000
const stats = { str: 30, agi: 26, vit: 30, int: 26, wil: 26, wis: 30 }

function hero(id: string, classId: ClassId, level = 30): Hero {
  return createHero({ id, name: id, gender: 'male', classId, age: 26, potentials: stats, level, training: level - 1 })
}

function village(dungeonId: string): GameState {
  const base = openFresh(5, now)
  let state: GameState = { ...base, buildings: { ...base.buildings, guild: 1 }, cleared: [dungeonId], roster: [hero('w', 'warrior'), hero('c', 'cleric'), hero('a', 'archer')] }
  for (const id of ['w', 'c', 'a']) state = reduce(state, { type: 'add', id })
  state = reduce(reduce(state, { type: 'auto', enabled: true }), { type: 'autoDungeon', id: dungeonId })
  return { ...state, calendar: { ...state.calendar, intoSeasonMs: 0 } }
}

describe('fatigue and auto runs by depth', () => {
  it('tires heroes more the deeper the dungeon, through the last tier', () => {
    const gains = Array.from({ length: 11 }, (_, index) => tripFatigue(index + 1))
    for (let index = 1; index < gains.length; index += 1) expect(gains[index]).toBeGreaterThan(gains[index - 1]!)
    expect(tripFatigue(11)).toBe(lifeRules.fatigue.gainByTier[10])
  })

  it('takes longer for an auto run in a deeper dungeon', () => {
    expect(autoRunMs('hill_cave')).toBe(villageRules.auto.runMs)
    expect(autoRunMs('dragon_nest')).toBeGreaterThan(autoRunMs('hill_cave'))
    expect(autoRunMs('demon_throne')).toBeGreaterThan(autoRunMs('dragon_nest'))
    expect(dungeonById('demon_throne').tier).toBe(11)
  })

  it('runs a deep dungeon less often in the same time', () => {
    const span = villageRules.auto.runMs * 6
    const shallow = reduce(village('hill_cave'), { type: 'catchUp', now: now + span })
    const deep = reduce(village('venom_marsh'), { type: 'catchUp', now: now + span })
    expect(shallow.auto.nonce ?? 0).toBeGreaterThan(deep.auto.nonce ?? 0)
    expect(deep.auto.nonce ?? 0).toBeGreaterThan(0)
  })
})
