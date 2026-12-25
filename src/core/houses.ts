import data from '../data/houses.json'
import { dungeonById, familyRules } from './data'
import { isLegend } from './family'
import type { GameState } from './game'
import { affordable, bedCount, pay, townLevelOf, type Cost } from './game'
import { estateOnRoad, lodgeBeds, placeEstate } from './layout'
import { bloodRules } from './blood'
import type { BloodlineId, Hero } from './types'

// Houses and their estates (Docs/bloodline.md 5, stage G2, 2026-12-04).
// A married man founds a house on a plot of the family district, picks a
// crest and a bloodline, and builds the house's own estate there. Estates
// give the house's people their own beds and cap the crest stage; the stage
// grows from the house's fame (births, grown children, feats, legends).

export const houseRules = data as {
  unlockTown: number
  plots: { town: number; count: number }[]
  found: { gold: number }
  // The share of what the estate cost that comes back when a house is dissolved.
  dissolve: { refund: number }
  estate: (Cost & { level: number; ms: number; beds: number })[]
  fame: { birth: number; adult: number; perTier: number; legend: number }
  stages: number[]
  crest: { colors: string[]; patterns: string[] }
  bloodlines: BloodlineId[]
  perks: {
    passive: Partial<Record<BloodlineId, Record<string, number>>>
    bond: Partial<Record<BloodlineId, Record<string, number>>>
    skill: Partial<Record<BloodlineId, Record<string, number>>>
    skillLevel: number
    secret: { share: number; tests: Partial<Record<BloodlineId, string[]>> }
    heirloomGenerations: number
  }
  annexes: { estate: number; ids: string[]; shrine: number; hall: { drillXp: number; skill: number }; library: number }
  foundable: BloodlineId[]
}

export type Crest = { color: number; pattern: string }
export type House = {
  id: string
  name: string
  founderId: string
  crest: Crest
  bloodline: BloodlineId
  plot: number
  estate: number
  foundedAt: number
  // The annex chosen at estate Lv3 (Docs/bloodline.md 5.1).
  annex?: AnnexId
}
export type AnnexId = 'shrine' | 'hall' | 'library'
export type EstateWork = { houseId: string; finishAt: number }

export const MAX_ESTATE = houseRules.estate.length
export const MAX_STAGE = houseRules.stages.length

export function districtOpen(state: GameState): boolean {
  return townLevelOf(state).level >= houseRules.unlockTown
}

// When the district opens, one more east strip is cleared for free, and every
// house has its estate on the grid (Docs/layout.md L9). Run after each
// action and when a save is read; changes nothing once settled.
export function settleDistrict(state: GameState): GameState {
  const houses = state.houses ?? []
  const open = districtOpen(state)
  const ids = new Set(houses.map((house) => house.id))
  // A state held in memory from before L9 (a page hot-reloaded in dev) has no list yet.
  const estates = state.layout.estates ?? []
  const stale = estates.some((estate) => !ids.has(estate.houseId))
  const homeless = houses.filter((house) => !estates.some((estate) => estate.houseId === house.id))
  if ((!open || state.layout.land.district) && !stale && homeless.length === 0 && state.layout.estates) return state
  let layout = { ...state.layout, estates }
  if (open && !layout.land.district) layout = { ...layout, land: { ...layout.land, district: true } }
  if (stale) layout = { ...layout, estates: layout.estates.filter((estate) => ids.has(estate.houseId)) }
  for (const house of homeless) layout = placeEstate(layout, house.id) ?? layout
  return { ...state, layout }
}

export function plotCount(state: GameState): number {
  const level = townLevelOf(state).level
  return houseRules.plots.filter((entry) => entry.town <= level).reduce((count, entry) => Math.max(count, entry.count), 0)
}

export function houseByName(state: GameState, name: string | undefined): House | undefined {
  return name == null ? undefined : (state.houses ?? []).find((house) => house.name === name)
}

// Where a hero sleeps: a wife lives in her husband's house; everyone else in
// the house of their own name.
export function homeOf(state: GameState, hero: Hero): House | undefined {
  if (hero.gender === 'female' && hero.spouseId) {
    const husband = state.roster.find((other) => other.id === hero.spouseId)
    if (husband) {
      return houseByName(state, husband.family)
    }
  }
  return houseByName(state, hero.family)
}

