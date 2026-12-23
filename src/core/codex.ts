import rules from '../data/codex.json'
import { masteryRules, totalStars } from './mastery'
import { chapters } from './chapters'
import { titleRules } from './titles'
import { classList, dungeons, endgameRules, giftRules, lootRules, monsters, specialDungeons, villageRules } from './data'
import type { GameState } from './game'
import type { DungeonReport, Gear } from './types'

export const codexEntries: Record<'monsters' | 'elites' | 'uniques' | 'sets' | 'gifts' | 'classes', string[]> = {
  monsters: monsters.map(({ id }) => id),
  elites: monsters.filter(({ boss }) => !boss).map(({ id }) => id),
  uniques: lootRules.uniques.map(({ id }) => id),
  sets: lootRules.sets.map(({ id }) => id),
  gifts: giftRules.gifts.map(({ id }) => id),
  classes: classList.map(({ id }) => id),
}
export const codexDungeons = [...dungeons, ...specialDungeons].map(({ id }) => id)
export type Codex = Record<keyof typeof codexEntries, string[]>
export const achievementRules = rules.achievements

export function readCodex(value: unknown): Codex {
  const source = value && typeof value === 'object' ? value as Partial<Codex> : {}
  return Object.fromEntries(Object.entries(codexEntries).map(([key, ids]) => {
    const items = source[key as keyof Codex]
    return [key, Array.isArray(items) ? [...new Set(items.filter((id) => ids.includes(id)))] : []]
  })) as Codex
}

export function readAchievements(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((id) => achievementRules.some((rule) => rule.id === id)))] : []
}

function add(codex: Codex, key: keyof Codex, id: string | undefined): Codex {
  return id && codexEntries[key].includes(id) && !codex[key].includes(id)
    ? { ...codex, [key]: [...codex[key], id] } : codex
}

export function recordEncounter(codex: Codex, report: DungeonReport): Codex {
  for (const floor of report.floors ?? []) for (const unit of floor) {
    if (unit.side !== 'enemy') continue
    codex = add(codex, 'monsters', unit.refId)
    if (unit.elite) codex = add(codex, 'elites', unit.refId)
  }
  for (const entry of report.log ?? []) if (entry.key === 'log.summon' && typeof entry.params.refs === 'string') {
    for (const ref of entry.params.refs.split(',')) codex = add(codex, 'monsters', ref)
  }
  return codex
}

function recordGear(codex: Codex, gear: readonly Gear[]) {
  for (const item of gear) codex = add(codex, 'uniques', item.unique)
  return codex
}

export function recordLoot<T extends { codex?: Codex }>(state: T, gear: readonly Gear[]): T {
  if (!state.codex) return state
  const codex = recordGear(state.codex, gear)
  return codex === state.codex ? state : { ...state, codex }
}

export function recordCollection(state: GameState): GameState {
  let codex = recordGear(state.codex, state.stash)
  for (const hero of [...state.roster, ...state.retirees.map(({ hero }) => hero)]) {
    codex = add(add(codex, 'classes', hero.classId), 'gifts', hero.gift)
    codex = recordGear(codex, hero.gear)
    const equipped = new Set(hero.gear.map(({ unique }) => unique))
    for (const set of lootRules.sets) {
      if (lootRules.uniques.filter(({ id, set: group }) => group === set.id && equipped.has(id)).length >= 3) {
        codex = add(codex, 'sets', set.id)
      }
    }
  }
  for (const grave of state.graveyard) codex = add(add(codex, 'classes', grave.classId), 'gifts', grave.gift)
  return codex === state.codex ? state : { ...state, codex }
}

export function recordDungeonClear(state: GameState, id: string): GameState {
  return codexDungeons.includes(id) && !state.cleared.includes(id) ? { ...state, cleared: [...state.cleared, id] } : state
}

export function restoreCollection(state: GameState): GameState {
  let next = recordLoot(recordCollection(state), [
    ...(state.shrine?.gear ?? []),
    ...state.loot.flatMap(({ gear }) => gear ? [gear] : []),
  ])
  for (const report of state.history.slice().reverse()) {
    next = { ...next, codex: recordEncounter(next.codex, report) }
    if (report.victory && report.dungeonId) next = recordDungeonClear(next, report.dungeonId)
  }
  if (state.raidKills > 0) next = recordDungeonClear(next, 'raid')
  if (state.invasion?.wins) next = recordDungeonClear(next, 'invasion')
  return next
}

// The longest line of parents and children on record. Someone whose parents
// are on no list any more still counts as their child.
function generations(people: { id: string; parents?: [string, string] }[]) {
  const ids = new Map(people.map((hero) => [hero.id, hero]))
  const depth = new Map<string, number>()
  const walk = (id: string): number => {
    const known = depth.get(id)
    if (known != null) return known
    // Held at one while its own line is walked, so a broken save cannot loop.
    depth.set(id, 1)
    const found = 1 + Math.max(0, ...(ids.get(id)?.parents ?? []).filter((parent) => parent !== id).map(walk))
    depth.set(id, found)
    return found
  }
  return Math.max(0, ...people.map(({ id }) => walk(id)))
}

