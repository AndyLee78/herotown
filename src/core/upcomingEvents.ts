import { dungeonUnlocked, visitorCap, type GameState } from './game'
import { raidWeek } from './raid'

export type UpcomingEvent = {
  kind: 'expedition' | 'casualty' | 'build' | 'workshop' | 'visitor' | 'raid' | 'incident'
  at: number
  refId: string
}

export function upcomingEvents(state: GameState): UpcomingEvent[] {
  // A trip that brings home a fallen or badly hurt hero says so (2026-12-01).
  const events: UpcomingEvent[] = state.expeditions.map(({ id, returnAt, report }) => ({
    kind: report.conditions.some(({ condition }) => condition === 'dead' || condition === 'critical') ? 'casualty' : 'expedition',
    at: returnAt,
    refId: id,
  }))
  if (state.construction) events.push({ kind: 'build', at: state.construction.finishAt, refId: state.construction.id })
  for (const workshop of ['smith', 'alchemy', 'magic'] as const) {
    const job = state[workshop]
    if (job) events.push({ kind: 'workshop', at: job.finishAt, refId: workshop })
  }
  const cap = visitorCap(state.buildings.inn)
  if (cap > 0) {
    // The day's guests stay until the next dawn brings new ones (Docs/growth.md).
    events.push({ kind: 'visitor', at: state.nextVisitorAt, refId: String(state.visitorNonce + 1) })
  }
  if (!state.incident) events.push({ kind: 'incident', at: state.nextIncidentAt, refId: String(state.incidentNonce + 1) })
  if (dungeonUnlocked(state, 'raid')) {
    const date = new Date(state.lastTickAt)
    const days = ((8 - date.getDay()) % 7) || 7
    const at = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days).getTime()
    events.push({ kind: 'raid', at, refId: raidWeek(at) })
  }
  return events.filter(({ at }) => Number.isFinite(at) && at > state.lastTickAt).sort((a, b) => a.at - b.at)
}
