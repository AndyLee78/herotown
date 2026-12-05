import { describe, expect, it } from 'vitest'
import { freshState, type GameState } from '../../core/game'
import { openAll } from '../../core/unlocks'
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

  it('shows done work only on built buildings, and wishes over the fountain', () => {
    const state = town()
    const marks = buildingMarks(state, now + 24 * 3_600_000, ['alchemy', 'school'])
    expect(marks.alchemy).toEqual({ kind: 'done' })
    expect(marks.school).toBeUndefined()
    expect(marks.fountain?.kind).toBe('wish')
    expect(marks.fountain?.count).toBeGreaterThan(0)
  })

  it('shows nothing for a fountain the chain has not opened', () => {
    const state = freshState(3, now)
    expect(buildingMarks(state, now + 24 * 3_600_000, []).fountain).toBeUndefined()
  })
})