// A married grown man whose name is not yet a house may found one.
export function canFound(state: GameState, hero: Hero): boolean {
  return (
    hero.gender === 'male' &&
    hero.spouseId != null &&
    hero.condition !== 'dead' &&
    hero.age >= familyRules.adultAge &&
    houseByName(state, hero.family ?? hero.name) == null
  )
}

// The house a man may join through this wife (Docs/bloodline.md, 2026-12-25):
// she is of a standing house, and he has no house of his own name.
export function joinableHouse(state: GameState, man: Hero, wife: Hero): House | undefined {
  if (man.gender !== 'male' || wife.gender !== 'female' || man.condition === 'dead') return undefined
  const house = houseByName(state, wife.family)
  return house && man.family !== house.name && houseByName(state, man.family ?? man.name) == null ? house : undefined
}

export function withHouse(man: Hero, house: House): Hero {
  return { ...man, family: house.name, joined: man.family != null ? { from: man.family } : {} }
}

// A husband already wed joins his wife's house. Children born or on the way keep their name.
export function joinHouse(state: GameState, heroId: string): GameState {
  const man = state.roster.find((hero) => hero.id === heroId)
  const wife = man?.spouseId ? state.roster.find((hero) => hero.id === man.spouseId) : undefined
  const house = man && wife ? joinableHouse(state, man, wife) : undefined
  if (!house) return { ...state, notice: 'missing' }
  return { ...state, notice: null, roster: state.roster.map((hero) => (hero.id === heroId ? withHouse(hero, house) : hero)) }
}

export function freePlots(state: GameState): number[] {
  const taken = new Set((state.houses ?? []).map((house) => house.plot))
  return Array.from({ length: plotCount(state) }, (_, index) => index).filter((plot) => !taken.has(plot))
}

// A founder who already carries a line (a noble visitor) founds his house on it,
// dragon blood included; others pick a line open to founding.
export function foundingLines(hero: Hero): BloodlineId[] {
  const own = hero.blood?.main?.id
  return own ? [own] : (houseRules.foundable as BloodlineId[])
}

// Each crest stage adds to a child's potential (Docs/bloodline.md 6.1).
export function crestPotential(state: GameState, house: House | undefined): number {
  return house ? houseStage(state, house) * bloodRules.crestPotential : 0
}

export function foundHouse(state: GameState, heroId: string, crest: Crest, bloodline: BloodlineId, now: number): GameState {
  const hero = state.roster.find((entry) => entry.id === heroId)
  if (!hero) {
    return { ...state, notice: 'missing' }
  }
  if (!districtOpen(state)) {
    return { ...state, notice: 'locked' }
  }
  if (!canFound(state, hero) || !foundingLines(hero).includes(bloodline) || !houseRules.crest.patterns.includes(crest.pattern) || crest.color < 0 || crest.color >= houseRules.crest.colors.length) {
    return { ...state, notice: 'missing' }
  }
  const plot = freePlots(state)[0]
  if (plot == null) {
    return { ...state, notice: 'beds' }
  }
  if (state.gold < houseRules.found.gold) {
    return { ...state, notice: 'poor' }
  }
  const name = hero.family ?? hero.name
  const house: House = { id: `house-${(state.houses ?? []).length + 1}-${plot}`, name, founderId: hero.id, crest: { color: crest.color, pattern: crest.pattern }, bloodline, plot, estate: 0, foundedAt: now }
  // The estate takes its ground on the grid now (Docs/layout.md L9).
  const layout = placeEstate(settleDistrict(state).layout, house.id)
  if (!layout) {
    return { ...state, notice: 'estateRoom' }
  }
  return {
    ...state,
    layout,
    notice: null,
    gold: state.gold - houseRules.found.gold,
    // The founding couple take up the line at level 1; a wife keeps her own line if she has one.
    roster: state.roster.map((entry) => {
      if (entry.id === hero.id) return { ...entry, family: name, joined: undefined, blood: withMain(entry, bloodline) }
      if (entry.id === hero.spouseId && !entry.blood?.main) return { ...entry, blood: withMain(entry, bloodline) }
      return entry
    }),
    houses: [...(state.houses ?? []), house],
  }
}

