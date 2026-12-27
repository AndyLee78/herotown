import { deliverQuest, questGoal } from './quests'
import { buildingStepOpen, isOpen, isTried } from './unlocks'
import { startBrew } from './alchemy'
import { classById, dungeons, familyRules, lifeRules, retirementRules, smithRules } from './data'
import { startDrill } from './drill'
import { enhanceNeeds, fitNeeds, wornPower } from './smithFit'
import { busyHeroIds, dungeonUnlocked, enhanceCostFor, gearLocked, retreatRoom, startBuild, startCraft, townLevelOf, type BuildingId, type GameState } from './game'
import { canFound, districtOpen, foundHouse, foundingLines, houseRules, startEstate } from './houses'
import { isOrdeal, ordealLines } from './ordeals'
import { achievementProgress } from './codex'
import { canLearn } from './skills'
import { canPromote, growthRules } from './growth'
import { canDeploy, isChild } from './hero'
import { lifeStages } from './lifeStage'
import { mayorOf } from './mayor'
import { carveStaff } from './staff'
import { lowMorale } from './morale'
import { gatherLeft } from './tavern'
import { firstPair, missingGender } from './family'
import type { DungeonReport, GearGrade, Hero } from './types'
import { mayorRules, villageRules } from './data'

// What to do next (2026-12-02). New players kept sending parties out and
// never found the smith, potions or training. These read the village and
// name the few things that would help most right now; each one points at
// the screen where it is done. Real actions are tried on a copy of the state,
// so a suggestion is never something the game would refuse.

export type AdviceScreen = 'temple' | 'roster' | 'town' | 'smith' | 'alchemy' | 'training' | 'guild' | 'battle' | 'tavern' | 'inn' | 'houses' | 'achievements' | 'retreat'
export type Suggestion = { id: string; screen: AdviceScreen; heroId?: string; params?: Record<string, string | number> }

const GRADE_RANK: Record<GearGrade, number> = { common: 0, fine: 1, rare: 2, epic: 3, legend: 4 }

function adults(state: GameState): Hero[] {
  return state.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead')
}

// Heroes in a party the player keeps.
function partyHeroes(state: GameState): Hero[] {
  const ids = new Set(state.presets.flatMap((preset) => preset.slots.map((slot) => slot.id)))
  return adults(state).filter((hero) => ids.has(hero.id))
}

function averageLevel(heroes: Hero[]): number {
  return heroes.length ? heroes.reduce((sum, hero) => sum + hero.level, 0) / heroes.length : 0
}

function worstGrade(hero: Hero, slot: 'weapon' | 'armor'): number {
  const item = hero.gear.find((gear) => gear.slot === slot)
  return item ? GRADE_RANK[item.grade] : -1
}

// A piece on the smith's made-to-fit list that can be started now for a party
// hero. It reads the same list as the smith's card: two separate sums sent
// players to a smith with nothing to show (2026-12-12). Uniques and heirlooms
// are kept: never suggest replacing them.
function smithUpgrade(state: GameState, now: number): { hero: Hero; recipeId: string } | null {
  if (state.buildings.smith < 1 || state.smith || state.automation.queues.smith.length > 0) return null
  const party = new Set(partyHeroes(state).map((hero) => hero.id))
  let best: { hero: Hero; recipeId: string; gain: number } | null = null
  for (const { hero, slot, recipe } of fitNeeds(state)) {
    if (!recipe || !party.has(hero.id) || startCraft(state, recipe.id, now).notice != null) continue
    if (hero.gear.some((item) => item.slot === slot && (item.unique || item.heirloom))) continue
    const gain = (slot === 'weapon' ? recipe.attack : recipe.defense) - wornPower(hero, slot)
    if (!best || gain > best.gain) best = { hero, recipeId: recipe.id, gain }
  }
  return best ? { hero: best.hero, recipeId: best.recipeId } : null
}

// Worn gear that can come off and be enhanced now, with the smith idle.
function enhanceUpgrade(state: GameState) {
  if (state.buildings.smith < 1 || state.smith || state.automation.queues.smith.length > 0) return null
  return enhanceNeeds(state).find(({ hero, item }) => {
    const cost = enhanceCostFor(item)
    return !gearLocked(state, hero.id) && state.gold >= cost.gold && state.materials.iron >= cost.iron
  }) ?? null
}

function canBuild(state: GameState, id: BuildingId, now: number): boolean {
  return !state.construction && startBuild(state, id, now).notice == null
}

