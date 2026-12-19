import { describe, expect, it } from 'vitest'
import { freshState, type GameState } from '../../core/game'
import { openAll } from '../../core/unlocks'
import { createHero } from '../../core/hero'
import { buildingMarks, finishedWork } from './marks'

// Icons above buildings (Docs/layout.md 5C).

const now = 1_700_000_000_000

function town(extra: Partial<GameState> = {}): GameState {
  const base = openAll(freshState(3, now))
  return { ...base, buildings: { ...base.buildings, smith: 1, alchemy: 1, magic: 1, training: 1, guild: 1 }, ...extra }
}

describe('building icons', () => {
  it('marks work that ran to its end, not work cancelled early', () => {
    const before = town({ alchemy: { potionId: 'heal', finishAt: now - 1 }, magic: { trinketId: 'alert', finishAt: now + 60_000 } })
    const after = { ...before, alchemy: null, magic: null }
    expect(finishedWork(before, after, now)).toEqual(['alchemy'])
  })

  it('marks the building that went up and a finished drill', () => {
    const before = town({ construction: { id: 'market', finishAt: now - 5 } as GameState['construction'], drills: [{ heroId: 'a', finishAt: now - 5, xp: 10 }] })
    const after = { ...before, construction: null, drills: [] }
    expect(finishedWork(before, after, now).sort()).toEqual(['market', 'training'])
  })

  it('does not mark a workshop whose next queued job started with the same end', () => {
    const job = { potionId: 'heal' as const, finishAt: now - 1 }
    const state = town({ alchemy: job })
    expect(finishedWork(state, state, now)).toEqual([])
  })

  it('marks the school when a special lesson ends, not when a child gives it up', () => {
    const kid = createHero({ id: 'kid', name: 'kid', gender: 'male', classId: 'warrior', age: 6, potentials: { str: 12, agi: 12, vit: 12, int: 12, wil: 12, wis: 12 }, potential: 50 })
    const before = town({ roster: [{ ...kid, school: { seasons: 0, special: { stat: 'str', left: 1000, gain: 1, paid: 300 } } }] })
    const taught = { ...before, roster: [{ ...kid, potentials: { ...kid.potentials, str: 13 }, school: { seasons: 0 } }] }
    expect(finishedWork(before, taught, now)).toEqual(['school'])
    expect(finishedWork(before, { ...before, roster: [kid] }, now)).toEqual([])
  })

  it('shows done work only on built buildings, and wishes over the fountain', () => {
    const state = town()
    const marks = buildingMarks(state, now + 24 * 3_600_000, ['alchemy', 'school'])
    expect(marks.alchemy).toEqual({ kind: 'done' })
    expect(marks.school).toBeUndefined()
    expect(marks.fountain?.kind).toBe('wish')
    expect(marks.fountain?.count).toBeGreaterThan(0)
  })

  it('shows a treatment sign over the temple while heroes are treated or raised (2026-12-11)', () => {
    const base = town()
    const state = { ...base, buildings: { ...base.buildings, temple: 1 } }
    expect(buildingMarks(state, now, []).temple).toBeUndefined()
    const hero = (id: string) => createHero({ id, name: id, gender: 'female', classId: 'warrior', age: 25, potentials: { str: 10, agi: 10, vit: 10, int: 10, wil: 10, wis: 10 }, personality: 'timid' })
    const roster = [{ ...hero('a'), treatAt: now + 60_000 }, { ...hero('b'), condition: 'dead' as const, deaths: 1, resurrectAt: now + 60_000 }, hero('c')]
    expect(buildingMarks({ ...state, roster }, now, []).temple).toEqual({ kind: 'treat', count: 2 })
  })

  it('shows nothing for a fountain the chain has not opened', () => {
    const state = freshState(3, now)
    expect(buildingMarks(state, now + 24 * 3_600_000, []).fountain).toBeUndefined()
  })
})
