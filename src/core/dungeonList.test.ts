import { describe, expect, it } from 'vitest'
import { dungeons } from './data'
import { dungeonGroups } from './dungeonList'
import { dungeonUnlocked, freshState } from './game'
import { openAll } from './unlocks'

const tiers = (list: { tier: number }[]) => [...new Set(list.map((entry) => entry.tier))]

describe('dungeon list', () => {
  it('shows a new village the open tier and the next one only', () => {
    const { done, now, far } = dungeonGroups(openAll(freshState(1, 0)))
    expect(done).toEqual([])
    expect(tiers(now)).toEqual([1, 2])
    expect(done.length + now.length + far.length).toBe(dungeons.length)
  })

  it('folds the low tiers already cleared, never one still to clear', () => {
    const base = openAll(freshState(1, 0))
    const low = dungeons.filter((entry) => entry.tier <= 6)
    const skipped = low.find((entry) => entry.side)!.id
    const clears = Object.fromEntries(low.map((entry) => [entry.id, 99]))
    const state = { ...base, fame: 99_999, cleared: low.map((entry) => entry.id).filter((id) => id !== skipped), clears, clearCounts: clears } as typeof base
    const { done, now } = dungeonGroups(state)
    const top = Math.max(...dungeons.filter((entry) => dungeonUnlocked(state, entry.id)).map((entry) => entry.tier))
    expect(top).toBeGreaterThan(5)
    // The tiers just before the highest one lead up to it.
    expect(now.some((entry) => entry.tier === top - 1) && now.some((entry) => entry.tier === top - 2)).toBe(true)
    expect(done.length).toBeGreaterThan(2)
    expect(done.every((entry) => entry.tier <= top - 3 && state.cleared.includes(entry.id))).toBe(true)
    expect(now.map((entry) => entry.id)).toContain(skipped)
  })
})