// The first house can be founded now: children carry a bloodline only from a
// house, and the late dungeons cannot be won without one (2026-12-12).
export function canFoundFirst(state: GameState, now: number): boolean {
  if ((state.houses ?? []).length > 0 || !isOpen(state, 'houses') || !districtOpen(state)) return false
  const founder = state.roster.find((hero) => canFound(state, hero))
  return founder != null && foundHouse(state, founder.id, { color: 0, pattern: houseRules.crest.patterns[0]! }, foundingLines(founder)[0]!, now).notice == null
}

function deliverable(state: GameState) {
  const board = state.guild
  if (!board) return null
  return [...board.seasonal, ...(board.repeat ? [board.repeat] : [])].find(
    (contract) => contract.kind === 'deliver' && !contract.done && contract.material != null && state.materials[contract.material] >= contract.need - contract.progress,
  ) ?? null
}

// The normal dungeons, easiest first.
const LADDER = [...dungeons].sort((a, b) => a.tier - b.tier || a.recommendedLevel - b.recommendedLevel)

function nextDungeon(state: GameState) {
  const level = averageLevel(partyHeroes(state).length ? partyHeroes(state) : adults(state))
  return LADDER.find((dungeon) => dungeonUnlocked(state, dungeon.id) && !state.cleared.includes(dungeon.id) && dungeon.recommendedLevel <= level + 1) ?? null
}

// The card on the right tells of a skill to learn only until "worth doing"
// is there to say it: both at once confused players (2026-12-13).
export function skillNewsShown(state: GameState, heroId: string): boolean {
  const hero = state.roster.find((entry) => entry.id === heroId)
  return !isTried(state, 'chapter') && hero != null && hero.condition !== 'dead' && learnable(hero)
}

function learnable(hero: Hero): boolean {
  return hero.skillPoints > 0 && classById(hero.classId).skills.some((skill) => canLearn(hero, skill.id))
}

// Whether to point at a promotion: only up to the end of the mature years
// (2026-12-24). Past them the medals serve a younger hero better; the
// promotion itself stays open to any age.
const PROMOTE_UNTIL = lifeStages.find((stage) => stage.id === 'mature')!.max
export function promotionAdvised(hero: Hero): boolean {
  return canPromote(hero) && hero.age <= PROMOTE_UNTIL
}