export function estateCost(level: number) {
  return houseRules.estate.find((entry) => entry.level === level)
}

export function startEstate(state: GameState, houseId: string, now: number): GameState {
  const house = (state.houses ?? []).find((entry) => entry.id === houseId)
  if (!house) {
    return { ...state, notice: 'missing' }
  }
  if (state.estateWork) {
    return { ...state, notice: 'building' }
  }
  // Builders need a road to the estate's door, as for any building (L9).
  const spot = state.layout.estates.find((estate) => estate.houseId === houseId)
  if (spot && !estateOnRoad(state.layout, spot)) {
    return { ...state, notice: 'noRoad' }
  }
  const cost = estateCost(house.estate + 1)
  if (!cost) {
    return { ...state, notice: 'maxLevel' }
  }
  if (!affordable(state, cost)) {
    return { ...state, notice: 'resources' }
  }
  return { ...pay(state, cost), estateWork: { houseId, finishAt: now + cost.ms } }
}

// What dissolving a house gives back, and how many more village beds its people
// would need (Docs/bloodline.md, 2026-12-12).
export function dissolveTerms(state: GameState, house: House): { refund: Cost; short: number } {
  const refund: Cost = { gold: 0, wood: 0, stone: 0, iron: 0 }
  for (const { level, ms: _ms, beds: _beds, ...cost } of houseRules.estate) {
    if (level > house.estate) continue
    for (const [key, amount] of Object.entries(cost) as [keyof Cost, number][]) refund[key] = (refund[key] ?? 0) + amount
  }
  for (const key of Object.keys(refund) as (keyof Cost)[]) refund[key] = Math.floor((refund[key] ?? 0) * houseRules.dissolve.refund)
  const before = housing(state).common
  const after = housing({ ...state, houses: (state.houses ?? []).filter((entry) => entry.id !== house.id) }).common
  // A village already short of beds is only asked for what this adds.
  return { refund, short: Math.max(0, after.used - Math.max(after.total, before.used)) }
}

// Takes a house off its plot. Its estate, annex and crest go; its people keep
// their name, marriage and bloodline, and may found again on that line.
export function dissolveHouse(state: GameState, houseId: string): GameState {
  const house = (state.houses ?? []).find((entry) => entry.id === houseId)
  if (!house) return { ...state, notice: 'missing' }
  if (state.estateWork?.houseId === houseId) return { ...state, notice: 'building' }
  const { refund, short } = dissolveTerms(state, house)
  if (short > 0) return { ...state, notice: 'beds' }
  const back = Object.fromEntries(Object.entries(refund).map(([key, amount]) => [key, -amount])) as Cost
  return { ...pay(state, back), houses: state.houses.filter((entry) => entry !== house) }
}

export function finishEstate(state: GameState, now: number): GameState {
  const work = state.estateWork
  if (!work || work.finishAt > now) {
    return state
  }
  return {
    ...state,
    estateWork: null,
    houses: (state.houses ?? []).map((house) => (house.id === work.houseId ? { ...house, estate: Math.min(MAX_ESTATE, house.estate + 1) } : house)),
  }
}

export function estateBeds(house: House): number {
  return house.estate > 0 ? estateCost(house.estate)?.beds ?? 0 : 0
}

// Everyone who carries the house's name: at home, retired or in the graveyard.
export function houseMembers(state: GameState, house: House) {
  const of = (hero: { family?: string }) => hero.family === house.name
  return {
    living: state.roster.filter((hero) => of(hero) && hero.condition !== 'dead'),
    retired: state.retirees.map(({ hero }) => hero).filter(of),
    graves: state.graveyard.filter(of),
  }
}

function tierOf(id: string): number {
  try {
    return dungeonById(id).tier
  } catch {
    return 0
  }
}

export type HouseFame = { births: number; adults: number; feats: number; legends: number; total: number }

