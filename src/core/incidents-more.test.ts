import { describe, expect, it } from 'vitest'
import en from '../locales/en.json'
import ko from '../locales/ko.json'
import { timeRules } from './data'
import { freshState, reduce, type GameState } from './game'
import { advanceIncident, incidentDefinitions } from './incidents'

// The second batch of incidents (Docs/incidents.md, 2026-12-03): seasons,
// town level, personalities, couples, elders and chains.

const now = 1_800_000_000_000
const season = timeRules.seasonMs

function village(patch: Partial<GameState> = {}): GameState {
  const state = freshState(9, now)
  return { ...state, roster: state.visitors.slice(0, 3), visitors: [], nextIncidentAt: now, ...patch }
}

// Everything but the listed incidents counts as recently seen.
function only(state: GameState, ids: string[]): GameState {
  return { ...state, recentIncidents: incidentDefinitions.map(({ id }) => id).filter((id) => !ids.includes(id)) }
}

describe('more village incidents', () => {
  it('has text for every choice and outcome in both languages', () => {
    for (const locale of [ko, en]) {
      const events = locale.incidents.events as Record<string, { title: string; story: string; choices: Record<string, Record<string, string>> }>
      for (const definition of incidentDefinitions) {
        const text = events[definition.id]
        expect(text?.title, definition.id).toBeTruthy()
        expect(text?.story, definition.id).toBeTruthy()
        for (const choice of definition.choices) {
          const lines = text!.choices[choice.id]
          expect(lines?.label, `${definition.id}.${choice.id}`).toBeTruthy()
          for (let branch = 0; branch < Math.max(1, choice.outcomes?.length ?? 0); branch += 1) {
            expect(lines?.[`result${branch}`], `${definition.id}.${choice.id}.result${branch}`).toBeTruthy()
          }
        }
      }
    }
  })

  it('keeps seasonal incidents to their season', () => {
    const spring = only(village({ gold: 100 }), ['springPlanting', 'winterCold'])
    expect(advanceIncident(spring, now).incident?.id).toBe('springPlanting')
    const winter = { ...spring, calendar: { ...spring.calendar, season: 'winter' as const } }
    expect(advanceIncident(winter, now).incident?.id).toBe('winterCold')
  })

  it('picks a hero with the right personality', () => {
    const base = village()
    const roster = base.roster.map((hero, index) => ({ ...hero, personality: index === 1 ? 'timid' as const : 'gentle' as const }))
    const next = advanceIncident(only({ ...base, roster }, ['timidNight']), now)
    expect(next.incident).toMatchObject({ id: 'timidNight', actors: [roster[1]!.id] })
    const none = advanceIncident(only({ ...base, roster: roster.map((hero) => ({ ...hero, personality: 'gentle' as const })) }, ['timidNight']), now)
    expect(none.incident).toBeNull()
  })

  it('brings a couple together for their anniversary', () => {
    const base = village()
    const [a, b] = base.roster
    const roster = base.roster.map((hero) => (hero.id === a!.id ? { ...hero, spouseId: b!.id } : hero.id === b!.id ? { ...hero, spouseId: a!.id } : hero))
    const next = advanceIncident(only({ ...base, roster }, ['anniversary']), now)
    expect(next.incident?.id).toBe('anniversary')
    expect(new Set(next.incident!.actors)).toEqual(new Set([a!.id, b!.id]))
  })

  it('opens a follow-up once, after the first choice', () => {
    const base = { ...village({ gold: 200 }), incidentFlags: [] }
    expect(advanceIncident(only(base, ['travelerGift']), now).incident).toBeNull()
    const waiting = { ...base, incident: { id: 'oldTraveler', actors: [], at: now, expiresAt: now + season }, incidentNonce: 1, lastTickAt: now }
    const hosted = reduce(waiting, { type: 'resolveIncident', choice: 'host' })
    expect(hosted.incidentFlags).toContain('travelerHosted')
    const back = advanceIncident(only({ ...hosted, nextIncidentAt: now }, ['travelerGift']), now)
    expect(back.incident?.id).toBe('travelerGift')
    const thanked = reduce({ ...back, lastTickAt: now }, { type: 'resolveIncident', choice: 'listen' })
    expect(thanked.incidentFlags).toContain('travelerThanked')
    expect(advanceIncident(only({ ...thanked, nextIncidentAt: now }, ['travelerGift']), now).incident).toBeNull()
  })

  it('waits for the town level before the map and the cave', () => {
    const base = only(village({ gold: 200 }), ['mysteriousMap', 'crystalCave'])
    expect(advanceIncident(base, now).incident).toBeNull()
  })
})