// Every suggestion that applies now, most useful first.
export function allSuggestions(state: GameState, now: number): Suggestion[] {
  const out: Suggestion[] = []
  const busy = busyHeroIds(state)
  const home = adults(state).filter((hero) => !busy.has(hero.id))

  if (state.buildings.temple > 0) {
    const hurt = home.find((hero) => (hero.condition === 'injured' || hero.condition === 'critical') && hero.treatAt == null)
    if (hurt) out.push({ id: 'treat', screen: 'temple', heroId: hurt.id, params: { name: hurt.name } })
    const fallen = state.roster.find((hero) => hero.condition === 'dead' && hero.deaths === 1 && hero.resurrectAt == null)
    if (fallen && state.gold >= lifeRules.reviveCost) out.push({ id: 'revive', screen: 'temple', heroId: fallen.id, params: { name: fallen.name } })
  }

  if (canFoundFirst(state, now)) out.push({ id: 'house', screen: 'houses' })
  // A house without an estate gives no beds and no crest stage.
  const bare = (state.houses ?? []).find((house) => house.estate === 0)
  if (bare && !state.estateWork && startEstate(state, bare.id, now).notice == null) out.push({ id: 'estate', screen: 'houses', params: { name: bare.name } })

  // A hero ready for promotion (2026-12-21): players did not know it was there.
  // Short of gold or medals, say what is missing.
  const rising = adults(state).find(promotionAdvised)
  if (rising) {
    const cost = growthRules.promotion.cost
    const valor = Math.max(0, cost.valor - (state.vault?.valor ?? 0))
    const gold = Math.max(0, cost.gold - state.gold)
    out.push({ id: valor > 0 || gold > 0 ? 'promoteShort' : 'promote', screen: 'roster', heroId: rising.id, params: { name: rising.name, rank: rising.classId, valor, gold } })
  }

  // The oldest hero past the age the game advises retiring (2026-12-21): where
  // to retire them, or what the retreat lacks first.
  const elder = home.filter((hero) => hero.age >= retirementRules.adviseAge).sort((a, b) => b.age - a.age)[0]
  if (elder) {
    const room = retreatRoom(state)
    const params = { name: elder.name, age: elder.age }
    if (room.used < room.total) out.push({ id: 'retire', screen: 'roster', heroId: elder.id, params })
    else if (room.total < 1 && buildingStepOpen(state, 'retreat')) out.push({ id: 'retireBuild', screen: 'town', params })
    else if (room.total > 0) out.push({ id: 'retireFull', screen: 'town', params: { ...params, total: room.total } })
  }

  // Someone could look after the village while the player is away (Docs/mayor.md).
  if (state.buildings.retreat > 0 && state.retirees.length > 0 && !mayorOf(state)) out.push({ id: 'mayor', screen: 'retreat' })
  if (state.staff?.step === 2) out.push({ id: 'staffBranch', screen: 'battle', params: { dungeon: state.staff.dungeonId ?? mayorRules.staff.firstDungeon, wins: state.staff.wins, need: mayorRules.staff.wins } })
  if (state.staff?.step === 3 && carveStaff(state).notice == null) out.push({ id: 'staff', screen: 'retreat' })

  // The way to a first marriage (2026-12-26): once two are friends, that trips
  // together lead to a proposal; with only men or only women, the inn.
  const pair = firstPair(state)
  if (pair && pair.affinity >= familyRules.friendAt) {
    const name = (id: string) => state.roster.find((hero) => hero.id === id)!.name
    out.push({ id: 'firstCouple', screen: 'battle', params: { a: name(pair.a), b: name(pair.b), value: Math.floor(pair.affinity), need: familyRules.proposeAt } })
  } else if (!pair && adults(state).length >= 3 && state.visitors.some((hero) => hero.gender === missingGender(state))) {
    out.push({ id: 'firstMatch', screen: 'inn' })
  }

  // Rewards already earned (2026-12-12): players forgot the achievements were there.
  if (isOpen(state, 'achievements')) {
    const ready = achievementProgress(state, townLevelOf(state).level).filter((entry) => entry.ready).length
    if (ready > 0) out.push({ id: 'achievements', screen: 'achievements', params: { count: ready } })
  }

  const student = adults(state).find(learnable)
  if (student) out.push({ id: 'skill', screen: 'roster', heroId: student.id, params: { name: student.name } })

  // A hero's quest waits for something the village already has (Docs/quests.md).
  const story = adults(state).find((hero) => {
    const goal = questGoal(hero.quest)
    return goal?.type === 'deliver' && hero.condition !== 'dead' && deliverQuest(state, hero.id, now).notice == null
  })
  if (story) out.push({ id: 'quest', screen: 'roster', heroId: story.id, params: { name: story.nickname ?? story.name } })

  // A building never built comes before raising one.
  if (!state.construction) {
    const fresh = villageRules.buildings.find((building) => state.buildings[building.id as BuildingId] === 0 && canBuild(state, building.id as BuildingId, now))
    const raise = fresh ?? villageRules.buildings.find((building) => state.buildings[building.id as BuildingId] > 0 && canBuild(state, building.id as BuildingId, now))
    if (raise) out.push({ id: fresh ? 'newBuilding' : 'build', screen: 'town', params: { building: raise.id } })
  }

  const upgrade = smithUpgrade(state, now)
  if (upgrade) out.push({ id: 'smith', screen: 'smith', heroId: upgrade.hero.id, params: { name: upgrade.hero.name } })

  // Nothing better to make: the worn piece can still go up (2026-12-21).
  // Not beside the card that introduces it (Docs/unlock.md): one place at a time.
  const introducing = isOpen(state, 'enhance') && !isTried(state, 'enhance')
  const enhance = upgrade || introducing ? null : enhanceUpgrade(state)
  if (enhance) out.push({ id: 'enhance', screen: 'smith', heroId: enhance.hero.id, params: { name: enhance.hero.nickname ?? enhance.hero.name, level: enhance.item.enhance + 1 } })

  if (state.buildings.alchemy > 0 && !state.alchemy && state.automation.queues.alchemy.length === 0) {
    const stock = Object.values(state.potions ?? {}).reduce((sum, count) => sum + (count ?? 0), 0)
    if (stock < 3 && startBrew(state, 'heal', now).notice == null) out.push({ id: 'alchemy', screen: 'alchemy' })
  }

  if (state.buildings.training > 0 && !state.automation.drill) {
    const behind = home
      .filter((hero) => canDeploy(hero) && !state.drills.some((drill) => drill.heroId === hero.id))
      .sort((a, b) => a.level - b.level)
      .find((hero) => startDrill(state, hero.id, now, busy).notice == null && hero.level < averageLevel(home) - 1)
    if (behind) out.push({ id: 'training', screen: 'training', heroId: behind.id, params: { name: behind.name } })
  }

  const contract = deliverable(state)
  if (contract?.material) out.push({ id: 'deliver', screen: 'guild', params: { material: contract.material } })

  const next = nextDungeon(state)
  if (next) out.push({ id: 'dungeon', screen: 'battle', params: { dungeon: next.id } })

  if (state.buildings.tavern > 0 && gatherLeft(state) > 0) {
    const sad = home.find(lowMorale)
    if (sad) out.push({ id: 'tavern', screen: 'tavern', heroId: sad.id, params: { name: sad.name } })
  }

  if (adults(state).length < 5 && state.visitors.length > 0) out.push({ id: 'hire', screen: 'inn' })

  return out
}

