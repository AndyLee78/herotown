import { describe, expect, it } from 'vitest'
import { calloutFor } from './battleCallout'

// Callouts for the big moments of a fight (2026-12-01).
describe('battle callouts', () => {
  it('calls out traps, status effects and boss moves', () => {
    expect(calloutFor({ type: 'trap', log: 0, downs: [] })).toMatchObject({ key: 'trap', tone: 'danger' })
    expect(calloutFor({ type: 'status', targetId: 'a', status: 'poison', on: true, log: 0, downs: [] })).toMatchObject({ key: 'status.poison', tone: 'status', targetId: 'a' })
    expect(calloutFor({ type: 'charge', actorId: 'boss', log: 0, downs: [] })).toMatchObject({ key: 'charge', tone: 'danger' })
    expect(calloutFor({ type: 'interrupt', actorId: 'r', targetId: 'boss', log: 0, downs: [] })).toMatchObject({ key: 'interrupt', tone: 'good' })
    expect(calloutFor({ type: 'phase', actorId: 'boss', phase: 2, log: 0, downs: [] })).toMatchObject({ key: 'phase', phase: 2 })
  })

  it('stays quiet for ordinary blows and a status wearing off', () => {
    expect(calloutFor({ type: 'attack', actorId: 'a', hits: [], log: 0, downs: [] })).toBeNull()
    expect(calloutFor({ type: 'status', targetId: 'a', status: 'slow', on: false, log: 0, downs: [] })).toBeNull()
    expect(calloutFor({ type: 'heal', actorId: 'a', targetId: 'b', amount: 5, log: 0, downs: [] })).toBeNull()
  })
})
