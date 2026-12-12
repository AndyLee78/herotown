// Run: npx tsx tools/village-balance.ts [days=32] [seeds=20]
import { isOpen, unlockSteps } from '../src/core/unlocks'
import { activePairs, charmRest, festivalCharm, gapBetween, nearPairs, NEIGHBOUR_PAIRS } from '../src/core/charm'
import { buildingOnRoad, decorCap, decorProblem, expandStep, landCount, landRect, layoutRules, lodgeCap, lodgeOnRoad, lodgeSpotProblem, rectOf, roadless, spotProblem, LAND_SIDES, LODGE_KINDS, type Placement } from '../src/core/layout'
import { housing } from '../src/core/houses'
import { pathToFileURL } from 'node:url'
import { eventDungeonId, eventRunsLeft, eventShop } from '../src/core/events'
import { monumentStage, monumentCost, type MonumentId } from '../src/core/monuments'
import { orderPrice, ordersOpen, ORDER_ITEMS } from '../src/core/market'
import { prosperityRank, rankOffering } from '../src/core/prosperity'
import { alchemyRules, classById, dungeonById, combatRules, dungeons, endgameRules, guildRules, lifeRules, lootRules, magicRules, marketRules, progression, retirementRules, schoolRules, smithRules, specialDungeons, villageRules } from '../src/core/data'
import { bedsTaken, canCourt, giftMatches, isLegend } from '../src/core/family'
import { canFound, districtOpen, estateCost, foundingLines, freePlots, homeOf, houseRules, perkOf } from '../src/core/houses'
import { hasLine } from '../src/core/blood'
import { floorsOrdeal, pickAnswerers, solvedOrdeals, type Answerer } from '../src/core/ordeals'
import { fountainWishes } from '../src/core/fountain'
import { bedCount, busyHeroIds, promotionMaterials, dungeonUnlocked, enhanceCostFor, enhanceLimit, festivalCost, freshState, innRefreshInfo, liveOn, presetById, reduce, retireeBonus, townLevelOf, type BuildingId, type GameAction, type GameState, type MaterialName } from '../src/core/game'
import { gearMods, optionRange } from '../src/core/gear'
import { canPromote, hireCost, levelLimit, growthRules } from '../src/core/growth'
import { meetsRule } from '../src/core/squad'
import { guideStatus } from '../src/core/guide'
import { chapterReady } from '../src/core/chapters'
import { canDeploy, isChild, xpToNext } from '../src/core/hero'
import { warned } from '../src/core/invasion'
import { MARKET_MATERIALS, buyQuote } from '../src/core/market'
import { lowMorale } from '../src/core/morale'
import { nestRevealed, seasonKey } from '../src/core/nest'
import { currentRaid, raidBoss, raidWeek } from '../src/core/raid'
import { gatherLeft } from '../src/core/tavern'
import { ESSENCES, freshVault, specialBlock, type Vault, type VaultKey } from '../src/core/trials'
import type { BloodlineId, Gear, Hero, PotionId } from '../src/core/types'
import { skillChoices } from './curve'

const minute = 60_000
const hour = 60 * minute
const day = 24 * hour
const start = 1_700_000_000_000

const sources: Record<MaterialName, string> = {
  wood: 'hill_cave', stone: 'moss_path', iron: 'abandoned_mine', bone: 'barrow', herb: 'moss_path', crystal: 'sunken_crypt',
}
const priority: BuildingId[] = ['guild', 'market', 'smith', 'house', 'alchemy', 'tavern', 'training', 'magic', 'school', 'legends', 'inn', 'fountain', 'temple', 'hall']
const route = [...dungeons].sort((a, b) => a.tier - b.tier || a.recommendedLevel - b.recommendedLevel)
const blockedTypes = ['gold', 'materials', 'fame', 'guild record', 'idle', 'routine only', 'morale', 'fatigue', 'injury', 'overlap', 'gold surplus', 'material surplus'] as const
type Block = typeof blockedTypes[number]
type Cost = { gold: number } & Partial<Record<MaterialName | VaultKey, number>>
export const vaultKeys = [...ESSENCES, 'abyss', 'scale', 'crown', 'core', 'valor', 'token'] as const
export const lateResources = ['gold', ...MARKET_MATERIALS, ...vaultKeys] as const
type LateResource = typeof lateResources[number]
type ResourceAmounts = Partial<Record<LateResource, number>>
const stock = (state: GameState) => ({ gold: state.gold, ...state.materials, ...state.vault })
const trials = specialDungeons.filter((entry) => entry.special === 'weekday')
const hurt = (hero: Hero) => hero.condition === 'injured' || hero.condition === 'critical'
const roleRank = (hero: Hero) => ({ tank: 0, healer: 1, dps: 2, support: 3 })[classById(hero.classId).role]

type RaidWeekSample = { week: string; boss: string; openedAt: number; departures: number; killedAt?: number }

type GearStudy = { initial: GameState; option: 'control' | 'xp' | 'lucky' }

// Gold the late player keeps back before placing special orders.
const ORDER_RESERVE = 20_000