const topLevel = (id: string) => villageRules.buildings.find((building) => building.id === id)?.levels.length ?? 0
const monumentTotal = endgameRules.monuments.list.reduce((sum, { stages }) => sum + stages.length, 0)

const highestTop = Math.max(...villageRules.buildings.map(({ levels }) => levels.length))

// What "all" means for each kind.
function allOf(kind: string): number {
  switch (kind) {
    case 'clears': return codexDungeons.length
    case 'stars': return starTotal()
    case 'titles': return titleRules.length
    case 'fullBuildings': return villageRules.buildings.length
    case 'chapters': return chapters.length
    case 'monuments': return monumentTotal
    default: return codexEntries[kind as keyof Codex].length
  }
}

// Every star there is: three for each dungeon with a star rule.
export const starTotal = () => Object.keys(masteryRules.rules).length * 3

export function achievementProgress(state: GameState, townLevel: number) {
  const people = [...state.roster, ...state.retirees.map(({ hero }) => hero), ...state.graveyard]
  const counts: Record<string, number> = {
    ...Object.fromEntries(Object.entries(state.codex).map(([key, value]) => [key, value.length])),
    clears: new Set(state.cleared).size,
    raids: state.raidKills,
    abyss: state.abyss.best,
    town: townLevel,
    heroes: state.roster.filter(({ condition }) => condition !== 'dead').length + state.retirees.length,
    // A building at its own top counts as high as any: the hall and the temple
    // stop at Lv2, which left "every building to Lv3" out of reach (2026-12-13).
    buildings: Math.min(...villageRules.buildings.map(({ id }) => {
      const level = state.buildings[id as keyof GameState['buildings']]
      return level >= topLevel(id) ? highestTop : level
    })),
    fullBuildings: villageRules.buildings.filter(({ id }) => state.buildings[id as keyof GameState['buildings']] >= topLevel(id)).length,
    titles: state.discoveredTitles.length,
    wins: Object.values(state.clears ?? {}).reduce((sum, count) => sum + count, 0),
    invasion: state.invasion?.wins ?? 0,
    chapters: state.chapter ?? 0,
    contracts: state.guild?.record ?? 0,
    monuments: Object.values(state.monuments).reduce((sum, stage) => sum + (stage ?? 0), 0),
    prosperity: state.prosperity,
    years: state.calendar.year,
    heroLevel: Math.max(0, ...[...state.roster, ...state.retirees.map(({ hero }) => hero)].map(({ level }) => level)),
    couples: Math.floor(people.filter((hero) => hero.spouseId || ('widowedAt' in hero && hero.widowedAt != null)).length / 2),
    children: people.filter(({ parents }) => parents?.length).length,
    retirees: state.retirees.length,
    houses: state.houses.length,
    marriage: Number(people.some((hero) => hero.spouseId || ('widowedAt' in hero && hero.widowedAt != null))),
    birth: Number(people.some(({ parents }) => parents?.length)),
    generations: generations([...people, ...(state.departed ?? [])]),
    legends: state.graveyard.filter(({ legend }) => legend).length,
    // Mastery stars across the village (Docs/combat-depth.md 8-5).
    stars: totalStars(state.mastery),
  }
  return achievementRules.map((rule) => {
    const current = counts[rule.kind] ?? 0
    const target = typeof rule.target === 'number' ? rule.target : allOf(rule.kind)
    const claimed = state.achievements.includes(rule.id)
    return { ...rule, current, target, claimed, ready: !claimed && current >= target }
  })
}

// Several rewards added up, for one notice or one button.
export function sumRewards(entries: readonly { reward: object }[]): Partial<Record<string, number>> {
  const total: Partial<Record<string, number>> = {}
  for (const { reward } of entries) for (const [key, amount] of Object.entries(reward)) total[key] = (total[key] ?? 0) + Number(amount)
  return total
}

export function claimAchievement(state: GameState, id: string, townLevel: number): GameState {
  const entry = achievementProgress(state, townLevel).find((rule) => rule.id === id)
  if (!entry || entry.claimed) return { ...state, notice: 'missing' }
  if (!entry.ready) return { ...state, notice: 'locked' }
  const { gold = 0, fame = 0, ...spoils } = entry.reward
  const vault = { ...state.vault }
  for (const [key, quantity] of Object.entries(spoils)) {
    vault[key as keyof typeof vault] += quantity ?? 0
  }
  return { ...state, notice: null, gold: state.gold + gold, fame: state.fame + fame, vault, achievements: [...state.achievements, id] }
}
