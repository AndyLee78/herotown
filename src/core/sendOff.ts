import { isLegend } from './family'
import type { GameState } from './game'
import { recordDeparture } from './departed'
import { bequeathed } from './heirloom'

// Sending a retiree away for good, to free a room (Docs/retreat.md, 2026-12-21).

export type SendOffNote = 'legend' | 'expecting' | 'spouse' | 'child' | 'post' | 'coach' | 'mayor'

const kept = (gear: { recipeId: string }) => gear.recipeId !== 'starter'

// What the town loses with them, worst first, and how much gear stays behind.
export function sendOffNotes(state: GameState, id: string): { notes: SendOffNote[]; gear: number } {
  const retiree = state.retirees.find((entry) => entry.hero.id === id)
  if (!retiree) return { notes: [], gear: 0 }
  const { hero } = retiree
  const people = [...state.roster, ...state.retirees.map((entry) => entry.hero)]
  const notes: SendOffNote[] = []
  if (isLegend(hero)) notes.push('legend')
  if (hero.expecting) notes.push('expecting')
  if (hero.spouseId && people.some((entry) => entry.id === hero.spouseId)) notes.push('spouse')
  if (people.some((entry) => entry.parents?.includes(id))) notes.push('child')
  if (retiree.building) notes.push('post')
  if (state.posts?.coach === id) notes.push('coach')
  if (state.mayor?.id === id) notes.push('mayor')
  return { notes, gear: hero.gear.filter(kept).length }
}

// They leave the village, not for the graveyard; the family tree keeps the name. Bonds and marriages that
// point at them are cleared after every action (tidyFamily).
export function sendOff(state: GameState, id: string): GameState {
  const retiree = state.retirees.find((entry) => entry.hero.id === id)
  if (!retiree) return { ...state, notice: 'missing' }
  const left = bequeathed(state, retiree.hero, retiree.hero.gear)
  const posts = state.posts?.coach === id ? { ...state.posts, coach: undefined } : state.posts
  return {
    ...recordDeparture(state, retiree.hero),
    notice: null,
    retirees: state.retirees.filter((entry) => entry !== retiree),
    stash: left.length > 0 ? [...state.stash, ...left] : state.stash,
    ...(posts ? { posts } : {}),
  }
}
