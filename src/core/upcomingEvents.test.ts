import { describe, expect, it } from 'vitest'
import { freshState, reduce } from './game'
import { upcomingEvents } from './upcomingEvents'
import { openAll } from './unlocks'

// Feature tests start with the whole unlock chain open (Docs/unlock.md).
const openFresh = (seed: number, at: number) => openAll(freshState(seed, at))

describe('upcoming events', () => {
  const now = new Date(2026, 10, 29, 23, 30).getTime()
  it('lists jobs and returns in time order with stable keys', () => {
    const base = openFresh(4, now)
    const sent = reduce(reduce({ ...base, roster: [base.visitors[0]!] }, { type: 'add', id: base.visitors[0]!.id }), { type: 'depart' })
    const events = upcomingEvents({
      ...sent, visitors: [], nextVisitorAt: now + 5_000,
      construction: { id: 'hall', finishAt: now + 6_000 },
      smith: { kind: 'craft', recipeId: 'iron.blade', gear: null, finishAt: now + 3_000 },
      alchemy: { potionId: 'heal', finishAt: now + 2_000 },
      magic: { trinketId: 'alert', finishAt: now + 4_000 },
    })
    expect(events.slice(0, 5).map(({ kind, refId }) => [kind, refId])).toEqual([
      ['workshop', 'alchemy'], ['workshop', 'smith'], ['workshop', 'magic'], ['visitor', '1'], ['build', 'hall'],
    ])
    expect(events.at(-2)).toEqual({ kind: 'expedition', at: sent.expeditions[0]!.returnAt, refId: sent.expeditions[0]!.id })
  })

  it('brings new guests at the next dawn and uses next Monday at local midnight', () => {
    const base = openFresh(4, now)
    const state = { ...base, fame: 100_000, promoted: 10 }
    // Guests stay the whole inn day (Docs/growth.md), so the next arrival is dawn.
    expect(upcomingEvents(state)).toEqual([
      { kind: 'raid', at: new Date(2026, 10, 30).getTime(), refId: '2026-11-30' },
      { kind: 'visitor', at: state.nextVisitorAt, refId: '1' },
      { kind: 'incident', at: state.nextIncidentAt, refId: '1' },
    ].sort((x, y) => x.at - y.at))
    expect(upcomingEvents({ ...state, lastTickAt: new Date(2026, 10, 30).getTime(), visitors: [], nextVisitorAt: now, nextIncidentAt: now })).toEqual([
      { kind: 'raid', at: new Date(2026, 11, 7).getTime(), refId: '2026-12-07' },
    ])
  })

  it('schedules the next incident only while there is no pending choice', () => {
    const state = { ...openFresh(4, now), incidentNonce: 3, nextIncidentAt: now + 500 }
    expect(upcomingEvents(state)[0]).toEqual({ kind: 'incident', at: now + 500, refId: '4' })
    const waiting = { ...state, incident: { id: 'rainyDay', actors: [], at: now, expiresAt: now + 1_000 } }
    expect(upcomingEvents(waiting).some(({ kind }) => kind === 'incident')).toBe(false)
  })
})