// Fame is counted from what the house's people did, so it never drifts from
// the record: children born, children grown, distinct dungeons cleared (by
// tier) and legends.
export function houseFame(state: GameState, house: House): HouseFame {
  const { living, retired, graves } = houseMembers(state, house)
  const people = [...living, ...retired, ...graves]
  const born = people.filter((hero) => hero.parents != null)
  const births = born.length
  const adults = born.filter((hero) => (hero.age ?? 0) >= familyRules.adultAge).length
  const cleared = new Set(people.flatMap((hero) => hero.clears ?? []))
  const feats = [...cleared].reduce((sum, id) => sum + tierOf(id), 0)
  // Retired legends count once the hall of fame stands, as for legendBonus.
  const retiredLegends = state.buildings.legends > 0 ? retired.filter(isLegend).length : 0
  const legends = graves.filter((grave) => grave.legend).length + retiredLegends
  const { birth, adult, perTier, legend } = houseRules.fame
  return { births, adults, feats, legends, total: births * birth + adults * adult + feats * perTier + legends * legend }
}

// The crest stage: fame earns it, the estate's level caps it.
export function houseStage(state: GameState, house: House): number {
  const fame = houseFame(state, house).total
  const earned = houseRules.stages.filter((need) => fame >= need).length
  return Math.min(house.estate, earned)
}

export function nextStageFame(stage: number): number | null {
  return houseRules.stages[stage] ?? null
}

export type Housing = { common: { used: number; total: number }; estates: Record<string, { used: number; total: number }> }

// Beds: a house's people (and the babies its wives carry) sleep in the estate
// first; whoever does not fit, and everyone without a house, in the village
// houses.
export function housing(state: GameState): Housing {
  const estates: Housing['estates'] = {}
  for (const house of state.houses ?? []) {
    estates[house.id] = { used: 0, total: estateBeds(house) }
  }
  let common = 0
  for (const hero of state.roster) {
    const beds = 1 + (hero.expecting ? 1 : 0)
    for (let bed = 0; bed < beds; bed += 1) {
      const home = homeOf(state, hero)
      const room = home ? estates[home.id] : undefined
      if (room && room.used < room.total) {
        room.used += 1
      } else {
        common += 1
      }
    }
  }
  // Expecting retirees keep a bed for the baby (as bedsTaken counts).
  common += state.retirees.filter(({ hero }) => hero.expecting).length
  // Lodges beside the main house add their beds to the common pool (Docs/layout.md L2).
  return { common: { used: common, total: bedCount(state.buildings.house) + lodgeBeds(state.layout) }, estates }
}

// Whether a newcomer of this house (or a visitor, with none) finds a bed.
export function hasBed(state: GameState, house?: House, plan: Housing = housing(state)): boolean {
  const room = house ? plan.estates[house.id] : undefined
  return (room != null && room.used < room.total) || plan.common.used < plan.common.total
}

// Take the bed hasBed found, so several newcomers in one pass share the count.
export function takeBed(plan: Housing, house?: House): void {
  const room = house ? plan.estates[house.id] : undefined
  if (room && room.used < room.total) {
    room.used += 1
  } else {
    plan.common.used += 1
  }
}

export function crestColor(crest: Crest): string {
  return houseRules.crest.colors[crest.color] ?? houseRules.crest.colors[0]!
}

export function readHouses(value: unknown): House[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.flatMap((raw) => {
    const entry = raw as Partial<House>
    if (!entry || typeof entry.id !== 'string' || typeof entry.name !== 'string' || typeof entry.founderId !== 'string') {
      return []
    }
    const bloodline = houseRules.bloodlines.includes(entry.bloodline as BloodlineId) ? (entry.bloodline as BloodlineId) : 'steel'
    const crest = entry.crest && typeof entry.crest.color === 'number' && typeof entry.crest.pattern === 'string' ? entry.crest : { color: 0, pattern: houseRules.crest.patterns[0]! }
    return [{
      id: entry.id,
      name: entry.name,
      founderId: entry.founderId,
      crest: { color: Math.max(0, Math.min(houseRules.crest.colors.length - 1, Math.round(crest.color))), pattern: houseRules.crest.patterns.includes(crest.pattern) ? crest.pattern : houseRules.crest.patterns[0]! },
      bloodline,
      plot: typeof entry.plot === 'number' ? entry.plot : 0,
      estate: typeof entry.estate === 'number' ? Math.max(0, Math.min(MAX_ESTATE, Math.round(entry.estate))) : 0,
      foundedAt: typeof entry.foundedAt === 'number' ? entry.foundedAt : 0,
      ...(houseRules.annexes.ids.includes(entry.annex as string) ? { annex: entry.annex as AnnexId } : {}),
    }]
  })
}