export function simulateVillage(seed: number, days: number, stopAtTown?: number, lateGame = false, raidAndInvasion = false, postTownDays = 0, study?: GearStudy, lootStudy = false) {
  let state = study?.initial ?? freshState(seed, start)
  let now = state.lastTickAt
  let acted = false
  let substantive = false
  let onlineMs = 0
  let progressionMs = 0
  let offlineMs = 0
  let manualRuns = 0
  let autoRuns = 0
  const simParties = Number(process.env.SIM_PARTIES ?? 0)
  let queued = 0
  let bought = 0
  let gatherings = 0
  let festivals = 0
  const times: Record<string, number> = {}
  const deaths: Record<string, number> = {}
  const drillSamples = { total: 0, on: 0, running: 0, warned: 0, poor: 0 }
  const seenDeaths = new Set<string>()
  const totals: Partial<Record<Block, number>> = {}
  const beforeSeven: Partial<Record<Block, number>> = {}
  const streaks: Partial<Record<Block, number>> = {}
  const longest: Partial<Record<Block, number>> = {}
  const materialWait: Partial<Record<MaterialName, number>> = {}
  const failures = new Map<string, { count: number; retryLevel: number }>()
  let processed: string | undefined
  let previousHistory = state.history
  let priorLevel = 1
  let fastUnlocks = 0
  let peakUnlocks = 0
  let lastLevelAt = start
  const income = freshVault()
  const layoutStats = { arrangeAt: undefined as number | undefined, pairsTried: new Set<string>(), pairsMoved: 0, spent: { lodges: 0, decor: 0, land: 0 }, landAt: [] as number[] }
  const spending = { promote: freshVault(), build: freshVault(), craft: freshVault() }
  const promotionWait: Record<number, { fame: number; depth: number; offering: number; raid: number; invasion: number } | undefined> = {}
  const specialRuns = { trials: 0, abyss: 0, raid: 0 }
  const raidWeeks = new Map<string, RaidWeekSample>()
  // Growth systems (Docs/growth.md, Docs/squad.md).
  const growth = { hires: [] as { day: number; level: number; potential: number; limit: number; cost: number; prospect: boolean }[], refreshes: 0, refreshGold: 0, promotions: [] as number[], rewards: 0, rewardKinds: {} as Record<string, number>, joint: { tried: 0, won: 0 }, challenges: { tried: 0, done: 0 }, flow: { tick: 0, byAction: {} as Record<string, number> }, postsAt: undefined as number | undefined, captainAt: undefined as number | undefined }
  const invasions: { round: number; won: boolean; waves: number; goldLost: number; materialsLost: Record<MaterialName, number>; valor: number }[] = []
  let abyssRetryAt = start
  let raidRetryAt = start
  let lateStart = study?.initial.lastTickAt
  let lateInitial = study ? stock(state) : undefined
  const acquired: Gear[] = []
  const knownGear = new Set<string>()
  const exchanged = new Set<string>()
  const rememberOwnedGear = () => {
    const owned = [...state.stash, ...state.roster.flatMap(({ gear }) => gear), ...state.retirees.flatMap(({ hero }) => hero.gear), ...(state.shrine?.gear ?? []), ...(state.smith?.gear ? [state.smith.gear] : [])]
    for (const { id } of owned) knownGear.add(id)
  }
  if (lootStudy && study) rememberOwnedGear()
  const studyIds = new Set(study ? presetById(study.initial, study.initial.presetId)?.slots.map(({ id }) => id) : [])
  const studyLevels = new Map<string, number>()
  const careerLevel = (hero: Hero) => hero.level + hero.xp / xpToNext(hero.level)
  const studyStart = new Map(state.roster.filter(({ id }) => studyIds.has(id)).map((hero) => [hero.id, careerLevel(hero)]))
  const lateIncome: ResourceAmounts = {}
  const lateSpent: ResourceAmounts = {}
  const purchases: Record<string, number> = {}
  let orderGold = 0
  // Why each prosperity attempt failed, for the late report.
  const blockedRank: Record<string, number> = {}
  const enhancements = new Map<string, { recipe: string; initial: number; best: number; attempts: number; spent: ResourceAmounts; expected: ResourceAmounts; planned: Set<number> }>()
  const raidTiers = new Map<string, { tier: number; won: boolean }>()
  const lateActivity = { minutes: 0, routine: 0, surplus: 0, eventRuns: 0 }
  const nextPromotion = () => endgameRules.promotions.find(({ level }) => level === state.promoted + 1)
  const vaultShort = (cost: Partial<Vault>) => vaultKeys.some((key) => state.vault[key] < (cost[key] ?? 0))
  // SIM_SAVE_PROMOTION=1 (2026-12-03): a story-first player keeps the next
  // promotion's offering aside and spends only what is left on buildings,
  // monuments and enhancing.
  const cannotSpend = (cost: Partial<Vault>) => {
    const keep: Partial<Vault> = process.env.SIM_SAVE_PROMOTION ? nextPromotion()?.offering ?? {} : {}
    return vaultKeys.some((key) => (cost[key] ?? 0) > 0 && state.vault[key] - (keep[key] ?? 0) < (cost[key] ?? 0))
  }
  function raidSample(week: string) {
    const earlier = raidWeeks.get(week)
    if (earlier) return earlier
    const sample = { week, boss: raidBoss(week).id, openedAt: now, departures: 0 }
    raidWeeks.set(week, sample)
    return sample
  }
  // Beds in the main house and its lodges (Docs/layout.md L2).
  const beds = () => housing(state).common.total
  const mark = (key: string, timestamp = now) => { times[key] ??= (timestamp - start) / hour }
  const cast = (action: GameAction) => {
    const next = reduce(state, action)
    if (action.type === 'prosper') blockedRank[next.notice ?? 'ok'] = (blockedRank[next.notice ?? 'ok'] ?? 0) + 1
    if (next.notice) return false
    growth.flow.byAction[action.type] = (growth.flow.byAction[action.type] ?? 0) + next.gold - state.gold
    if (lateGame && (action.type === 'promote' || action.type === 'build' || action.type === 'craft')) {
      for (const key of vaultKeys) spending[action.type][key] += state.vault[key] - next.vault[key]
    }
    trackLate(next)
    state = next
    acted = true
    if (action.type !== 'wish') substantive = true
    return true
  }
  function trackLate(next: GameState) {
    if (lateStart == null) return
    // Some automatic payments and rewards settle in the same reducer call.
    // Their net movement is observable, but their gross amounts are not.
    const before = stock(state)
    const after = stock(next)
    for (const key of lateResources) {
      const delta = after[key] - before[key]
      if (delta > 0) lateIncome[key] = (lateIncome[key] ?? 0) + delta
      if (delta < 0) lateSpent[key] = (lateSpent[key] ?? 0) - delta
    }
    if (study) for (const hero of [...next.roster, ...next.retirees.map(({ hero }) => hero)]) {
      if (studyIds.has(hero.id)) studyLevels.set(hero.id, Math.max(studyLevels.get(hero.id) ?? 0, careerLevel(hero)))
    }
    if (lootStudy) for (const item of next.stash) {
      if (!knownGear.has(item.id)) {
        knownGear.add(item.id)
        acquired.push(item)
      }
    }
  }

  function applyStudyOptions() {
    if (!study) return
    state = { ...state, roster: state.roster.map((hero) => ({ ...hero, gear: hero.gear.map((item) => {
      const options = (item.options ?? []).filter(({ id }) => id !== 'xp' && id !== 'lucky')
      if (item.slot !== 'weapon' || item.grade === 'common') return { ...item, options }
      const retained = options.slice(0, smithRules.optionCount[item.grade] - 1)
      if (study.option !== 'control') {
        const range = optionRange(study.option, item.grade)
        if (range) retained.push({ id: study.option, value: range.max })
      }
      return { ...item, options: retained }
    }) })) }
  }

  function lateProjects() {
    cast({ type: 'prosper' })
    for (const def of endgameRules.monuments.list) {
      const id = def.id as MonumentId
      const cost = monumentCost(id, monumentStage(state, id) + 1)
      if (!cost || cannotSpend(cost)) continue
      buyMissing({ ...cost, gold: cost.gold ?? 0 })
      cast({ type: 'raiseMonument', id })
    }
    // Special orders (Docs/market.md, 2026-12-05): spare gold above a reserve
    // goes on the cheapest order this week, only for what the next prosperity
    // rank and the monuments' next stages still lack. SIM_ORDERS=0 turns it off.
    if (process.env.SIM_ORDERS !== '0' && ordersOpen(state)) {
      const rank = prosperityRank(state)
      const need: Partial<Record<string, number>> = rank < endgameRules.prosperity.maxRank ? { ...rankOffering(rank + 1) } : {}
      for (const def of endgameRules.monuments.list) {
        const cost = monumentCost(def.id as MonumentId, monumentStage(state, def.id as MonumentId) + 1) as Record<string, number> | null
        for (const [key, amount] of Object.entries(cost ?? {})) need[key] = (need[key] ?? 0) + amount
      }
      for (let guard = 0; guard < 40; guard += 1) {
        const offers = ORDER_ITEMS.filter((item) => state.vault[item] < (need[item] ?? 0)).map((item) => ({ item, price: orderPrice(state, item) })).filter((offer): offer is { item: typeof offer.item; price: number } => offer.price != null)
        const cheapest = offers.sort((a, b) => a.price - b.price)[0]
        if (!cheapest || state.gold - cheapest.price < ORDER_RESERVE) break
        if (!cast({ type: 'specialOrder', item: cheapest.item })) break
        orderGold += cheapest.price
      }
    }
    // Tokens the next prosperity rank asks for stay out of the event shop:
    // spending every token there left the town at rank 0 (2026-12-05).
    const keepTokens = prosperityRank(state) < endgameRules.prosperity.maxRank ? rankOffering(prosperityRank(state) + 1).token ?? 0 : 0
    for (const item of [...eventShop(state)].sort((a, b) => {
      const score = (item: typeof a) => item.gear ? 3 : item.vault ? 2 : item.materials ? 1 : 0
      return score(b) - score(a)
    })) {
      if (item.gear && item.left > 0 && state.vault.token - keepTokens < item.cost) break
      for (let left = item.left; left > 0 && state.vault.token - keepTokens >= item.cost; left -= 1) {
        if (!cast({ type: 'buyEvent', itemId: item.id })) break
        purchases[item.id] = (purchases[item.id] ?? 0) + 1
      }
    }
    if (lootStudy && !study) for (const def of lootRules.uniques) {
      if (exchanged.has(def.id)) continue
      if (cast({ type: 'exchange', uniqueId: def.id })) exchanged.add(def.id)
    }
  }

  function lateEnhance() {
    if (state.smith || state.buildings.smith < 1 || state.automation.queues.smith.length) return
    const busy = busyHeroIds(state)
    const items = [...state.stash.map((gear) => ({ gear, hero: undefined as Hero | undefined })),
      ...state.roster.filter((hero) => canDeploy(hero) && !busy.has(hero.id)).flatMap((hero) => hero.gear.map((gear) => ({ gear, hero })))]
      .filter(({ gear }) => gear.slot !== 'trinket' && enhanceLimit(gear) > smithRules.enhanceMax)
      .sort((a, b) => Number(b.gear.grade === 'legend') - Number(a.gear.grade === 'legend') || b.gear.enhance - a.gear.enhance)
    for (const slot of ['weapon', 'armor'] as const) {
      const candidate = items.find(({ gear }) => gear.slot === slot)
      if (!candidate) continue
      const { gear, hero } = candidate
      if (gear.enhance >= enhanceLimit(gear)) continue
      const cost = enhanceCostFor(gear)
      if (cannotSpend(cost)) continue
      buyMissing(cost)
      if (state.gold < cost.gold || state.materials.iron < cost.iron) continue
      if (hero && !cast({ type: 'unequip', heroId: hero.id, slot, gearId: gear.id })) continue
      if (!cast({ type: 'enhance', gearId: gear.id, now })) continue
      const sample = enhancements.get(gear.id) ?? { recipe: gear.recipeId, initial: gear.enhance, best: gear.enhance, attempts: 0, spent: {}, expected: {}, planned: new Set<number>() }
      const table = smithRules.successByLevel
      const base = smithRules.lateEnhance.chance[gear.enhance - smithRules.enhanceMax] ?? table[Math.min(state.buildings.smith, table.length - 1)] ?? 0
      const chance = Math.min(1, base + retireeBonus(state, 'smith'))
      sample.attempts += 1
      for (const key of lateResources) {
        const amount = cost[key] ?? 0
        if (!amount) continue
        sample.spent[key] = (sample.spent[key] ?? 0) + amount
        if (!sample.planned.has(gear.enhance) && chance > 0) sample.expected[key] = (sample.expected[key] ?? 0) + amount / chance
      }
      sample.planned.add(gear.enhance)
      enhancements.set(gear.id, sample)
      return
    }
  }
  function record() {
    drillSamples.total += 1
    if (state.automation.drill) drillSamples.on += 1
    drillSamples.running += state.drills.length
    if (state.gold < 150) drillSamples.poor += 1
    if (raidAndInvasion && warned(state, now)) drillSamples.warned += 1
    const level = townLevelOf(state).level
    if (raidAndInvasion && level >= endgameRules.raid.unlockTown) raidSample(raidWeek(now))
    if (level > priorLevel) {
      for (let reached = priorLevel + 1; reached <= level; reached += 1) {
        mark(`town ${reached}`)
        const unlocked = villageRules.buildings.filter(({ unlockLevel }) => unlockLevel === reached).length
        peakUnlocks = Math.max(peakUnlocks, unlocked)
        if (now - lastLevelAt <= 15 * minute) fastUnlocks += unlocked
        lastLevelAt = now
      }
      priorLevel = level
    }
    // The unlock chain (Docs/unlock.md U6): a player looks at a view-only step once it opens.
    for (const step of unlockSteps) {
      const entry = state.unlocks?.[step.id]
      if (entry?.openedAt != null) {
        mark(`open ${step.id}`, entry.openedAt)
        if (step.try.view && entry.triedAt == null) state = reduce(state, { type: 'seeUnlock', id: step.id })
      }
    }
    for (const building of villageRules.buildings) {
      const id = building.id as BuildingId
      if (state.buildings[id] >= 1) mark(`${id} first`)
      if (state.buildings[id] >= building.levels.at(-1)!.level) mark(`${id} max`)
    }
    if (previousHistory !== state.history) {
      previousHistory = state.history
      for (const report of [...state.history].reverse()) {
        const dungeon = dungeons.find(({ id }) => id === report.dungeonId)
        if (report.victory && dungeon) mark(`tier ${dungeon.tier}`, report.finishedAt ?? now)
      }
    }
    if (state.roster.some(({ spouseId }) => spouseId)) mark('marriage')
    if (state.roster.some(({ parents }) => parents)) mark('birth')
    if (state.comingOfAge.length) mark('coming of age')
    for (const fallen of state.casualties ?? []) {
      const key = `${fallen.heroId}:${fallen.at}`
      if (fallen.kind !== 'dead' || seenDeaths.has(key)) continue
      seenDeaths.add(key)
      const hero = state.roster.find(({ id }) => id === fallen.heroId) ?? state.graveyard.find(({ id }) => id === fallen.heroId)
      const where = `${fallen.dungeonId} L${Math.floor((hero?.level ?? 0) / 10) * 10}s`
      deaths[where] = (deaths[where] ?? 0) + 1
    }
    // Bloodline milestones (Docs/bloodline.md 3).
    const living = state.roster.filter((hero) => hero.condition !== 'dead')
    const strands = (hero: Hero) => [hero.blood?.main, hero.blood?.side].filter((strand) => strand != null)
    const lineSet = (level: number) => new Set(living.filter(canDeploy).flatMap((hero) => strands(hero).filter((strand) => strand.level >= level).map(({ id }) => id)))
    if (living.some((hero) => strands(hero).some(({ level }) => level >= 2))) mark('line 2')
    if (living.some((hero) => strands(hero).some(({ level }) => level >= 3))) mark('line 3')
    if (living.some((hero) => classById(hero.classId).bloodline)) mark('blood class')
    if (living.some((hero) => classById(hero.classId).bloodline && canDeploy(hero))) mark('blood class adult')
    if (lineSet(2).size >= 3) mark('3 lines at 2')
    if (lineSet(3).size >= 1) mark('adult line 3')
    if (lineSet(3).size >= 5) mark('5 lines at 3')
    if ((state.houses ?? []).length >= 5) mark('5 houses')
    if ((state.houses ?? []).some(({ estate }) => estate >= 5)) mark('estate 5')
    if (state.retirees.length) mark('retirement')
    if (state.roster.some(isLegend) || state.retirees.some(({ hero }) => isLegend(hero)) || state.graveyard.some(({ legend }) => legend)) mark('legend qualification')
    if (state.graveyard.some(({ legend }) => legend) || (state.buildings.legends > 0 && state.retirees.some(({ hero }) => isLegend(hero)))) mark('hall legend')
  }
  function buyMissing(cost: Cost) {
    if (state.buildings.market === 0) return
    for (const material of MARKET_MATERIALS) {
      const missing = Math.min(marketRules.maxTrade, (cost[material] ?? 0) - state.materials[material])
      if (missing <= 0 || state.gold < cost.gold + buyQuote(state, material, missing)) continue
      const before = state.gold
      if (cast({ type: 'trade', material, amount: missing })) bought += before - state.gold
    }
  }
  function prepareParty(first: Hero[] = []) {
    if (state.expeditions.length) return
    const busy = busyHeroIds(state)
    // Nobody far below the strongest goes with the main party (G7): with the
    // veterans out on auto runs, children filled it and died in raids.
    const top = Math.max(0, ...state.roster.filter(canDeploy).map(({ level }) => level))
    const eligible = state.roster.filter((hero) => canDeploy(hero) && !busy.has(hero.id) && hero.level >= top - 15)
      .sort((a, b) => b.level - a.level)
    const tank = first.find((hero) => roleRank(hero) === 0) ?? eligible.find((hero) => roleRank(hero) === 0)
    const healer = first.find((hero) => roleRank(hero) === 1) ?? eligible.find((hero) => roleRank(hero) === 1)
    const ordered = [...new Set([...first, tank, healer, ...eligible])].filter((hero): hero is Hero => hero != null).slice(0, combatRules.maxParty)
    const current = presetById(state, state.presetId)?.slots ?? []
    if (current.length === ordered.length && current.every(({ id }) => ordered.some((hero) => hero.id === id))) return
    for (const slot of current) state = reduce(state, { type: 'remove', id: slot.id })
    for (const hero of ordered) state = reduce(state, { type: 'add', id: hero.id })
  }
  // SIM_PARTIES=n (2026-11-30): a player who keeps n parties hires enough for
  // them and fills the other presets, so the guild's extra auto parties run.
  function fillAutoParties() {
    if (simParties < 2 || state.invasion || state.expeditions.length) return
    const busy = busyHeroIds(state)
    const main = presetById(state, state.presetId)
    const taken = new Set(main?.slots.map(({ id }) => id))
    const others = state.presets.filter(({ id }) => id !== state.presetId).slice(0, simParties - 1)
    // The best tank and healer stay free for the main party (2026-12-01): when
    // they were out with another preset the main party went without a healer.
    const able = state.roster.filter(canDeploy).sort((a, b) => b.level - a.level)
    for (const keep of [able.find((hero) => roleRank(hero) === 0), able.find((hero) => roleRank(hero) === 1)]) if (keep) taken.add(keep.id)
    // Nobody goes on auto runs below the dungeon's level: young heirs die there (G7).
    const floor = state.auto.dungeonId ? dungeonById(state.auto.dungeonId).recommendedLevel : 0
    let free = state.roster.filter((hero) => canDeploy(hero) && !busy.has(hero.id) && !taken.has(hero.id) && hero.level >= floor).sort((a, b) => b.level - a.level)
    for (const preset of others) {
      const tank = free.find((hero) => roleRank(hero) === 0)
      const healer = free.find((hero) => roleRank(hero) === 1)
      const heroes = [...new Set([tank, healer, ...free])].filter((hero): hero is Hero => hero != null).slice(0, combatRules.maxParty)
      if (heroes.length < 3) break
      free = free.filter((hero) => !heroes.includes(hero))
      if (preset.slots.length === heroes.length && preset.slots.every(({ id }) => heroes.some((hero) => hero.id === id))) continue
      for (const slot of preset.slots) state = reduce(state, { type: 'remove', id: slot.id, presetId: preset.id })
      for (const hero of heroes) state = reduce(state, { type: 'add', id: hero.id, presetId: preset.id })
    }
  }
  function party() {
    const ids = new Set(presetById(state, state.presetId)?.slots.map(({ id }) => id))
    return state.roster.filter((hero) => ids.has(hero.id) && canDeploy(hero))
  }
  // Houses and bloodlines (Docs/bloodline.md, G7): the player founds a house
  // for every married man while plots last, spreading over the lines the
  // trials ask for; keeps the estate work going; takes the library; and
  // matches each house's sons to the women who raise the line, declining
  // other proposals for them. SIM_NO_HOUSES=1 turns this off.
  const lineGoal: BloodlineId[] = ['steel', 'radiance', 'shadow', 'melody', 'hawk', 'grove', 'arcane']
  const answerer = (hero: Hero): Answerer => {
    const perk = perkOf(state, hero)
    return { hero, ...(perk ? { house: { bloodline: perk.bloodline, stage: perk.stage } } : {}) }
  }
  const matches = new Map<string, string>()
  const hireable = (hero: Hero) => state.gold >= hireCost(hero) + (state.roster.length >= 3 ? 60 : 0)
  function tendHouses() {
    if (process.env.SIM_NO_HOUSES || !districtOpen(state)) return
    for (const hero of state.roster) {
      if (!freePlots(state).length) break
      if (!canFound(state, hero) || state.gold < houseRules.found.gold + 50) continue
      const held = (state.houses ?? []).map(({ bloodline }) => bloodline)
      const count = (line: BloodlineId) => held.filter((entry) => entry === line).length
      const rank = (line: BloodlineId) => lineGoal.indexOf(line) < 0 ? 99 : lineGoal.indexOf(line)
      const line = [...foundingLines(hero)].sort((a, b) => count(a) - count(b) || rank(a) - rank(b))[0]!
      const crest = { color: held.length % houseRules.crest.colors.length, pattern: houseRules.crest.patterns[held.length % houseRules.crest.patterns.length]! }
      if (cast({ type: 'foundHouse', heroId: hero.id, crest, bloodline: line, now })) mark(`house ${(state.houses ?? []).length}`)
    }
    if (!state.estateWork) {
      const house = [...(state.houses ?? [])].filter(({ estate }) => estate < 5).sort((a, b) => a.estate - b.estate)[0]
      const cost = house ? estateCost(house.estate + 1) : undefined
      // Estates wait on the next town promotion's materials (2026-12-04, G7).
      const rule = nextPromotion()
      const keep: Partial<Record<MaterialName, number>> = rule && lateGame ? promotionMaterials(rule.level) : {}
      const spare = cost && (Object.keys(state.materials) as MaterialName[]).every((key) => state.materials[key] - ((cost as Cost)[key] ?? 0) >= (keep[key] ?? 0))
      if (house && cost && spare && state.gold >= cost.gold + 300) {
        if (cast({ type: 'buildEstate', houseId: house.id, now })) mark(`estate ${house.estate + 1}`)
      }
    }
    for (const house of state.houses ?? []) {
      if (house.estate >= 3 && !house.annex) cast({ type: 'chooseAnnex', houseId: house.id, annex: 'library' })
    }
    // Matches: each single son of a house, his best single woman.
    matches.clear()
    // SIM_GIFT_MATCH=1 (2026-12-06): a player who chases stronger gifts takes
    // the matchmaking screen's same-gift pairs first (Docs/bloodline.md 6.3),
    // before the house matches below claim those heroes.
    if (process.env.SIM_GIFT_MATCH) {
      // A same-gift proposal already on the table stays matched.
      const byId = (id: string) => state.roster.find((hero) => hero.id === id)
      for (const { a, b } of state.proposals) {
        const gift = byId(a)?.gift
        if (gift && byId(b)?.gift === gift) { matches.set(a, b); matches.set(b, a) }
      }
      for (const pair of giftMatches(state, now)) {
        if (matches.has(pair.manId) || matches.has(pair.womanId)) continue
        matches.set(pair.manId, pair.womanId)
        matches.set(pair.womanId, pair.manId)
        if (state.gold >= 400) cast({ type: 'matchmake', a: pair.manId, b: pair.womanId, now })
      }
    }
    const singles = state.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead' && hero.spouseId == null)
    const women = singles.filter(({ gender }) => gender === 'female')
    const score = (line: BloodlineId, woman: Hero) => (hasLine(woman, line) ? 100 : 0) + (isLegend(woman) || woman.potential >= 90 ? 40 : 0) + woman.potential / 10 + (woman.blood?.main && woman.blood.main.id !== line ? 5 : 0)
    // Lines with the fewest strength-3 heroes court first: the last trials
    // want five different lines at 3, not one line many times (G7).
    const strong = (line: BloodlineId) => state.roster.filter((hero) => hero.condition !== 'dead' && [hero.blood?.main, hero.blood?.side].some((strand) => strand?.id === line && strand.level >= 3)).length
    const men = singles.filter((hero) => hero.gender === 'male' && homeOf(state, hero))
      .sort((a, b) => strong(homeOf(state, a)!.bloodline) - strong(homeOf(state, b)!.bloodline) || b.potential - a.potential)
    const taken = new Set<string>()
    for (const man of men) {
      if (matches.has(man.id)) continue
      const line = homeOf(state, man)!.bloodline
      const bride = women.filter((woman) => !taken.has(woman.id) && !matches.has(woman.id) && canCourt(man, woman, now)).sort((a, b) => score(line, b) - score(line, a))[0]
      if (!bride) {
        // No bride at home: a woman from the inn (G7), the best for the line.
        const guest = state.visitors.filter((hero) => hero.gender === 'female' && !isChild(hero) && hireable(hero))
          .sort((a, b) => score(line, b) - score(line, a))[0]
        if (guest && bedsTaken(state) < beds()) cast({ type: 'hire', id: guest.id, now })
        continue
      }
      taken.add(bride.id)
      matches.set(man.id, bride.id)
      matches.set(bride.id, man.id)
      const proposed = state.proposals.some(({ a, b }) => [a, b].includes(man.id) || [a, b].includes(bride.id))
      if (!proposed && state.gold >= 400) cast({ type: 'matchmake', a: man.id, b: bride.id, now })
    }
  }
  function upkeep() {
    tendHouses()
    while (fountainWishes(state, now) > 0) if (!cast({ type: 'wish', now })) break
    // Close each story chapter once its goal is met (2026-12-03): a player
    // reads it and takes the first reward; the paladin opens at chapter 5.
    for (let ready = chapterReady(state); ready; ready = chapterReady(state)) {
      if (!cast({ type: 'closeChapter', choice: ready.choices[0]!.id, now })) break
      mark(`chapter ${state.chapter}`)
    }
    for (const proposal of state.proposals) {
      const fits = (!matches.has(proposal.a) && !matches.has(proposal.b)) || matches.get(proposal.a) === proposal.b
      cast({ type: fits ? 'acceptProposal' : 'declineProposal', a: proposal.a, b: proposal.b, now })
    }
    const adults = state.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead')
    const goal = Math.min(simParties > 1 && state.buildings.guild >= 3 ? simParties * combatRules.maxParty : state.buildings.house > 1 ? 7 : 5, beds())
    // Best potential first within a role; a veteran only when gold allows.
    const hireable = (hero: Hero) => state.gold >= hireCost(hero) + (state.roster.length >= 3 ? 60 : 0)
    for (const hero of [...state.visitors].sort((a, b) => roleRank(a) - roleRank(b) || b.potential - a.potential)) {
      const lackingRole = roleRank(hero) <= 1 && !state.roster.some((member) => canDeploy(member) && roleRank(member) === roleRank(hero))
      if ((!lackingRole && state.roster.filter(canDeploy).length >= goal) || bedsTaken(state) >= beds() - Number(state.buildings.house > 1)) continue
      if (!hireable(hero)) continue
      const cost = hireCost(hero)
      if (cast({ type: 'hire', id: hero.id, now })) growth.hires.push({ day: (now - start) / day, level: hero.level, potential: hero.potential, limit: levelLimit(hero.potential), cost, prospect: !!hero.prospect })
    }
    // A noble visitor brings a line: worth a bed when the village lacks it.
    if (!process.env.SIM_NO_HOUSES) for (const hero of state.visitors) {
      const line = hero.blood?.main?.id
      if (!line || state.roster.some((member) => hasLine(member, line) && member.condition !== 'dead')) continue
      if (bedsTaken(state) >= beds() || !hireable(hero)) continue
      cast({ type: 'hire', id: hero.id, now })
    }
    // SIM_GIFT_MATCH: a visitor whose gift a single of the other sex in town
    // carries (and who is not kin) is the only way to a stage-2 pair, since a
    // gift otherwise spreads among siblings who may not marry (2026-12-06).
    if (process.env.SIM_GIFT_MATCH) for (const hero of state.visitors) {
      if (!hero.gift || isChild(hero) || bedsTaken(state) >= beds() || !hireable(hero)) continue
      if (state.roster.some((member) => member.gift === hero.gift && !isChild(member) && canCourt(member, hero, now))) cast({ type: 'hire', id: hero.id, now })
    }
    // Call new visitors when none is worth hiring and the price is small.
    const info = innRefreshInfo(state, now)
    const wanted = state.roster.filter(canDeploy).length < goal && bedsTaken(state) < beds()
    if (wanted && !info.ad && info.used < info.daily && info.gold <= Math.min(80, state.gold * 0.2) && !state.visitors.some(hireable)) {
      const before = state.gold
      if (cast({ type: 'innRefresh' })) { growth.refreshes += 1; growth.refreshGold += before - state.gold }
    }
    for (const hero of state.roster) {
      const cost = growthRules.promotion.cost
      if (canPromote(hero) && state.gold >= cost.gold + 200 && state.vault.valor >= cost.valor && cast({ type: 'promoteHero', heroId: hero.id })) growth.promotions.push((now - start) / day)
    }
    if (!process.env.SIM_NO_REWARDS) for (const choice of [...(state.rewardChoices ?? [])]) {
      const pick = Math.max(0, choice.options.findIndex((option) => option.kind === 'gear' || option.kind === 'valor'))
      if (cast({ type: 'claimReward', id: choice.id, index: pick })) {
        growth.rewards += 1
        const kind = choice.options[pick]!.kind
        growth.rewardKinds[kind] = (growth.rewardKinds[kind] ?? 0) + 1
      }
    }
    const main = presetById(state, state.presetId)
    const lead = main && [...main.slots].map(({ id }) => state.roster.find((hero) => hero.id === id)).filter((hero): hero is Hero => !!hero && hero.level >= growthRules.posts.captain.minLevel).sort((a, b) => b.level - a.level)[0]
    if (main && lead && main.captainId !== lead.id && cast({ type: 'setCaptain', presetId: main.id, heroId: lead.id })) growth.captainAt ??= (now - start) / day
    const inMain = new Set(main?.slots.map(({ id }) => id))
    const seniors = adults.filter((hero) => !inMain.has(hero.id) && hero.level >= growthRules.posts.coach.minLevel).sort((a, b) => b.level - a.level)
    // The coach is a retired hero (2026-12-01).
    const mentor = (state.retirees ?? []).map(({ hero }) => hero).filter((hero) => hero.level >= growthRules.posts.coach.minLevel).sort((a, b) => b.level - a.level)[0]
    if (mentor && state.buildings.training > 0 && state.posts?.coach !== mentor.id && cast({ type: 'setPost', post: 'coach', heroId: mentor.id })) growth.postsAt ??= (now - start) / day
    if (seniors[0] && state.posts?.talent !== seniors[0].id) cast({ type: 'setPost', post: 'talent', heroId: seniors[0].id })
    const busy = busyHeroIds(state)
    for (const hero of state.roster) {
      if (hero.condition === 'dead' && hero.deaths === 1 && hero.resurrectAt == null) cast({ type: 'revive', id: hero.id, now })
      if (busy.has(hero.id) || !canDeploy(hero)) continue
      for (const id of skillChoices(hero.classId, 'recommended').filter((id) => !hero.learned.includes(id)).slice(0, hero.skillPoints)) {
        cast({ type: 'learn', id: hero.id, skillId: id })
      }
    }
    const candidate = adults.find((hero) => hero.age >= retirementRules.minAge && isLegend(hero) && !busy.has(hero.id) && adults.length >= 6
      && (roleRank(hero) > 1 || adults.some((other) => other.id !== hero.id && roleRank(other) === roleRank(hero))))
    if (candidate && cast({ type: 'retire', id: candidate.id })) {
      const post = (['house', 'guild', 'hall', 'tavern', 'school', 'legends'] as const).find((id) => state.buildings[id] > 0 && !state.retirees.some(({ building }) => building === id))
      if (post) cast({ type: 'assignRetiree', id: candidate.id, building: post })
    }
    if (state.comingOfAge.length) {
      mark('coming of age')
      state = reduce(state, { type: 'seenAdults' })
    }
    // Careers fill the roles the parties lack (G7): a house's children follow
    // their parents' classes, and once the inn's healers are gone nobody heals.
    // A child born to a bloodline class keeps it.
    if (state.buildings.school > 0) for (const child of state.roster) {
      if (isChild(child) && child.age >= schoolRules.minAge && !child.school && state.gold >= 60) {
        const parties = Math.max(1, simParties)
        const plans = state.roster.filter((hero) => hero.condition !== 'dead').map((hero) => hero.school?.career ?? hero.classId)
        const short = (role: 'tank' | 'healer') => plans.filter((id) => classById(id).role === role).length < parties + 1
        const career = classById(child.classId).bloodline ? null : short('healer') && classById(child.classId).role !== 'healer' ? 'cleric' : short('tank') && classById(child.classId).role !== 'tank' ? 'warrior' : null
        cast({ type: 'enroll', heroId: child.id, focus: 'vit', career })
      }
    }
    const holding = raidAndInvasion && warned(state, now)
    if (holding) {
      if (state.automation.drill) cast({ type: 'automation', drill: false })
      if (state.auto.enabled) cast({ type: 'auto', enabled: false })
    } else {
      if (state.buildings.training > 0 && !state.automation.drill && state.gold >= 100) cast({ type: 'automation', drill: true })
      if (now - start >= hour && state.buildings.guild > 0 && !state.auto.enabled) cast({ type: 'auto', enabled: true })
    }
    while (guideStatus(state).done) if (!cast({ type: 'claimGuide' })) break
    if (state.festival?.season !== seasonKey(state.calendar) && state.gold >= festivalCost(state) + 100 && state.roster.length >= 3 && cast({ type: 'festival' })) festivals += 1
    if (gatherLeft(state) && state.gold >= 100) {
      const participants = state.roster.filter((hero) => canDeploy(hero) && !busy.has(hero.id) && hero.fatigue < 45)
      const partners = participants.flatMap((hero) => {
        const partner = participants.find((other) => other.id === hero.spouseId)
        return partner ? [hero, partner] : []
      })
      const round = partners.length ? partners.slice(0, 2) : participants.slice(0, 3)
      if (round.length >= 2 && cast({ type: 'gather', heroIds: round.map(({ id }) => id) })) gatherings += 1
    }
    const display = state.stash.find(({ heirloom }) => heirloom)
    if (display && state.buildings.legends > 0 && (state.shrine?.gear.length ?? 0) < state.buildings.legends * 2) cast({ type: 'enshrine', gearId: display.id })
  }
  function projects(blocks: Set<Block>) {
    if (state.construction) return undefined
    const level = townLevelOf(state)
    const available = priority.flatMap((id) => {
      const building = villageRules.buildings.find((entry) => entry.id === id)!
      const next = building.levels.find(({ level: target }) => target === state.buildings[id] + 1)
      return next ? [{ id, building, next }] : []
    })
    const options = available.filter(({ id, building, next }) => building.unlockLevel <= level.level
      && (!lateGame || (state.buildings[id] < level.maxBuildingLevel && (next.town ?? 0) <= level.level)))
      .sort((a, b) => Number(state.buildings[a.id] > 0) - Number(state.buildings[b.id] > 0) || state.buildings[a.id] - state.buildings[b.id])
    if (available.length > 0 && options.length === 0) blocks.add('fame')
    let shortage: MaterialName | undefined
    for (const { id, next } of options) {
      if (id === 'guild' && (state.guild?.record ?? 0) < (guildRules.levels[state.buildings.guild + 1]?.record ?? 0)) {
        blocks.add('guild record')
        continue
      }
      if (lateGame && cannotSpend(next as Cost)) continue
      buyMissing(next)
      const material = MARKET_MATERIALS.find((key) => state.materials[key] < ((next as Cost)[key] ?? 0))
      if (state.gold < next.gold) blocks.add('gold')
      if (material) { blocks.add('materials'); shortage ??= material }
      if (!material && state.gold >= next.gold && cast({ type: 'build', id, now })) {
        blocks.delete('gold')
        blocks.delete('materials')
        return undefined
      }
    }
    return shortage
  }
  function workshops() {
    if (state.buildings.alchemy > 0) {
      for (const recipe of alchemyRules.potions) {
        const id = recipe.id as PotionId
        if (recipe.alchemyLevel <= state.buildings.alchemy && !state.automation.potions[id]) cast({ type: 'potionTarget', potionId: id, count: id === 'heal' || id === 'antidote' ? 6 : 2 })
      }
      const potion = alchemyRules.potions.find(({ id, alchemyLevel }) => alchemyLevel <= state.buildings.alchemy
        && (state.potions[id as PotionId] ?? 0) < 2 && state.alchemy?.potionId !== id && !state.automation.queues.alchemy.includes(id as PotionId))
      if (potion && state.gold >= 100 && state.automation.queues.alchemy.length < state.buildings.alchemy) {
        buyMissing(potion)
        if (state.alchemy && cast({ type: 'brew', potionId: potion.id as PotionId, now })) queued += 1
      }
    }
    if (state.gold < 80) return
    const members = party()
    const keys = ['weapon', 'armor'] as const
    const worn = state.roster.flatMap(({ gear }) => gear)
    for (const slot of keys) {
      const recipe = [...smithRules.recipes].reverse().find((entry) => entry.slot === slot && entry.smithLevel <= state.buildings.smith)
      if (!recipe || worn.filter(({ recipeId }) => recipeId === recipe.id).length + state.stash.filter(({ recipeId }) => recipeId === recipe.id).length
        + Number(state.smith?.recipeId === recipe.id) + state.automation.queues.smith.filter((id) => id === recipe.id).length >= Math.min(3, members.length)) continue
      if (state.automation.queues.smith.length >= state.buildings.smith) continue
      if (lateGame && (cannotSpend(recipe as Cost) || (recipe.smithLevel >= 4 && state.smith))) continue
      buyMissing(recipe)
      const waiting = state.smith != null
      if (cast({ type: 'craft', recipeId: recipe.id, now }) && waiting) queued += 1
    }
    if (state.buildings.magic > 0 && !state.stash.some(({ slot }) => slot === 'trinket') && !worn.some(({ slot }) => slot === 'trinket') && !state.magic) {
      const recipe = magicRules.trinkets.find(({ magicLevel }) => magicLevel <= state.buildings.magic)
      if (recipe) {
        buyMissing(recipe)
        cast({ type: 'enchant', trinketId: recipe.id, now })
      }
    }
    const busy = busyHeroIds(state)
    for (const member of members.filter((hero) => !busy.has(hero.id))) {
      for (const item of state.stash) {
        if (item.slot === 'trinket') {
          if (!member.gear.some(({ slot }) => slot === 'trinket')) cast({ type: 'equip', heroId: member.id, gearId: item.id })
          break
        }
        const current = member.gear.find(({ slot }) => slot === item.slot)
        const grade = gearMods(item)
        const worn = current ? gearMods(current) : { attack: 0, defense: 0 }
        if (grade.attack + grade.defense > worn.attack + worn.defense) {
          cast({ type: 'equip', heroId: member.id, gearId: item.id })
          break
        }
      }
    }
  }
  function tryPromotion(step: number) {
    if (townLevelOf(state).level < 7) return
    const rule = nextPromotion()
    if (!rule) return
    const wait = promotionWait[rule.level] ??= { fame: 0, depth: 0, offering: 0, raid: 0, invasion: 0 }
    const fame = state.fame < villageRules.levels.find(({ level }) => level === rule.level)!.fame
    const depth = state.abyss.best < rule.abyssBest
    const needs = promotionMaterials(rule.level)
    const offering = vaultShort(rule.offering) || (Object.keys(needs) as MaterialName[]).some((key) => state.materials[key] < (needs[key] ?? 0))
    const raid = state.raidKills < (rule.raidKills ?? 0)
    const invasion = (state.invasion?.wins ?? 0) < (rule.invasionWins ?? 0)
    if (fame) wait.fame += step
    if (depth) wait.depth += step
    if (offering) wait.offering += step
    if (raid) wait.raid += step
    if (invasion) wait.invasion += step
    if (!fame && !depth && !offering && !raid && !invasion) cast({ type: 'promote' })
  }

  function squadRuns() {
    const squad = state.squad
    if (process.env.SIM_NO_SQUAD || !squad || state.expeditions.length) return
    const joint = squad.joint
    if (joint && !joint.done && !joint.trips?.length && state.presets.length >= 2) {
      const [a, b] = state.presets
      if (a!.slots.length && b!.slots.length) {
        growth.joint.tried += 1
        if (cast({ type: 'jointDepart', presetIds: [a!.id, b!.id], now })) return
        growth.joint.tried -= 1
      }
    }
    for (const challenge of squad.challenges) {
      if (challenge.done) continue
      if (!meetsRule(challenge, party())) continue
      growth.challenges.tried += 1
      if (cast({ type: 'challengeDepart', challengeId: challenge.id, presetId: state.presetId, now })) return
      growth.challenges.tried -= 1
    }
  }
  function prepareDefenders() {
    const invasion = state.invasion
    if (!invasion) return
    const main = presetById(state, state.presetId)
    if (!main) return
    const assigned = new Set(main.slots.map(({ id }) => id))
    const reserves = state.roster.filter((hero) => canDeploy(hero) && !assigned.has(hero.id))
      .sort((a, b) => b.level - a.level)
    const backups = state.presets.filter(({ id }) => id !== main.id).slice(0, endgameRules.invasion.maxDefenders - 1)
    for (const [index, backup] of backups.entries()) {
      const heroes = reserves.filter((_, member) => member % backups.length === index).slice(0, combatRules.maxParty)
      if (backup.slots.length === heroes.length && backup.slots.every(({ id }) => heroes.some((hero) => hero.id === id))) continue
      for (const slot of backup.slots) state = reduce(state, { type: 'remove', id: slot.id, presetId: backup.id })
      for (const hero of heroes) state = reduce(state, { type: 'add', id: hero.id, presetId: backup.id })
    }
    const ids = [main.id, ...backups.map(({ id }) => id)]
    if (ids.length !== invasion.defenders.length || ids.some((id, index) => id !== invasion.defenders[index])) {
      cast({ type: 'defend', presetIds: ids })
    }
  }

  function specialExpedition(members: Hero[], strength: number) {
    if (members.length < 3 || members.some(({ fatigue }) => fatigue >= lifeRules.fatigue.tiredAt)
      || !members.some((hero) => roleRank(hero) === 0) || !members.some((hero) => roleRank(hero) === 1)) return false
    const offering = nextPromotion()?.offering
    const trial = trials.filter(({ id }) => !specialBlock(state, id, now))
      .sort((a, b) => Number(b.recommendedLevel <= strength) - Number(a.recommendedLevel <= strength)
        || (a.recommendedLevel <= strength ? b.recommendedLevel - a.recommendedLevel : a.recommendedLevel - b.recommendedLevel)
        || ((offering?.[b.element!] ?? 0) - state.vault[b.element!]) - ((offering?.[a.element!] ?? 0) - state.vault[a.element!]))[0]
    // Raids and trials only with a party up to them (G7): a village whose
    // veterans had fallen sent its children, and lost them.
    const raid = raidAndInvasion && now >= raidRetryAt && dungeonUnlocked(state, 'raid') && !currentRaid(state, now).killed && strength >= dungeonById('raid').recommendedLevel
    // The month-long late player (SIM_SPEND_EARLY) runs the season's event at
    // Lv10 too; without it no tokens came in and prosperity stayed at rank 0
    // (2026-12-05).
    const lateEvents = lateStart != null || (lateGame && !!process.env.SIM_SPEND_EARLY && townLevelOf(state).level >= 10)
    const event = lateEvents && eventRunsLeft(state) > 0 ? eventDungeonId(state) : undefined
    // Today's trials first: they are limited per day and feed the promotions'
    // essences; the raid's pool waits all week (2026-12-01).
    const doable = trial && trial.recommendedLevel <= strength ? trial : undefined
    const near = trial && trial.recommendedLevel <= strength + 5 ? trial : undefined
    const target = doable?.id ?? (raid ? 'raid' : near?.id ?? event ?? (now >= abyssRetryAt && !specialBlock(state, 'abyss', now) && strength >= dungeonById('abyss').recommendedLevel ? 'abyss' : undefined))
    if (!target) return false
    state = reduce(state, { type: 'dungeon', id: target })
    const preset = presetById(state, state.presetId)!
    if (preset.tactics.blast !== 'interrupt') state = reduce(state, { type: 'tactics', tactics: { ...preset.tactics, blast: 'interrupt' } })
    for (const id of ['heal', 'tonic', 'clarity', 'antidote'] as const) {
      const count = id === 'antidote' ? 0 : 2
      if ((preset.supplies?.[id] ?? 0) !== count) state = reduce(state, { type: 'supplies', potionId: id, count })
    }
    if (!cast({ type: 'depart', presetId: state.presetId, confirm: true, now })) return false
    if (target === 'raid') {
      if (process.env.SIM_DEBUG_RAID) console.log('raid', ((now - start) / day).toFixed(1), state.expeditions.at(-1)!.heroIds.map((heroId) => state.roster.find(({ id }) => id === heroId)?.level).join(','))
      specialRuns.raid += 1
      const trip = state.expeditions.at(-1)!
      const progress = trip.raid!
      raidSample(progress.week).departures += 1
      if (progress.left == null || progress.left >= (progress.start ?? progress.max ?? 0)) raidRetryAt = trip.returnAt + 2 * hour
    } else if (target === trial?.id) specialRuns.trials += 1
    else if (event) lateActivity.eventRuns += 1
    else {
      specialRuns.abyss += 1
      const trip = state.expeditions.at(-1)!
      if ((trip.abyssFrom ?? state.abyss.checkpoint) + trip.report.floorsCleared <= state.abyss.best) abyssRetryAt = trip.returnAt + 2 * hour
    }
    return true
  }

  function expedition(blocks: Set<Block>, shortage?: MaterialName) {
    if (raidAndInvasion && warned(state, now)) return
    const members = party()
    const strength = members.length ? members.reduce((sum, hero) => sum + hero.level, 0) / members.length : 0
    const mainReport = state.history[0]
    if (mainReport?.dungeonId && mainReport.finishedAt != null) {
      const key = `${mainReport.dungeonId}:${mainReport.finishedAt}`
      if (key !== processed) {
        processed = key
        const loss = failures.get(mainReport.dungeonId)
        if (!mainReport.victory) failures.set(mainReport.dungeonId, { count: (loss?.count ?? 0) + 1, retryLevel: strength + 1 })
        else failures.delete(mainReport.dungeonId)
      }
    }
    if (state.expeditions.length > 0) return
    if (members.some(hurt)) blocks.add('injury')
    const autoExpected = state.auto.enabled && state.cleared.includes(state.auto.dungeonId)
    const ableAuto = members.filter((hero) => !hurt(hero) && hero.fatigue < lifeRules.fatigue.tiredAt)
    if (autoExpected && ableAuto.length > 0 && ableAuto.every(lowMorale)) blocks.add('morale')
    if (members.some(({ fatigue }) => fatigue >= lifeRules.fatigue.exhaustedAt)
      || (autoExpected && members.some((hero) => !hurt(hero)) && ableAuto.length === 0)) blocks.add('fatigue')
    if (members.length === 0 || members.some(hurt) || members.some(({ fatigue }) => fatigue >= lifeRules.fatigue.exhaustedAt)) return
    // A dungeon whose trials nobody free can answer is left for later (its warning says so).
    const free = state.roster.filter((hero) => canDeploy(hero) && !busyHeroIds(state).has(hero.id)).map(answerer)
    // Answerers must be near the dungeon's level, or the heirs die there (G7).
    const ready = (id: string) => free.filter(({ hero }) => (hero as Hero).level >= dungeonById(id).recommendedLevel - 4)
    const answerable = (id: string) => {
      const ordeal = floorsOrdeal(dungeonById(id).floors)
      return !ordeal || solvedOrdeals(pickAnswerers(ready(id), ordeal, combatRules.maxParty), ordeal).length === ordeal.ids.length
    }
    const viable = route.filter((dungeon) => dungeonUnlocked(state, dungeon.id) && strength >= dungeon.recommendedLevel
      && (failures.get(dungeon.id) && floorsOrdeal(dungeon.floors) ? strength >= failures.get(dungeon.id)!.retryLevel - 1 : strength >= (failures.get(dungeon.id)?.retryLevel ?? 0)) && answerable(dungeon.id))
    const next = viable.find(({ id }) => !state.cleared.includes(id) && (members.length >= 3 || id === 'hill_cave'))
    const board = [...(state.guild?.seasonal ?? []), state.guild?.repeat].filter((contract) => contract && !contract.done)
    for (const contract of board) {
      if (contract?.kind === 'deliver' && contract.material && state.materials[contract.material] >= contract.need - contract.progress + 12) cast({ type: 'deliver', contractId: contract.id })
    }
    if (lateGame && specialExpedition(members, strength)) {
      blocks.delete('morale')
      blocks.delete('fatigue')
      return
    }
    // Late game with the campaign cleared, the main party is kept for trials,
    // the abyss and raids: a tired party rests rather than farming by hand,
    // which auto runs already do (2026-11-30; without this, small shifts in
    // farming left the party too tired for trials and the town stalled at 8).
    if (lateGame && state.cleared.length >= route.length && members.some(({ fatigue }) => fatigue >= lifeRules.fatigue.tiredAt)) return
    const contract = board.find((entry) => entry?.kind === 'clear' && entry.dungeonId && viable.some(({ id }) => id === entry.dungeonId))
    const fallback = [...viable].reverse().find(({ id, tier }) => state.cleared.includes(id) && tier <= 3)?.id ?? 'hill_cave'
    const gather = shortage && dungeonUnlocked(state, sources[shortage]) ? sources[shortage] : undefined
    const preferProgress = manualRuns % 3 !== 2
    let target = (preferProgress ? next?.id : gather ?? contract?.dungeonId) ?? next?.id ?? gather ?? contract?.dungeonId ?? fallback
    if (target === 'dragon_nest' && !nestRevealed(state) && !cast({ type: 'buyIntel' })) target = fallback
    if (now - start >= hour && state.cleared.includes('hill_cave')) {
      const autoTarget = gather && state.cleared.includes(gather) && viable.some(({ id }) => id === gather) ? gather : fallback
      if (state.auto.dungeonId !== autoTarget) state = reduce(state, { type: 'autoDungeon', id: autoTarget })
      // With the campaign cleared, the player leaves routine farming to auto.
      if (state.cleared.length >= route.length && !gather && !contract?.dungeonId) return
    }
    if (target !== state.dungeonId) state = reduce(state, { type: 'dungeon', id: target })
    const dungeon = route.find(({ id }) => id === target)!
    const trialSet = floorsOrdeal(dungeon.floors)
    if (trialSet) prepareParty(pickAnswerers(ready(target), trialSet, combatRules.maxParty).map(({ hero }) => hero as Hero))
    const preset = presetById(state, state.presetId)
    if (dungeon.tier >= 4 && preset && preset.tactics.blast !== 'interrupt') {
      state = reduce(state, { type: 'tactics', tactics: { ...preset.tactics, blast: 'interrupt' } })
    }
    const supplies = target === 'venom_marsh' ? { heal: 2, antidote: 4 } : dungeon.tier >= 5 ? { heal: 2, tonic: 2, clarity: 2 } : {}
    for (const id of ['heal', 'antidote', 'tonic', 'clarity'] as const) {
      const count = supplies[id] ?? 0
      if ((preset?.supplies?.[id] ?? 0) !== count) state = reduce(state, { type: 'supplies', potionId: id, count })
    }
    if (cast({ type: 'depart', presetId: state.presetId, confirm: true, now })) manualRuns += 1
    // A status is an actual stop only if no manual trip goes out this check.
    if (state.expeditions.length > 0) {
      blocks.delete('morale')
      blocks.delete('fatigue')
    }
  }

  applyStudyOptions()
  while (true) {
    record()
    const endAt = lateStart == null ? start + days * day : lateStart + postTownDays * day
    if (now >= endAt || (stopAtTown != null && townLevelOf(state).level >= stopAtTown)) break
    const elapsed = now - start
    const sinceDay = elapsed % day
    const offline = sinceDay === 16 * hour
    const cadence = offline ? 8 * hour : Math.min(elapsed < hour ? 15_000 : elapsed < day ? 3 * minute : 10 * minute, 16 * hour - sinceDay)
    const step = Math.min(cadence, endAt - now)
    if (!offline) {
      const progressing = townLevelOf(state).level < 7
      acted = false
      substantive = false
      const blocks = new Set<Block>()
      upkeep()
      prepareParty()
      fillAutoParties()
      if (raidAndInvasion) prepareDefenders()
      if (lateGame) tryPromotion(step)
      if (postTownDays > 0 && lateStart == null && townLevelOf(state).level >= 10) {
        lateStart = now
        lateInitial = stock(state)
        if (lootStudy) rememberOwnedGear()
      }
      if (lateStart != null) {
        const raid = currentRaid(state, now)
        const key = `${raid.week}:${raid.tier}`
        if (!raid.killed && !raidTiers.has(key)) raidTiers.set(key, { tier: raid.tier, won: false })
        lateProjects()
        lateEnhance()
      } else if (lateGame && process.env.SIM_SPEND_EARLY && townLevelOf(state).level >= 9) {
        // Monuments open at town Lv9; a player spends there before Lv10 too.
        lateProjects()
        lateEnhance()
      }
      const short = projects(blocks)
      workshops()
      if (process.env.SIM_LAYOUT) arrangeTown()
      applyStudyOptions()
      squadRuns()
      expedition(blocks, short)
      if (!acted) blocks.add('idle')
      if (acted && !substantive) blocks.add('routine only')
      if (state.gold >= 1000) blocks.add('gold surplus')
      if (MARKET_MATERIALS.filter((id) => state.materials[id] >= 100).length >= 3) blocks.add('material surplus')
      if (lateStart != null) {
        lateActivity.minutes += step / minute
        if (blocks.has('routine only')) lateActivity.routine += step / minute
        if (blocks.has('material surplus')) lateActivity.surplus += step / minute
      }
      if (['morale', 'fatigue', 'injury'].filter((kind) => blocks.has(kind as Block)).length > 1) blocks.add('overlap')
      onlineMs += step
      if (progressing) progressionMs += step
      if (short) materialWait[short] = (materialWait[short] ?? 0) + step
      for (const kind of blockedTypes) {
        const add = blocks.has(kind) ? step : 0
        totals[kind] = (totals[kind] ?? 0) + add
        if (progressing) beforeSeven[kind] = (beforeSeven[kind] ?? 0) + add
        streaks[kind] = add ? (streaks[kind] ?? 0) + add : 0
        longest[kind] = Math.max(longest[kind] ?? 0, streaks[kind]!)
      }
    } else {
      offlineMs += step
      for (const kind of blockedTypes) streaks[kind] = 0
    }
    // The simulated player is at the game at every check (family.ts familyHour).
    state = { ...state, familyAway: 0 }
    const nonce = state.auto.nonce ?? 0
    const due = state.invasion?.nextAt
    const end = now + step
    if (raidAndInvasion && due != null && now < due && due <= end) {
      // Settle events strictly before the invasion so returns and production
      // before the defence are not confused with its losses.
      if (due - 1 > now) {
        const before = reduce(state, { type: 'catchUp', now: due - 1 })
        trackSettlement(before)
        state = before
      }
      const next = reduce(state, { type: 'catchUp', now: due })
      const last = next.invasion?.last
      if (last?.at === due) {
        // Only gold is persisted in the result. Compare the same 1 ms tick
        // with the invasion deferred to estimate each lost material.
        const without = last.won ? next : reduce({ ...state, invasion: { ...state.invasion!, nextAt: due + hour } }, { type: 'catchUp', now: due })
        const materialsLost = Object.fromEntries(MARKET_MATERIALS.map((key) => [key, without.materials[key] - next.materials[key]])) as Record<MaterialName, number>
        invasions.push({ round: next.invasion!.count, won: last.won, waves: last.waves, goldLost: last.lost?.gold ?? 0, materialsLost, valor: next.vault.valor - state.vault.valor })
      }
      trackSettlement(next)
      state = next
    }
    now = end
    const next = reduce(state, { type: 'catchUp', now })
    trackSettlement(next)
    // People age with play (2026-12-12). Being there 16 hours a day stands for
    // two hours of real play, so an eighth of it counts.
    state = !offline ? liveOn(next, step / 8, now, { births: [], proposals: 0, deaths: [] }) : next
    autoRuns += (state.auto.nonce ?? 0) - nonce
  }
  // SIM_LAYOUT=1 (Docs/layout.md L8): a simple player who lays the town out
  // once the steps open. Pairs are moved together once both stand, lodges go
  // up near the house, decor goes round the beds, land is cleared when gold
  // is plentiful.
  function arrangeTown() {
    if (!isOpen(state, 'arrange')) return
    layoutStats.arrangeAt ??= (now - start) / hour
    // SIM_LAYOUT_PARTS=pairs,lodges,decor,land picks what the player does.
    const parts = (process.env.SIM_LAYOUT_PARTS ?? 'pairs,lodges,decor,land').split(',')
    const level = townLevelOf(state).level
    for (const pair of parts.includes('pairs') ? NEIGHBOUR_PAIRS : []) {
      const key = `${pair.a}-${pair.b}`
      if (layoutStats.pairsTried.has(key) || state.buildings[pair.a] < 1 || state.buildings[pair.b] < 1) continue
      layoutStats.pairsTried.add(key)
      if (nearPairs(state.layout).some((entry) => entry.a === pair.a && entry.b === pair.b)) continue
      const anchor = rectOf(pair.a, state.layout.buildings[pair.a])
      const before = roadless(state).length
      let moved = false
      for (let dz = -6; dz <= 6 && !moved; dz += 1) for (let dx = -6; dx <= 6 && !moved; dx += 1) for (const rot of [0, 1, 2, 3] as const) {
        const spot = { x: anchor.x + dx, z: anchor.z + dz, rot }
        if (spotProblem(state.layout, pair.b, spot) != null || gapBetween(rectOf(pair.b, spot), anchor) > layoutRules.neighbours.gap) continue
        const next = reduce(state, { type: 'moveBuilding', id: pair.b, ...spot })
        if (next.notice || !buildingOnRoad(next.layout, pair.b) || roadless(next).length > before) continue
        cast({ type: 'moveBuilding', id: pair.b, ...spot })
        layoutStats.pairsMoved += 1
        moved = true
        break
      }
    }
    if (parts.includes('lodges') && !state.construction && state.layout.lodges.length < lodgeCap(level)) {
      const kind = [...LODGE_KINDS].reverse().find((id) => layoutRules.lodges.kinds[id].town <= level)
      const rule = kind ? layoutRules.lodges.kinds[kind] : undefined
      if (kind && rule && state.gold >= rule.gold + 500) {
        const house = rectOf('house', state.layout.buildings.house)
        const land = landRect(state.layout.land)
        const spots: Placement[] = []
        for (let x = land.minX; x < land.maxX; x += 1) for (let z = land.minZ; z < land.maxZ; z += 1) spots.push({ x, z, rot: 0 })
        spots.sort((a, b) => Math.hypot(a.x - house.x, a.z - house.z) - Math.hypot(b.x - house.x, b.z - house.z))
        // Not over a road that other buildings need.
        const cut = roadless(state).length
        const spot = spots.find((entry) => lodgeSpotProblem(state.layout, kind, entry) == null && lodgeOnRoad(state.layout, { kind, ...entry }) && roadless(reduce({ ...state, gold: 1e9, materials: { ...state.materials, wood: 1e9, stone: 1e9, iron: 1e9 } }, { type: 'buildLodge', kind, ...entry, now })).length <= cut)
        if (spot) {
          buyMissing({ gold: 0, wood: rule.wood, stone: rule.stone, iron: rule.iron })
          const gold = state.gold
          if (cast({ type: 'buildLodge', kind, ...spot, now })) layoutStats.spent.lodges += gold - state.gold
        }
      }
    }
    if (parts.includes('decor') && isOpen(state, 'decor') && state.layout.decor.length < decorCap(level) && state.gold >= 2000) {
      // Round the beds: the house and every built lodge.
      const beds = [rectOf('house', state.layout.buildings.house), ...state.layout.lodges.filter((lodge) => lodge.built).map((lodge) => ({ x: lodge.x, z: lodge.z, w: 2, d: 2 }))]
      let best: [number, number] | null = null
      let far = Infinity
      for (const bed of beds) for (let x = bed.x - 3; x < bed.x + bed.w + 3; x += 1) for (let z = bed.z - 3; z < bed.z + bed.d + 3; z += 1) {
        const d = gapBetween(bed, { x, z, w: 1, d: 1 })
        if (d < far && decorProblem(state.layout, x, z) == null) { far = d; best = [x, z] }
      }
      const gold = state.gold
      if (best && cast({ type: 'placeDecor', kind: 'lamp', x: best[0], z: best[1] })) layoutStats.spent.decor += gold - state.gold
    }
    const step = expandStep(state.layout.land)
    if (parts.includes('land') && isOpen(state, 'land') && step && level >= step.town && state.gold >= step.gold * 2) {
      const side = LAND_SIDES[landCount(state.layout.land) % LAND_SIDES.length]!
      buyMissing({ gold: 0, wood: step.wood, stone: step.stone, iron: 0 })
      const gold = state.gold
      if (cast({ type: 'expandLand', side })) {
        layoutStats.spent.land += gold - state.gold
        layoutStats.landAt.push(Math.round((now - start) / day))
      }
    }
  }
  function trackSettlement(next: GameState) {
    trackLate(next)
    growth.flow.tick += next.gold - state.gold
    const was = state.squad, now2 = next.squad
    if (now2?.joint?.done && now2.week === was?.week && !was?.joint?.done && (now2.joint.wins ?? 0) >= 2) growth.joint.won += 1
    if (now2 && now2.week === was?.week) growth.challenges.done += now2.challenges.filter((entry) => entry.done).length - (was?.challenges.filter((entry) => entry.done).length ?? 0)
    if (lateGame) for (const key of vaultKeys) income[key] += next.vault[key] - state.vault[key]
    if (raidAndInvasion && next.raidKills > state.raidKills && next.raid) {
      const sample = raidWeeks.get(next.raid.week)
      if (sample) sample.killedAt ??= next.history.find((report) => report.dungeonId === 'raid' && Object.values(report.gained?.vault ?? {}).some((amount) => amount > 0))?.finishedAt ?? next.lastTickAt
      if (lateStart != null) {
        const tier = next.raid.killed ? next.raid.tier : next.raid.tier - 1
        raidTiers.set(`${next.raid.week}:${tier}`, { tier, won: true })
      }
    }
    const gear = state.smith?.kind === 'enhance' ? state.smith.gear : null
    const sample = gear ? enhancements.get(gear.id) : undefined
    if (sample && gear) sample.best = Math.max(sample.best, next.stash.find(({ id }) => id === gear.id)?.enhance ?? 0)
  }
  const layout = {
    arrangeAt: layoutStats.arrangeAt, pairsMoved: layoutStats.pairsMoved, pairs: activePairs(state).map((pair) => pair.effect), spent: layoutStats.spent, landAt: layoutStats.landAt,
    lodges: state.layout.lodges.filter((lodge) => lodge.built).length, decor: state.layout.decor.length, land: landCount(state.layout.land),
    beds: housing(state).common.total, rest: charmRest(state), festival: festivalCharm(state),
  }
  return { orderGold, blockedRank, layout, drillSamples, deaths, growth, state, times, totals, beforeSeven, longest, materialWait, onlineMs, progressionMs, offlineMs, manualRuns, autoRuns, queued, bought, gatherings, festivals, fame: state.fame, gold: state.gold, cleared: state.cleared.length, peakUnlocks, fastUnlocks, income, spending, promotionWait, specialRuns, raidWeeks: [...raidWeeks.values()], invasions, late: lateStart == null ? undefined : {
    startDay: (lateStart - start) / day, initial: lateInitial!, final: stock(state), income: lateIncome, spent: lateSpent,
    purchases, enhancements: [...enhancements.values()], tiers: [...raidTiers.values()], activity: lateActivity,
    studyLevels: [...studyStart].map(([id, initial]) => (studyLevels.get(id) ?? initial) - initial),
    acquired,
  } }
}