export function suggestions(state: GameState, now: number, count = 3): Suggestion[] {
  return allSuggestions(state, now).slice(0, count)
}

// The suggestions that spend what has piled up: shown on reports so a player
// who only sends parties out sees what the haul is for.
const SPENDING = new Set(['smith', 'enhance', 'alchemy', 'newBuilding', 'build', 'deliver', 'training'])
export function missedChance(state: GameState, now: number): Suggestion | null {
  return allSuggestions(state, now).find((entry) => SPENDING.has(entry.id)) ?? null
}

// How to grow after a hero fell or came home badly hurt (2026-12-02): read
// from the trip itself and the village as it is now.
export type Advice = { id: string; screen: AdviceScreen | null; params?: Record<string, string | number> }

const TELLING = new Set(['noTank', 'noHealer', 'poisoned', 'paralyzed', 'silenced', 'trapped', 'ambushed', 'blasted'])

export function growthAdvice(state: GameState, report: DungeonReport): Advice[] {
  const out: Advice[] = []
  // Lost to a bloodline trial: levels, gear and potions would not have helped.
  if (report.defeatReason === 'ordeal') {
    return (report.openOrdeals?.ids ?? []).filter(isOrdeal).slice(0, 3)
      .map((id) => ({ id: 'ordeal', screen: isOpen(state, 'houses') ? 'houses' : null, params: { ordeal: id, lines: ordealLines(id).join(','), grade: report.openOrdeals!.grade } }))
  }
  const ids = new Set((report.growth ?? []).map((entry) => entry.id).concat(report.units.filter((unit) => unit.side === 'hero').map((unit) => unit.id)))
  const party = state.roster.filter((hero) => ids.has(hero.id))
  const dungeon = dungeons.find((entry) => entry.id === report.dungeonId)
  // Only the defeat reasons that already say what to do; "wiped" says nothing new.
  if (report.defeatReason && TELLING.has(report.defeatReason)) out.push({ id: `defeat.${report.defeatReason}`, screen: null })
  const roles = new Set(party.map((hero) => classById(hero.classId).role))
  // One at home goes into the party; with none, the inn.
  const where = (role: string): AdviceScreen => (adults(state).some((hero) => !ids.has(hero.id) && classById(hero.classId).role === role) ? 'battle' : 'inn')
  if (party.length && !roles.has('healer') && report.defeatReason !== 'noHealer') out.push({ id: 'noHealer', screen: where('healer') })
  if (party.length && !roles.has('tank') && report.defeatReason !== 'noTank') out.push({ id: 'noTank', screen: where('tank') })
  if (dungeon) {
    const avg = averageLevel(party)
    if (party.length && avg < dungeon.recommendedLevel) {
      out.push({ id: 'underLevel', screen: state.buildings.training > 0 ? 'training' : 'battle', params: { level: Math.floor(avg), recommended: dungeon.recommendedLevel } })
    }
    // Plain gear past the first tiers.
    if (dungeon.tier >= 3 && party.some((hero) => worstGrade(hero, 'weapon') <= 0 || worstGrade(hero, 'armor') <= 0)) {
      out.push({ id: 'oldGear', screen: state.buildings.smith > 0 ? 'smith' : 'town' })
    } else if (dungeon.tier >= 3 && state.buildings.smith > 0 && enhanceNeeds(state).some(({ hero }) => ids.has(hero.id))) {
      out.push({ id: 'enhanceGear', screen: 'smith', params: { max: smithRules.enhanceMax } })
    }
  }
  const used = Object.values(report.potionsUsed ?? {}).reduce((sum, count) => sum + (count ?? 0), 0)
  const stock = Object.values(state.potions ?? {}).reduce((sum, count) => sum + (count ?? 0), 0)
  if (used === 0 && stock === 0) out.push({ id: 'noPotions', screen: state.buildings.alchemy > 0 ? 'alchemy' : 'town' })
  const worn = party.filter((hero) => lowMorale(hero))
  // Morale is not shown before its step opens (Docs/unlock.md).
  if (worn.length && isOpen(state, 'morale')) out.push({ id: 'morale', screen: state.buildings.tavern > 0 ? 'tavern' : null })
  return out.slice(0, 3)
}
