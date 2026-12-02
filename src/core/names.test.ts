import { describe, expect, it } from 'vitest'
import { names } from './data'
import { freshState, reduce } from './game'
import { distinctNames, takenNames } from './hero'

// More names, and no newcomer shares a name with anyone in the village (2026-12-02).
describe('hero names', () => {
  it('keeps a long list with no name repeated', () => {
    const all = [...names.male, ...names.female]
    expect(names.male.length).toBeGreaterThanOrEqual(200)
    expect(names.female.length).toBeGreaterThanOrEqual(200)
    expect(new Set(all).size).toBe(all.length)
  })

  it('renames a newcomer whose name is taken, keeping the gender', () => {
    const state = freshState(5, 1_700_000_000_000)
    const [first, second] = state.visitors
    const clash = { ...second!, name: first!.name }
    const [renamed] = distinctNames([clash], new Set([first!.name]), 9)
    expect(renamed!.name).not.toBe(first!.name)
    expect((names[clash.gender] as string[]).includes(renamed!.name)).toBe(true)
  })

  it('never brings an inn visitor named like a village hero', () => {
    const day = 24 * 60 * 60 * 1000
    let state = freshState(11, 1_700_000_000_000)
    let arrivals = 0
    for (const visitor of state.visitors.slice(0, 2)) state = reduce(state, { type: 'hire', id: visitor.id } as never)
    for (let n = 1; n <= 120; n++) {
      // Every hero takes a common name, so a careless batch would clash.
      const roster = state.roster.map((hero) => ({ ...hero, name: names[hero.gender][n % 50]! }))
      const before = state.innDay
      state = reduce({ ...state, roster }, { type: 'catchUp', now: 1_700_000_000_000 + n * day })
      // Only a new batch is checked: visitors already at the inn keep their names.
      if (state.innDay === before) continue
      arrivals += 1
      const taken = takenNames({ ...state, visitors: [] })
      const seen = state.visitors.map((hero) => hero.name)
      expect(seen.filter((name) => taken.has(name))).toEqual([])
      expect(new Set(seen).size).toBe(seen.length)
    }
    expect(arrivals).toBeGreaterThan(30)
  })
})
