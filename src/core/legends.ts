import { legendsRules } from './data'
import { retireeBonus } from './retiree'
import { ancestorsOf, isLegend } from './family'
import type { GameState } from './game'
import type { Gear, Hero } from './types'

// The hall of fame (Docs/legends.md): legends of the past and retired legends
// still in town, a blessing on their descendants, and heirlooms on display.

export type Shrine = { gear: Gear[]; honoured: string[] }

function level(state: GameState): number {
  return Math.min(legendsRules.shrineSlots.length, state.buildings.legends ?? 0)
}

// Retired heroes who already count as legends; they join the hall with it built.
export function livingLegends(state: GameState): Hero[] {
  return level(state) < 1 ? [] : (state.retirees ?? []).map((retiree) => retiree.hero).filter(isLegend)
}

export function isLegendId(state: GameState, id: string): boolean {
  return state.graveyard.some((grave) => grave.id === id && grave.legend) || livingLegends(state).some((hero) => hero.id === id)
}

// The share added to attack for a hero with a legend among their forebears.
export function blessing(state: GameState, hero: Hero): number {
  const lvl = level(state)
  if (lvl < 1 || !ancestorsOf(state, hero.id, 3).some((ancestor) => isLegendId(state, ancestor.id))) {
    return 0
  }
  return legendsRules.blessing[lvl - 1]! + retireeBonus(state, 'legends')
}

export function shrineSlots(state: GameState): number {
  const lvl = level(state)
  return lvl < 1 ? 0 : legendsRules.shrineSlots[lvl - 1]!
}

// How many times the plain morale and fame a piece is worth on display: by
// grade, enhancing and the generations it has passed through (2026-12-21).
export function heirloomWorth(item: Gear): number {
  const rules = legendsRules.shrineWorth
  const grade = item.slot === 'trinket' ? rules.trinket : rules.grade[item.grade]
  const worth = grade + item.enhance * rules.perEnhance + Math.max(0, (item.heirloom?.generations ?? 1) - 1) * rules.perGeneration
  return Math.min(rules.max, Math.round(worth * 100) / 100)
}

export function displayMorale(item: Gear): number {
  return heirloomWorth(item) * legendsRules.shrineMorale
}

// Fame for putting a piece on display; 0 once it has been honoured.
export function displayFame(state: Pick<GameState, 'shrine'>, item: Gear): number {
  return state.shrine?.honoured.includes(item.id) ? 0 : Math.round(heirloomWorth(item) * legendsRules.shrineFame)
}

// Each heirloom on display raises the level spirits settle back to.
export function shrineMorale(state: GameState): number {
  // Only while the hall stands, and only as many as it has room for (review 4c3aec1).
  const sum = (state.shrine?.gear ?? []).slice(0, shrineSlots(state)).reduce((total, item) => total + displayMorale(item), 0)
  return Math.round(sum * 100) / 100
}

// A loaded display with more pieces than the hall has room for sends the
// rest back to the stash.
export function fitShrine(state: GameState): GameState {
  const shrine = state.shrine
  if (!shrine || shrine.gear.length <= shrineSlots(state)) {
    return state
  }
  const room = shrineSlots(state)
  return { ...state, shrine: { ...shrine, gear: shrine.gear.slice(0, room) }, stash: [...state.stash, ...shrine.gear.slice(room)] }
}

export function enshrine(state: GameState, gearId: string): GameState {
  if (level(state) < 1) {
    return { ...state, notice: 'noLegends' }
  }
  const item = state.stash.find((gear) => gear.id === gearId)
  if (!item || !item.heirloom) {
    return { ...state, notice: 'missing' }
  }
  const shrine = state.shrine ?? { gear: [], honoured: [] }
  if (shrine.gear.length >= shrineSlots(state)) {
    return { ...state, notice: 'shrineFull' }
  }
  // Fame for honouring a piece comes once, however often it goes back on display.
  const first = !shrine.honoured.includes(item.id)
  return {
    ...state,
    notice: null,
    fame: state.fame + displayFame(state, item),
    stash: state.stash.filter((gear) => gear.id !== gearId),
    shrine: { gear: [...shrine.gear, item], honoured: first ? [...shrine.honoured, item.id] : shrine.honoured },
  }
}

export function unshrine(state: GameState, gearId: string): GameState {
  const shrine = state.shrine
  const item = shrine?.gear.find((gear) => gear.id === gearId)
  if (!shrine || !item) {
    return { ...state, notice: 'missing' }
  }
  return { ...state, notice: null, stash: [...state.stash, item], shrine: { ...shrine, gear: shrine.gear.filter((gear) => gear.id !== gearId) } }
}