// House perks (Docs/bloodline.md 7): what a hero gets from the house they live in.
export type HousePerk = { houseId: string; bloodline: BloodlineId; stage: number; annex?: AnnexId }

export function perkOf(state: GameState, hero: Hero): HousePerk | undefined {
  const house = homeOf(state, hero)
  if (!house) return undefined
  const stage = houseStage(state, house)
  return { houseId: house.id, bloodline: house.bloodline, stage, ...(house.annex ? { annex: house.annex } : {}) }
}

// The houses a party carries and which of their perks it gets (Docs/bloodline.md
// 7, shown on the party screen 2026-12-05): the bond needs two of one house,
// the house skill one member at the skill level, the secret art stage 5.
export type PartyHouse = { houseId: string; name: string; bloodline: BloodlineId; stage: number; members: number; bond: boolean; skill: boolean; secret: boolean }

export function partyHouses(state: GameState, heroes: Hero[]): PartyHouse[] {
  const found = new Map<string, PartyHouse>()
  for (const hero of heroes) {
    const perk = perkOf(state, hero)
    if (!perk || perk.stage < 1) continue
    const name = state.houses.find((house) => house.id === perk.houseId)?.name ?? ''
    const entry = found.get(perk.houseId) ?? { houseId: perk.houseId, name, bloodline: perk.bloodline, stage: perk.stage, members: 0, bond: false, skill: false, secret: perk.stage >= 5 }
    entry.members += 1
    entry.bond = entry.stage >= 2 && entry.members >= 2
    if (entry.stage >= 3 && hero.level >= houseRules.perks.skillLevel) entry.skill = true
    found.set(perk.houseId, entry)
  }
  return [...found.values()]
}

export function annexOf(state: GameState, hero: Hero): AnnexId | undefined {
  return homeOf(state, hero)?.annex
}

// Each house picks one annex once its estate reaches Lv3.
export function chooseAnnex(state: GameState, houseId: string, annex: AnnexId): GameState {
  const house = (state.houses ?? []).find((entry) => entry.id === houseId)
  if (!house || !houseRules.annexes.ids.includes(annex)) return { ...state, notice: 'missing' }
  if (house.annex) return { ...state, notice: 'missing' }
  if (house.estate < houseRules.annexes.estate) return { ...state, notice: 'locked' }
  return { ...state, notice: null, houses: state.houses.map((entry) => (entry === house ? { ...entry, annex } : entry)) }
}

// The shrine annex makes the ancestors' care and the legend bonus count more.
export function shrineScale(house: House | undefined): number {
  return house?.annex === 'shrine' ? houseRules.annexes.shrine : 1
}

// The library annex raises the chance a child's line grows.
export function libraryExtra(house: House | undefined): number {
  return house?.annex === 'library' ? houseRules.annexes.library : 0
}

export function readEstateWork(value: unknown): EstateWork | null {
  const entry = value as Partial<EstateWork> | null
  return entry && typeof entry.houseId === 'string' && typeof entry.finishAt === 'number' ? { houseId: entry.houseId, finishAt: entry.finishAt } : null
}


export function withMain(hero: Hero, id: BloodlineId): Hero['blood'] {
  const blood = hero.blood ?? {}
  if (blood.main?.id === id) return blood
  // A side line of the same kind becomes the main one.
  const level = blood.side?.id === id ? blood.side.level : 1
  const side = blood.side?.id === id ? undefined : blood.side
  return { main: { id, level }, ...(side ? { side } : {}), ...(blood.combo ? { combo: blood.combo } : {}) }
}