export function villageCheckpoint(seed: number, level: number): GameState | null {
  const { state } = simulateVillage(seed, 2, level)
  return townLevelOf(state).level >= level ? state : null
}

function stats(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const rounded = (value: number) => Number(value.toFixed(2))
  return sorted.length ? [rounded((sorted[Math.floor((sorted.length - 1) / 2)]! + sorted[Math.floor(sorted.length / 2)]!) / 2), rounded(sorted[0]!), rounded(sorted.at(-1)!)] : ['—', '—', '—']
}

export function printVillageBalance(days: number, seedCount: number) {
  if (!Number.isSafeInteger(days) || days < 1 || !Number.isSafeInteger(seedCount) || seedCount < 1) {
    throw new Error('Usage: npx tsx tools/village-balance.ts [positive integer days] [positive integer seeds]')
  }
  const runs = Array.from({ length: seedCount }, (_, index) => simulateVillage(index + 1, days))
  const milestone = (goal: string) => {
    const samples = runs.flatMap(({ times }) => times[goal] == null ? [] : [times[goal]!])
    const [median, min, max] = stats(samples)
    return { goal, reached: `${samples.length}/${runs.length}`, median, min, max }
  }
  console.log(`Seeds 1–${seedCount}; ${days} game days; 8h offline each day. Milestones are elapsed hours, censored at the horizon.`)
  console.table(Array.from({ length: 6 }, (_, index) => milestone(`town ${index + 2}`)))
  console.table(priority.flatMap((id) => [milestone(`${id} first`), milestone(`${id} max`)]))
  console.table(Array.from({ length: 7 }, (_, index) => milestone(`tier ${index + 1}`)))
  console.table(['marriage', 'birth', 'coming of age', 'retirement', 'legend qualification', 'hall legend'].map(milestone))
  console.table(blockedTypes.map((kind) => {
    const [median, min, max] = stats(runs.map((run) => 100 * (run.totals[kind] ?? 0) / run.onlineMs))
    const [longestMedian, , longestMax] = stats(runs.map((run) => (run.longest[kind] ?? 0) / minute))
    const [early] = stats(runs.map((run) => 100 * (run.beforeSeven[kind] ?? 0) / run.progressionMs))
    return { kind, 'before Lv7 % median': early, 'online % median': median, min, max, 'longest minutes median': longestMedian, 'longest minutes max': longestMax }
  }))
  console.table(MARKET_MATERIALS.map((material) => {
    const [median, min, max] = stats(runs.map((run) => (run.materialWait[material] ?? 0) / hour))
    return { material, 'first shortage hours median': median, min, max }
  }))
  console.table((['onlineMs', 'offlineMs', 'manualRuns', 'autoRuns', 'queued', 'bought', 'gatherings', 'festivals', 'fame', 'gold', 'cleared', 'peakUnlocks', 'fastUnlocks'] as const).map((key) => {
    const [median, min, max] = stats(runs.map((entry) => key.endsWith('Ms') ? entry[key] / hour : entry[key]))
    return { key, median, min, max }
  }))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  printVillageBalance(Number(process.argv[2] ?? 32), Number(process.argv[3] ?? 20))
}
