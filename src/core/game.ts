import { sendOff } from './sendOff'
import { readDeparted, recordDeparture, type Departed } from './departed'
import { buyDungeonIntel, monsterStage, readBestiary, readIntel, studyReport } from './intel'
import { awardStars, masteryRules, mockCost, mockFight, readMastery, readMock, starsOf, type Mastery, type MockState } from './mastery'
import { addTrials, testsMet } from './veteran'
import { attemptOf, readResearch, recordAttempt } from './analysis'
import { loreFromCleared, markLore, readLore, type LoreBeat } from './lore'
import { meetsRule, readSquad, refreshSquad, settleSquad, type Squad } from './squad'
import { chronicle, chronicleTrip, cleanNickname, readLifeStory, type LifeStory } from './chronicle'
import { atLevelCap, awaken as awakenLevels, levelLimit, oldLevelLimit, trimAwakening, canPromote, growthRules, hireCost, innDayKey, nextInnDay, promote as promoteGrowth, refreshPrice, type RefreshPrice, canHoldPost, postRules, type Post } from './growth'
import { recordTripTitles, readTitleLog, readTitles, validTitle } from './titles'
import { chargeFountain, freshFountain, makeWish, readFountain, upgradeFountain, type FountainState } from './fountain'
import { claimGuide, GUIDE_BEFORE_40, guideIndexFromOld } from './guide'
import { advanceIncident, hurryFirstIncident, nextIncidentTime, readIncidentState, resolveIncident, type Incident, type IncidentLog } from './incidents'
import { claimAchievement, codexDungeons, readAchievements, readCodex, recordCollection, recordDungeonClear, recordEncounter, restoreCollection, type Codex } from './codex'
import { canLearn, skillPicks } from './skills'
import { aidBlock, guildXp, payAid, applyAid } from './guildAid'
import { deliver, ensureBoard, expeditionSlotsFor, guildLevel, progressClear, readBoard, type GuildBoard } from './guild'
import { cheer, driftMorale, lowMorale, moraleOf, mourn } from './morale'
import { arrive, interview, type Interviews } from './scouting'
import { enroll, enrollAll, graduate, runSpecials, startSpecial, teachSeason, unenroll } from './school'
import { afterTrip, benchAtDeparture, feel } from './personality'
import { festivalScale, gather, gatherLeft, spendCheer, withCheer, type Cheer, type TavernState } from './tavern'
import { bequeath, bequeathed, comfortHeir, heirloomMods } from './heirloom'
import { retireeBonus } from './retiree'
import { ageless, carveStaff, handStaff, readStaff, restMayors, staffWin, type Staff } from './staff'
import { heardMayor, mayorHour, mayorOf, mayorRank, planMayor, readMayor, setMayor, type Mayor, type MayorDuty, type MayorTools } from './mayor'
import { blessing, enshrine, fitShrine, shrineMorale, unshrine, type Shrine } from './legends'
import { abyssFloors, freshVault, settleSpecial, specialBlock, spendTrial, type Abyss, type Trials, type Vault, type VaultKey } from './trials'
import { currentRaid, raidOutcome, raidVariant, rewardBonus, settleRaid, type Raid } from './raid'
import { resolveInvasion, setDefenders, type Invasion } from './invasion'
import { buyEvent, eventBlock, settleEvent, spendEvent, type EventState } from './events'
import { lighthousePotential, monumentStage, raiseMonument, statueXp, type MonumentId } from './monuments'
import { prosper } from './prosperity'
import { readSpecialKind, specialKindOf, type SpecialKind } from './lastSpecial'
import { buyOffer, freshMarket, ORDER_ITEMS, sellGear, sellPotion, specialOrder, trade, updateMerchant, type Market, type MerchantOffer, type OrderItem } from './market'
import { autoFormation } from './formation'
import { letheDrop, resetSkills, readDrills, runDrills, startDrill, startLesson, type Drill, cancelDrill, finishDrills, setDrillRepeat } from './drill'
import { buyIntel, finishScout, isNest, nestSeason, readScout, seasonKey, startScout, type ScoutJob } from './nest'
import { enchantTime, finishEnchant, readMagicJob, splitTrinketOrder, startEnchant, trinketOrder, validTrinketOrder, type MagicJob } from './magic'
import { POTION_IDS, brewTime, finishBrew, readAlchemyJob, readSupplies, returnSupplies, startBrew, takeSupplies, tripRoom, type AlchemyJob } from './alchemy'
import { adRules, giftRules, automationRules, potionById, trinketById, moraleRules, magicRules, nestRules, classById, classList, combatRules, dungeonById, dungeons, expeditionRules, lifeRules, progression, retirementRules, smithRules, timeRules, villageRules, specialDungeons, endgameRules, lootRules, monsterById, familyRules, mayorRules } from './data'
import { passOn } from './mentor'
import { claimReward, offerReward, readRewardChoices, type RewardChoice } from './rewards'
import { canWield, forgeGear, gearMods, normalizeGear, orderId, ownIds, recipeById, rerollOption, salvageYield, splitOrder } from './gear'
import { canExchange, dungeonLoot, exchangeCost, uniqueById, uniqueGear, type LootEntry, type LootTag } from './loot'
import { applyReport, DEFAULT_TACTICS, gainXp, runDungeon } from './dungeon'
import { BASE_CLASSES, openClasses, canDeploy, distinctNames, generateHero, isChild, generateVisitors, normalizeHero, restHero, withAge, createHero, deriveStats, takenNames, xpToNext, xpToReach } from './hero'
import { nobleBlood } from './blood'
import { addPassings, heardPassings, passingOf, readPassings, type Passing } from './passing'
import { acceptProposal, heardBirths, heardExpecting, matchmake, bondParty, declineProposal, deliverBirths, femaleChance, firstborn, firstbornAge, graveFor, nextAge, partyParts, passAway, readBonds, readProposals, recordGraveFriends, tidyFamily, turnSeason, familyHour, wageCount, type FamilyEvents, addAffinity } from './family'
import { chooseAnnex, homeOf, houseRules, joinHouse, perkOf, settleDistrict, shrineScale, type AnnexId, districtOpen, dissolveHouse, finishEstate, foundHouse, hasBed, readEstateWork, readHouses, startEstate, type Crest, type EstateWork, type House } from './houses'
import { createRng } from './rng'
import type { Rng } from './rng'
import { markBuiltTried, noteFirstTry } from './firstTry'
import { buildingStepOpen, isOpen, layoutUnlocks, legacyUnlocks, noteUnlocks, readUnlocks, specialStepOpen, unlockSteps, type Unlocks } from './unlocks'
import { buildingOnRoad, clearRoads, decorCap, expandStep, LAND_SIDES, type LandSide, decorProblem, defaultLayout, layoutRules, lodgeRect, lodgeCap, lodgeOnRoad, lodgeSpotProblem, moveBuilding, moveDecor, moveEstate, moveLodge, nextDecorId, nextLodgeId, placeRoad, readLayout, removeDecor, removeRoad, type Cell, type DecorKind, type Layout, type LodgeKind, type Rot } from './layout'
import { charmRest, festivalCharm, neighbourBonus } from './charm'
import { chooseTrail, rollTrail, settleTrail, type TripTrail } from './trail'
import { advanceQuests, deliverQuest } from './quests'
import { closeChapter, readChapter, type ChapterLog } from './chapters'
import { finishBaths, readBaths, readSoaks, rushSoak, soak, soaksLeft, springRest, type Bath, type Soaks } from './spring'
import { forgetUltimateCost } from './ultimates'
import type { Genes } from './genes'
import type { BloodlineId, Bond, ClassId, CombatError, DungeonReport, Essence, HeroGrowth, Gear, GearSlot, GearType, Gender, GiftId, Hero, PartyMember, PotionId, Proposal, Role, Row, Supplies, Tactics, TrinketId , StatKey } from './types'

export const SAVE_VERSION = 41
// Saves older than this start over (Docs/bloodline.md, 2026-12-04): families
// and bloodlines change what a hero is, so old villages are not carried over.
export const RESET_VERSION = 38

export function beforeReset(raw: unknown): boolean {
  if (raw == null || typeof raw !== 'object') {
    return false
  }
  const version = (raw as { version?: unknown }).version
  return typeof version === 'number' && version < RESET_VERSION
}

// Town levels up to here come with fame alone (Docs/endgame.md 4b).
export const PROMOTION_FREE = 7

export function townLevelOf(state: Pick<GameState, 'fame' | 'promoted'>) {
  return townLevel(state.fame, state.promoted ?? PROMOTION_FREE)
}

// Gold for calling new visitors now; 0 when free or when only an ad will do (Docs/growth.md).
export function innRefreshCost(state: GameState): number {
  return refreshPrice(state.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead').length).gold
}

export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter'

export type Calendar = {
  year: number
  season: SeasonId
  intoSeasonMs: number
}

// A hero who fell or was badly hurt, waiting for the player to see it
// (2026-12-01): a lost hero kept being sent out unnoticed.
export type Casualty = { heroId: string; name: string; kind: 'dead' | 'lost' | 'critical'; dungeonId: string; at: number }

export type AbsenceReport = {
  titlesEarned?: import('./types').TitleRecord[]
  incidents?: { pending?: string; ignored: string[] }
  elapsedMs: number
  capped: boolean
  seasonsPassed: number
  year: number
  season: SeasonId
  goldGained: number
  wagesPaid: number
  injuries: string[]
  completed: string[]
  crafted: string[]
  visitors: string[]
  autoRuns: number
  autoGold: number
  autoDetails?: {
    dungeons: { dungeonId: string; wins: number; losses: number; xp: number; materials: Partial<Record<MaterialName, number>> }[]
    gear: Gear[]
    injured: { id: string; name: string }[]
  }
  adClaimed: boolean
  aged: { name: string; age: number }[]
  returned: { dungeonId: string; victory: boolean }[]
  births: string[]
  proposals: number
  deaths: string[]
}

export type SmithJob = {
  kind: 'craft' | 'enhance'
  recipeId: string
  // The weapon or armour type chosen for a craft (Docs/identity.md 5b).
  gearType?: GearType
  // A craft made for a hero goes straight onto them if it suits (Docs/smith.md).
  forHeroId?: string
  // Worn gear being enhanced stays on this hero; `gear` is then only how it
  // was when the work began (Docs/smith.md, 2026-12-31).
  wornBy?: string
  gear: Gear | null
  finishAt: number
}

export type BuildingId = 'hall' | 'inn' | 'house' | 'guild' | 'smith' | 'temple' | 'fountain' | 'alchemy' | 'magic' | 'training' | 'school' | 'market' | 'tavern' | 'legends' | 'spring' | 'retreat'
export type MaterialName = 'wood' | 'stone' | 'iron' | 'bone' | 'herb' | 'crystal'

export type AutoPolicy = 'material' | 'safe' | 'fixed'

export type AutoPlan = {
  enabled: boolean
  dungeonId: string
  policy: AutoPolicy
  material: MaterialName
  party: PartySlot[]
  // Time toward the next auto run and a run counter for battle seeds, so
  // splitting time into short ticks changes nothing (review 1208be3).
  carryMs?: number
  nonce?: number
  // The parties chosen for auto runs, in order, and a dungeon for each
  // (2026-11-30). With none chosen, every party may go, selected one first.
  presets?: string[]
  targets?: Record<string, string>
  // The newest ordinary dungeon each party has won, for parties set to
  // follow their latest clear (2026-12-09: they followed party 1's).
  latest?: Record<string, string>
  // Time each party still waits before its next run; a deeper dungeon takes
  // longer (2026-12-01).
  waits?: Record<string, number>
}
export type Materials = Record<MaterialName, number>

export type Construction = {
  id: BuildingId
  finishAt: number
  // A lodge going up beside the main house (Docs/layout.md L2); id is then 'house'.
  lodge?: string
}

export type PartySlot = {
  id: string
  row: Row
}

// A saved party: who stands where, and the tactics they fight with.
export type PartyPreset = {
  id: string
  slots: PartySlot[]
  tactics: Tactics
  // Potions this party asks to carry (Docs/depth.md 3a).
  supplies?: Supplies
  // The party's captain, a seasoned hero in it (Docs/growth.md).
  captainId?: string
}

// A party out of town. The fight is decided when it leaves; rewards and
// injuries land when it comes back at returnAt.
export type Expedition = {
  id: string
  presetId: string
  dungeonId: string
  heroIds: string[]
  seed: number
  report: DungeonReport
  departAt: number
  battleAt: number
  battleEndAt: number
  returnAt: number
  // Potions taken from the stock; what is left comes back.
  supplies?: Supplies
  // The nest season this trip went into (Docs/depth.md 3d).
  nestKey?: string
  // The floor an abyss run started below (Docs/endgame.md 4a).
  abyssFrom?: number
  // The raid week and the boss's health before and after this party (Docs/endgame.md 4c).
  // `tier`: the raid tier it fought; missing on trips from before tiers counts as 1 (review 1eeb27b).
  raid?: { week: string; tier?: number; start: number | null; left?: number; max?: number }
  // A joint expedition's week, or a challenge's id (Docs/squad.md).
  joint?: string
  challenge?: string
  // Sent by idle mode: settles like an auto run (Docs/idle.md).
  idle?: true
  // Something met on the road and what the player picked (Docs/trail.md).
  trail?: TripTrail
}

// A hero who has hung up their sword. They stay in town, cost no wages,
// keep ageing, and can run one building for a bonus (GDD 3.3, 5.2).
export type Retiree = {
  hero: Hero
  retiredYear: number
  building: BuildingId | null
}

export type Grave = import('./types').TitleHistory & LifeStory & {
  diedAt?: number
  friends?: string[]
  id: string
  name: string
  classId: ClassId
  level: number
  clears: string[]
  // Stage 2b. Missing on graves from before natural death existed.
  cause?: 'battle' | 'oldAge'
  year?: number
  age?: number
  gender?: Gender
  family?: string
  parents?: [string, string]
  spouseId?: string
  genes?: Genes
  gift?: Hero['gift']
  // In the hall of fame (Docs/generations.md 11).
  legend?: boolean
}

export type GameNotice =
  | 'poor'
  | 'noSpring'
  | 'noSoaks'
  | 'springFull'
  | 'noRetreat'
  | 'retreatFull'
  | 'missing'
  | 'beds'
  | 'building'
  | 'locked'
  | 'badSpot'
  | 'noRoad'
  | 'lodgeCap'
  | 'decorCap'
  | 'landFull'
  | 'estateRoom'
  | 'maxLevel'
  | 'resources'
  | 'wages'
  | 'seenDeath'
  | 'noTemple'
  | 'skill'
  | 'treat'
  | 'noSmith'
  | 'smithBusy'
  | 'noAlchemy'
  | 'alchemyBusy'
  | 'noMagic'
  | 'scoutHero'
  | 'noTraining'
  | 'guildRecord'
  | 'guildPoints'
  | 'aidUsed'
  | 'aidRunning'
  | 'aidFull'
  | 'festivalDone'
  | 'queueFull'
  | 'interviewed'
  | 'noSchool'
  | 'tooYoung'
  | 'specialBusy'
  | 'specialLate'
  | 'career'
  | 'noMarket'
  | 'noMaterial'
  | 'noMerchant'
  | 'soldOut'
  | 'noTavern'
  | 'tavernFull'
  | 'gatherSize'
  | 'notHeir'
  | 'adOnly'
  | 'keepGear'
  | 'challengeRule'
  | 'mockLocked'
  | 'wrongClass'
  | 'noLegends'
  | 'shrineFull'
  | 'trialDay'
  | 'trialsUsed'
  | 'promoteFame'
  | 'promoteDeed'
  | 'promoteOffering'
  | 'promoteMax'
  | 'raidDone'
  | 'noInvasion'
  | 'eventSeason'
  | 'eventUsed'
  | 'drillHero'
  | 'trainingFull'
  | 'scoutBusy'
  | 'nestKnown'
  | 'noGuild'
  | 'magicBusy'
  | 'recipe'
  | 'enhanceFail'
  | 'autoLocked'
  | 'adLimit'
  | 'adUsed'
  | 'busyHero'
  | 'slotsFull'
  | 'lockedDungeon'
  | 'tooYoung'
  | 'postTaken'
  | 'wornParty'
  | 'fallenInParty'
  | 'restingInParty'
  | 'busyInParty'
  | 'noWish'
  | 'noHouse'
  | CombatError
  | 'checksum'
  | 'newer'
  | null

export type GameState = {
  incident: Incident | null
  incidentNonce: number
  nextIncidentAt: number
  recentIncidents: string[]
  // Flags set by incident choices that open follow-ups (Docs/incidents.md).
  incidentFlags: string[]
  // The story chapter under way and the rewards picked (Docs/chapters.md).
  chapter: number
  chapterLog?: import('./chapters').ChapterLog[]
  // The last tries at each dungeon (Docs/combat-depth.md 3).
  research?: import('./analysis').Research
  // How well the village knows each monster, and dungeons whose intel it bought (Docs/combat-depth.md 8-1).
  bestiary?: import('./intel').Bestiary
  intel?: string[]
  // Dungeon mastery stars and the war room (Docs/combat-depth.md 8-3, 8-5).
  mastery?: Mastery
  mock?: MockState
  // Wins per ordinary dungeon; tiers 2–4 open after a few wins a tier below (2026-12-06).
  clears?: Record<string, number>
  discoveredTitles: import('./types').TitleId[]
  titleLog: import('./types').TitleRecord[]
  incidentLog: IncidentLog[]
  version: typeof SAVE_VERSION
  gold: number
  materials: Materials
  fame: number
  buildings: Record<BuildingId, number>
  construction: Construction | null
  smith: SmithJob | null
  stash: Gear[]
  craftNonce: number
  cleared: string[]
  codex: Codex
  achievements: string[]
  questProgress: number
  questClaimed: boolean
  nextVisitorAt: number
  warning: 'wages' | null
  graveyard: Grave[]
  // Family who left town, kept for the family tree (2026-12-23). Absent until someone does.
  departed?: Departed[]
  seed: number
  seedLocked: boolean
  visitorNonce: number
  day: number
  calendar: Calendar
  lastTickAt: number
  visitors: Hero[]
  roster: Hero[]
  presets: PartyPreset[]
  presetId: string
  expeditions: Expedition[]
  expeditionNonce: number
  history: DungeonReport[]
  // The kind of special dungeon a party was last sent to.
  lastSpecial?: SpecialKind
  dungeonId: string
  absence: AbsenceReport | null
  casualties?: Casualty[]
  // Deaths for good the player has not read about yet (2026-12-24).
  passings?: Passing[]
  // Trips sent by hand that came home and whose report the player has not
  // seen yet, by trip id (2026-12-01).
  returns?: string[]
  // Experience capped heroes could not pass on, toward the next valor medal (2026-12-01).
  mentorXp?: number
  // Features tried once (Docs/onboarding.md, 2026-12-02).
  tried?: string[]
  // Content opened one step at a time (Docs/unlock.md, save 39).
  unlocks?: Unlocks
  // Where each building stands on the village grid (Docs/layout.md, save 41).
  layout: Layout
  notice: GameNotice
  auto: AutoPlan
  ads: AdUses
  guideStep: number
  retirees: Retiree[]
  bonds: Bond[]
  proposals: Proposal[]
  familyNonce: number
  // Proposals and conceptions since the player was last here (familyHour).
  familyAway?: number
  // Play since the last round of birthdays, and how many rounds there were
  // (people age only while the player is at the game, 2026-12-12).
  // `away`: how many of them adults had since the player was last here.
  aging: { ms: number; turns: number; away?: number }
  // Children who have just come of age, for the welcome notice (cleared by 'seenAdults').
  comingOfAge: string[]
  // The village's first hero, until the welcome is closed (2026-11-30).
  firstHero?: string | null
  // Story beats already told (Docs/lore.md).
  lore?: LoreBeat[]
  // Village posts held by seasoned heroes (Docs/growth.md).
  posts?: { coach?: string; talent?: string }
  // Who runs the village while the player is away (Docs/mayor.md).
  mayor?: Mayor
  staff?: Staff
  // This week's joint expedition and challenges (Docs/squad.md).
  squad?: Squad
  // The inn's day of the current visitors, and paid refreshes that day (Docs/growth.md).
  innDay?: string
  innRefreshes?: { day: string; count: number }
  // Reward choices from won trips sent by hand, and a counter for their seeds (2026-11-30).
  rewardChoices?: RewardChoice[]
  rewardNonce?: number
  fountain: FountainState
  alchemy: AlchemyJob | null
  potions: Supplies
  magic: MagicJob | null
  // The nest season revealed by scouting, intel or a trip (Docs/depth.md 3d).
  nestSeen: string | null
  scout: ScoutJob | null
  // Heroes at the training ground (Docs/skills.md).
  drills: Drill[]
  // Houses of the family district and the estate being built (Docs/bloodline.md 5).
  houses: House[]
  estateWork: EstateWork | null
  // The guild's contract board (Docs/guild.md).
  guild: GuildBoard | null
  // The festival held this season, if any (Docs/morale.md).
  festival: Festival | null
  // Workshop queues and standing orders (Docs/automation.md).
  automation: Automation
  // Interviews used this season (Docs/scouting.md).
  interviews: Interviews | null
  // Hot spring soaks used today (Docs/spring.md).
  soaks?: Soaks | null
  // Heroes in the hot spring's water right now (2026-12-08).
  baths?: Bath[]
  // The market's prices and the wandering merchant (Docs/market.md).
  market: Market
  // Rounds at the tavern this season (Docs/tavern.md).
  tavern: TavernState | null
  // Heirlooms on display in the hall of fame (Docs/legends.md).
  shrine: Shrine | null
  // Late-game rewards and their counters (Docs/endgame.md 4a).
  vault: Vault
  trials: Trials | null
  abyss: Abyss
  // The highest town level whose promotion ritual is done (7 before any).
  promoted: number
  // This week's raid, raids won, and the coming invasion (Docs/endgame.md 4c).
  raid: Raid | null
  raidKills: number
  // The last pieces found in dungeons and raids, for the new-gear notice (Docs/identity.md 5c).
  loot: LootEntry[]
  invasion: Invasion | null
  // Seasonal event runs and shop, monuments, prosperity rank (Docs/endgame.md 4d).
  event: EventState | null
  monuments: Partial<Record<MonumentId, number>>
  prosperity: number
}

export type QueueBuilding = 'smith' | 'alchemy' | 'magic'
export type Automation = {
  care: boolean
  drill: boolean
  potions: Supplies
  queues: { smith: string[]; alchemy: PotionId[]; magic: string[] }
}

export function freshAutomation(): Automation {
  return { care: automationRules.carePerDefault, drill: false, potions: {}, queues: { smith: [], alchemy: [], magic: [] } }
}

export type Festival = { season: string; kind: SeasonId }

export type AdPlacement = 'absence' | 'construction' | 'temple' | 'training' | 'inn' | 'tavern' | 'spring'

export type AdUses = {
  date: string
  counts: Record<AdPlacement, number>
}

export type GameAction =
  | { type: 'hire'; id: string; now?: number }
  | { type: 'rest'; times: number }
  | { type: 'depart'; presetId?: string; confirm?: boolean; now?: number }
  | { type: 'learn'; id: string; skillId: string }
  | { type: 'treat'; id: string; now: number }
  | { type: 'soak'; id: string; now: number }
  | { type: 'rushSoak'; id: string }
  | { type: 'revive'; id: string; now: number }
  | { type: 'dismiss'; id: string; heirId?: string }
  | { type: 'craft'; recipeId: string; gearType?: GearType; forHeroId?: string; now: number }
  | { type: 'salvage'; gearId: string }
  | { type: 'idleDepart'; presetId: string; now: number }
  | { type: 'enhance'; gearId: string; heroId?: string; now: number }
  | { type: 'equip'; heroId: string; gearId: string }
  | { type: 'unequip'; heroId: string; slot: GearSlot; gearId?: string }
  | { type: 'enchant'; trinketId: TrinketId; forHeroId?: string; now: number }
  | { type: 'add'; id: string; presetId?: string }
  | { type: 'autoFill'; presetId: string }
  | { type: 'row'; id: string; row: Row; presetId?: string }
  | { type: 'remove'; id: string; presetId?: string }
  // The party editor's cancel: members and captains as they were when it opened.
  | { type: 'restoreParties'; parties: Array<Pick<PartyPreset, 'id' | 'slots' | 'captainId'>> }
  | { type: 'preset'; id: string }
  | { type: 'dungeon'; id: string }
  | { type: 'tactics'; tactics: Tactics; presetId?: string }
  | { type: 'build'; id: BuildingId; now: number }
  | { type: 'foundHouse'; heroId: string; crest: Crest; bloodline: BloodlineId; now: number }
  | { type: 'buildEstate'; houseId: string; now: number }
  | { type: 'chooseAnnex'; houseId: string; annex: AnnexId }
  | { type: 'dissolveHouse'; houseId: string }
  | { type: 'finishBuild'; now: number }
  // Move or turn a building on the village grid (Docs/layout.md L1).
  | { type: 'moveBuilding'; id: BuildingId; x: number; z: number; rot: Rot }
  | { type: 'moveLodge'; lodgeId: string; x: number; z: number; rot: Rot }
  | { type: 'moveEstate'; houseId: string; x: number; z: number; rot: Rot }
  | { type: 'buildLodge'; kind: LodgeKind; x: number; z: number; rot: Rot; now: number }
  | { type: 'placeRoad'; cells: Cell[] }
  | { type: 'removeRoad'; cells: Cell[] }
  // Decor on the grid (Docs/layout.md L5).
  | { type: 'placeDecor'; kind: DecorKind; x: number; z: number }
  | { type: 'moveDecor'; decorId: string; x: number; z: number }
  | { type: 'removeDecor'; decorId: string }
  // Clear another strip of land (Docs/layout.md L6).
  | { type: 'expandLand'; side: LandSide }
  | { type: 'auto'; enabled: boolean }
  | { type: 'autoPolicy'; policy: AutoPolicy }
  | { type: 'autoMaterial'; material: MaterialName }
  | { type: 'autoDungeon'; id: string }
  | { type: 'autoPreset'; presetId: string; enabled: boolean }
  | { type: 'autoTarget'; presetId: string; dungeonId: string | null }
  | { type: 'autoParty' }
  | { type: 'dismissAbsence' }
  | { type: 'dismissCasualties' }
  | { type: 'dismissPassings' }
  | { type: 'dismissReturn'; tripId?: string }
  // live: the game is open and in view, so the guild's auto runs wait (2026-12-08).
  // open: the game is running, seen or not (2026-12-19).
  // idle: open, but nobody has touched it for a while (2026-12-27).
  | { type: 'catchUp'; now: number; live?: boolean; open?: boolean; idle?: boolean }
  | { type: 'setMayor'; heroId: string | null }
  | { type: 'carveStaff' }
  | { type: 'planMayor'; budget?: number; duty?: MayorDuty; on?: boolean }
  | { type: 'heardMayor' }
  | { type: 'debugGold' }
  | { type: 'refreshVisitors' }
  | { type: 'innRefresh' }
  | { type: 'lockSeed'; locked: boolean }
  | { type: 'setSeed'; seed: number }
  | { type: 'reset'; now: number }
  | { type: 'adReward'; placement: AdPlacement; now: number; heroId?: string }
  | { type: 'cancelDrill'; heroId: string }
  | { type: 'repeatDrill'; heroId: string; on: boolean }
  | { type: 'claimGuide' }
  | { type: 'resolveIncident'; choice: string }
  | { type: 'claimAchievement'; id: string }
  | { type: 'retire'; id: string }
  | { type: 'assignRetiree'; id: string; building: BuildingId | null; swap?: boolean }
  | { type: 'sendOff'; id: string }
  | { type: 'acceptProposal'; a: string; b: string; now?: number; join?: boolean }
  | { type: 'joinHouse'; heroId: string }
  | { type: 'matchmake'; a: string; b: string; now: number }
  | { type: 'seenAdults' }
  | { type: 'seenFirstHero' }
  // A view-only step (morale, bloodline) counts as tried once seen (Docs/unlock.md).
  | { type: 'seeUnlock'; id: string }
  | { type: 'lore'; id: string }
  | { type: 'promoteHero'; heroId: string }
  | { type: 'setCaptain'; presetId: string; heroId: string | null }
  | { type: 'setPost'; post: Post; heroId: string | null }
  | { type: 'jointDepart'; presetIds: [string, string]; now?: number }
  | { type: 'challengeDepart'; challengeId: string; presetId: string; now?: number }
  | { type: 'favorite'; heroId: string; on: boolean }
  | { type: 'nickname'; heroId: string; nickname: string }
  | { type: 'claimReward'; id: string; index: number }
  | { type: 'scout'; heroId: string; now: number }
  | { type: 'buyIntel' }
  | { type: 'drill'; heroId: string; now: number }
  | { type: 'resetSkills'; heroId: string }
  | { type: 'learnUltimate'; heroId: string; ultimateId: string; now: number }
  | { type: 'forgetUltimate'; heroId: string }
  | { type: 'deliver'; contractId: string }
  // The guild's support desk (Docs/guild.md, 2026-12-13).
  | { type: 'guildAid'; aid: 'reroll'; contractId: string; now: number }
  | { type: 'guildAid'; aid: 'trial' | 'training' | 'valor'; now: number }
  | { type: 'guildAid'; aid: 'heal'; heroId: string; now: number }
  | { type: 'guildAid'; aid: 'call'; classId: ClassId; now: number }
  | { type: 'festival' }
  | { type: 'dequeue'; building: QueueBuilding; index: number }
  | { type: 'automation'; care?: boolean; drill?: boolean }
  | { type: 'potionTarget'; potionId: PotionId; count: number }
  | { type: 'interview'; id: string }
  | { type: 'enroll'; heroId: string; career: ClassId | null }
  | { type: 'enrollAll' }
  | { type: 'specialLesson'; heroId: string; stat: StatKey }
  | { type: 'unenroll'; heroId: string }
  | { type: 'trade'; material: MaterialName; amount: number }
  | { type: 'sellGear'; gearId: string }
  | { type: 'sellPotion'; potionId: PotionId; count: number }
  | { type: 'buyOffer'; offerId: string }
  | { type: 'specialOrder'; item: OrderItem }
  | { type: 'gather'; heroIds: string[]; presetId?: string }
  | { type: 'bequeath'; retireeId: string; gearId: string; toId: string | null }
  | { type: 'promote' }
  | { type: 'defend'; presetIds: string[]; front?: 'a' | 'b' }
  | { type: 'buyEvent'; itemId: string; element?: Essence }
  | { type: 'raiseMonument'; id: MonumentId }
  | { type: 'prosper' }
  | { type: 'reroll'; gearId: string; index: number }
  | { type: 'exchange'; uniqueId: string }
  | { type: 'seenLoot' }
  | { type: 'enshrine'; gearId: string }
  | { type: 'unshrine'; gearId: string }
  | { type: 'declineProposal'; a: string; b: string; now?: number }
  | { type: 'heardExpecting'; heroId: string }
  | { type: 'heardBirths' }
  | { type: 'heardInvasion' }
  | { type: 'wish'; now: number }
  | { type: 'brew'; potionId: PotionId; now: number }
  | { type: 'trailChoice'; tripId: string; option: string; now: number }
  | { type: 'questDeliver'; heroId: string }
  | { type: 'dungeonIntel'; dungeonId: string }
  | { type: 'mockBattle'; dungeonId: string; presetId: string; now?: number }
  | { type: 'closeChapter'; choice: string; now: number }
  | { type: 'supplies'; potionId: PotionId; count: number; presetId?: string }

export function freshState(seed: number, now: number): GameState {
  return {
    version: SAVE_VERSION,
    incident: null,
    incidentNonce: 0,
    nextIncidentAt: nextIncidentTime(seed, 0, now),
    recentIncidents: [],
    incidentFlags: [],
    chapter: 0,
    chapterLog: [],
    research: {},
    bestiary: {},
    intel: [],
    discoveredTitles: [], titleLog: [],
    incidentLog: [],
    gold: progression.startGold,
    materials: { ...villageRules.start, herb: 0, crystal: 0 },
    fame: 0,
    buildings: startingBuildings(),
    construction: null,
    smith: null,
    stash: [],
    craftNonce: 0,
    cleared: [],
    codex: readCodex(null),
    achievements: [],
    questProgress: 0,
    questClaimed: false,
    nextVisitorAt: nextInnDay(now),
    warning: null,
    graveyard: [],
    seed,
    seedLocked: false,
    visitorNonce: 0,
    day: 1,
    calendar: { year: timeRules.startYear, season: 'spring', intoSeasonMs: 0 },
    lastTickAt: now,
    // The first visitors always include a tank and a healer, so a new village can field a working party.
    // The opening day's newcomers, all Lv1; the next batch comes at the next dawn (Docs/growth.md).
    visitors: stampVisitors(distinctNames(giftOne(seed, generateVisitors(seed, visitorCap(1), townLevel(0).visitorPotential, 0.5, progression.starterClasses as ClassId[], 0, true)), new Set(), seed + 401), now),
    innDay: innDayKey(now),
    roster: [],
    tried: [],
    // A new village starts on the first step of the chain (Docs/unlock.md).
    unlocks: { [unlockSteps[0]!.id]: { openedAt: now } },
    layout: defaultLayout(),
    presets: makePresets(),
    presetId: 'p1',
    expeditions: [],
    expeditionNonce: 0,
    history: [],
    dungeonId: 'hill_cave',
    absence: null,
    notice: null,
    auto: { enabled: false, dungeonId: 'hill_cave', policy: 'safe', material: 'wood', party: [] },
    ads: emptyAds(now),
    guideStep: 0,
    retirees: [],
    bonds: [],
    proposals: [],
    familyNonce: 0,
    familyAway: 0,
    aging: { ms: 0, turns: 0 },
    comingOfAge: [],
    fountain: freshFountain(now),
    alchemy: null,
    potions: {},
    magic: null,
    nestSeen: null,
    scout: null,
    drills: [],
    houses: [],
    estateWork: null,
    guild: null,
    festival: null,
    automation: freshAutomation(),
    interviews: null,
    market: freshMarket(now),
    tavern: null,
    shrine: null,
    vault: freshVault(),
    trials: null,
    abyss: { best: 0, checkpoint: 0 },
    promoted: PROMOTION_FREE,
    raid: null,
    raidKills: 0,
    loot: [],
    invasion: null,
    event: null,
    monuments: {},
    prosperity: 0,
  }
}

export function reduce(state: GameState, action: GameAction): GameState {
  const acted = noteFirstTry(state, applyAction(state, action), action.type)
  // A refused action changes nothing, unlock marks included.
  const applied = acted.notice != null && action.type !== 'catchUp' ? acted : noteUnlocks(state, acted, action.type, action.type === 'seeUnlock' ? action.id : undefined)
  const stored = applied.stash === state.stash ? applied.stash : ownIds(applied.stash)
  const settled = stored === applied.stash ? applied : { ...applied, stash: stored }
  const next = applied.roster !== state.roster || applied.stash !== state.stash || applied.retirees !== state.retirees || applied.graveyard !== state.graveyard
    ? recordCollection(settled) : settled
  // A town level-up cheers everyone, whatever raised the fame: a first clear,
  // a building, a festival or a contract (Docs/morale.md, review b9036a0).
  const gained = townLevelOf(next).level - townLevelOf(state).level
  if (gained > 0 && next !== state) {
    return settleDistrict({ ...next, roster: next.roster.map((hero) => feel(hero, 'pride', moraleRules.pride.townLevel * gained)) })
  }
  // The family district's strip and estates follow the town (Docs/layout.md L9).
  return settleDistrict(next)
}

function applyAction(state: GameState, action: GameAction): GameState {
  const now = 'now' in action && typeof action.now === 'number' ? action.now : state.lastTickAt
  const next = tidyFamily(apply(state, action), now)
  return action.type === 'catchUp' ? next : { ...next, notice: next.notice }
}

export function catchUp(state: GameState, now: number): GameState {
  return reduce(state, { type: 'catchUp', now })
}

export function checksum(text: string): string {
  let hash = 2166136261
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function exportSave(state: GameState): string {
  const saved = { ...state, notice: null, absence: null }
  const body = JSON.stringify(saved)
  return JSON.stringify({ version: SAVE_VERSION, checksum: checksum(body), body })
}

export function importSave(text: string, now: number): GameState {
  const envelope = JSON.parse(text) as { version?: number; checksum?: string; body?: string }
  if (typeof envelope.body !== 'string' || envelope.checksum !== checksum(envelope.body)) {
    throw new Error('checksum')
  }
  if (typeof envelope.version === 'number' && envelope.version > SAVE_VERSION) {
    throw new Error('newer')
  }
  const body = JSON.parse(envelope.body) as unknown
  return beforeReset(body) ? freshState(1, now) : migrate(body, now)
}

export function migrate(raw: unknown, now: number): GameState {
  if (raw == null || typeof raw !== 'object') {
    return freshState(1, now)
  }
  const record = raw as Record<string, unknown>
  if (record.version === 1) {
    return restoreCollection(fromLegacy(record, now))
  }
  if (typeof record.version === 'number' && record.version >= 2 && record.version <= SAVE_VERSION) {
    const opened = refreshStats(awakenOldHeroes(unequipMisfits(dropUnpaidOrders(fitShrine(normalize(record, now)), record.version)), record.version))
    // Save 36: features already built count as tried (2026-12-02).
    const tried = record.version < 37 ? markBuiltTried(opened) : opened
    // Save 39: what the town had already reached stays open (Docs/unlock.md).
    const chained = record.version < 39 ? legacyUnlocks(tried) : tried
    // Save 40: the guide was cut down to its main road (Docs/unlock.md U5).
    const guided = record.version < 40 ? { ...chained, guideStep: guideIndexFromOld(chained.guideStep) } : chained
    // A town laid out before the placement steps keeps them open (Docs/layout.md L7).
    const next = settleDistrict(layoutUnlocks(guided))
    return record.version < 30 ? restoreCollection(next) : next
  }
  if (typeof record.version === 'number' && record.version > SAVE_VERSION) {
    throw new Error('newer')
  }
  return freshState(1, now)
}

// A weapon a hero's class cannot wield, from an edited or older save, goes
// to storage (review 3ad100c).
function unequipMisfits(state: GameState): GameState {
  const off: Gear[] = []
  const roster = state.roster.map((hero) => {
    const misfits = hero.gear.filter((item) => !canWield(hero.classId, item))
    if (misfits.length === 0) {
      return hero
    }
    off.push(...misfits)
    return { ...hero, gear: hero.gear.filter((item) => !misfits.includes(item)) }
  })
  const stash = ownIds(off.length ? [...state.stash, ...off] : state.stash)
  return off.length || stash !== state.stash ? { ...state, roster, stash } : state
}

function apply(state: GameState, action: GameAction): GameState {
  if (action.type === 'resolveIncident') return resolveIncident(state, action.choice)
  if (action.type === 'hire') {
    const hero = state.visitors.find((entry) => entry.id === action.id)
    if (!hero) {
      return { ...state, notice: 'missing' }
    }
    // Veterans cost more (Docs/growth.md).
    if (state.gold < hireCost(hero)) {
      return { ...state, notice: 'poor' }
    }
    // Babies on the way already have a bed waiting for them.
    if (!hasBed(state)) {
      return { ...state, notice: 'beds' }
    }
    // The village's very first hero gets a welcome (2026-11-30).
    const first = state.roster.length === 0 && state.retirees.length === 0 && state.graveyard.length === 0
    const hired = {
      ...state,
      notice: null,
      gold: state.gold - hireCost(hero),
      visitors: state.visitors.filter((entry) => entry.id !== hero.id),
      roster: [...state.roster, chronicle(hero, 'joined', action.now ?? state.lastTickAt, { age: hero.age, level: hero.level })],
      ...(first ? { firstHero: hero.id } : {}),
    }
    return hurryFirstIncident(scheduleVisitor(reunite(hired, hero.id, action.now ?? state.lastTickAt), action.now ?? state.lastTickAt), action.now ?? state.lastTickAt)
  }
  if (action.type === 'rest') {
    // Wages are paid once per season by the clock, so resting is free.
    let roster = state.roster
    const times = Math.max(0, Math.round(action.times))
    for (let index = 0; index < times; index += 1) {
      roster = roster.map((hero) => restHero(hero, restBonus(state.buildings.house)))
    }
    return { ...state, notice: null, roster, day: state.day + times }
  }
  if (action.type === 'depart') {
    const now = action.now ?? state.lastTickAt
    const sent = startExpedition(state, action.presetId ?? state.presetId, action.confirm === true, now)
    // A party sent by hand may meet something on the road (Docs/trail.md).
    const trip = sent.expeditions.length > state.expeditions.length ? sent.expeditions[sent.expeditions.length - 1] : undefined
    const trail = trip ? rollTrail(state, trip.dungeonId, trip.seed + state.expeditionNonce * 31, now) : undefined
    return trip && trail ? { ...sent, expeditions: sent.expeditions.map((entry) => (entry === trip ? { ...entry, trail } : entry)) } : sent
  }
  if (action.type === 'trailChoice') {
    return chooseTrail(state, action.tripId, action.option, action.now)
  }
  if (action.type === 'learn') {
    return learnSkill(state, action.id, action.skillId)
  }
  if (action.type === 'treat') {
    return startTreat(state, action.id, action.now)
  }
  if (action.type === 'soak') {
    return soak(state, action.id, action.now, busyHeroIds(state))
  }
  if (action.type === 'rushSoak') {
    return rushSoak(state, action.id, busyHeroIds(state))
  }
  if (action.type === 'revive') {
    return startRevive(state, action.id, action.now)
  }
  if (action.type === 'dismiss') {
    if (busyHeroIds(state).has(action.id)) {
      return { ...state, notice: 'busyHero' }
    }
    // Experience may be passed on first (Docs/inn.md, 2026-11-30).
    const handed = action.heirId ? passOn(state, action.id, action.heirId) : state
    const leaver = handed.roster.find((hero) => hero.id === action.id)
    const noted = leaver ? recordDeparture(handed, leaver) : handed
    return dropFromPresets({ ...noted, notice: null, roster: noted.roster.filter((hero) => hero.id !== action.id) })
  }
  if (action.type === 'craft') {
    const order = orderId(action.recipeId, action.gearType, action.forHeroId)
    if (action.gearType && splitOrder(order).type !== action.gearType) {
      return { ...state, notice: 'recipe' }
    }
    if (action.forHeroId && !state.roster.some((hero) => hero.id === action.forHeroId)) {
      return { ...state, notice: 'missing' }
    }
    return state.smith ? enqueue(state, 'smith', order) : startCraft(state, order, action.now)
  }
  if (action.type === 'salvage') {
    return salvage(state, action.gearId)
  }
  if (action.type === 'idleDepart') {
    return idleDepart(state, action.presetId, action.now)
  }
  if (action.type === 'enhance') {
    return startEnhance(state, action.gearId, action.now, action.heroId)
  }
  if (action.type === 'equip') {
    return equipGear(state, action.heroId, action.gearId)
  }
  if (action.type === 'unequip') {
    return unequipGear(state, action.heroId, action.slot, action.gearId)
  }
  if (action.type === 'build') {
    return startBuild(state, action.id, action.now)
  }
  if (action.type === 'moveBuilding') {
    return moveBuilding(state, action.id, { x: action.x, z: action.z, rot: action.rot })
  }
  if (action.type === 'moveLodge') {
    return moveLodge(state, action.lodgeId, { x: action.x, z: action.z, rot: action.rot })
  }
  if (action.type === 'moveEstate') {
    return moveEstate(state, action.houseId, { x: action.x, z: action.z, rot: action.rot })
  }
  if (action.type === 'buildLodge') {
    return startLodge(state, action.kind, { x: action.x, z: action.z, rot: action.rot }, action.now)
  }
  if (action.type === 'placeRoad') {
    return placeRoad(state, action.cells)
  }
  if (action.type === 'removeRoad') {
    return removeRoad(state, action.cells)
  }
  if (action.type === 'placeDecor') {
    return placeDecor(state, action.kind, action.x, action.z)
  }
  if (action.type === 'moveDecor') {
    return moveDecor(state, action.decorId, action.x, action.z)
  }
  if (action.type === 'removeDecor') {
    return removeDecor(state, action.decorId)
  }
  if (action.type === 'expandLand') {
    return expandLand(state, action.side)
  }
  if (action.type === 'finishBuild') {
    return finishConstruction(state, Math.max(action.now, state.construction?.finishAt ?? action.now), [])
  }
  if (action.type === 'auto') {
    // Auto runs come with the guild (Docs/guild.md).
    if (action.enabled && state.buildings.guild < 1) {
      return { ...state, notice: 'noGuild' }
    }
    // What a building level lists works once it stands; the new-content
    // card only introduces it, and never holds it back (2026-12-09).
    return { ...state, notice: null, auto: { ...state.auto, enabled: action.enabled } }
  }
  if (action.type === 'autoPolicy') {
    return { ...state, notice: null, auto: { ...state.auto, policy: action.policy } }
  }
  if (action.type === 'autoMaterial') {
    return { ...state, notice: null, auto: { ...state.auto, material: action.material } }
  }
  if (action.type === 'autoDungeon') {
    // Trials and the abyss are by hand only, even if an imported save lists them (review b80777c).
    if (!state.cleared.includes(action.id) || specialDungeons.some((dungeon) => dungeon.id === action.id)) {
      return { ...state, notice: 'autoLocked' }
    }
    return { ...state, notice: null, auto: { ...state.auto, dungeonId: action.id } }
  }
  if (action.type === 'autoPreset') {
    if (!presetById(state, action.presetId)) {
      return { ...state, notice: 'missing' }
    }
    const chosen = (state.auto.presets ?? []).filter((id) => id !== action.presetId)
    return { ...state, notice: null, auto: { ...state.auto, presets: action.enabled ? [...chosen, action.presetId] : chosen } }
  }
  if (action.type === 'autoTarget') {
    if (!presetById(state, action.presetId)) {
      return { ...state, notice: 'missing' }
    }
    const targets = { ...(state.auto.targets ?? {}) }
    if (action.dungeonId == null) {
      delete targets[action.presetId]
    } else if (action.dungeonId === AUTO_LATEST) {
      targets[action.presetId] = AUTO_LATEST
    } else {
      if (!state.cleared.includes(action.dungeonId) || specialDungeons.some((dungeon) => dungeon.id === action.dungeonId)) {
        return { ...state, notice: 'autoLocked' }
      }
      targets[action.presetId] = action.dungeonId
    }
    return { ...state, notice: null, auto: { ...state.auto, targets } }
  }
  if (action.type === 'autoParty') {
    const preset = presetById(state, state.presetId)
    return { ...state, notice: null, auto: { ...state.auto, party: (preset?.slots ?? []).map((slot) => ({ ...slot })) } }
  }
  if (action.type === 'autoFill') {
    // Heroes already in another party stay there (2026-11-30).
    const elsewhere = state.presets.filter((preset) => preset.id !== action.presetId).flatMap((preset) => preset.slots.map((slot) => slot.id))
    return editPreset(state, action.presetId, (preset) => ({
      ...preset,
      slots: autoFormation(state.roster, new Set([...busyHeroIds(state), ...elsewhere]), state.dungeonId, (hero) => {
        const perk = perkOf(state, hero)
        return perk ? { bloodline: perk.bloodline, stage: perk.stage } : undefined
      }),
    }))
  }
  if (action.type === 'add') {
    return editPreset(state, action.presetId, (preset) => {
      if (preset.slots.some((slot) => slot.id === action.id) || preset.slots.length >= combatRules.maxParty) {
        return null
      }
      const candidate = state.roster.find((hero) => hero.id === action.id)
      if (!candidate || isChild(candidate)) {
        return null
      }
      // Melee fighters take the front row and everyone else the back, while there is room.
      const hero = state.roster.find((entry) => entry.id === action.id)
      const front = preset.slots.filter((slot) => slot.row === 'front').length
      const back = preset.slots.length - front
      const wantsFront = hero ? classById(hero.classId).reach === 'melee' : true
      const row: Row = wantsFront ? (front < combatRules.frontRowSize ? 'front' : 'back') : back < combatRules.backRowSize ? 'back' : 'front'
      return { ...preset, slots: [...preset.slots, { id: action.id, row }] }
    })
  }
  if (action.type === 'row') {
    return editPreset(state, action.presetId, (preset) => {
      const nextFront = preset.slots.filter((slot) => slot.id !== action.id && slot.row === 'front').length + (action.row === 'front' ? 1 : 0)
      const nextBack = preset.slots.length - nextFront
      if (nextFront > combatRules.frontRowSize || nextBack > combatRules.backRowSize) {
        return null
      }
      return { ...preset, slots: preset.slots.map((slot) => (slot.id === action.id ? { ...slot, row: action.row } : slot)) }
    })
  }
  if (action.type === 'remove') {
    return editPreset(state, action.presetId, (preset) => ({ ...preset, slots: preset.slots.filter((slot) => slot.id !== action.id) }))
  }
  if (action.type === 'preset') {
    return presetById(state, action.id) ? { ...state, notice: null, presetId: action.id } : state
  }
  if (action.type === 'restoreParties') {
    // Heroes gone since the editor opened are not put back.
    const here = new Set(state.roster.map((hero) => hero.id))
    return {
      ...state,
      notice: null,
      presets: state.presets.map((preset) => {
        const saved = action.parties.find((entry) => entry.id === preset.id)
        if (!saved) return preset
        const slots = saved.slots.filter((slot) => here.has(slot.id))
        const captainId = saved.captainId && slots.some((slot) => slot.id === saved.captainId) ? saved.captainId : undefined
        return { ...preset, slots, captainId }
      }),
    }
  }
  if (action.type === 'dungeon') {
    return { ...state, notice: null, dungeonId: action.id }
  }
  if (action.type === 'tactics') {
    return editPreset(state, action.presetId, (preset) => ({ ...preset, tactics: { ...action.tactics } }))
  }
  if (action.type === 'dismissAbsence') {
    // Trips that came home while away are in the absence report already,
    // and so is an invasion fought meanwhile (2026-12-18).
    // The mayor's report is part of it too (2026-12-27).
    return { ...heardMayor(state), absence: null, returns: [], invasion: heardInvasion(state.invasion) }
  }
  if (action.type === 'heardInvasion') {
    return { ...state, invasion: heardInvasion(state.invasion) }
  }
  if (action.type === 'dismissReturn') {
    return { ...state, returns: action.tripId ? (state.returns ?? []).filter((id) => id !== action.tripId) : [] }
  }
  if (action.type === 'dismissPassings') {
    return heardPassings(state)
  }
  if (action.type === 'dismissCasualties') {
    return { ...state, casualties: [] }
  }
  if (action.type === 'catchUp') {
    return advance(state, action.now, action.live === true, action.open === true, action.idle === true)
  }
  if (action.type === 'setMayor') {
    const seated = setMayor(state, action.heroId)
    return seated.notice ? seated : handStaff(state, seated, state.lastTickAt)
  }
  if (action.type === 'carveStaff') {
    return carveStaff(state)
  }
  if (action.type === 'planMayor') {
    return planMayor(state, action)
  }
  if (action.type === 'heardMayor') {
    return heardMayor(state)
  }
  if (action.type === 'debugGold') {
    return { ...state, notice: null, gold: state.gold + progression.debugGold }
  }
  if (action.type === 'refreshVisitors' || action.type === 'innRefresh') {
    const paid = action.type === 'innRefresh'
    // The price follows the village (Docs/growth.md): free, gold, or an ad only.
    const price = refreshPrice(adultCount(state))
    const used = refreshesToday(state, state.lastTickAt)
    if (paid && price.ad) return { ...state, notice: 'adOnly' }
    if (paid && used >= price.daily) return { ...state, notice: 'adLimit' }
    const cost = paid ? price.gold : 0
    if (paid && state.gold < cost) return { ...state, notice: 'poor' }
    const visitorNonce = !paid && state.seedLocked ? state.visitorNonce : state.visitorNonce + 1
    const now = state.lastTickAt
    const visitors = generateVisitors(
      state.seed + visitorNonce * progression.visitorNonceStride,
      visitorRoom(state),
      townLevelOf(state).visitorPotential + retireeBonus(state, 'inn') + lighthousePotential(state),
      femaleChance(state),
      neededClasses(state, []),
      giftBonus(state),
      false,
      1,
      openClasses(state),
      townLevelOf(state).visitorMaxLevel,
    ).map((hero) => ({ ...hero, arrivedAt: now }))
    return {
      ...state,
      notice: null,
      gold: state.gold - cost,
      visitorNonce,
      visitors: nobleVisitors(state, markProspect(state.seed + visitorNonce * progression.visitorNonceStride, visitors, now)),
      nextVisitorAt: nextInnDay(now),
      ...(paid ? { innRefreshes: { day: innDayKey(now), count: used + 1 } } : {}),
    }
  }
  if (action.type === 'lockSeed') {
    return { ...state, notice: null, seedLocked: action.locked }
  }
  if (action.type === 'setSeed') {
    return { ...state, notice: null, seed: action.seed }
  }
  if (action.type === 'retire') {
    // Retiring no longer passes experience on (2026-12-21): retirees go to the retreat.
    return retireHero(state, action.id)
  }
  if (action.type === 'assignRetiree') {
    return assignRetiree(state, action.id, action.building, action.swap)
  }
  if (action.type === 'sendOff') {
    return sendOff(state, action.id)
  }
  if (action.type === 'claimGuide') {
    return claimGuide(state)
  }
  if (action.type === 'claimAchievement') {
    return claimAchievement(state, action.id, townLevelOf(state).level)
  }
  if (action.type === 'wish') {
    return makeWish(state, action.now)
  }
  if (action.type === 'enchant') {
    if (action.forHeroId && !state.roster.some((hero) => hero.id === action.forHeroId)) {
      return { ...state, notice: 'missing' }
    }
    const order = trinketOrder(action.trinketId, action.forHeroId)
    return state.magic ? enqueue(state, 'magic', order) : startEnchant(state, order, action.now)
  }
  if (action.type === 'brew') {
    return state.alchemy ? enqueue(state, 'alchemy', action.potionId) : startBrew(state, action.potionId, action.now)
  }
  if (action.type === 'supplies') {
    const count = Math.max(0, Math.floor(action.count))
    return editPreset(state, action.presetId, (preset) => ({ ...preset, supplies: { ...(preset.supplies ?? {}), [action.potionId]: count } }))
  }
  if ((action.type === 'scout' || action.type === 'buyIntel') && !dungeonUnlocked(state, nestRules.dungeonId)) {
    return { ...state, notice: 'lockedDungeon' }
  }
  if (action.type === 'scout') {
    return startScout(state, action.heroId, action.now, busyHeroIds(state))
  }
  if (action.type === 'buyIntel') {
    return buyIntel(state)
  }
  if (action.type === 'buyEvent') {
    return buyEvent(state, action.itemId, action.element)
  }
  if (action.type === 'raiseMonument') {
    return raiseMonument(state, action.id)
  }
  if (action.type === 'prosper') {
    return prosper(state)
  }
  if (action.type === 'reroll') {
    return reroll(state, action.gearId, action.index)
  }
  if (action.type === 'exchange') {
    return exchange(state, action.uniqueId)
  }
  if (action.type === 'seenLoot') {
    return { ...state, notice: null, loot: [] }
  }
  if (action.type === 'defend') {
    return setDefenders(state, action.presetIds, action.front)
  }
  if (action.type === 'promote') {
    return promote(state)
  }
  if (action.type === 'enshrine') {
    return enshrine(state, action.gearId)
  }
  if (action.type === 'unshrine') {
    return unshrine(state, action.gearId)
  }
  if (action.type === 'gather') {
    return gather(state, action.heroIds, busyHeroIds(state), false, action.presetId)
  }
  if (action.type === 'bequeath') {
    return bequeath(state, action.retireeId, action.gearId, action.toId, busyHeroIds(state))
  }
  if (action.type === 'trade') {
    return trade(state, action.material, action.amount)
  }
  if (action.type === 'sellGear') {
    return sellGear(state, action.gearId)
  }
  if (action.type === 'sellPotion') {
    return sellPotion(state, action.potionId, action.count)
  }
  if (action.type === 'buyOffer') {
    return buyOffer(state, action.offerId)
  }
  if (action.type === 'specialOrder') {
    return specialOrder(state, action.item)
  }
  if (action.type === 'enroll') {
    return enroll(state, action.heroId, action.career)
  }
  if (action.type === 'enrollAll') {
    return enrollAll(state)
  }
  if (action.type === 'specialLesson') {
    return startSpecial(state, action.heroId, action.stat)
  }
  if (action.type === 'unenroll') {
    return unenroll(state, action.heroId)
  }
  if (action.type === 'interview') {
    return interview(state, action.id)
  }
  if (action.type === 'dequeue') {
    return dequeue(state, action.building, action.index)
  }
  if (action.type === 'automation') {
    return { ...state, notice: null, automation: { ...state.automation, ...(action.care != null ? { care: action.care } : {}), ...(action.drill != null ? { drill: action.drill } : {}) } }
  }
  if (action.type === 'potionTarget') {
    return { ...state, notice: null, automation: { ...state.automation, potions: { ...state.automation.potions, [action.potionId]: Math.max(0, Math.floor(action.count)) } } }
  }
  if (action.type === 'festival') {
    return isOpen(state, 'festival') ? holdFestival(state) : { ...state, notice: 'locked' }
  }
  if (action.type === 'deliver') {
    return deliver(state, action.contractId)
  }
  if (action.type === 'guildAid') {
    if (action.aid === 'heal') return guildHeal(state, action.heroId, action.now)
    if (action.aid === 'call') return guildCall(state, action.classId, action.now)
    return applyAid(state, action.aid, action.now, action.aid === 'reroll' ? action.contractId : undefined)
  }
  if (action.type === 'drill') {
    return startDrill(state, action.heroId, action.now, busyHeroIds(state))
  }
  if (action.type === 'cancelDrill') {
    return cancelDrill(state, action.heroId)
  }
  if (action.type === 'repeatDrill') {
    return setDrillRepeat(state, action.heroId, action.on)
  }
  if (action.type === 'resetSkills') {
    return resetSkills(state, action.heroId)
  }
  if (action.type === 'learnUltimate') {
    return startLesson(state, action.heroId, action.ultimateId, action.now, busyHeroIds(state))
  }
  if (action.type === 'forgetUltimate') {
    return forgetUltimate(state, action.heroId)
  }
  if (action.type === 'foundHouse') {
    if (!isOpen(state, 'houses')) return { ...state, notice: 'locked' }
    return foundHouse(state, action.heroId, action.crest, action.bloodline, action.now)
  }
  if (action.type === 'chooseAnnex') {
    return chooseAnnex(state, action.houseId, action.annex)
  }
  if (action.type === 'dissolveHouse') {
    return dissolveHouse(state, action.houseId)
  }
  if (action.type === 'buildEstate') {
    return startEstate(state, action.houseId, action.now)
  }
  if (action.type === 'seenAdults') {
    return { ...state, comingOfAge: [] }
  }
  if (action.type === 'lore') {
    return markLore(state, action.id)
  }
  if (action.type === 'seeUnlock') {
    return state
  }
  if (action.type === 'seenFirstHero') {
    return { ...state, firstHero: null }
  }
  if (action.type === 'closeChapter') {
    return closeChapter(state, action.choice, action.now)
  }
  if (action.type === 'dungeonIntel') {
    return buyDungeonIntel(state, action.dungeonId)
  }
  if (action.type === 'mockBattle') {
    return mockBattle(state, action.dungeonId, action.presetId, action.now ?? state.lastTickAt)
  }
  if (action.type === 'questDeliver') {
    return deliverQuest(state, action.heroId, state.lastTickAt)
  }
  if (action.type === 'favorite' || action.type === 'nickname') {
    if (!state.roster.some((hero) => hero.id === action.heroId)) {
      return { ...state, notice: 'missing' }
    }
    const mark = (hero: Hero): Hero => {
      if (action.type === 'favorite') {
        const { favorite: _old, ...rest } = hero
        return action.on ? { ...rest, favorite: true } : rest
      }
      const { nickname: _old, ...rest } = hero
      const nickname = cleanNickname(action.nickname)
      return nickname ? { ...rest, nickname } : rest
    }
    return { ...state, notice: null, roster: state.roster.map((hero) => (hero.id === action.heroId ? mark(hero) : hero)) }
  }
  if (action.type === 'setCaptain') {
    const preset = presetById(state, action.presetId)
    const hero = action.heroId ? state.roster.find((entry) => entry.id === action.heroId) : null
    if (!preset || (action.heroId && (!hero || !preset.slots.some((slot) => slot.id === action.heroId)))) {
      return { ...state, notice: 'missing' }
    }
    if (hero && !canHoldPost(hero, 'captain')) {
      return { ...state, notice: 'locked' }
    }
    return {
      ...state,
      notice: null,
      presets: state.presets.map((entry) => {
        if (entry.id !== preset.id) return entry
        const { captainId: _old, ...rest } = entry
        return action.heroId ? { ...rest, captainId: action.heroId } : rest
      }),
    }
  }
  if (action.type === 'jointDepart') {
    return jointDepart(state, action.presetIds, action.now ?? state.lastTickAt)
  }
  if (action.type === 'challengeDepart') {
    return challengeDepart(state, action.challengeId, action.presetId, action.now ?? state.lastTickAt)
  }
  if (action.type === 'setPost') {
    // The coach is a retired hero passing on what they know (2026-12-01).
    const pool = action.post === 'coach' ? (state.retirees ?? []).map((retiree) => retiree.hero) : state.roster
    const hero = action.heroId ? pool.find((entry) => entry.id === action.heroId) : null
    if (action.heroId && !hero) {
      return { ...state, notice: 'missing' }
    }
    if (hero && !canHoldPost(hero, action.post)) {
      return { ...state, notice: 'locked' }
    }
    const posts = { ...(state.posts ?? {}) }
    // One post per hero.
    for (const key of ['coach', 'talent'] as const) {
      if (posts[key] === action.heroId) delete posts[key]
    }
    if (action.heroId) posts[action.post] = action.heroId
    else delete posts[action.post]
    return { ...state, notice: null, posts }
  }
  if (action.type === 'promoteHero') {
    return promoteHero(state, action.heroId)
  }
  if (action.type === 'claimReward') {
    return claimReward(state, action.id, action.index)
  }
  if (action.type === 'matchmake') {
    return matchmake(state, action.a, action.b, action.now)
  }
  if (action.type === 'acceptProposal') {
    return acceptProposal(state, action.a, action.b, action.now ?? state.lastTickAt, action.join)
  }
  if (action.type === 'joinHouse') {
    return joinHouse(state, action.heroId)
  }
  if (action.type === 'heardBirths') {
    return heardBirths(state)
  }
  if (action.type === 'heardExpecting') {
    return heardExpecting(state, action.heroId)
  }
  if (action.type === 'declineProposal') {
    return declineProposal(state, action.a, action.b, action.now ?? state.lastTickAt)
  }
  if (action.type === 'adReward') {
    return grantAdReward(state, action.placement, action.now, action.heroId)
  }
  return freshState(state.seed, action.now)
}

function advance(state: GameState, now: number, live = false, open = false, idle = false): GameState {
  const rawElapsed = Math.max(0, now - state.lastTickAt)
  if (rawElapsed === 0) {
    return state
  }
  // Auto runs are for time away: while the player is at the game they wait.
  // A long gap between live ticks (a sleeping computer) still counts as away.
  const autoPaused = live && rawElapsed < timeRules.reportAfterMs
  // People age while the game runs, even when it is out of sight, as
  // long as its ticks keep coming; a long gap is time away (2026-12-19).
  const ageing = autoPaused || (open && rawElapsed <= timeRules.openGapMs)
  // Nobody at the game: closed, a long gap, or open but untouched (2026-12-27).
  // Adults then hardly age, and the mayor steps in (Docs/mayor.md).
  const away = idle || !(live || open) || rawElapsed >= timeRules.reportAfterMs
  const capped = rawElapsed > timeRules.maxOfflineMs
  const elapsed = Math.min(rawElapsed, timeRules.maxOfflineMs)
  const effectiveNow = state.lastTickAt + elapsed
  const completed: string[] = []
  const crafted: string[] = []
  const visitors: string[] = []
  const wages = { paid: 0 }
  const family: FamilyEvents = { births: [], proposals: 0, deaths: [] }
  const returned: AbsenceReport['returned'] = []
  // Time moves in pieces that end on each season turn, so everything due
  // before a turn (returns, births) is settled before the season's family
  // rolls, and those rolls happen at the turn itself.
  const autoTally: AutoTally = { runs: 0, gold: 0, ...(rawElapsed >= timeRules.reportAfterMs ? { details: { dungeons: [], gear: [], injured: [] } } : {}) }
  // autoPaused is the player at the game: what happens now is seen.
  let next = autoPaused && state.familyAway ? { ...state, familyAway: 0 } : state
  if (!away && next.aging.away) next = { ...next, aging: { ms: next.aging.ms, turns: next.aging.turns } }
  while (next.lastTickAt < effectiveNow) {
    const turnAt = next.lastTickAt + (timeRules.seasonMs - next.calendar.intoSeasonMs)
    // A finished building also ends a piece, so work before it runs at the
    // old level and work after it at the new one (review a6be730).
    const builtAt = next.construction && next.construction.finishAt > next.lastTickAt ? next.construction.finishAt : Infinity
    // An invasion ends a piece too, so everyone home by then can defend (review 1650b75).
    const raidAt = next.invasion && next.invasion.nextAt > next.lastTickAt ? next.invasion.nextAt : Infinity
    // Always move forward, even if a broken save has the season overrun.
    // Locked incidents do not cut the catch-up into steps (Docs/unlock.md).
    const incidentAt = isOpen(next, 'incidents') ? next.incident?.expiresAt ?? next.nextIncidentAt : Infinity
    const until = Math.min(Math.max(Math.min(turnAt, builtAt, raidAt, incidentAt), next.lastTickAt + 1), effectiveNow)
    const piece = until - next.lastTickAt
    const from = next.lastTickAt
    const before = next.calendar
    // Everything due within the piece settles first, in the old year, so a
    // party home just before a year turns is buried with that year's age.
    // Each workshop finishes job after job, starting the next in its queue (Docs/automation.md).
    next = runWorkshop(next, 'smith', from, until, crafted)
    next = runWorkshop(next, 'alchemy', from, until, crafted)
    next = runWorkshop(next, 'magic', from, until, crafted)
    // Training picks from heroes free at the start of the piece; scouts and
    // parties still out come back below (review a6be730).
    next = runDrills(next, from, until, busyHeroIds, drillReserved)
    next = finishScout(next, until, until === turnAt)
    next = finishBaths(next, until)
    // The wounded at home start treatment when the piece starts (review a6be730).
    next = autoCare(next, from)
    next = finishCare(next, until)
    next = recoverRoster(next, piece, until)
    next = updateVisitors(next, until, visitors)
    // A new week brings a new joint expedition and challenges (Docs/squad.md).
    next = refreshSquad(next, until, expeditionSlots(next.buildings.guild))
    // The wandering merchant comes and goes (Docs/market.md).
    next = updateMerchant(next, until)
    const out = next.expeditions
    const lootBeforeReturn = next.loot
    next = returnExpeditions(next, until, returned)
    collectAbsenceGear(autoTally.details, lootBeforeReturn, next.loot)
    // The wounded who come home start treatment as they arrive.
    for (const trip of out.filter((entry) => !next.expeditions.some((still) => still.id === entry.id))) {
      next = autoCare(next, trip.returnAt, new Set(trip.heroIds))
    }
    next = finishCare(next, until)
    next = finishConstruction(next, until, completed)
    next = finishEstate(next, until)
    // Invasions from town level 9, every three days, fought once the piece's
    // returns, care and building are settled (Docs/endgame.md 4c).
    next = invade(next, until)
    // Auto runs settle within their season, against that season's board (review 1208be3).
    next = ensureBoard(next)
    next = autoPaused ? next : runAuto(next, piece, autoTally)
    // Then the season (and maybe the year) turns at the end of the piece.
    next = moveCalendar(next, piece, wages)
    next = deliverBirths(next, until, family)
    for (let turned = seasonsBetween(before, next.calendar); turned > 0; turned -= 1) {
      next = turnSeason(next, until, family)
    }
    // Proposals and conceptions, one couple at most each hour (2026-12-12).
    const hour = familyRules.eventEveryMs
    for (let at = from - before.intoSeasonMs + (Math.floor(before.intoSeasonMs / hour) + 1) * hour; at <= until; at += hour) {
      const mayor = away ? mayorOf(next) : undefined
      if (mayor) next = mayorHour(next, at, `${before.year}-${before.season}`, MAYOR_TOOLS)
      next = familyHour(next, at, family, autoPaused, mayor && mayorRank(mayor).events)
    }
    // People grow older only while the game is open (2026-12-12, 2026-12-19).
    if (ageing) next = liveOn(next, piece, until, family, away)
    next = restMayors(next, until, family)
    // Widow and unbond at the moment someone left, not when the catch-up ends.
    next = tidyFamily({ ...next, lastTickAt: until }, until)
    // Village incidents start once their step of the chain opens (Docs/unlock.md).
    next = isOpen(next, 'incidents') ? advanceIncident(next, until) : next
    // The fountain fills offline too, up to its cap, at the level it had.
    next = { ...next, fountain: chargeFountain(next.fountain, next.buildings.fountain, until) }
  }
  // A new season (or a new guild) puts up a fresh contract board.
  next = ensureBoard(next)
  next = { ...next, lastTickAt: effectiveNow }
  if (rawElapsed < timeRules.reportAfterMs) {
    return next
  }
  const absence: AbsenceReport = {
    incidents: {
      ...(next.incident ? { pending: next.incident.id } : {}),
      ignored: next.incidentLog.filter(({ choice, at }) => choice === 'ignore' && at > state.lastTickAt).map(({ id }) => id),
    },
    ...(next.titleLog !== state.titleLog ? { titlesEarned: next.titleLog.filter(entry => !state.titleLog.includes(entry)) } : {}),
    elapsedMs: elapsed,
    capped,
    seasonsPassed: seasonsBetween(state.calendar, next.calendar),
    year: next.calendar.year,
    season: next.calendar.season,
    // Income is the net change with wages added back, so it counts every
    // source (auto runs, guild quest) without listing them.
    // What the mayor spent is told in their own report.
    goldGained: next.gold - state.gold + wages.paid + (next.mayor?.report?.spent ?? 0) - (state.mayor?.report?.spent ?? 0),
    wagesPaid: wages.paid,
    injuries: [],
    completed,
    crafted,
    visitors,
    autoRuns: autoTally.runs,
    autoGold: autoTally.gold,
    ...(autoTally.details ? { autoDetails: autoTally.details } : {}),
    adClaimed: false,
    // Nobody ages while the player is away (2026-12-12); older reports may list some.
    aged: [],
    returned,
    births: family.births,
    proposals: family.proposals,
    deaths: family.deaths,
  }
  // A long absence is caught up 12 hours at a time; while the report is
  // still open each piece adds to it instead of replacing it (UX pass 2026-11-30).
  return { ...next, absence: state.absence ? mergeAbsence(state.absence, absence) : absence }
}

function mergeDungeons(a: NonNullable<AbsenceReport['autoDetails']>['dungeons'], b: NonNullable<AbsenceReport['autoDetails']>['dungeons']) {
  const merged = a.map((entry) => ({ ...entry, materials: { ...entry.materials } }))
  for (const entry of b) {
    const same = merged.find((other) => other.dungeonId === entry.dungeonId)
    if (!same) {
      merged.push({ ...entry, materials: { ...entry.materials } })
      continue
    }
    same.wins += entry.wins
    same.losses += entry.losses
    same.xp += entry.xp
    for (const [key, amount] of Object.entries(entry.materials) as [MaterialName, number][]) same.materials[key] = (same.materials[key] ?? 0) + amount
  }
  return merged
}

export function mergeAbsence(before: AbsenceReport, after: AbsenceReport): AbsenceReport {
  const details = before.autoDetails || after.autoDetails
    ? {
        dungeons: mergeDungeons(before.autoDetails?.dungeons ?? [], after.autoDetails?.dungeons ?? []),
        gear: [...(before.autoDetails?.gear ?? []), ...(after.autoDetails?.gear ?? [])],
        injured: [...(before.autoDetails?.injured ?? []), ...(after.autoDetails?.injured ?? [])].filter((entry, index, all) => all.findIndex((other) => other.id === entry.id) === index),
      }
    : undefined
  const titles = [...(before.titlesEarned ?? []), ...(after.titlesEarned ?? [])]
  return {
    ...after,
    ...(titles.length ? { titlesEarned: titles } : {}),
    incidents: { ...(after.incidents?.pending ? { pending: after.incidents.pending } : {}), ignored: [...new Set([...(before.incidents?.ignored ?? []), ...(after.incidents?.ignored ?? [])])] },
    elapsedMs: before.elapsedMs + after.elapsedMs,
    capped: after.capped,
    seasonsPassed: before.seasonsPassed + after.seasonsPassed,
    goldGained: before.goldGained + after.goldGained,
    wagesPaid: before.wagesPaid + after.wagesPaid,
    injuries: [...before.injuries, ...after.injuries],
    completed: [...before.completed, ...after.completed],
    crafted: [...before.crafted, ...after.crafted],
    visitors: [...before.visitors, ...after.visitors],
    autoRuns: before.autoRuns + after.autoRuns,
    autoGold: before.autoGold + after.autoGold,
    ...(details ? { autoDetails: details } : {}),
    adClaimed: before.adClaimed,
    aged: [...before.aged, ...after.aged],
    returned: [...before.returned, ...after.returned],
    births: [...before.births, ...after.births],
    proposals: before.proposals + after.proposals,
    deaths: [...before.deaths, ...after.deaths],
  }
}

// The town level fame reaches; past level 7 each level also needs its
// promotion ritual (Docs/endgame.md 4b), so `promoted` caps it.
export function townLevel(fame: number, promoted = Number.POSITIVE_INFINITY) {
  let current = villageRules.levels[0]
  for (const level of villageRules.levels) {
    if (fame >= level.fame && (level.level <= PROMOTION_FREE || level.level <= promoted)) {
      current = level
    }
  }
  if (!current) {
    throw new Error('Village levels are missing')
  }
  return current
}

export function visitorCap(innLevel: number): number {
  return villageRules.inn.visitorsByLevel[innLevel] ?? 0
}

// The inn's room for visitors, one more beside the tavern (Docs/layout.md L5).
export function visitorRoom(state: GameState): number {
  const base = visitorCap(state.buildings.inn)
  return base > 0 ? base + neighbourBonus(state, 'visitors') : 0
}

// Beds by house level: room for five full parties and their children at the
// top (2026-11-30); past the table, five more a level.
export function bedCount(houseLevel: number): number {
  const table = (villageRules.house as { beds?: number[] }).beds
  if (houseLevel <= 0) return 0
  if (!table?.length) return houseLevel * villageRules.house.bedsPerLevel
  const last = table[table.length - 1]!
  return houseLevel <= table.length ? table[houseLevel - 1]! : last + (houseLevel - table.length) * villageRules.house.bedsPerLevel
}

export function expeditionSlots(level: number): number {
  return expeditionSlotsFor(level)
}

export function restBonus(houseLevel: number): number {
  return Math.max(0, houseLevel - 1) * villageRules.house.restBonusPerLevel
}

export function localDateKey(now: number): string {
  const date = new Date(now)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function emptyAds(now: number): AdUses {
  return { date: localDateKey(now), counts: { absence: 0, construction: 0, temple: 0, training: 0, inn: 0, tavern: 0, spring: 0 } }
}

export function adsRemaining(state: GameState, placement: AdPlacement, now: number): number {
  const used = state.ads.date === localDateKey(now) ? state.ads.counts[placement] : 0
  return Math.max(0, adRules[placement].daily - used)
}

function readAds(value: unknown, now: number): AdUses {
  if (value == null || typeof value !== 'object') {
    return emptyAds(now)
  }
  const record = value as Partial<AdUses>
  const counts = record.counts
  if (typeof record.date !== 'string' || counts == null) {
    return emptyAds(now)
  }
  return {
    date: record.date,
    counts: {
      absence: numberOr(counts.absence, 0),
      construction: numberOr(counts.construction, 0),
      temple: numberOr(counts.temple, 0),
      training: numberOr(counts.training, 0),
      inn: numberOr(counts.inn, 0),
      tavern: numberOr(counts.tavern, 0),
      spring: numberOr(counts.spring, 0),
    },
  }
}

function grantAdReward(state: GameState, placement: AdPlacement, now: number, heroId?: string): GameState {
  const dated = state.ads.date === localDateKey(now) ? state : { ...state, ads: emptyAds(now) }
  if (dated.ads.counts[placement] >= adRules[placement].daily) {
    return { ...dated, notice: 'adLimit' }
  }
  const rewarded = applyAdReward(dated, placement, now, heroId)
  if (rewarded.notice) {
    return rewarded
  }
  return {
    ...rewarded,
    ads: {
      ...rewarded.ads,
      counts: { ...rewarded.ads.counts, [placement]: rewarded.ads.counts[placement] + 1 },
    },
  }
}

function applyAdReward(state: GameState, placement: AdPlacement, now: number, heroId?: string): GameState {
  // An ad fills the hot spring's soaks for the day again once they are spent (2026-12-10).
  if (placement === 'spring') {
    if (state.buildings.spring < 1 || soaksLeft(state, now) > 0) {
      return { ...state, notice: 'missing' }
    }
    return { ...state, notice: null, soaks: { day: localDateKey(now), used: 0 } }
  }
  // An ad fills the season's tavern rounds again once they are spent (2026-12-15);
  // it used to open a single round.
  if (placement === 'tavern') {
    if (state.buildings.tavern < 1 || gatherLeft(state) > 0 || !state.tavern) {
      return { ...state, notice: 'missing' }
    }
    return { ...state, notice: null, tavern: { ...state.tavern, used: 0 } }
  }
  // With a full roster, new visitors come only for an ad (Docs/growth.md).
  if (placement === 'inn') {
    const called = apply({ ...state, seedLocked: false }, { type: 'refreshVisitors' })
    return { ...called, seedLocked: state.seedLocked, notice: null }
  }
  // An ad shortens one training session like a building (2026-11-30): 30 minutes (2026-12-11).
  if (placement === 'training') {
    const drill = state.drills.find((entry) => entry.heroId === heroId && entry.finishAt > now)
    if (!drill) {
      return { ...state, notice: 'missing' }
    }
    // A fixed cut, the same every time (2026-12-11).
    const finishAt = Math.max(now, drill.finishAt - adRules.training.shortenMs)
    const shortened = { ...state, notice: null, drills: state.drills.map((entry) => (entry === drill ? { ...entry, finishAt } : entry)) }
    return finishAt <= now ? finishDrills(shortened, now, busyHeroIds) : shortened
  }
  if (placement === 'absence') {
    if (!state.absence) {
      return { ...state, notice: 'missing' }
    }
    if (state.absence.adClaimed) {
      return { ...state, notice: 'adUsed' }
    }
    return {
      ...state,
      notice: null,
      // A loss is never doubled (2026-12-27).
      gold: state.gold + Math.max(0, state.absence.goldGained),
      absence: { ...state.absence, adClaimed: true },
    }
  }
  if (placement === 'construction') {
    if (!state.construction || state.construction.finishAt <= now) {
      return { ...state, notice: 'missing' }
    }
    // A fixed cut, the same every time (2026-12-11).
    const finishAt = Math.max(now, state.construction.finishAt - adRules.construction.shortenMs)
    const shortened = { ...state, notice: null, construction: { ...state.construction, finishAt } }
    return finishAt <= now ? finishConstruction(shortened, now, []) : shortened
  }
  const hero = state.roster
    .filter((entry) => entry.treatAt != null && entry.treatAt > now)
    .sort((left, right) => (left.treatAt ?? 0) - (right.treatAt ?? 0))[0]
  if (!hero) {
    return { ...state, notice: 'treat' }
  }
  return {
    ...state,
    notice: null,
    roster: state.roster.map((entry) => (entry.id === hero.id ? completeTreatment(entry) : entry)),
  }
}

function startingBuildings(): Record<BuildingId, number> {
  const levels = {} as Record<BuildingId, number>
  for (const building of villageRules.buildings) {
    levels[building.id as BuildingId] = building.startLevel
  }
  return levels
}

export function visitorStay(innLevel: number): number {
  return villageRules.inn.stayMs + Math.max(0, innLevel - 1) * villageRules.inn.stayPerLevelMs
}

function innLevel(record: Record<string, unknown>, base: GameState): number {
  const buildings = record.buildings
  if (buildings != null && typeof buildings === 'object' && typeof (buildings as { inn?: unknown }).inn === 'number') {
    return (buildings as { inn: number }).inn
  }
  return base.buildings.inn
}

function openStays(visitors: Hero[], now: number, stay: number): Hero[] {
  const expired = visitors.some((hero) => hero.arrivedAt == null || hero.arrivedAt + stay <= now)
  if (!expired) {
    return visitors
  }
  const step = Math.floor(stay / Math.max(visitors.length, 1))
  let slot = 0
  return visitors.map((hero) => {
    if (hero.arrivedAt != null && hero.arrivedAt + stay > now) {
      return hero
    }
    slot += 1
    return { ...hero, arrivedAt: now - stay + step * slot }
  })
}

function stampVisitors(heroes: Hero[], now: number): Hero[] {
  const stay = visitorStay(1)
  const step = Math.floor(stay / Math.max(heroes.length, 1))
  return heroes.map((hero, index) => ({ ...hero, arrivedAt: now - stay + step * (index + 1) }))
}

function seasonsBetween(from: Calendar, to: Calendar): number {
  return to.year * timeRules.seasons.length + seasonIndex(to.season) - (from.year * timeRules.seasons.length + seasonIndex(from.season))
}

function seasonIndex(season: SeasonId): number {
  const index = timeRules.seasons.indexOf(season)
  return index < 0 ? 0 : index
}

function moveCalendar(state: GameState, elapsed: number, wages: { paid: number }): GameState {
  let intoSeasonMs = state.calendar.intoSeasonMs + elapsed
  let index = seasonIndex(state.calendar.season)
  let year = state.calendar.year
  let gold = state.gold
  let warning = state.warning
  while (intoSeasonMs >= timeRules.seasonMs) {
    intoSeasonMs -= timeRules.seasonMs
    index = (index + 1) % timeRules.seasons.length
    if (index === 0) {
      year += 1
    }
    // Children under the adult age live free.
    const due = progression.wage * wageCount(state)
    const paid = Math.min(gold, due)
    gold -= paid
    wages.paid += paid
    warning = paid < due ? 'wages' : null
  }
  return {
    ...state,
    gold,
    warning,
    calendar: { year, season: (timeRules.seasons[index] ?? 'spring') as SeasonId, intoSeasonMs },
  }
}

// Play that counts toward birthdays: each familyRules.ageEveryMs of it adults
// grow a year older, pupils get a lesson, and the old may pass away; every
// childAgeTurns-th time the children grow too (2026-12-12).
// With the player away adults stop after awayAdultTurns of them: a night left
// open used to cost a hero five years or more (2026-12-27).
export function liveOn(state: GameState, played: number, now: number, events: FamilyEvents, away = false): GameState {
  // Special lessons end before a birthday that falls in the same stretch.
  let next: GameState = runSpecials({ ...state, aging: { ...state.aging, ms: state.aging.ms + played } }, played)
  while (next.aging.ms >= familyRules.ageEveryMs) {
    const alone = next.aging.away ?? 0
    const still = away && alone >= mayorRules.awayAdultTurns
    next = { ...next, aging: { ms: next.aging.ms - familyRules.ageEveryMs, turns: next.aging.turns + 1, ...(away ? { away: still ? alone : alone + 1 } : {}) } }
    next = teachSeason(growOlder(next, still))
    if (!still) next = passAway(next, events, now)
  }
  return next
}

function growOlder(state: GameState, childrenOnly = false): GameState {
  const children = state.aging.turns % familyRules.childAgeTurns === 0
  // The very young grow every turn, so a baby reaches school age soon (2026-12-18).
  // The village's first child grows faster still (2026-12-26).
  const first = firstborn(state)?.id
  const older = (hero: Hero) => (childrenOnly && !isChild(hero) ? hero : hero.id === first ? withAge(hero, firstbornAge(hero.age)) : isChild(hero) && !children && hero.age >= familyRules.fastGrowUntil ? hero : withAge(hero, nextAge(hero.age)))
  const frozen = ageless(state)
  let roster = state.roster.map(older)
  // A child who reaches deploy age joins the hero lists with a welcome.
  const grownUp = roster.filter((hero, index) => isChild(state.roster[index]!) && !isChild(hero)).map((hero) => hero.id)
  // Pupils coming of age get the lesson of the season just ended, then leave
  // school, maybe for the career they chose (Docs/school.md, review 62e7837).
  const lastLesson = teachSeason({ ...state, roster }, { only: new Set(grownUp), first })
  roster = lastLesson.roster.map((hero) => (grownUp.includes(hero.id) ? graduate(hero) : hero))
  state = { ...state, gold: lastLesson.gold }
  const proud = roster.filter((hero) => grownUp.includes(hero.id)).flatMap((hero) => hero.parents ?? [])
  return {
    ...state,
    comingOfAge: [...(state.comingOfAge ?? []), ...grownUp],
    roster: cheer(roster, proud, moraleRules.joy.comingOfAge),
    visitors: state.visitors.map(older),
    retirees: state.retirees.map((retiree) => (frozen.has(retiree.hero.id) ? retiree : { ...retiree, hero: older(retiree.hero) })),
  }
}

function finishConstruction(state: GameState, now: number, completed: string[]): GameState {
  if (!state.construction || state.construction.finishAt > now) {
    return state
  }
  const id = state.construction.id
  completed.push(id)
  const lodgeId = state.construction.lodge
  if (lodgeId) {
    return {
      ...state,
      construction: null,
      fame: state.fame + villageRules.buildingFame,
      layout: { ...state.layout, lodges: state.layout.lodges.map((lodge) => (lodge.id === lodgeId ? { ...lodge, built: true } : lodge)) },
    }
  }
  // The fountain fills at its old level until the upgrade is done (Docs/fountain.md 2).
  const fountain = id === 'fountain' ? upgradeFountain(state.fountain, state.buildings.fountain, state.buildings.fountain + 1, state.construction.finishAt) : state.fountain
  // A new guild draws adventurers: the inn gets a fresh batch now, not at the
  // next dawn, so a second party can be gathered the same day (2026-12-09).
  const newGuild = id === 'guild' && state.buildings.guild === 0
  return {
    ...state,
    ...(newGuild ? { innDay: undefined } : {}),
    fountain,
    construction: null,
    fame: state.fame + villageRules.buildingFame,
    buildings: { ...state.buildings, [id]: state.buildings[id] + 1 },
  }
}

// Visitors come once a day, at dawn on the player's clock, and stay until the
// next batch (Docs/growth.md, 2026-11-30).
function updateVisitors(state: GameState, now: number, arrived: string[]): GameState {
  const day = innDayKey(now)
  if (state.innDay === day) {
    return state.nextVisitorAt === nextInnDay(now) ? state : { ...state, nextVisitorAt: nextInnDay(now) }
  }
  const nonce = state.visitorNonce + 1
  const seed = state.seed + nonce * progression.visitorNonceStride
  const bonus = retireeBonus(state, 'inn') + lighthousePotential(state)
  // A talent manager at the inn brings one more and doubles the gifted chance (Docs/growth.md).
  const scout = postHolder(state, 'talent')
  const count = visitorRoom(state) + (scout ? postRules.talent.extraVisitors : 0)
  const drawn = generateVisitors(seed, count, bonus, femaleChance(state), neededClasses(state, []), giftBonus(state), false, scout ? postRules.talent.talentScale : 1, openClasses(state), townLevelOf(state).visitorMaxLevel)
  // A separate stream decides prodigies (Docs/scouting.md).
  const scouted = drawn.map((hero, index) => arrive(hero, createRng(seed + 31 + index), townLevelOf(state).level))
  // No two in the village share a name (2026-12-02).
  const visitors = nobleVisitors(state, distinctNames(linkStory(state, seed, markProspect(seed, scouted, now)), takenNames({ ...state, visitors: [] }), seed + 401))
  arrived.push(...visitors.map((hero) => hero.name))
  return { ...state, visitors, visitorNonce: nonce, innDay: day, nextVisitorAt: nextInnDay(now) }
}

// Once the family district opens, a few visitors carry a bloodline (Docs/bloodline.md 4).
function nobleVisitors(state: GameState, visitors: Hero[]): Hero[] {
  if (!districtOpen(state)) return visitors
  const level = townLevelOf(state).level
  return visitors.map((hero) => {
    const blood = hero.blood ?? nobleBlood(hero.id, level)
    return blood ? { ...hero, blood } : hero
  })
}

// Sometimes one of the day's visitors is a young prospect (Docs/growth.md).
function markProspect(seed: number, visitors: Hero[], now: number): Hero[] {
  const rng = createRng(seed + 97)
  if (visitors.length === 0 || rng.next() >= growthRules.prospect.chance) {
    return visitors.map((hero) => ({ ...hero, arrivedAt: now }))
  }
  const index = rng.int(visitors.length)
  return visitors.map((hero, at) => {
    if (at !== index) return { ...hero, arrivedAt: now }
    const young = generateHero(createRng(seed + 211), hero.id, 0, hero.gender === 'female' ? 1 : 0, hero.classId, 0, true)
    return { ...young, arrivedAt: now }
  })
}

function adultCount(state: GameState): number {
  return state.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead').length
}

function refreshesToday(state: GameState, now: number): number {
  return state.innRefreshes?.day === innDayKey(now) ? state.innRefreshes.count : 0
}

export function innRefreshInfo(state: GameState, now: number): RefreshPrice & { used: number } {
  return { ...refreshPrice(adultCount(state)), used: refreshesToday(state, now) }
}

function promoteHero(state: GameState, heroId: string): GameState {
  const hero = state.roster.find((entry) => entry.id === heroId)
  if (!hero) {
    return { ...state, notice: 'missing' }
  }
  if (!canPromote(hero)) {
    return { ...state, notice: 'locked' }
  }
  const cost = growthRules.promotion.cost
  if (state.gold < cost.gold || (state.vault?.valor ?? 0) < cost.valor) {
    return { ...state, notice: 'resources' }
  }
  const promoted = promoteGrowth(hero)
  return {
    ...state,
    notice: null,
    gold: state.gold - cost.gold,
    vault: { ...state.vault, valor: state.vault.valor - cost.valor },
    roster: state.roster.map((entry) => (entry.id === heroId ? chronicle(createHero({ ...promoted }), 'promoted', state.lastTickAt) : entry)),
  }
}

// Roles the village has nobody for, among living heroes at home or at the inn,
// as the class the inn sends to fill each one.
// A tank and a healer come with the day's visitors (and a call for new ones)
// while the village has fewer than two grown heroes of that role, so a party
// is never stuck waiting days for one (2026-11-30).
function neededClasses(state: GameState, visitors: Hero[]): ClassId[] {
  const present = [...state.roster.filter((hero) => hero.condition !== 'dead' && !isChild(hero)), ...visitors]
  // One per party: at least three, or as many as the guild sends out at once.
  const wanted = Math.max((progression as { neededPerRole?: number }).neededPerRole ?? 1, expeditionSlots(state.buildings.guild))
  const roles = (progression.neededRoles as Role[])
    .filter((role) => present.filter((hero) => classById(hero.classId).role === role).length < wanted)
    .flatMap((role) => classList.find((klass) => klass.role === role && !klass.femaleOnly)?.id ?? [])
  // A class the village has just opened comes to the inn until one is hired (Docs/combat-depth.md 7).
  const fresh = openClasses(state).filter((id) => !BASE_CLASSES.includes(id) && !present.some((hero) => hero.classId === id) && !state.visitors.some((hero) => hero.classId === id))
  return [...roles, ...fresh]
}


// Exported for the advice, which tries it on a copy (2026-12-02).
export function startBuild(state: GameState, id: BuildingId, now: number): GameState {
  if (state.construction) {
    return { ...state, notice: 'building' }
  }
  const def = villageRules.buildings.find((building) => building.id === id)
  if (!def) {
    return { ...state, notice: 'missing' }
  }
  // A bigger guild needs a record of finished contracts (Docs/guild.md).
  if (id === 'guild' && (state.guild?.record ?? 0) < guildLevel(state.buildings.guild + 1).record) {
    return { ...state, notice: 'guildRecord' }
  }
  if (townLevelOf(state).level < def.unlockLevel || !buildingStepOpen(state, id)) {
    return { ...state, notice: 'locked' }
  }
  // Builders need a road to the door (Docs/layout.md L2).
  if (!buildingOnRoad(state.layout, id)) {
    return { ...state, notice: 'noRoad' }
  }
  const current = state.buildings[id]
  const cost = def.levels.find((level) => level.level === current + 1) as (Cost & { level: number; ms: number; town?: number }) | undefined
  // The late levels wait for town levels 8-10 (Docs/endgame.md); say so
  // before the cap, as the screen does (review c89e043).
  if (cost && (cost.town ?? 0) > townLevelOf(state).level) {
    return { ...state, notice: 'locked' }
  }
  if (!cost || current >= townLevelOf(state).maxBuildingLevel) {
    return { ...state, notice: 'maxLevel' }
  }
  if (!affordable(state, cost)) {
    return { ...state, notice: 'resources' }
  }
  return {
    ...pay(state, cost),
    construction: { id, finishAt: now + Math.round(cost.ms * (1 - retireeBonus(state, 'hall'))) },
  }
}

// A lodge beside the main house: one more building on the work slot, more
// beds once it stands (Docs/layout.md L2).
export function startLodge(state: GameState, kind: LodgeKind, spot: { x: number; z: number; rot: Rot }, now: number): GameState {
  const rule = layoutRules.lodges.kinds[kind]
  if (!rule) {
    return { ...state, notice: 'missing' }
  }
  if (state.construction) {
    return { ...state, notice: 'building' }
  }
  if (townLevelOf(state).level < rule.town || state.buildings.house < 1) {
    return { ...state, notice: 'locked' }
  }
  if (state.layout.lodges.length >= lodgeCap(townLevelOf(state).level)) {
    return { ...state, notice: 'lodgeCap' }
  }
  if (!Number.isInteger(spot.x) || !Number.isInteger(spot.z) || lodgeSpotProblem(state.layout, kind, spot) != null) {
    return { ...state, notice: 'badSpot' }
  }
  if (!lodgeOnRoad(state.layout, { kind, ...spot })) {
    return { ...state, notice: 'noRoad' }
  }
  const cost: Cost = { gold: rule.gold, wood: rule.wood, stone: rule.stone, iron: rule.iron }
  if (!affordable(state, cost)) {
    return { ...state, notice: 'resources' }
  }
  const id = nextLodgeId(state.layout)
  const paid = pay(state, cost)
  const lodge = { id, kind, x: spot.x, z: spot.z, rot: spot.rot, built: false }
  return {
    ...paid,
    notice: null,
    layout: { ...paid.layout, lodges: [...paid.layout.lodges, lodge], roads: clearRoads(paid.layout.roads, lodgeRect(lodge)) },
    construction: { id: 'house', lodge: id, finishAt: now + Math.round(rule.ms * (1 - retireeBonus(state, 'hall'))) },
  }
}

// Clears a strip of land on one side, at once (Docs/layout.md L6).
function expandLand(state: GameState, side: LandSide): GameState {
  if (!LAND_SIDES.includes(side)) {
    return { ...state, notice: 'missing' }
  }
  const step = expandStep(state.layout.land)
  if (!step || state.layout.land[side] >= layoutRules.expand.perSide) {
    return { ...state, notice: 'landFull' }
  }
  if (townLevelOf(state).level < step.town) {
    return { ...state, notice: 'locked' }
  }
  const cost: Cost = { gold: step.gold, wood: step.wood, stone: step.stone, iron: 0 }
  if (!affordable(state, cost)) {
    return { ...state, notice: 'resources' }
  }
  const paid = pay(state, cost)
  return { ...paid, notice: null, layout: { ...paid.layout, land: { ...paid.layout.land, [side]: paid.layout.land[side] + 1 } } }
}

// Buys a piece of decor and sets it down (Docs/layout.md L5).
function placeDecor(state: GameState, kind: DecorKind, x: number, z: number): GameState {
  const rule = layoutRules.decor.kinds[kind]
  if (!rule) {
    return { ...state, notice: 'missing' }
  }
  if (state.layout.decor.length >= decorCap(townLevelOf(state).level)) {
    return { ...state, notice: 'decorCap' }
  }
  if (!Number.isInteger(x) || !Number.isInteger(z) || decorProblem(state.layout, x, z) != null) {
    return { ...state, notice: 'badSpot' }
  }
  if (state.gold < rule.gold) {
    return { ...state, notice: 'poor' }
  }
  const item = { id: nextDecorId(state.layout), kind, x, z }
  return { ...state, notice: null, gold: state.gold - rule.gold, layout: { ...state.layout, decor: [...state.layout.decor, item] } }
}

function dungeonForMaterial(state: GameState): string | null {
  return (
    state.cleared.find((id) => villageRules.drops[id as keyof typeof villageRules.drops]?.material === state.auto.material) ??
    null
  )
}

function autoMembers(state: GameState, presetId = state.presetId, details?: AbsenceReport['autoDetails']): PartyMember[] {
  // The fixed policy's own party stands in for the selected preset only.
  const slots = state.auto.policy === 'fixed' && presetId === state.presetId ? state.auto.party : (presetById(state, presetId)?.slots ?? [])
  const away = busyHeroIds(state)
  // The party goes whole or not at all (2026-12-11): one member away (a trip,
  // the spring, training), hurt, tired or low keeps everyone home. A hero no
  // longer there (gone, fallen) is simply not counted.
  let short = false
  const members = slots.flatMap((slot) => {
    const hero = state.roster.find((entry) => entry.id === slot.id)
    if (!hero || hero.condition === 'dead') {
      return []
    }
    if (!canDeploy(hero) || away.has(hero.id)) {
      short = true
      return []
    }
    if (hero.condition === 'critical' || (state.auto.policy === 'safe' && hero.condition === 'injured')) {
      if (details && !details.injured.some(({ id }) => id === hero.id)) details.injured.push({ id: hero.id, name: hero.name })
      short = true
      return []
    }
    // Grieving or dispirited heroes stay home from auto runs (Docs/morale.md).
    if (lowMorale(hero)) {
      short = true
      return []
    }
    // So do tired heroes: they rest until fit, so the player comes back to a
    // fresh party (Docs/fatigue.md).
    if (hero.fatigue >= lifeRules.fatigue.tiredAt) {
      short = true
      return []
    }
    return [{ hero, row: slot.row }]
  })
  if (short) {
    return []
  }
  const front = members.filter((member) => member.row === 'front').length
  if (members.length === 0 || front > combatRules.frontRowSize || members.length - front > combatRules.backRowSize) {
    return []
  }
  return withCheer(state, presetId, withCaptain(withBonds(state, members), presetById(state, presetId)?.captainId))
}

// The captain, if in the party, lifts everyone a little (Docs/growth.md).
function withCaptain(members: PartyMember[], captainId: string | undefined): PartyMember[] {
  if (!captainId) return members
  return members.map((member) => (member.hero.id === captainId && canHoldPost(member.hero, 'captain') ? { ...member, captain: true } : member))
}

// The hero holding a post, if home and still fit for it.
export function postHolder(state: GameState, post: Post): Hero | undefined {
  const id = state.posts?.[post]
  const hero = id ? state.roster.find((entry) => entry.id === id) : undefined
  return hero && canHoldPost(hero, post) && !busyHeroIds(state).has(hero.id) ? hero : undefined
}

// Friends and lovers fight better side by side.
export function withBonds(state: GameState, members: PartyMember[]): PartyMember[] {
  const parts = partyParts(state, members.map((member) => member.hero.id))
  return members.map((member) => {
    const part = parts[member.hero.id]
    const bonded = part && (part.total !== 0 || part.bond !== 0) ? { ...member, bonus: part.total, healBonus: part.bond } : member
    const heirloom = heirloomMods(state, member.hero)
    const withHeirloom = heirloom.attack > 0 || heirloom.defense > 0 ? { ...bonded, heirloom } : bonded
    // A legend among their forebears watches over them (Docs/legends.md); more so with a shrine annex.
    const blessed = blessing(state, member.hero) * shrineScale(homeOf(state, member.hero))
    const withBlessing = blessed > 0 ? { ...withHeirloom, blessing: blessed } : withHeirloom
    // House perks, and the bond when two or more of one house go together (Docs/bloodline.md 7).
    const perk = perkOf(state, member.hero)
    if (!perk || perk.stage < 1) return withBlessing
    const kin = members.filter((other) => perkOf(state, other.hero)?.houseId === perk.houseId).length
    return { ...withBlessing, house: { bloodline: perk.bloodline, stage: perk.stage, bond: kin >= 2, ...(perk.annex ? { annex: perk.annex } : {}) } }
  })
}

type AutoTally = { runs: number; gold: number; details?: AbsenceReport['autoDetails'] }

function collectAbsenceGear(details: AbsenceReport['autoDetails'], before: GameState['loot'], after: GameState['loot']) {
  if (!details || before === after) return
  const previous = new Set(before.map(({ gearId }) => gearId))
  for (const entry of after) if (entry.gear && !previous.has(entry.gearId)) details.gear.push(entry.gear)
}

function runAuto(state: GameState, elapsed: number, tally: AutoTally): GameState {
  // Auto runs need the guild, which also sets how many parties go (Docs/guild.md).
  const parties = guildLevel(state.buildings.guild).autoParties
  if (!state.auto.enabled || parties < 1) {
    return state.auto.carryMs ? { ...state, auto: { ...state.auto, carryMs: 0 } } : state
  }
  let next = state
  let budget = (state.auto.carryMs ?? 0) + elapsed
  const tick = autoTickMs()
  const waits: Record<string, number> = { ...(state.auto.waits ?? {}) }
  // The piece's rest is already in everyone's fatigue (recoverRoster), so the
  // time between runs only rests off what the runs themselves added; nobody
  // else gets it twice (review b1261a7).
  const debt = new Map<string, number>()
  const rest = (fatigueRecoveryRate(state) * tick) / 3_600_000
  while (budget >= tick && tally.runs < 36 * parties) {
    let ran = 0
    let counting = 0
    const used = new Set<string>()
    // Whole parties only: a preset that shares a hero with one already out
    // is skipped, and the next one gets the place (review 1208be3).
    for (const presetId of autoPresetOrder(next)) {
      if (ran >= parties) {
        break
      }
      // Each party may have its own dungeon (2026-11-30).
      const dungeonId = autoDungeonFor(next, presetId)
      if (!dungeonId) {
        continue
      }
      const members = autoMembers(next, presetId, tally.details)
      if (members.length === 0 || members.some((member) => used.has(member.hero.id))) {
        continue
      }
      for (const member of members) {
        used.add(member.hero.id)
      }
      // A party out on a run holds its place until it is back.
      counting += 1
      if (counting > parties) {
        break
      }
      const left = (waits[presetId] ?? autoRunMs(dungeonId)) - tick
      if (left > 0) {
        waits[presetId] = left
        ran += 1
        continue
      }
      waits[presetId] = autoRunMs(dungeonId)
      const before = new Map(members.map((member) => [member.hero.id, member.hero.fatigue]))
      next = autoRun(next, members, presetId, dungeonId, tally, state.lastTickAt + elapsed - budget + tick)
      for (const hero of next.roster) {
        const was = before.get(hero.id)
        if (was != null && hero.fatigue > was) {
          debt.set(hero.id, (debt.get(hero.id) ?? 0) + hero.fatigue - was)
        }
      }
      ran += 1
    }
    // With everyone tired there is nothing to wait for unless runs are still
    // being rested off.
    if (ran === 0 && debt.size === 0) {
      break
    }
    budget -= tick
    // Heroes rest between runs: a long absence is many runs with time in
    // between, not one marathon (fatigue used to pile up offline).
    next = {
      ...next,
      roster: next.roster.map((hero) => {
        const owed = debt.get(hero.id)
        if (owed == null) {
          return hero
        }
        const eased = Math.min(owed, rest, hero.fatigue)
        if (owed - eased <= 0 || hero.fatigue - eased <= 0) {
          debt.delete(hero.id)
        } else {
          debt.set(hero.id, owed - eased)
        }
        return { ...hero, fatigue: hero.fatigue - eased }
      }),
    }
  }
  // Leftover time waits for the next tick, but never more than one tick's worth.
  return { ...next, auto: { ...next.auto, carryMs: Math.min(budget, tick), waits } }
}

// Auto runs are counted in short ticks; each party runs when its own
// dungeon's run length has passed (2026-12-01).
function autoTickMs(): number {
  return (villageRules.auto as { tickMs?: number }).tickMs ?? villageRules.auto.runMs
}

// How long an auto run takes: longer the deeper the dungeon.
export function autoRunMs(dungeonId: string): number {
  const scale = (villageRules.auto as { runScaleByTier?: number[] }).runScaleByTier ?? []
  const tier = dungeonById(dungeonId).tier
  return Math.round(villageRules.auto.runMs * (scale[Math.min(scale.length, tier) - 1] ?? 1))
}

// The chosen parties in their order; with none chosen, the selected preset
// goes first, then the others in order.
function autoPresetOrder(state: GameState): string[] {
  const chosen = (state.auto.presets ?? []).filter((id) => presetById(state, id))
  if (chosen.length) {
    return chosen
  }
  return [state.presetId, ...state.presets.map((preset) => preset.id).filter((id) => id !== state.presetId)]
}

// Where a party's auto runs go: its own dungeon, else the plan's.
export function autoDungeonFor(state: GameState, presetId: string): string | null {
  const own = state.auto.targets?.[presetId]
  const dungeonId = own === AUTO_LATEST ? latestCleared(state, presetId) : own ?? (state.auto.policy === 'material' ? dungeonForMaterial(state) : state.auto.dungeonId)
  return dungeonId && state.cleared.includes(dungeonId) ? dungeonId : null
}

// A party set to follow the newest clear moves on by itself (2026-12-08).
export const AUTO_LATEST = 'latest'

// The ordinary dungeon cleared most recently for the first time, or with a
// party, the newest one that party has won. A save from before the record
// reads the party's wins in the history; a party with none follows nothing.
export function latestCleared(state: Pick<GameState, 'cleared'> & Partial<Pick<GameState, 'auto' | 'history'>>, presetId?: string): string | null {
  const ordinary = (id: string | undefined) => id != null && dungeonExists(id) && !dungeonById(id).special
  if (presetId == null) return [...state.cleared].reverse().find(ordinary) ?? null
  const kept = state.auto?.latest?.[presetId]
  if (ordinary(kept)) return kept!
  const won = (state.history ?? []).filter((report) => report.presetId === presetId && report.victory && ordinary(report.dungeonId)).map((report) => report.dungeonId!)
  return newestCleared(state.cleared, won)
}

// Of some dungeons, the one first cleared last.
function newestCleared(cleared: string[], ids: string[]): string | null {
  let best: string | null = null
  for (const id of ids) if (best == null || cleared.indexOf(id) > cleared.indexOf(best)) best = id
  return best
}

// A party's win moves its latest clear on when the dungeon is newer.
function noteLatest(state: GameState, presetId: string | undefined, dungeonId: string, victory: boolean): GameState {
  if (!presetId || !victory || !dungeonExists(dungeonId) || dungeonById(dungeonId).special) return state
  const current = latestCleared(state, presetId)
  if (current === dungeonId || newestCleared(state.cleared, current ? [current, dungeonId] : [dungeonId]) !== dungeonId) return state
  return { ...state, auto: { ...state.auto, latest: { ...(state.auto.latest ?? {}), [presetId]: dungeonId } } }
}

export type AutoPartyStatus = {
  presetId: string
  dungeonId: string | null
  // ready: goes on the next run; the rest say why it waits.
  state: 'ready' | 'away' | 'tired' | 'injured' | 'low' | 'empty' | 'locked' | 'shared' | 'slots'
  members: number
  waiting: string[]
  // Time to this party's next run (ready parties only).
  nextRunMs?: number
}

// What each party will do on the next auto run, for screens (2026-11-30).
export function autoStatus(state: GameState): { enabled: boolean; parties: number; nextRunMs: number; statuses: AutoPartyStatus[] } {
  const parties = guildLevel(state.buildings.guild).autoParties
  const carry = state.auto.carryMs ?? 0
  const partyWait = (presetId: string, dungeonId: string | null) => dungeonId ? Math.max(0, (state.auto.waits?.[presetId] ?? autoRunMs(dungeonId)) - carry) : 0
  const away = busyHeroIds(state)
  const used = new Set<string>()
  let taken = 0
  const statuses = autoPresetOrder(state).map((presetId): AutoPartyStatus => {
    const dungeonId = autoDungeonFor(state, presetId)
    const slots = (state.auto.policy === 'fixed' && presetId === state.presetId ? state.auto.party : presetById(state, presetId)?.slots) ?? []
    const heroes = slots.map((slot) => state.roster.find((hero) => hero.id === slot.id)).filter((hero): hero is Hero => hero != null)
    const waiting = (test: (hero: Hero) => boolean) => heroes.filter(test).map((hero) => hero.id)
    const base = { presetId, dungeonId, members: heroes.length }
    if (heroes.length === 0) return { ...base, state: 'empty', waiting: [] }
    if (!dungeonId) return { ...base, state: 'locked', waiting: [] }
    const members = autoMembers(state, presetId)
    if (members.length === 0) {
      const gone = waiting((hero) => away.has(hero.id))
      if (gone.length) return { ...base, state: 'away', waiting: gone }
      const hurt = waiting((hero) => hero.condition === 'critical' || (state.auto.policy === 'safe' && hero.condition === 'injured'))
      if (hurt.length) return { ...base, state: 'injured', waiting: hurt }
      const tired = waiting((hero) => hero.fatigue >= lifeRules.fatigue.tiredAt)
      if (tired.length) return { ...base, state: 'tired', waiting: tired }
      return { ...base, state: 'low', waiting: waiting((hero) => lowMorale(hero)) }
    }
    if (members.some((member) => used.has(member.hero.id))) return { ...base, state: 'shared', waiting: [] }
    if (taken >= parties) return { ...base, state: 'slots', waiting: [] }
    taken += 1
    for (const member of members) used.add(member.hero.id)
    const left = heroes.filter((hero) => !members.some((member) => member.hero.id === hero.id)).map((hero) => hero.id)
    return { ...base, state: 'ready', waiting: left, nextRunMs: partyWait(presetId, dungeonId) }
  })
  const ready = statuses.filter((entry) => entry.state === 'ready').map((entry) => entry.nextRunMs ?? 0)
  const nextRunMs = ready.length ? Math.min(...ready) : Math.max(0, villageRules.auto.runMs - carry)
  return { enabled: state.auto.enabled && parties > 0, parties, nextRunMs, statuses }
}

function autoRun(state: GameState, members: PartyMember[], presetId: string, dungeonId: string, tally: AutoTally, at: number): GameState {
  let next = state
  const preset = presetById(next, presetId)
  // A lasting run counter keeps every auto battle on its own seed.
  const nonce = (next.auto.nonce ?? 0) + 1
  next = { ...next, auto: { ...next.auto, nonce } }
  const battleSeed = next.seed + 9000 + nonce
  // Auto runs carry the preset's potions too, and bring back the rest.
  const carry = takeSupplies(next.potions, preset?.supplies, tripRoom(members.map(({ hero }) => hero.classId)))
  const result = runDungeon(members, dungeonId, preset?.tactics ?? DEFAULT_TACTICS, battleSeed, carry.taken, nestVariant(next, dungeonId))
  if (!result.ok) {
    return next
  }
  next = spendCheer(next, presetId)
  next = { ...next, potions: returnSupplies(carry.stock, carry.taken, result.report.potionsUsed) }
  // Auto runs only repeat cleared dungeons, so they earn a share of the
  // repeat reward and always less than sending the party by hand.
  const scale = villageRules.repeatReward * villageRules.auto.rewardScale * (1 + retireeBonus(next, 'guild'))
  // Auto runs teach less than a trip sent by hand (2026-12-12): the party
  // that is watched over learns, the one left to itself mostly earns.
  const report = {
    ...result.report,
    xp: Math.round(result.report.xp * villageRules.auto.xpScale),
    conditions: result.report.conditions.map((entry) =>
      entry.condition === 'dead' ? { ...entry, condition: 'critical' as const } : entry,
    ),
  }
  const heroIds = members.map((member) => member.hero.id)
  const settled = settleParty(next, report, battleSeed, next.lastTickAt, heroIds, dungeonId)
  const goldGain = report.victory ? Math.floor(result.report.gold * scale * (1 + rewardBonus(next))) : 0
  next = dropFromPresets(grantVictoryRewards(afterTrip(bondParty({ ...next, ...settled, gold: next.gold + goldGain }, heroIds, report.victory), heroIds, report.victory), report, dungeonId, scale))
  next = recordTripTitles(next, report, heroIds, at)
  next = advanceQuests(next, heroIds, dungeonId, report.victory, state, at).state
  next = noteLatest(next, presetId, dungeonId, report.victory)
  tally.runs += 1
  tally.gold += goldGain
  if (tally.details) {
    const details = tally.details
    let dungeon = details.dungeons.find((entry) => entry.dungeonId === dungeonId)
    if (!dungeon) {
      dungeon = { dungeonId, wins: 0, losses: 0, xp: 0, materials: {} }
      details.dungeons.push(dungeon)
    }
    if (report.victory) dungeon.wins += 1
    else dungeon.losses += 1
    for (const material of Object.keys(state.materials) as MaterialName[]) {
      const gained = next.materials[material] - state.materials[material]
      if (gained > 0) dungeon.materials[material] = (dungeon.materials[material] ?? 0) + gained
    }
    const lifetimeXp = (hero: Hero) => hero.xp + xpToReach(hero.level)
    for (const { hero } of members) {
      const after = settled.roster.find(({ id }) => id === hero.id)
      if (after) dungeon.xp += Math.max(0, lifetimeXp(after) - lifetimeXp(hero))
    }
    collectAbsenceGear(details, state.loot, next.loot)
  }
  return next
}

function grantVictoryRewards(state: GameState, report: DungeonReport, dungeonId: string, scale?: number, tag?: LootTag): GameState {
  if (!report.victory) {
    return state
  }
  const drop = villageRules.drops[dungeonId as keyof typeof villageRules.drops]
  if (!drop) {
    return state
  }
  const first = !state.cleared.includes(dungeonId)
  const applied = (scale ?? (first ? 1 : villageRules.repeatReward)) * (1 + (report.luck ?? 0))
  const gained = Math.max(1, Math.floor(drop.amount * applied))
  const material = drop.material as MaterialName
  const materials = { ...state.materials, [material]: state.materials[material] + gained }
  // Dungeons also leave a little of other materials; deeper ones some wood,
  // stone and iron too, so building does not stall (2026-11-30).
  for (const extra of ['wood', 'stone', 'iron', 'bone', 'herb', 'crystal'] as const) {
    const amount = (drop as Record<string, unknown>)[extra]
    if (typeof amount === 'number' && material !== extra) {
      materials[extra] += Math.max(1, Math.floor(amount * applied))
    }
  }
  let fame = state.fame
  // Lethe blooms, for unlearning skills, from the middle tiers on (2026-12-10).
  const lethe = dungeonExists(dungeonId) ? letheDrop(dungeonById(dungeonId).tier, first, report.luck ?? 0) : 0
  const vault = lethe > 0 ? { ...state.vault, lethe: state.vault.lethe + lethe } : state.vault
  const cleared = state.cleared.includes(dungeonId) ? state.cleared : [...state.cleared, dungeonId]
  const clears = { ...state.clears, [dungeonId]: (state.clears?.[dungeonId] ?? 0) + 1 }
  if (first) {
    fame += Math.round(drop.fame * (1 + rewardBonus(state)))
  }
  const party = (report.party ?? []).map((member) => member.id)
  // Pride (up to the everyday cap), then joy on top for a village first (review b9036a0).
  let roster = cheer(state.roster, party, moraleRules.pride.victory, moraleRules.pride.victoryCap, 'pride')
  if (first) {
    roster = cheer(roster, party, moraleRules.joy.firstClear)
  }
  // Gear drops: a sure piece on a first clear, then a chance (Docs/identity.md 5c).
  const looted = dungeonLoot({ ...state, roster, materials, fame, cleared, clears, vault }, dungeonId, first, scale != null, report.luck ?? 0, tag, report.elites ?? 0)
  // The old one-off cave quest gave way to the contract board (Docs/guild.md).
  return progressClear(looted, dungeonId)
}

function scheduleVisitor(state: GameState, now: number): GameState {
  if (state.visitors.length >= visitorRoom(state)) {
    return state
  }
  const soon = now + villageRules.inn.arriveEveryMs
  if (state.nextVisitorAt <= soon) {
    return state
  }
  return { ...state, nextVisitorAt: soon }
}

function finishCare(state: GameState, now: number): GameState {
  const roster = state.roster.map((hero) => {
    let next = hero
    if (next.resurrectAt != null && next.resurrectAt <= now) {
      next = { ...next, resurrectAt: undefined, condition: 'injured', recoverAt: now + lifeRules.injury.recoverMs }
    }
    if (next.treatAt != null && next.treatAt <= now) {
      next = completeTreatment(next)
    }
    return next
  })
  return { ...state, roster }
}

function completeTreatment(hero: Hero): Hero {
  const condition = hero.condition === 'injured' || hero.condition === 'critical' ? 'fatigued' : hero.condition
  return { ...hero, condition, treatAt: undefined, recoverAt: undefined }
}

export function guildHealable(state: GameState, hero: Hero): boolean {
  return (hero.condition === 'injured' || hero.condition === 'critical') && !busyHeroIds(state).has(hero.id)
}

// The guild's healers see to one wounded hero at once, rest included.
function guildHeal(state: GameState, heroId: string, now: number): GameState {
  const block = aidBlock(state, 'heal', now)
  if (block) return { ...state, notice: block }
  const hero = state.roster.find((entry) => entry.id === heroId)
  if (!hero || !guildHealable(state, hero)) return { ...state, notice: 'treat' }
  const paid = payAid(state, 'heal')
  return { ...paid, roster: state.roster.map((entry) => (entry.id === heroId ? { ...completeTreatment(entry), condition: 'healthy' as const, fatigue: 0 } : entry)) }
}

// A guest of the class asked for comes to the inn at once, on top of the
// day's visitors, and leaves with them.
function guildCall(state: GameState, classId: ClassId, now: number): GameState {
  const block = aidBlock(state, 'call', now)
  if (block) return { ...state, notice: block }
  if (!openClasses(state).includes(classId)) return { ...state, notice: 'locked' }
  const town = townLevelOf(state)
  const seed = state.seed + (state.guild?.record ?? 0) * 8111 + (state.guild?.spent ?? 0) * 3571 + 41
  const bonus = town.visitorPotential + retireeBonus(state, 'inn') + lighthousePotential(state)
  const drawn = generateHero(createRng(seed), `call-${seed}`, bonus, femaleChance(state), classId, giftBonus(state), false, false, 1, openClasses(state), town.visitorMaxLevel)
  const [guest] = nobleVisitors(state, distinctNames([{ ...arrive(drawn, createRng(seed + 31), town.level), arrivedAt: now }], takenNames(state), seed + 401))
  return { ...payAid(state, 'call'), visitors: [guest!, ...state.visitors] }
}

function needsWarning(hero: Hero): boolean {
  // Fatigue only weakens a hero; it never stops a departure (Docs/fatigue.md).
  return hero.condition === 'injured' || hero.condition === 'critical'
}

function stepCondition(hero: Hero, now: number): Hero {
  if (hero.condition === 'critical') {
    return { ...hero, condition: 'injured', recoverAt: now + lifeRules.injury.recoverMs }
  }
  if (hero.condition === 'injured') {
    return { ...hero, condition: 'fatigued', recoverAt: undefined }
  }
  return { ...hero, recoverAt: undefined }
}

// The great lighthouse draws more gifted visitors (Docs/identity.md 5a).
function giftBonus(state: GameState): number {
  return monumentStage(state, 'lighthouse') * giftRules.perLighthouse
}

function fatigueRecoveryRate(state: GameState): number {
  return (
    (lifeRules.fatigue.recoverPerHour + lifeRules.fatigue.recoverPerHouseLevel * Math.max(0, state.buildings.house - 1)) *
    (1 + retireeBonus(state, 'house')) *
    // A charming place to sleep rests heroes faster (Docs/layout.md L5).
    (1 + charmRest(state)) *
    // So does the hot spring (Docs/spring.md).
    (1 + springRest(state))
  )
}

function recoverRoster(state: GameState, elapsed: number, now: number): GameState {
  const hours = elapsed / 3_600_000
  const rate = fatigueRecoveryRate(state)
  const awayUntil = new Map(state.expeditions.flatMap((trip) => trip.heroIds.map((id) => [id, Math.min(now, trip.returnAt)] as const)))
  return {
    ...state,
    roster: state.roster.map((hero) => {
      const until = awayUntil.get(hero.id)
      // Morale drifts back toward its base wherever the hero is (Docs/morale.md).
      // A melody house finds its spirits again sooner (Docs/bloodline.md 7).
      const base = moraleRules.base + shrineMorale(state)
      const perk = perkOf(state, hero)
      const lift = perk && perk.stage >= 1 && moraleOf(hero) < base ? houseRules.perks.passive.melody?.morale ?? 0 : 0
      hero = driftMorale(hero, hours * (perk?.bloodline === 'melody' ? 1 + lift : 1), base)
      if (until == null) {
        return recoverHero(hero, hours, rate, now)
      }
      // Away heroes do not rest: fatigue and a wound's recovery clock both
      // wait for the part spent away (Docs/fatigue.md, 2026-11-30).
      return hero.recoverAt == null ? hero : { ...hero, recoverAt: hero.recoverAt + Math.max(0, until - state.lastTickAt) }
    }),
  }
}

function recoverHero(hero: Hero, hours: number, rate: number, now: number): Hero {
  let next = hero
  let fatigueWhenTired = hero.fatigue
  while ((next.condition === 'critical' || next.condition === 'injured') && next.recoverAt != null && next.recoverAt <= now) {
    const deadline = next.recoverAt
    next = stepCondition(next, deadline)
    if (next.condition === 'fatigued') {
      const hoursUntilTired = Math.max(0, hours - (now - deadline) / 3_600_000)
      fatigueWhenTired = hero.fatigue - rate * hoursUntilTired
    }
  }
  if (next.condition === 'dead') {
    return next
  }
  const fatigue = Math.max(0, next.fatigue - rate * hours)
  if (next.condition === 'fatigued' && fatigueWhenTired > 0 && fatigue === 0) {
    return { ...next, fatigue, condition: 'healthy', recoverAt: undefined }
  }
  return { ...next, fatigue }
}

function stampRecovery(before: Hero, after: Hero, now: number): Hero {
  const rank = { healthy: 0, fatigued: 1, injured: 2, critical: 3, dead: 4 }
  const hurt = after.condition === 'injured' || after.condition === 'critical'
  if (hurt && (rank[after.condition] > rank[before.condition] || after.recoverAt == null)) {
    return { ...after, recoverAt: now + lifeRules.injury.recoverMs }
  }
  if (!hurt) {
    return { ...after, recoverAt: undefined }
  }
  return after
}

export function applyCasualty(
  hero: Hero,
  report: DungeonReport,
  dungeonId: string,
  alliesLived: boolean,
  rng: Rng,
  year?: number,
): { hero: Hero | null; grave: Grave | null; left?: Gear[] } {
  let next = applyReport(hero, report)
  if (report.victory && !next.clears.includes(dungeonId)) {
    next = { ...next, clears: [...next.clears, dungeonId] }
  }
  const blow = report.conditions.find((entry) => entry.id === hero.id)
  if (blow?.condition !== 'dead') {
    return { hero: next, grave: null }
  }
  const chance = alliesLived ? lifeRules.lossWithAllies : lifeRules.lossAlone
  next = { ...next, gear: next.gear.filter(() => rng.next() >= chance) }
  if (next.deaths >= 1) {
    return { hero: null, grave: graveFor(next, 'battle', year), left: next.gear }
  }
  return { hero: { ...next, deaths: 1, condition: 'dead' }, grave: null }
}

const CASUALTY_KEEP = 20

// Only a retired hero coaches (2026-12-01); a serving coach from an older save steps down.
function retireeCoach(record: Record<string, unknown>): GameState['posts'] {
  const posts = { ...((record.posts as GameState['posts']) ?? {}) }
  const retirees = Array.isArray(record.retirees) ? (record.retirees as { hero?: { id?: string } }[]) : []
  if (posts.coach && !retirees.some((retiree) => retiree.hero?.id === posts.coach)) delete posts.coach
  return posts
}

function settleParty(
  state: GameState,
  report: DungeonReport,
  seed: number,
  now: number,
  heroIds: string[],
  dungeonId: string,
  // Hand-sent and idle trips turn experience nobody can take into valor (2026-12-01).
  toValor = false,
): Pick<GameState, 'roster' | 'graveyard' | 'stash' | 'codex' | 'casualties' | 'passings' | 'vault' | 'mentorXp'> {
  const rng = createRng(seed + 17)
  const partyIds = new Set(heroIds)
  // The statue of heroes speeds learning (Docs/endgame.md 4d).
  // So does the guild's training, while it runs (Docs/guild.md).
  const bonus = statueXp(state) + guildXp(state, now)
  if (bonus > 0) {
    report = { ...report, xp: Math.round(report.xp * (1 + bonus)) }
  }
  const alliesLived = report.conditions.filter((entry) => entry.condition !== 'dead').length > 0
  const roster: Hero[] = []
  const graveyard = [...state.graveyard]
  const stash = [...state.stash]
  const gone: Passing[] = []
  for (const hero of state.roster) {
    if (!partyIds.has(hero.id)) {
      roster.push(hero)
      continue
    }
    const outcome = applyCasualty(hero, report, dungeonId, alliesLived, rng, state.calendar.year)
    if (outcome.hero) {
      roster.push(chronicleTrip(hero, stampRecovery(hero, outcome.hero, now), dungeonId, now))
    }
    if (outcome.grave) {
      graveyard.push(recordGraveFriends(state, outcome.grave, now))
      // What survived the fall comes home as an heirloom (Docs/tavern.md).
      const left = bequeathed(state, hero, outcome.left ?? [])
      stash.push(...left)
      gone.push(passingOf(state, hero, now, left, dungeonId))
    }
  }
  // Grief lands when the party comes home with the news; several losses on
  // one trip count as the deepest one (Docs/morale.md, review b9036a0).
  // Heroes already at their limit pass on what they would have learned: a
  // share goes to the party members who can still grow (2026-12-01).
  const mentors = state.roster.filter((hero) => partyIds.has(hero.id) && atLevelCap(hero) && report.conditions.some((entry) => entry.id === hero.id))
  let vault = state.vault
  let mentorXp = state.mentorXp ?? 0
  if (mentors.length > 0 && report.xp > 0) {
    const pupils = roster.filter((hero) => partyIds.has(hero.id) && hero.condition !== 'dead' && !atLevelCap(hero))
    const pool = mentors.length * report.xp * ((progression as { mentorShare?: number }).mentorShare ?? 0)
    if (pupils.length > 0) {
      const share = Math.round(pool / pupils.length)
      for (const pupil of pupils) {
        const index = roster.indexOf(pupil)
        roster[index] = gainXp(pupil, share)
      }
    } else if (toValor) {
      // Nobody left to teach: the experience becomes valor medals, the rest
      // carried to the next trip.
      const rate = (progression as { valorXp?: number }).valorXp ?? 3000
      mentorXp += Math.round(pool)
      const medals = Math.floor(mentorXp / rate)
      mentorXp -= medals * rate
      if (medals > 0) vault = { ...vault, valor: vault.valor + medals }
    }
  }
  const lost = graveyard.slice(state.graveyard.length)
  // Who fell or came home badly hurt, for the alert (2026-12-01).
  const fallen: Casualty[] = []
  for (const hero of state.roster) {
    if (!partyIds.has(hero.id)) continue
    const after = roster.find((entry) => entry.id === hero.id)
    const kind = !after ? 'lost' : after.condition === 'dead' && hero.condition !== 'dead' ? 'dead' : after.condition === 'critical' && hero.condition !== 'critical' ? 'critical' : null
    if (kind) fallen.push({ heroId: hero.id, name: hero.nickname ?? hero.name, kind, dungeonId, at: now })
  }
  const casualties = fallen.length ? [...(state.casualties ?? []), ...fallen].slice(-CASUALTY_KEEP) : state.casualties
  return { roster: lost.length ? mourn(roster, lost, state.bonds) : roster, graveyard, stash, codex: recordEncounter(state.codex, report), casualties, passings: addPassings(state, gone), vault, mentorXp }
}

// ---------- retirement ----------

export { retireeBonus }

// The retreat's rooms (Docs/retreat.md): who lives there and how many it holds.
export function retreatRoom(state: Pick<GameState, 'buildings' | 'retirees'>): { used: number; total: number } {
  const level = state.buildings.retreat ?? 0
  const table = retirementRules.room
  const total = level < 1 ? 0 : table[Math.min(level, table.length) - 1]!
  return { used: (state.retirees ?? []).length, total }
}

export function retirementAdvised(hero: Hero): boolean {
  return hero.age >= retirementRules.adviseAge
}

function retireHero(state: GameState, id: string): GameState {
  const hero = state.roster.find((entry) => entry.id === id)
  if (!hero) {
    return { ...state, notice: 'missing' }
  }
  if (busyHeroIds(state).has(id)) {
    return { ...state, notice: 'busyHero' }
  }
  if (hero.age < retirementRules.minAge) {
    return { ...state, notice: 'tooYoung' }
  }
  // A retiree needs a room at the retreat; those who retired before it stay.
  const room = retreatRoom(state)
  if (room.total < 1) {
    return { ...state, notice: 'noRetreat' }
  }
  if (room.used >= room.total) {
    return { ...state, notice: 'retreatFull' }
  }
  const retiree: Retiree = {
    hero: { ...hero, treatAt: undefined, resurrectAt: undefined },
    retiredYear: state.calendar.year,
    building: null,
  }
  return dropFromPresets({
    ...state,
    notice: null,
    roster: state.roster.filter((entry) => entry.id !== id),
    retirees: [...state.retirees, retiree],
  })
}

// One retiree per building; null takes them off their post. With `swap` whoever
// holds the post steps down (2026-12-22).
function assignRetiree(state: GameState, id: string, building: BuildingId | null, swap = false): GameState {
  if (!state.retirees.some((retiree) => retiree.hero.id === id)) {
    return { ...state, notice: 'missing' }
  }
  if (building && !swap && state.retirees.some((retiree) => retiree.building === building && retiree.hero.id !== id)) {
    return { ...state, notice: 'postTaken' }
  }
  return {
    ...state,
    notice: null,
    retirees: state.retirees.map((retiree) => {
      if (retiree.hero.id === id) return { ...retiree, building }
      return building && retiree.building === building ? { ...retiree, building: null } : retiree
    }),
  }
}

// ---------- party presets and expeditions ----------

function makePresets(): PartyPreset[] {
  return Array.from({ length: expeditionRules.presets }, (_, index) => ({ id: `p${index + 1}`, slots: [], tactics: { ...DEFAULT_TACTICS } }))
}

export function presetById(state: GameState, id: string): PartyPreset | undefined {
  return state.presets.find((preset) => preset.id === id)
}

// Heroes out of town on an expedition.
// This season's lineup and affixes when the dungeon is the nest.
export function nestVariant(state: GameState, dungeonId: string) {
  if (!isNest(dungeonId)) {
    return {}
  }
  const season = nestSeason(state.seed, state.calendar)
  return { floors: season.floors, affixes: season.affixes }
}

export function busyHeroIds(state: GameState): Set<string> {
  const away = new Set(state.expeditions.flatMap((expedition) => expedition.heroIds))
  // A scouting rogue is out too (Docs/depth.md 3d).
  if (state.scout) {
    away.add(state.scout.heroId)
  }
  // Heroes in training are busy too (Docs/skills.md).
  for (const drill of state.drills ?? []) {
    away.add(drill.heroId)
  }
  // So are heroes soaking in the hot spring (2026-12-08).
  for (const bath of state.baths ?? []) {
    away.add(bath.heroId)
  }
  return away
}

// Tier 1 is open from the start; each later tier opens once any dungeon of
// the tier below has been cleared.
// The town level a special dungeon kind waits for (Docs/endgame.md 4a).
export function specialReached(state: Pick<GameState, 'fame' | 'promoted'>, kind: string): boolean {
  const unlock =
    kind === 'weekday' ? endgameRules.weekday.unlockTown
    : kind === 'raid' ? endgameRules.raid.unlockTown
    : kind === 'event' ? endgameRules.event.unlockTown
    : endgameRules.abyss.unlockTown
  return townLevelOf(state).level >= unlock
}

export function dungeonUnlocked(state: GameState, id: string): boolean {
  // Weekday trials and the abyss open with the town (Docs/endgame.md 4a).
  const special = specialDungeons.find((entry) => entry.id === id)
  if (special) {
    // The invasion comes to the town; nobody sets out for it.
    if (special.special === 'invasion') {
      return false
    }
    // The town opens them; the unlock chain then lets them in one at a time (Docs/unlock.md).
    return specialReached(state, special.special ?? '') && specialStepOpen(state, special.special ?? '')
  }
  const dungeon = dungeons.find((entry) => entry.id === id)
  if (!dungeon) {
    return false
  }
  if (dungeon.tier <= 1) {
    return true
  }
  // Late normal dungeons open with the town's promotions as well (2026-12-01).
  if (dungeon.unlockTown != null && townLevelOf(state).level < dungeon.unlockTown) {
    return false
  }
  // Side dungeons never hold the next tier back (Docs/dungeons.md, 2026-12-03).
  const previous = dungeons.filter((entry) => entry.tier === dungeon.tier - 1 && !entry.side)
  // From tier 4 on, every dungeon of the tier before must be cleared (Docs/depth.md).
  const opened = dungeon.tier >= 4 ? previous.every((entry) => state.cleared.includes(entry.id)) : previous.some((entry) => state.cleared.includes(entry.id))
  return opened && tierWins(state, dungeon.tier - 1) >= tierWinsNeeded(dungeon.tier)
}

// Early tiers ask for a few wins a tier below, not one lucky clear (2026-12-06).
export function tierWinsNeeded(tier: number): number {
  return tier >= 2 && tier <= progression.tierGate.upToTier ? progression.tierGate.wins : 0
}

export function tierWins(state: Pick<GameState, 'clears'>, tier: number): number {
  return dungeons.filter((entry) => entry.tier === tier && !entry.side).reduce((sum, entry) => sum + (state.clears?.[entry.id] ?? 0), 0)
}

function editPreset(state: GameState, id: string | undefined, change: (preset: PartyPreset) => PartyPreset | null): GameState {
  const target = id ?? state.presetId
  const preset = presetById(state, target)
  const next = preset ? change(preset) : null
  if (!next) {
    return state
  }
  return { ...state, notice: null, presets: state.presets.map((entry) => (entry.id === target ? next : entry)) }
}

// Removes heroes who left the roster (dismissed, buried) from every preset.
function dropFromPresets(state: GameState): GameState {
  const ids = new Set(state.roster.map((hero) => hero.id))
  const keep = (slots: PartySlot[]) => slots.filter((slot) => ids.has(slot.id))
  return {
    ...state,
    presets: state.presets.map((preset) => ({ ...preset, slots: keep(preset.slots) })),
    auto: { ...state.auto, party: keep(state.auto.party) },
  }
}

function startExpedition(state: GameState, presetId: string, confirm: boolean, now: number): GameState {
  const preset = presetById(state, presetId)
  if (!preset) {
    return { ...state, notice: 'missing' }
  }
  if (!dungeonUnlocked(state, state.dungeonId)) {
    return { ...state, notice: 'lockedDungeon' }
  }
  // Today's trial only, three a day (Docs/endgame.md 4a).
  const blocked = specialBlock(state, state.dungeonId, now) ?? (dungeonById(state.dungeonId).special === 'event' ? eventBlock(state, state.dungeonId) : null)
  if (blocked) {
    return { ...state, notice: blocked }
  }
  const away = busyHeroIds(state)
  // Members out on another trip, training or scouting stay home and the
  // rest go, after asking, like the fallen and the expecting (2026-12-01).
  // Everyone busy still refuses.
  const free = preset.slots.filter((slot) => !away.has(slot.id))
  if (free.length === 0 && preset.slots.length > 0) {
    return { ...state, notice: 'busyHero' }
  }
  if (state.expeditions.length >= expeditionSlots(state.buildings.guild)) {
    return { ...state, notice: 'slotsFull' }
  }
  // Heroes who cannot go (dead, too young) stay home; the rest of the party still leaves.
  const party = withCheer(state, presetId, withCaptain(
    withBonds(
      state,
      preset.slots.flatMap((slot) => {
        const hero = state.roster.find((entry) => entry.id === slot.id)
        return hero && canDeploy(hero) && !away.has(hero.id) ? [{ hero, row: slot.row }] : []
      }),
    ),
    preset.captainId,
  ))
  // A fallen hero still in the party is left behind: ask first, so a
  // party is never sent out short without the player knowing (2026-12-01).
  const fallen = preset.slots.some((slot) => state.roster.find((entry) => entry.id === slot.id)?.condition === 'dead')
  if (!confirm && fallen) {
    return { ...state, notice: 'fallenInParty' }
  }
  // So is one expecting a child, who stays home until the birth (2026-12-01).
  const resting = preset.slots.some((slot) => {
    const hero = state.roster.find((entry) => entry.id === slot.id)
    return hero != null && hero.condition !== 'dead' && !canDeploy(hero)
  })
  if (!confirm && resting) {
    return { ...state, notice: 'restingInParty' }
  }
  if (!confirm && free.length < preset.slots.length) {
    return { ...state, notice: 'busyInParty' }
  }
  const dungeon = dungeonById(state.dungeonId)
  const worn = party.some((member) => needsWarning(member.hero))
  const marked = party.some((member) => member.hero.deaths >= 1)
  if (!confirm && (worn || (marked && dungeon.tier >= lifeRules.dangerousTier && dungeon.special !== 'raid' && dungeon.special !== 'endless'))) {
    return { ...state, notice: worn ? 'wornParty' : 'seenDeath' }
  }
  // The first expedition of a day keeps the old seed so earlier results replay.
  const battleSeed = state.seedLocked ? state.seed : state.seed + state.day + state.expeditionNonce * 7919
  const carry = takeSupplies(state.potions, preset.supplies, tripRoom(party.map(({ hero }) => hero.classId)))
  // The abyss is laid out below its checkpoint as the party sets out.
  const abyssFrom = dungeon.special === 'endless' ? state.abyss.checkpoint : undefined
  // The raid: this week's boss, with whatever health it has left (Docs/endgame.md 4c).
  const raid = dungeon.special === 'raid' ? currentRaid(state, now) : null
  if (raid?.killed) {
    return { ...state, notice: 'raidDone' }
  }
  const raidPlan = raid ? raidVariant(state, now) : null
  const variant = abyssFrom != null ? { floors: abyssFloors(abyssFrom), descentTicks: endgameRules.abyss.descentTicks } : raidPlan ?? nestVariant(state, state.dungeonId)
  const result = runDungeon(party, state.dungeonId, preset.tactics, battleSeed, carry.taken, variant)
  if (!result.ok) {
    return { ...state, notice: result.error }
  }
  const battleAt = now + expeditionRules.travelMs
  const battleEndAt = battleAt + result.report.ticks * expeditionRules.msPerTick
  const expedition: Expedition = {
    id: `e${state.expeditionNonce + 1}`,
    presetId,
    dungeonId: state.dungeonId,
    heroIds: party.map((member) => member.hero.id),
    seed: battleSeed,
    report: result.report,
    departAt: now,
    battleAt,
    battleEndAt,
    // Home as soon as the party has walked out of the dungeon: no empty wait
    // after the fight (the walk out takes about five seconds).
    returnAt: battleEndAt + expeditionRules.returnMs,
    ...(Object.keys(carry.taken).length > 0 ? { supplies: carry.taken } : {}),
    ...(isNest(state.dungeonId) ? { nestKey: seasonKey(state.calendar) } : {}),
    ...(abyssFrom != null ? { abyssFrom } : {}),
    ...(raid && raidPlan ? { raid: { week: raid.week, tier: raid.tier ?? 1, start: raid.hp, left: raidPlan.raid.left, max: raidPlan.raid.max } } : {}),
  }
  // Friends left at home notice who went without them (Docs/personality.md).
  const spent = dungeon.special === 'weekday' ? spendTrial(state, now) : dungeon.special === 'event' ? spendEvent(state) : raid ? { ...state, raid } : state
  const benched = benchAtDeparture(spent, expedition.heroIds, away)
  // A fired-up party uses one of its cheered trips (2026-12-11).
  const kind = specialKindOf(state.dungeonId)
  return spendCheer({ ...benched, ...(kind ? { lastSpecial: kind } : {}), notice: null, potions: carry.stock, expeditionNonce: state.expeditionNonce + 1, expeditions: [...state.expeditions, expedition] }, presetId)
}

function returnExpeditions(state: GameState, now: number, returned: AbsenceReport['returned']): GameState {
  let next = state
  for (const expedition of [...state.expeditions].sort((a, b) => a.returnAt - b.returnAt)) {
    if (expedition.returnAt <= now) {
      next = settleExpedition(next, expedition)
      const hoursAtHome = Math.max(0, now - Math.max(expedition.returnAt, state.lastTickAt)) / 3_600_000
      const rate = fatigueRecoveryRate(next)
      const returning = new Set(expedition.heroIds)
      next = {
        ...next,
        roster: next.roster.map((hero) => (returning.has(hero.id) ? recoverHero(hero, hoursAtHome, rate, now) : hero)),
      }
      returned.push({ dungeonId: expedition.dungeonId, victory: expedition.report.victory })
      // A party back from the nest has seen this season's affixes (Docs/depth.md 3d).
      if (isNest(expedition.dungeonId) && expedition.nestKey === seasonKey(next.calendar)) {
        next = { ...next, nestSeen: seasonKey(next.calendar) }
      }
    }
  }
  return next
}

// Applies an expedition's result when the party walks back in.
function settleExpedition(state: GameState, expedition: Expedition): GameState {
  const { dungeonId } = expedition
  // Training grounds: a fatal blow in a low-tier dungeon leaves a hero critical,
  // not dead; nobody dies on an idle-mode trip either, as on auto runs. The
  // endless abyss is for pushing until the party fails, so nobody dies there
  // either (2026-12-01: its ambushers kept killing healers). The weekly raid
  // is meant to be tried again and again, so a fall there leaves a hero
  // critical too (G7, 2026-12-04: raids were most of all deaths).
  const kind = dungeonById(dungeonId).special
  const report =
    dungeonById(dungeonId).tier <= lifeRules.safeTier || expedition.idle || kind === 'endless' || kind === 'raid'
      ? { ...expedition.report, conditions: expedition.report.conditions.map((entry) => (entry.condition === 'dead' ? { ...entry, condition: 'critical' as const } : entry)) }
      : expedition.report
  // An idle-mode trip earns what an auto run does (Docs/idle.md).
  const idleScale = expedition.idle ? villageRules.repeatReward * villageRules.auto.rewardScale * (1 + retireeBonus(state, 'guild')) : undefined
  // An idle trip learns as little as an auto run (2026-12-12).
  const settled = settleParty(state, expedition.idle ? { ...report, xp: Math.round(report.xp * villageRules.auto.xpScale) } : report, expedition.seed, expedition.returnAt, expedition.heroIds, dungeonId, true)
  const repeat = !dungeonById(dungeonId).special && state.cleared.includes(dungeonId)
  // The arch and prosperity add to what comes home (Docs/endgame.md 4d).
  const goldGain = Math.floor((idleScale != null ? report.gold * idleScale : repeat ? report.gold * villageRules.repeatReward : report.gold) * (1 + rewardBonus(state)))
  const home: GameState = bondParty(
    {
      ...state,
      ...settled,
      gold: state.gold + goldGain,
      expeditions: state.expeditions.filter((entry) => entry.id !== expedition.id),
      potions: returnSupplies(state.potions, expedition.supplies, report.potionsUsed),
    },
    expedition.heroIds,
    report.victory,
  )
  const special = settleSpecial(grantVictoryRewards(afterTrip(home, expedition.heroIds, report.victory), report, dungeonId, idleScale, { at: expedition.returnAt, trip: expedition.id }), dungeonId, report.floorsCleared, report.victory, expedition.abyssFrom)
  const raided = expedition.raid ? settleRaid(special, expedition.raid.week, expedition.raid.start, expedition.raid.left, expedition.raid.max, expedition.returnAt, expedition.raid.tier ?? 1, expedition.id) : special
  const rewarded = dungeonById(dungeonId).special === 'event' ? settleEvent(raided, report.victory) : raided
  const cleared = dropFromPresets(report.victory || raided.raidKills > state.raidKills ? recordDungeonClear(rewarded, dungeonId) : rewarded)
  const squadded = settleSquad(cleared, expedition, report.victory)
  // Mastery stars, worked out first so a fresh ★★★ counts toward the conqueror title.
  const party = expedition.heroIds.flatMap((id) => state.roster.filter((hero) => hero.id === id))
  const earnedStars = dungeonById(dungeonId).special || expedition.idle ? null : starsOf(report, dungeonId, party)
  const freshThree = !!earnedStars?.includes(3) && !(state.mastery?.[dungeonId] ?? []).includes(3)
  const titled = recordTripTitles(squadded, report, expedition.heroIds, expedition.returnAt, expedition.abyssFrom, raided.raidKills > state.raidKills, freshThree)
  // A win sent by hand leaves a reward to pick (2026-11-30).
  const offered = report.victory && !expedition.idle ? offerReward(titled, dungeonId, expedition.heroIds, expedition.returnAt) : titled
  // What the party met on the road lands now (Docs/trail.md).
  const { state: trailed, outcome: trail } = settleTrail(offered, expedition, report)
  // Hero quests move with the trip (Docs/quests.md).
  const { state: quested, events: questEvents } = advanceQuests(trailed, expedition.heroIds, dungeonId, report.victory, state, expedition.returnAt)
  // Boss tests lived through stay with the heroes; mastery stars pay once (Docs/combat-depth.md 8-4, 8-5).
  const met = testsMet(report)
  const stars = earnedStars ? awardStars(quested.mastery, dungeonId, earnedStars) : null
  const next: GameState = {
    ...staffWin(quested, dungeonId, report.victory),
    roster: met.length ? quested.roster.map((hero) => (expedition.heroIds.includes(hero.id) ? addTrials(hero, met) : hero)) : quested.roster,
    ...(stars?.fresh.length ? { mastery: stars.mastery, gold: quested.gold + stars.gold, fame: quested.fame + stars.fame } : {}),
  }
  const materials: Partial<Materials> = {}
  for (const key of ['wood', 'stone', 'iron', 'bone', 'herb', 'crystal'] as const) {
    const diff = next.materials[key] - state.materials[key]
    if (diff > 0) {
      materials[key] = diff
    }
  }
  // Essences and abyss shards gained, kept on the record (review b80777c).
  const vaultGained: Partial<Vault> = {}
  for (const key of Object.keys(next.vault) as (keyof Vault)[]) {
    const diff = next.vault[key] - (state.vault?.[key] ?? 0)
    if (diff > 0) {
      vaultGained[key] = diff
    }
  }
  const titlesEarned = next.titleLog.filter(entry => !state.titleLog.includes(entry))
  const growth: HeroGrowth[] = expedition.heroIds.flatMap((id) => {
    const before = state.roster.find((hero) => hero.id === id)
    if (!before) return []
    const after = next.roster.find((hero) => hero.id === id)
    return [{
      id,
      name: before.nickname ?? before.name,
      levelFrom: before.level,
      levelTo: after?.level ?? before.level,
      xpFrom: before.xp,
      xpTo: after?.xp ?? before.xp,
      skillPoints: Math.max(0, (after?.skillPoints ?? 0) - before.skillPoints),
      condition: after?.condition ?? 'dead',
      fatigue: after?.fatigue ?? before.fatigue,
      ...(after ? {} : { lost: true }),
    }]
  })
  const record: DungeonReport = {
    ...report,
    ...(titlesEarned.length ? { titlesEarned } : {}),
    ...(trail ? { trail } : {}),
    ...(questEvents.length ? { quests: questEvents } : {}),
    ...(expedition.raid ? { raid: raidOutcome(special, raided, expedition.raid, expedition.returnAt) } : {}),
    tripId: expedition.id,
    growth,
    ...(stars?.fresh.length ? { stars: stars.fresh } : {}),
    ...(met.length ? { tests: met } : {}),
    // The experience as granted, with the statue's share (review 1eeb27b).
    xp: Math.round(report.xp * (1 + statueXp(state) + guildXp(state, expedition.returnAt))),
    dungeonId,
    presetId: expedition.presetId,
    finishedAt: expedition.returnAt,
    gained: { gold: next.gold - state.gold, fame: next.fame - state.fame, materials, ...(Object.keys(vaultGained).length ? { vault: vaultGained } : {}) },
    ...(expedition.abyssFrom != null ? { abyss: { from: expedition.abyssFrom, best: next.abyss.best } } : {}),
  }
  // A trip sent by hand waits for its return report (2026-12-01).
  const returns = expedition.idle ? next.returns : [...(next.returns ?? []), expedition.id].slice(-RETURNS_KEEP)
  const noted = noteLatest(next, expedition.presetId, dungeonId, report.victory)
  return { ...noted, history: [record, ...next.history].slice(0, expeditionRules.history), returns, research: recordAttempt(next.research, dungeonId, attemptOf(record, expedition.returnAt)), bestiary: studyReport(next.bestiary, record) }
}

const RETURNS_KEEP = 5

// The war room (Docs/combat-depth.md 8-3): a boss's first phase on paper,
// free as many times a season as the guild's level, then for gold.
function mockBattle(state: GameState, dungeonId: string, presetId: string, now: number): GameState {
  const preset = presetById(state, presetId)
  if (state.buildings.guild < 1) return { ...state, notice: 'noGuild' }
  if (!preset || !dungeonExists(dungeonId)) return { ...state, notice: 'missing' }
  const boss = bossOf(dungeonId)
  if (!boss || dungeonById(dungeonId).special || !dungeonUnlocked(state, dungeonId) || monsterStage(state, boss, dungeonId) < masteryRules.mock.minStage) {
    return { ...state, notice: 'mockLocked' }
  }
  const season = seasonKey(state.calendar)
  const used = state.mock?.season === season ? state.mock.used : 0
  const cost = used >= state.buildings.guild ? mockCost(dungeonId) : 0
  if (cost > state.gold) return { ...state, notice: 'resources' }
  const party = preset.slots.flatMap((slot) => {
    const hero = state.roster.find((entry) => entry.id === slot.id)
    return hero && canDeploy(hero) ? [{ hero, row: slot.row }] : []
  })
  const result = mockFight(party, dungeonId, preset.tactics, preset.supplies ?? {}, state.seed + state.day * 31 + used * 977)
  if ('error' in result) return { ...state, notice: result.error as GameNotice }
  return {
    ...state,
    notice: null,
    gold: state.gold - cost,
    mock: { season, used: used + 1, last: { dungeonId, bossId: result.bossId, passed: result.passed, dealt: result.dealt, at: now } },
  }
}

function dungeonExists(id: string): boolean {
  try {
    dungeonById(id)
    return true
  } catch {
    return false
  }
}

function bossOf(dungeonId: string): string | undefined {
  return dungeonById(dungeonId).floors.flatMap((floor) => floor.monsters).find((id) => monsterById(id).boss)
}

function learnSkill(state: GameState, id: string, skillId: string): GameState {
  const hero = state.roster.find((entry) => entry.id === id)
  if (!hero) {
    return { ...state, notice: 'missing' }
  }
  // Picks open by level (Docs/skills.md), whatever points a save carries; a
  // branch is learned step by step (Docs/identity.md 5a).
  const open = skillPicks(hero.level) - (hero.learned.length - 1)
  if (!canLearn(hero, skillId) || hero.skillPoints < 1 || open < 1) {
    return { ...state, notice: 'skill' }
  }
  return {
    ...state,
    notice: null,
    roster: state.roster.map((entry) =>
      entry.id === id ? { ...entry, skillPoints: entry.skillPoints - 1, learned: [...entry.learned, skillId] } : entry,
    ),
  }
}

// One ultimate a hero, from a finished branch (Docs/ultimates.md).

// Letting go of an ultimate costs what forgetting a skill does, at the training ground.
function forgetUltimate(state: GameState, heroId: string): GameState {
  if (state.buildings.training < 1) {
    return { ...state, notice: 'noTraining' }
  }
  const hero = state.roster.find((entry) => entry.id === heroId)
  if (!hero?.ultimate) {
    return { ...state, notice: 'skill' }
  }
  if (state.gold < forgetUltimateCost()) {
    return { ...state, notice: 'resources' }
  }
  return {
    ...state,
    notice: null,
    gold: state.gold - forgetUltimateCost(),
    roster: state.roster.map((entry) => {
      if (entry.id !== heroId) return entry
      const { ultimate: _dropped, ...rest } = entry
      return rest
    }),
  }
}

function startTreat(state: GameState, id: string, now: number): GameState {
  if (state.buildings.temple < 1) {
    return { ...state, notice: 'noTemple' }
  }
  const hero = state.roster.find((entry) => entry.id === id)
  if (!hero || (hero.condition !== 'injured' && hero.condition !== 'critical') || hero.treatAt != null) {
    return { ...state, notice: 'treat' }
  }
  return {
    ...state,
    notice: null,
    roster: state.roster.map((entry) => (entry.id === id ? { ...entry, treatAt: now + Math.round(lifeRules.treatMs * (1 - retireeBonus(state, 'temple')) * (1 - neighbourBonus(state, 'heal'))) } : entry)),
  }
}

// The temple's price to raise the fallen, less beside the alchemist (Docs/layout.md L5).
export function reviveCost(state: GameState): number {
  return Math.round(lifeRules.reviveCost * (1 - neighbourBonus(state, 'heal')))
}

function startRevive(state: GameState, id: string, now: number): GameState {
  if (state.buildings.temple < 1) {
    return { ...state, notice: 'noTemple' }
  }
  const hero = state.roster.find((entry) => entry.id === id)
  if (!hero || hero.condition !== 'dead' || hero.deaths !== 1 || hero.resurrectAt != null) {
    return { ...state, notice: 'missing' }
  }
  const cost = reviveCost(state)
  if (state.gold < cost) {
    return { ...state, notice: 'poor' }
  }
  return {
    ...state,
    notice: null,
    gold: state.gold - cost,
    roster: state.roster.map((entry) => (entry.id === id ? { ...entry, resurrectAt: now + Math.round(lifeRules.reviveMs * (1 - retireeBonus(state, 'temple'))) } : entry)),
  }
}

// Late costs also take bone, herb and crystal (Docs/endgame.md).
export type Cost = { gold: number; wood: number; stone: number; iron: number; bone?: number; herb?: number; crystal?: number } & Partial<Record<VaultKey, number>>

export function affordable(state: GameState, cost: Cost): boolean {
  return (
    state.gold >= cost.gold &&
    state.materials.wood >= cost.wood &&
    state.materials.stone >= cost.stone &&
    state.materials.iron >= cost.iron &&
    state.materials.bone >= (cost.bone ?? 0) &&
    state.materials.herb >= (cost.herb ?? 0) &&
    state.materials.crystal >= (cost.crystal ?? 0) &&
    // Essences and abyss shards from the vault (Docs/endgame.md 4b).
    (Object.keys(state.vault) as VaultKey[]).every((key) => state.vault[key] >= (cost[key] ?? 0))
  )
}

export function pay(state: GameState, cost: Cost): GameState {
  return {
    ...state,
    notice: null,
    gold: state.gold - cost.gold,
    materials: {
      wood: state.materials.wood - cost.wood,
      stone: state.materials.stone - cost.stone,
      iron: state.materials.iron - cost.iron,
      bone: state.materials.bone - (cost.bone ?? 0),
      herb: state.materials.herb - (cost.herb ?? 0),
      crystal: state.materials.crystal - (cost.crystal ?? 0),
    },
    vault: Object.fromEntries((Object.keys(state.vault) as VaultKey[]).map((key) => [key, state.vault[key] - (cost[key] ?? 0)])) as Vault,
  }
}

// Smith orders queued before raid spoils were added to their cost never paid
// them: hand back what was paid and take the orders off (review 1650b75).
function dropUnpaidOrders(state: GameState, version: unknown): GameState {
  if (typeof version !== 'number' || version >= 25 || !state.automation) {
    return state
  }
  const spoils = ['scale', 'crown', 'core', 'valor'] as const
  let next = state
  const queue = next.automation.queues.smith
  for (let index = queue.length - 1; index >= 0; index -= 1) {
    const recipe = recipeById(splitOrder(queue[index]!).recipeId) as (Cost & { gold: number }) | undefined
    if (recipe && spoils.some((key) => (recipe[key] ?? 0) > 0)) {
      next = dequeue(next, 'smith', index)
      next = { ...next, vault: { ...next.vault, scale: next.vault.scale - (recipe.scale ?? 0), crown: next.vault.crown - (recipe.crown ?? 0), core: next.vault.core - (recipe.core ?? 0), valor: next.vault.valor - (recipe.valor ?? 0) } }
    }
  }
  return { ...next, notice: null }
}

// Schedules the first invasion when the town reaches level 9, and fights
// any that arrive by `until`. Defence never kills: the fallen come home
// critical, as on auto runs (Docs/endgame.md 4c).
function invade(state: GameState, until: number): GameState {
  const rules = endgameRules.invasion
  if (!state.invasion) {
    return townLevelOf(state).level >= rules.unlockTown ? { ...state, invasion: { nextAt: until + rules.everyMs, defenders: [], count: 0, wins: 0 } } : state
  }
  let next = state
  for (let fought = 0; next.invasion && next.invasion.nextAt <= until && fought < 3; fought += 1) {
    const at = next.invasion.nextAt
    next = resolveInvasion(next, (current, report, heroIds) => {
      const safe = { ...report, conditions: report.conditions.map((entry) => (entry.condition === 'dead' ? { ...entry, condition: 'critical' as const } : entry)) }
      return { ...current, ...settleParty(current, safe, current.seed + at, at, heroIds, 'invasion') }
    })
  }
  if ((next.invasion?.wins ?? 0) > (state.invasion?.wins ?? 0)) next = recordDungeonClear(next, 'invasion')
  // A long absence does not stack up raids: the next one is a full wait away.
  if (next.invasion && next.invasion.nextAt <= until) {
    next = { ...next, invasion: { ...next.invasion, nextAt: until + rules.everyMs } }
  }
  return next
}

// The promotion ritual for town levels 8-10: enough fame, a deed in the
// abyss, and an offering from the vault (Docs/endgame.md 4b).
function promote(state: GameState): GameState {
  const target = (state.promoted ?? PROMOTION_FREE) + 1
  const rule = endgameRules.promotions.find((entry) => entry.level === target)
  const level = villageRules.levels.find((entry) => entry.level === target)
  if (!rule || !level) {
    return { ...state, notice: 'promoteMax' }
  }
  if (state.fame < level.fame) {
    return { ...state, notice: 'promoteFame' }
  }
  // Level 9 needs a raid boss brought down, level 10 an invasion held (Docs/endgame.md 4c).
  const deeds = rule as { raidKills?: number; invasionWins?: number }
  if (state.abyss.best < rule.abyssBest || (state.raidKills ?? 0) < (deeds.raidKills ?? 0) || (state.invasion?.wins ?? 0) < (deeds.invasionWins ?? 0)) {
    return { ...state, notice: 'promoteDeed' }
  }
  const offering = rule.offering as Partial<Record<VaultKey, number>>
  // Materials too, so the late game has a use for what many parties bring home (2026-11-30).
  const materials = promotionMaterials(target)
  if ((Object.keys(state.vault) as VaultKey[]).some((key) => state.vault[key] < (offering[key] ?? 0))
    || (Object.keys(materials) as MaterialName[]).some((key) => state.materials[key] < (materials[key] ?? 0))) {
    return { ...state, notice: 'promoteOffering' }
  }
  const vault = Object.fromEntries((Object.keys(state.vault) as VaultKey[]).map((key) => [key, state.vault[key] - (offering[key] ?? 0)])) as Vault
  const left = { ...state.materials }
  for (const key of Object.keys(materials) as MaterialName[]) left[key] -= materials[key] ?? 0
  return { ...state, notice: null, vault, materials: left, promoted: target }
}

// The materials a town promotion asks for (Docs/endgame.md).
export function promotionMaterials(level: number): Partial<Record<MaterialName, number>> {
  const rule = endgameRules.promotions.find((entry) => entry.level === level) as { materials?: Partial<Record<MaterialName, number>> } | undefined
  return rule?.materials ?? {}
}

export function startCraft(state: GameState, order: string, now: number): GameState {
  const { recipeId, type: gearType, heroId } = splitOrder(order)
  if (state.buildings.smith < 1) {
    return { ...state, notice: 'noSmith' }
  }
  if (state.smith) {
    return { ...state, notice: 'smithBusy' }
  }
  const recipe = recipeById(recipeId)
  if (!recipe || recipe.smithLevel >= 99) {
    return { ...state, notice: 'recipe' }
  }
  if (state.buildings.smith < recipe.smithLevel) {
    return { ...state, notice: 'locked' }
  }
  if (!affordable(state, recipe)) {
    return { ...state, notice: 'resources' }
  }
  return {
    ...pay(state, recipe),
    smith: { kind: 'craft', recipeId, ...(gearType ? { gearType } : {}), ...(heroId ? { forHeroId: heroId } : {}), gear: null, finishAt: now + recipe.ms },
  }
}

// Worn when the work began and taken off since: it may not be sold or melted
// before the smith is done with it.
export function beingEnhanced(state: Pick<GameState, 'smith'>, gearId: string): boolean {
  return state.smith?.kind === 'enhance' && state.smith.gear?.id === gearId
}

// Melts a stored piece down for iron and wood or stone (Docs/smith.md).
function salvage(state: GameState, gearId: string): GameState {
  const item = state.stash.find((gear) => gear.id === gearId)
  if (!item || item.slot === 'trinket') {
    return { ...state, notice: 'missing' }
  }
  if (item.unique || item.heirloom) {
    return { ...state, notice: 'keepGear' }
  }
  if (beingEnhanced(state, gearId)) {
    return { ...state, notice: 'smithBusy' }
  }
  const back = salvageYield(item)
  return {
    ...state,
    notice: null,
    stash: state.stash.filter((gear) => gear.id !== gearId),
    materials: { ...state.materials, iron: state.materials.iron + back.iron, wood: state.materials.wood + back.wood, stone: state.materials.stone + back.stone },
  }
}

// Heroic and legendary gear goes past +3 up to +10 (Docs/endgame.md 4d).
export function enhanceLimit(gear: Gear): number {
  return (smithRules.lateEnhance.grades as string[]).includes(gear.grade) ? smithRules.lateEnhance.max : smithRules.enhanceMax
}

// The chance the next level takes. Past the table the last chance holds
// (review c89e043). Past +3 the late table takes over, lower with each step
// (Docs/endgame.md 4d).
export function enhanceChance(state: GameState, gear: Gear): number {
  const table = smithRules.successByLevel
  const late = gear.enhance >= smithRules.enhanceMax ? smithRules.lateEnhance.chance[gear.enhance - smithRules.enhanceMax] ?? 0 : null
  return Math.min(1, (late ?? table[Math.min(state.buildings.smith, table.length - 1)] ?? 0) + retireeBonus(state, 'smith'))
}

export function enhanceCostFor(gear: Gear): Cost & { ms: number } {
  if (gear.enhance < smithRules.enhanceMax) {
    return smithRules.enhanceCost
  }
  const late = smithRules.lateEnhance
  const step = gear.enhance - smithRules.enhanceMax + 1
  const essence = gear.slot === 'armor' ? 'frost' : 'flame'
  return { gold: late.gold * step, wood: 0, stone: 0, iron: late.iron * step, bone: late.bonePerStep * step, crystal: late.crystalPerStep * step, [essence]: late.essencePerStep * step, abyss: late.abyssPerStep * step, ms: late.ms }
}

// Valour (and a raid unique's spoils) buys a unique (Docs/identity.md 5c).
function exchange(state: GameState, uniqueId: string): GameState {
  const def = uniqueById(uniqueId)
  if (!def) {
    return { ...state, notice: 'missing' }
  }
  if (!canExchange(def, state.cleared)) {
    return { ...state, notice: 'locked' }
  }
  const cost = exchangeCost(def)
  const vault = { ...state.vault }
  for (const [key, amount] of Object.entries(cost)) {
    if ((vault[key as VaultKey] ?? 0) < amount) {
      return { ...state, notice: 'resources' }
    }
    vault[key as VaultKey] -= amount
  }
  const craftNonce = state.craftNonce + 1
  const piece = uniqueGear(def, `${state.seed}-x${craftNonce}`)
  return { ...state, notice: null, vault, craftNonce, stash: [...state.stash, piece] }
}

// Valour rerolls one option of a stored piece (Docs/identity.md 5b).
function reroll(state: GameState, gearId: string, index: number): GameState {
  const gear = state.stash.find((item) => item.id === gearId)
  if (!gear || !Number.isInteger(index) || index < 0 || index >= (gear.options?.length ?? 0)) {
    return { ...state, notice: 'missing' }
  }
  if ((state.vault?.valor ?? 0) < smithRules.optionValor) {
    return { ...state, notice: 'resources' }
  }
  const craftNonce = state.craftNonce + 1
  const rolled = rerollOption(gear, index, state.seed + craftNonce * 100003 + 17)
  if (!rolled) {
    return { ...state, notice: 'missing' }
  }
  return {
    ...state,
    notice: null,
    craftNonce,
    vault: { ...state.vault, valor: state.vault.valor - smithRules.optionValor },
    stash: state.stash.map((item) => (item.id === gearId ? rolled : item)),
  }
}

// Worn gear is enhanced where it is, even while its hero is away: a trip under
// way was settled when it left, so the new level counts from the next one.
function startEnhance(state: GameState, gearId: string, now: number, heroId?: string): GameState {
  if (state.buildings.smith < 1) {
    return { ...state, notice: 'noSmith' }
  }
  if (state.smith) {
    return { ...state, notice: 'smithBusy' }
  }
  const gear = (heroId ? state.roster.find((hero) => hero.id === heroId)?.gear : state.stash)?.find((item) => item.id === gearId)
  // Trinkets have fixed effects (Docs/depth.md 3b): the smith cannot enhance them.
  if (!gear || gear.slot === 'trinket' || gear.enhance >= enhanceLimit(gear)) {
    return { ...state, notice: 'recipe' }
  }
  const cost = enhanceCostFor(gear)
  if (!affordable(state, cost)) {
    return { ...state, notice: 'resources' }
  }
  return {
    ...pay(state, cost),
    stash: heroId ? state.stash : state.stash.filter((item) => item.id !== gearId),
    smith: { kind: 'enhance', recipeId: gear.recipeId, gear, ...(heroId ? { wornBy: heroId } : {}), finishAt: now + enhanceCostFor(gear).ms },
  }
}

// One level up for the piece a hero wore when the work began: on them, or
// wherever it went since (storage, the retreat, another hero).
function raiseWorn(state: GameState, heroId: string, gearId: string): GameState {
  let done = false
  const raise = (gear: Gear[]) => done || !gear.some((item) => item.id === gearId) ? gear : gear.map((item) => {
    if (done || item.id !== gearId) return item
    done = true
    return { ...item, enhance: Math.min(enhanceLimit(item), item.enhance + 1) }
  })
  const dress = (hero: Hero) => {
    const gear = raise(hero.gear)
    return gear === hero.gear ? hero : { ...hero, gear }
  }
  // The wearer first: plain starting gear can share an id between heroes.
  const own = state.roster.map((hero) => (hero.id === heroId ? dress(hero) : hero))
  const retirees = state.retirees.map((entry) => (entry.hero.id === heroId ? { ...entry, hero: dress(entry.hero) } : entry))
  const stash = raise(state.stash)
  return { ...state, roster: own.map(dress), retirees: retirees.map((entry) => ({ ...entry, hero: dress(entry.hero) })), stash }
}

function finishSmith(state: GameState, now: number, crafted: string[]): GameState {
  if (!state.smith || state.smith.finishAt > now) {
    return state
  }
  const job = state.smith
  const craftNonce = state.craftNonce + 1
  const rng = createRng(state.seed + craftNonce * 100003)
  if (job.kind === 'craft') {
    const recipe = recipeById(job.recipeId)
    if (!recipe) {
      return { ...state, smith: null, craftNonce }
    }
    const gear = forgeGear(recipe, `${state.seed}-g${craftNonce}`, rng.int(2 ** 31), job.gearType)
    crafted.push(recipe.id)
    const made = { ...state, smith: null, craftNonce, stash: [...state.stash, gear] }
    return job.forHeroId ? fitMade(made, job.forHeroId, gear) : made
  }
  if (!job.gear) {
    return { ...state, smith: null, craftNonce }
  }
  const success = rng.next() < enhanceChance(state, job.gear)
  if (job.wornBy) {
    const raised = success ? raiseWorn(state, job.wornBy, job.gear.id) : state
    // A piece that is gone (lost in battle, given away) ends without a word.
    return { ...raised, smith: null, craftNonce, notice: success ? state.notice : 'enhanceFail' }
  }
  const gear = success ? { ...job.gear, enhance: job.gear.enhance + 1 } : job.gear
  return {
    ...state,
    smith: null,
    craftNonce,
    stash: [...state.stash, gear],
    notice: success ? state.notice : 'enhanceFail',
  }
}

// A trinket made for a hero goes on at once when they have a free slot, do
// not wear the same one and are home; otherwise it waits in the magic
// workshop's storage (2026-12-11).
function finishMagic(state: GameState, at: number, crafted: string[]): GameState {
  const heroId = state.magic?.finishAt != null && state.magic.finishAt <= at ? state.magic.forHeroId : undefined
  const before = state.craftNonce
  const next = finishEnchant(state, at, crafted)
  if (!heroId || next.craftNonce === before) return next
  const made = next.stash[next.stash.length - 1]
  const hero = next.roster.find((entry) => entry.id === heroId)
  if (!made || !hero || hero.condition === 'dead') return next
  const worn = hero.gear.filter((item) => item.slot === 'trinket')
  if (worn.length >= magicRules.trinketSlots || worn.some((item) => item.recipeId === made.recipeId)) return next
  const fitted = equipGear(next, heroId, made.id)
  return fitted.notice ? next : fitted
}

// A piece made for a hero goes onto them when it beats what they wear and
// they are home; otherwise it waits in storage (Docs/smith.md).
function fitMade(state: GameState, heroId: string, gear: Gear): GameState {
  const hero = state.roster.find((entry) => entry.id === heroId)
  if (!hero || hero.condition === 'dead') return state
  const worn = hero.gear.find((item) => item.slot === gear.slot)
  const power = (item: Gear) => gearMods(item).attack + gearMods(item).defense
  if (worn && power(worn) >= power(gear)) return state
  const fitted = equipGear(state, heroId, gear.id)
  return fitted.notice ? state : fitted
}

// Gear is locked only while its hero is on an expedition: the trip was
// simulated with it (review 1f690a1). Training, a bath and scouting do not read
// the gear, so it may change meanwhile (2026-12-13).
export function gearLocked(state: Pick<GameState, 'expeditions'>, heroId: string): boolean {
  return state.expeditions.some((trip) => trip.heroIds.includes(heroId))
}

function equipGear(state: GameState, heroId: string, gearId: string): GameState {
  let item = state.stash.find((gear) => gear.id === gearId)
  const hero = state.roster.find((entry) => entry.id === heroId)
  if (!item || !hero) {
    return { ...state, notice: 'missing' }
  }
  if (gearLocked(state, heroId)) {
    return { ...state, notice: 'busyHero' }
  }
  // Each class wields its own weapon types (Docs/identity.md 5b).
  if (!canWield(hero.classId, item)) {
    return { ...state, notice: 'wrongClass' }
  }
  const stash = state.stash.filter((gear) => gear.id !== gearId)
  // An heir first wearing what a departed forebear left is comforted (Docs/tavern.md).
  const comfort = comfortHeir(state, heroId, item)
  item = comfort.item
  // Weapons and armour swap one for one; trinkets fill two slots, and the
  // oldest comes off when both are taken (Docs/depth.md 3b).
  const same = hero.gear.filter((gear) => gear.slot === item.slot)
  const room = item.slot === 'trinket' ? magicRules.trinketSlots : 1
  const off = same.length >= room ? same.slice(0, same.length - room + 1) : []
  stash.push(...off)
  return {
    ...state,
    notice: null,
    stash,
    roster: state.roster.map((entry) =>
      entry.id === heroId ? comfort.hero({ ...entry, gear: [...entry.gear.filter((gear) => !off.includes(gear)), item!] }) : entry,
    ),
  }
}

function unequipGear(state: GameState, heroId: string, slot: GearSlot, gearId?: string): GameState {
  const hero = state.roster.find((entry) => entry.id === heroId)
  const item = hero?.gear.find((gear) => gear.slot === slot && (gearId === undefined || gear.id === gearId))
  if (!hero || !item) {
    return { ...state, notice: 'missing' }
  }
  if (gearLocked(state, heroId)) {
    return { ...state, notice: 'busyHero' }
  }
  return {
    ...state,
    notice: null,
    stash: [...state.stash, item],
    roster: state.roster.map((entry) =>
      entry.id === heroId ? { ...entry, gear: entry.gear.filter((gear) => gear !== item) } : entry,
    ),
  }
}

function readMaterials(value: unknown, base: Materials): Materials {
  const record = value != null && typeof value === 'object' ? (value as Partial<Materials>) : {}
  return {
    wood: numberOr(record.wood, base.wood),
    stone: numberOr(record.stone, base.stone),
    iron: numberOr(record.iron, base.iron),
    bone: numberOr(record.bone, 0),
    herb: numberOr(record.herb, 0),
    crystal: numberOr(record.crystal, 0),
  }
}

function isAuto(value: unknown): value is AutoPlan {
  if (value == null || typeof value !== 'object') {
    return false
  }
  const plan = value as AutoPlan
  return typeof plan.enabled === 'boolean' && (plan.policy === 'material' || plan.policy === 'safe' || plan.policy === 'fixed')
}

function isSmith(value: unknown): value is SmithJob {
  if (value == null || typeof value !== 'object') {
    return false
  }
  const job = value as SmithJob
  return (job.kind === 'craft' || job.kind === 'enhance') && typeof job.finishAt === 'number' && typeof job.recipeId === 'string'
}

function fromLegacy(record: Record<string, unknown>, now: number): GameState {
  const base = freshState(numberOr(record.seed, 1), now)
  if (!validHeroes(record.visitors) || !validHeroes(record.roster)) {
    return base
  }
  // Visitors of a version 1 save were already looked over (review 8e1fa30).
  const visitors = Array.isArray(record.visitors) ? (record.visitors as Hero[]).map((hero) => ({ ...hero, interviewed: hero.interviewed || 1 })) : record.visitors
  return normalize({ ...base, ...record, ...readIncidentState({}, now), visitors, version: SAVE_VERSION, calendar: base.calendar, lastTickAt: now, absence: null, notice: null }, now)
}

function withRecovery(hero: Hero, now: number): Hero {
  const next = normalizeHero(hero)
  if ((next.condition === 'injured' || next.condition === 'critical') && next.recoverAt == null) {
    return { ...next, recoverAt: now + lifeRules.injury.recoverMs }
  }
  return next
}

// A lodge still marked unbuilt with no work on it (an edited save) is cleared away.
function dropUnbuiltLodges(layout: Layout, construction: unknown): Layout {
  const building = construction && typeof construction === 'object' ? (construction as { lodge?: unknown }).lodge : undefined
  const lodges = layout.lodges.filter((lodge) => lodge.built || lodge.id === building)
  return lodges.length === layout.lodges.length ? layout : { ...layout, lodges }
}

function normalize(record: Record<string, unknown>, now: number): GameState {
  const base = freshState(numberOr(record.seed, 1), now)
  const calendar = isCalendar(record.calendar) ? record.calendar : base.calendar
  const state: GameState = {
    ...base,
    ...record,
    version: SAVE_VERSION,
    ...readIncidentState(record, now),
    calendar,
    lastTickAt: numberOr(record.lastTickAt, now),
    cleared: Array.isArray(record.cleared) ? [...new Set(record.cleared.filter((id) => codexDungeons.includes(id)))] : [],
    clears: readClears(record),
    titleLog: readTitleLog(record.titleLog),
    discoveredTitles: Array.isArray(record.discoveredTitles) ? [...new Set(record.discoveredTitles.filter(validTitle))] : [],
    codex: readCodex(record.codex),
    posts: retireeCoach(record),
    mayor: readMayor(record.mayor),
    staff: readStaff(record.staff),
    tried: Array.isArray(record.tried) ? [...new Set(record.tried.filter((id): id is string => typeof id === 'string'))] : [],
    unlocks: readUnlocks(record.unlocks),
    // Saves before 41 had no grid: their town stands where it always stood.
    layout: dropUnbuiltLodges(readLayout(record.layout), record.construction),
    returns: Array.isArray(record.returns) ? record.returns.filter((id): id is string => typeof id === 'string').slice(-RETURNS_KEEP) : [],
    casualties: Array.isArray(record.casualties) ? (record.casualties as Casualty[]).filter((entry) => entry && typeof entry.heroId === 'string' && typeof entry.name === 'string' && ['dead', 'lost', 'critical'].includes(entry.kind)).slice(-CASUALTY_KEEP) : [],
    achievements: readAchievements(record.achievements),
    visitors: validHeroes(record.visitors)
      ? openStays(record.visitors.map((hero) => withRecovery(knownBefore18(record, hero), now)), now, visitorStay(innLevel(record, base)))
      : base.visitors,
    roster: validHeroes(record.roster) ? record.roster.map((hero) => withRecovery(hero, now)) : [],
    graveyard: Array.isArray(record.graveyard) ? (record.graveyard as Grave[]).filter(Boolean).map(grave => ({ ...grave, deeds: undefined, titles: undefined, titleDates: undefined, ...readTitles(grave), ...readLifeStory(grave) })) : [],
    departed: readDeparted(record.departed),
    passings: readPassings(record.passings),
    // Gear on the anvil is read like stored gear (review 3ad100c).
    smith: isSmith(record.smith) ? { ...record.smith, gear: record.smith.gear ? normalizeGear(record.smith.gear, 'warrior') : null } : null,
    stash: Array.isArray(record.stash) ? (record.stash as Partial<Gear>[]).map((item) => normalizeGear(item, 'warrior')) : [],
    craftNonce: numberOr(record.craftNonce, 0),
    presets: readPresets(record, base.presets),
    presetId: typeof record.presetId === 'string' ? record.presetId : base.presetId,
    expeditions: Array.isArray(record.expeditions) ? (record.expeditions as Expedition[]) : [],
    expeditionNonce: numberOr(record.expeditionNonce, 0),
    ...(readSpecialKind(record.lastSpecial) ? { lastSpecial: readSpecialKind(record.lastSpecial) } : {}),
    history: Array.isArray(record.history) ? (record.history as DungeonReport[]) : record.report != null ? [record.report as DungeonReport] : [],
    absence: isAbsence(record.absence)
      ? {
          ...record.absence,
          crafted: record.absence.crafted ?? [],
          autoRuns: record.absence.autoRuns ?? 0,
          autoGold: record.absence.autoGold ?? 0,
          adClaimed: record.absence.adClaimed ?? false,
          aged: readAged(record.absence.aged),
          returned: Array.isArray(record.absence.returned) ? record.absence.returned : [],
          births: Array.isArray(record.absence.births) ? record.absence.births : [],
          proposals: numberOr(record.absence.proposals, 0),
          deaths: Array.isArray(record.absence.deaths) ? record.absence.deaths : [],
        }
      : null,
    ads: readAds(record.ads, now),
    guideStep: shiftGuide(record),
    // Buildings that now start built (the temple) are raised on older saves too.
    buildings: raiseToStart(record.buildings, base.buildings),
    retirees: Array.isArray(record.retirees) ? (record.retirees as Retiree[]).map((retiree) => ({ ...retiree, hero: normalizeHero(retiree.hero) })) : [],
    materials: addMaterials(readMaterials(record.materials, base.materials), skippedGuildReward(record)),
    bonds: readBonds(record.bonds),
    proposals: readProposals(record.proposals),
    familyNonce: numberOr(record.familyNonce, 0),
    familyAway: numberOr(record.familyAway, 0),
    aging: {
      ms: Math.min(familyRules.ageEveryMs, Math.max(0, numberOr((record.aging as Partial<GameState['aging']> | undefined)?.ms, 0))),
      turns: Math.max(0, Math.floor(numberOr((record.aging as Partial<GameState['aging']> | undefined)?.turns, 0))),
      ...(numberOr((record.aging as Partial<GameState['aging']> | undefined)?.away, 0) > 0 ? { away: (record.aging as GameState['aging']).away } : {}),
    },
    comingOfAge: Array.isArray(record.comingOfAge) ? (record.comingOfAge as unknown[]).filter((id): id is string => typeof id === 'string') : [],
    fountain: readFountain(record.fountain, numberOr(record.lastTickAt, now)),
    alchemy: readAlchemyJob(record.alchemy),
    potions: readSupplies(record.potions),
    magic: readMagicJob(record.magic),
    nestSeen: typeof record.nestSeen === 'string' ? record.nestSeen : null,
    scout: readScout(record.scout),
    drills: readDrills(record.drills),
    houses: readHouses(record.houses),
    estateWork: readEstateWork(record.estateWork),
    guild: readBoard(record.guild),
    festival: readFestival(record.festival),
    automation: readAutomation(record.automation),
    interviews: readInterviews(record.interviews),
    soaks: readSoaks(record.soaks),
    baths: readBaths(record.baths),
    market: readMarket(record.market, numberOr(record.lastTickAt, now)),
    tavern: readTavern(record.tavern),
    shrine: readShrine(record.shrine),
    vault: readVault(record.vault),
    trials: record.trials && typeof (record.trials as Trials).date === 'string' && typeof (record.trials as Trials).used === 'number' ? { date: (record.trials as Trials).date, used: (record.trials as Trials).used, ...(typeof (record.trials as Trials).bank === 'number' && (record.trials as Trials).bank! > 0 ? { bank: Math.min(endgameRules.weekday.maxCarry, (record.trials as Trials).bank!) } : {}) } : null,
    abyss: readAbyss(record.abyss),
    raid: readRaid(record.raid),
    raidKills: numberOr(record.raidKills, 0),
    loot: readLoot(record.loot),
    rewardChoices: readRewardChoices(record.rewardChoices),
    // Saves from before the story count their cleared dungeons as told (Docs/lore.md).
    lore: readLore(record.lore) ?? loreFromCleared(Array.isArray(record.cleared) ? record.cleared.filter((id): id is string => typeof id === 'string') : []),
    squad: readSquad(record.squad),
    // A save from before daily visitors gets a fresh batch at once (Docs/growth.md).
    innDay: typeof record.innDay === 'string' ? record.innDay : undefined,
    rewardNonce: numberOr(record.rewardNonce, 0),
    invasion: readInvasion(record.invasion),
    event: readEvent(record.event),
    monuments: readMonuments(record.monuments),
    prosperity: Math.max(0, Math.min(endgameRules.prosperity.maxRank, Math.floor(numberOr(record.prosperity, 0)))),
    promoted: typeof record.promoted === 'number' && Number.isFinite(record.promoted) ? Math.max(PROMOTION_FREE, Math.min(10, Math.floor(record.promoted))) : PROMOTION_FREE,
    auto: isAuto(record.auto) ? readAutoChoice(record.auto) : base.auto,
    notice: null,
  }
  // A save from before the chapters starts at the first one it has not met (Docs/chapters.md).
  return {
    ...state,
    chapter: readChapter(record.chapter, state),
    research: readResearch(record.research),
    bestiary: readBestiary(record.bestiary, readCodex(record.codex).monsters, Array.isArray(record.cleared) ? record.cleared.filter((id): id is string => typeof id === 'string') : []),
    intel: readIntel(record.intel),
    // Older saves hold a star for each dungeon already cleared.
    mastery: readMastery(record.mastery) ?? readMastery(Object.fromEntries((Array.isArray(record.cleared) ? record.cleared : []).filter((id): id is string => typeof id === 'string' && dungeonExists(id) && !dungeonById(id).special).map((id) => [id, [1]]))),
    mock: readMock(record.mock),
    chapterLog: Array.isArray(record.chapterLog) ? (record.chapterLog as ChapterLog[]).filter((entry) => entry && typeof entry.id === 'string' && typeof entry.choice === 'string' && typeof entry.at === 'number' && Array.isArray(entry.changes)) : [],
  }
}

// Saves from before the fountain step was added to the guide: a player past
// the first step moves one further so they keep their place (Docs/fountain.md 4).
function shiftGuide(record: Record<string, unknown>): number {
  // These count in the guide as it was before save 40; migrate() maps that
  // onto the shorter guide afterwards (Docs/unlock.md U5).
  let step = numberOr(record.guideStep, 0)
  const wishAt = GUIDE_BEFORE_40.indexOf('wish')
  const version = typeof record.version === 'number' ? record.version : SAVE_VERSION
  if (version < 10 && wishAt >= 0 && step >= wishAt) {
    step = Math.min(GUIDE_BEFORE_40.length, step + 1)
  }
  // Version 15 put the guild before auto runs. A player who already took the
  // auto reward and stood on the guild step moves past both; the guild's
  // reward is paid on loading (review 1208be3).
  const guildAt = GUIDE_BEFORE_40.indexOf('guild')
  if (version < 15 && guildAt >= 0 && step === guildAt + 1) {
    step = guildAt + 2
  }
  return step
}

function addMaterials(materials: Materials, more: Partial<Materials>): Materials {
  const next = { ...materials }
  for (const key of Object.keys(more) as MaterialName[]) {
    next[key] = (next[key] ?? 0) + (more[key] ?? 0)
  }
  return next
}

// The guild step's reward for a player moved past it by shiftGuide.
function skippedGuildReward(record: Record<string, unknown>): Partial<Materials> {
  const guildAt = GUIDE_BEFORE_40.indexOf('guild')
  const version = typeof record.version === 'number' ? record.version : SAVE_VERSION
  if (version >= 15 || guildAt < 0 || numberOr(record.guideStep, 0) !== guildAt + 1) {
    return {}
  }
  // The old guild step paid 5 iron (guide.json before save 40).
  return { iron: 5 }
}

function isCalendar(value: unknown): value is Calendar {
  if (value == null || typeof value !== 'object') {
    return false
  }
  const calendar = value as Calendar
  return timeRules.seasons.includes(calendar.season) && typeof calendar.year === 'number'
}

function raiseToStart(value: unknown, fallback: Record<BuildingId, number>): Record<BuildingId, number> {
  const saved = value != null && typeof value === 'object' ? (value as Partial<Record<BuildingId, number>>) : {}
  const levels = { ...fallback }
  for (const building of villageRules.buildings) {
    const id = building.id as BuildingId
    levels[id] = Math.max(building.startLevel, numberOr(saved[id], fallback[id]))
  }
  return levels
}

// Version 5 and older saves had one party and one set of tactics; they become the first preset.
function readPresets(record: Record<string, unknown>, fallback: PartyPreset[]): PartyPreset[] {
  if (Array.isArray(record.presets) && record.presets.length > 0) {
    const saved = record.presets as PartyPreset[]
    return fallback.map((preset) => saved.find((entry) => entry.id === preset.id) ?? preset)
  }
  const first = fallback[0]
  if (!first) {
    return fallback
  }
  const slots = Array.isArray(record.party) ? (record.party as PartySlot[]) : []
  const tactics = isTactics(record.tactics) ? record.tactics : first.tactics
  return [{ ...first, slots, tactics }, ...fallback.slice(1)]
}

function isTactics(value: unknown): value is Tactics {
  if (value == null || typeof value !== 'object') {
    return false
  }
  const tactics = value as Tactics
  return typeof tactics.healBelow === 'number' && typeof tactics.retreatBelow === 'number' && typeof tactics.target === 'string'
}

function readAged(value: unknown): { name: string; age: number }[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value.flatMap((entry) => {
    if (entry == null || typeof entry !== 'object') {
      return []
    }
    const name = (entry as { name?: unknown }).name
    const age = (entry as { age?: unknown }).age
    return typeof name === 'string' && typeof age === 'number' ? [{ name, age }] : []
  })
}

function isAbsence(value: unknown): value is AbsenceReport {
  return value != null && typeof value === 'object' && typeof (value as AbsenceReport).elapsedMs === 'number'
}

function validHeroes(value: unknown): value is Hero[] {
  return Array.isArray(value) && value.every((hero) => Array.isArray((hero as Hero).traitIds) && typeof (hero as Hero).potential === 'number')
}

// Saves from before win counts keep what they opened: each dungeon already
// cleared counts as enough wins.
function readClears(record: Record<string, unknown>): Record<string, number> | undefined {
  if (record.clears && typeof record.clears === 'object') {
    const entries = Object.entries(record.clears as Record<string, unknown>).filter(([id, wins]) => dungeonExists(id) && typeof wins === 'number' && Number.isFinite(wins) && wins > 0)
    return Object.fromEntries(entries.map(([id, wins]) => [id, Math.floor(wins as number)]))
  }
  const cleared = Array.isArray(record.cleared) ? record.cleared.filter((id): id is string => typeof id === 'string' && dungeonExists(id) && !dungeonById(id).special) : []
  return cleared.length ? Object.fromEntries(cleared.map((id) => [id, progression.tierGate.wins])) : undefined
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

// Festivals (Docs/morale.md): once a season, a lift for everyone and a
// seasonal gift.
export function festivalCost(state: GameState): number {
  return moraleRules.festival.goldBase + moraleRules.festival.goldPerTownLevel * townLevelOf(state).level
}

function holdFestival(state: GameState): GameState {
  const season = seasonKey(state.calendar)
  if (state.festival?.season === season) {
    return { ...state, notice: 'festivalDone' }
  }
  const cost = festivalCost(state)
  if (state.gold < cost) {
    return { ...state, notice: 'poor' }
  }
  const kind = state.calendar.season
  const rules = moraleRules.festival
  const before = new Map(state.roster.map((hero) => [hero.id, hero.morale ?? moraleRules.base]))
  // A tavern hosting the festival makes it bigger (Docs/tavern.md).
  const scale = festivalScale(state)
  // A charming town makes it bigger still (Docs/layout.md L5).
  let roster = state.roster.map((hero) => feel(hero, 'joy', rules.morale * scale * (1 + festivalCharm(state))))
  let materials = state.materials
  if (kind === 'summer') {
    roster = roster.map((hero) => (isChild(hero) || hero.condition === 'dead' ? hero : gainXp(hero, Math.round(xpToNext(hero.level) * rules.xpShare), { gear: false })))
  }
  if (kind === 'autumn') {
    materials = { ...materials, wood: materials.wood + rules.harvest.wood, stone: materials.stone + rules.harvest.stone, iron: materials.iron + rules.harvest.iron }
  }
  if (kind === 'winter') {
    // The memorial comforts whoever was below their usual spirits before the
    // festival, felt like any joy (review 49c92da).
    roster = roster.map((hero) => ((before.get(hero.id) ?? moraleRules.base) < moraleRules.base ? feel(hero, 'joy', rules.memorial) : hero))
  }
  return { ...state, notice: null, gold: state.gold - cost, fame: state.fame + rules.fame, roster, materials, festival: { season, kind } }
}

function readFestival(value: unknown): Festival | null {
  if (value == null || typeof value !== 'object') {
    return null
  }
  const festival = value as Festival
  return typeof festival.season === 'string' && timeRules.seasons.includes(festival.kind) ? { season: festival.season, kind: festival.kind } : null
}

// ---------- automation (Docs/automation.md) ----------

function queueRoom(state: GameState, building: QueueBuilding): number {
  return state.buildings[building] * automationRules.queuePerLevel
}

// A busy workshop takes the order into its queue, paid now. The start
// function on an idle copy checks and charges exactly as a direct order would.
function enqueue(state: GameState, building: QueueBuilding, id: string): GameState {
  if (!state.automation) {
    state = { ...state, automation: freshAutomation() }
  }
  const queue = state.automation.queues[building]
  if (queue.length >= queueRoom(state, building)) {
    return { ...state, notice: 'queueFull' }
  }
  const probe =
    building === 'smith'
      ? startCraft({ ...state, smith: null }, id, 0)
      : building === 'alchemy'
        ? startBrew({ ...state, alchemy: null }, id as PotionId, 0)
        : startEnchant({ ...state, magic: null }, id, 0)
  if (probe.notice) {
    return { ...state, notice: probe.notice }
  }
  return {
    ...state,
    notice: null,
    gold: probe.gold,
    materials: probe.materials,
    // Essences and shards too, as a direct order would (review c89e043).
    vault: probe.vault,
    automation: { ...state.automation, queues: { ...state.automation.queues, [building]: [...queue, id] } },
  }
}

function dequeue(state: GameState, building: QueueBuilding, index: number): GameState {
  const queue = state.automation.queues[building]
  const id = queue[index]
  if (id == null) {
    return { ...state, notice: 'missing' }
  }
  const refund = orderCost(building, id)
  return {
    ...state,
    notice: null,
    gold: state.gold + refund.gold,
    materials: {
      ...state.materials,
      wood: state.materials.wood + refund.wood,
      stone: state.materials.stone + refund.stone,
      iron: state.materials.iron + refund.iron,
      herb: state.materials.herb + refund.herb,
      bone: state.materials.bone + refund.bone,
      crystal: state.materials.crystal + refund.crystal,
    },
    vault: Object.fromEntries((Object.keys(state.vault) as VaultKey[]).map((key) => [key, state.vault[key] + (refund.vault[key] ?? 0)])) as Vault,
    automation: { ...state.automation, queues: { ...state.automation.queues, [building]: queue.filter((_, at) => at !== index) } },
  }
}

function orderCost(building: QueueBuilding, id: string) {
  const none = { gold: 0, wood: 0, stone: 0, iron: 0, herb: 0, bone: 0, crystal: 0, vault: {} as Partial<Vault> }
  if (building === 'smith') {
    // Everything a recipe costs, the late bone, crystal and vault costs too (review c89e043).
    const recipe = recipeById(splitOrder(id).recipeId) as (Cost & { gold: number }) | undefined
    if (!recipe) {
      return none
    }
    const vault: Partial<Vault> = {}
    for (const key of Object.keys(freshVault()) as VaultKey[]) {
      if (recipe[key]) {
        vault[key] = recipe[key]
      }
    }
    return { ...none, gold: recipe.gold, wood: recipe.wood, stone: recipe.stone, iron: recipe.iron, bone: recipe.bone ?? 0, crystal: recipe.crystal ?? 0, vault }
  }
  if (building === 'alchemy') {
    const potion = potionById(id)
    return potion ? { ...none, gold: potion.gold, herb: potion.herb, bone: potion.bone } : none
  }
  const trinket = trinketById(splitTrinketOrder(id).trinketId)
  return trinket ? { ...none, gold: trinket.gold, crystal: trinket.crystal } : none
}

// Starts the next paid order, or for the alchemy workshop a potion that has
// fallen below its standing stock, at the moment the workshop is free.
function startNext(state: GameState, building: QueueBuilding, at: number): GameState {
  const queue = state.automation.queues[building]
  const [id, ...rest] = queue
  if (id != null) {
    const queues = { ...state.automation.queues, [building]: rest }
    const automation = { ...state.automation, queues }
    if (building === 'smith') {
      const { recipeId, type: gearType, heroId } = splitOrder(id)
      return { ...state, automation, smith: { kind: 'craft', recipeId, ...(gearType ? { gearType } : {}), ...(heroId ? { forHeroId: heroId } : {}), gear: null, finishAt: at + (recipeById(recipeId)?.ms ?? 0) } }
    }
    if (building === 'alchemy') {
      return { ...state, automation, alchemy: { potionId: id as PotionId, finishAt: at + brewTime(state, id as PotionId) } }
    }
    const { trinketId, heroId } = splitTrinketOrder(id)
    return { ...state, automation, magic: { trinketId, finishAt: at + enchantTime(state, trinketId), ...(heroId ? { forHeroId: heroId } : {}) } }
  }
  if (building === 'alchemy') {
    // The listed potions come first; any potion the list leaves out still
    // brews after them, so a new potion never silently ignores its stock (2026-12-12).
    const order = automationRules.potionOrder as PotionId[]
    for (const potionId of [...order, ...POTION_IDS.filter((id) => !order.includes(id))]) {
      const want = state.automation.potions[potionId] ?? 0
      if (want > 0 && potionsOwned(state, potionId) < want) {
        const started = startBrew(state, potionId, at)
        if (!started.notice) {
          return started
        }
      }
    }
  }
  return state
}

// Potions in the stock plus those parties carry on their trips: a party
// taking potions along does not start a brew, only drinking them does (2026-12-11).
export function potionsOwned(state: GameState, potionId: PotionId): number {
  return (state.potions[potionId] ?? 0) + state.expeditions.reduce((sum, expedition) => sum + (expedition.supplies?.[potionId] ?? 0), 0)
}

function jobOf(state: GameState, building: QueueBuilding): { finishAt: number } | null {
  return building === 'smith' ? state.smith : building === 'alchemy' ? state.alchemy : state.magic
}

function runWorkshop(state: GameState, building: QueueBuilding, from: number, until: number, crafted: string[]): GameState {
  if (state.buildings[building] < 1) {
    return state
  }
  // A state that skipped loading (a hot reload in development) may lack automation.
  if (!state.automation) {
    state = { ...state, automation: freshAutomation() }
  }
  let next = jobOf(state, building) ? state : startNext(state, building, from)
  for (let guard = 0; guard < 500; guard += 1) {
    const job = jobOf(next, building)
    if (!job || job.finishAt > until) {
      break
    }
    const at = job.finishAt
    next = building === 'smith' ? finishSmith(next, at, crafted) : building === 'alchemy' ? finishBrew(next, at, crafted) : finishMagic(next, at, crafted)
    next = startNext(next, building, at)
  }
  return next
}

// The temple treats the wounded at home without being asked (treatment is free).
function autoCare(state: GameState, at: number, only?: Set<string>): GameState {
  if (!state.automation?.care || state.buildings.temple < 1) {
    return state
  }
  const away = busyHeroIds(state)
  let next = state
  for (const hero of state.roster) {
    if (only && !only.has(hero.id)) {
      continue
    }
    if ((hero.condition === 'injured' || hero.condition === 'critical') && hero.treatAt == null && !away.has(hero.id)) {
      const treated = startTreat(next, hero.id, at)
      if (!treated.notice) {
        next = { ...treated, notice: state.notice }
      }
    }
  }
  return next
}

function readAutomation(value: unknown): Automation {
  const base = freshAutomation()
  if (value == null || typeof value !== 'object') {
    return base
  }
  const record = value as Partial<Automation>
  const list = (entries: unknown) => (Array.isArray(entries) ? entries.filter((entry): entry is string => typeof entry === 'string') : [])
  return {
    care: typeof record.care === 'boolean' ? record.care : base.care,
    drill: typeof record.drill === 'boolean' ? record.drill : base.drill,
    potions: readSupplies(record.potions),
    queues: {
      smith: list(record.queues?.smith),
      alchemy: list(record.queues?.alchemy).filter((id): id is PotionId => POTION_IDS.includes(id as PotionId)),
      magic: list(record.queues?.magic).filter(validTrinketOrder),
    },
  }
}

const MAYOR_TOOLS: MayorTools = {
  hire: (state, id, at) => apply(state, { type: 'hire', id, now: at }),
  busy: (state) => busyHeroIds(state),
  reserved: (state) => drillReserved(state),
  needed: (state) => neededClasses(state, []),
}

// Heroes auto training leaves alone: the selected party (for sending by
// hand) and every party the auto runs would actually use (review a6be730).
function drillReserved(state: GameState): Set<string> {
  const reserved = new Set((presetById(state, state.presetId)?.slots ?? []).map((slot) => slot.id))
  const parties = guildLevel(state.buildings.guild).autoParties
  if (!state.auto.enabled || parties < 1) {
    return reserved
  }
  if (state.auto.policy === 'fixed') {
    for (const slot of state.auto.party) {
      reserved.add(slot.id)
    }
  }
  let taken = 0
  const used = new Set<string>()
  for (const presetId of autoPresetOrder(state)) {
    if (taken >= parties) {
      break
    }
    const ids = (presetById(state, presetId)?.slots ?? []).map((slot) => slot.id)
    if (ids.length === 0 || ids.some((id) => used.has(id))) {
      continue
    }
    for (const id of ids) {
      used.add(id)
      reserved.add(id)
    }
    taken += 1
  }
  return reserved
}

// Saves before version 20 have no market yet (Docs/market.md).
function readRaid(value: unknown): Raid | null {
  const record = value as Partial<Raid> | null
  if (!record || typeof record.week !== 'string' || typeof record.bossId !== 'string') {
    return null
  }
  const num = (entry: unknown) => (typeof entry === 'number' && Number.isFinite(entry) ? Math.max(0, entry) : null)
  const tier = typeof record.tier === 'number' ? Math.max(1, Math.min(endgameRules.raid.tiers.length, Math.floor(record.tier))) : 1
  // A boss won before tiers existed opens tier 2 instead of closing the week (review 1eeb27b).
  if (typeof record.tier !== 'number' && record.killed === true) {
    return { week: record.week, bossId: record.bossId, hp: null, max: null, killed: false, tier: 2 }
  }
  return { week: record.week, bossId: record.bossId, hp: num(record.hp), max: num(record.max), killed: record.killed === true, tier }
}

function readEvent(value: unknown): EventState | null {
  const record = value as Partial<EventState> | null
  if (!record || typeof record.season !== 'string') {
    return null
  }
  const bought: Record<string, number> = {}
  for (const [key, amount] of Object.entries(record.bought ?? {})) {
    if (typeof amount === 'number' && Number.isFinite(amount)) {
      bought[key] = Math.max(0, Math.floor(amount))
    }
  }
  return { season: record.season, used: Math.max(0, Math.floor(numberOr(record.used, 0))), bought }
}

function readMonuments(value: unknown): Partial<Record<MonumentId, number>> {
  const out: Partial<Record<MonumentId, number>> = {}
  if (value && typeof value === 'object') {
    for (const def of endgameRules.monuments.list) {
      const stage = (value as Record<string, unknown>)[def.id]
      if (typeof stage === 'number' && Number.isFinite(stage)) {
        out[def.id as MonumentId] = Math.max(0, Math.min(def.stages.length, Math.floor(stage)))
      }
    }
  }
  return out
}

function readInvasion(value: unknown): Invasion | null {
  const record = value as Partial<Invasion> | null
  if (!record || typeof record.nextAt !== 'number') {
    return null
  }
  return {
    nextAt: record.nextAt,
    defenders: Array.isArray(record.defenders) ? record.defenders.filter((id): id is string => typeof id === 'string').slice(0, endgameRules.invasion.maxDefenders) : [],
    count: numberOr(record.count, 0),
    wins: numberOr(record.wins, 0),
    ...(record.last && typeof record.last.at === 'number' ? { last: record.last } : {}),
    // The south gate's parties were dropped on load before (2026-12-18).
    ...(Array.isArray(record.defendersB) ? { defendersB: record.defendersB.filter((id): id is string => typeof id === 'string').slice(0, endgameRules.invasion.maxDefenders) } : {}),
    ...(record.news === true ? { news: true } : {}),
  }
}

function heardInvasion(invasion: Invasion | null): Invasion | null {
  if (!invasion?.news) return invasion
  const { news: _news, ...rest } = invasion
  return rest
}

function readVault(value: unknown): Vault {
  const vault = freshVault()
  if (value != null && typeof value === 'object') {
    for (const key of Object.keys(vault) as (keyof Vault)[]) {
      const amount = (value as Record<string, unknown>)[key]
      vault[key] = typeof amount === 'number' && Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0
    }
  }
  return vault
}

function readAbyss(value: unknown): Abyss {
  const record = (value ?? {}) as Partial<Abyss>
  const best = typeof record.best === 'number' && Number.isFinite(record.best) ? Math.max(0, Math.floor(record.best)) : 0
  // Checkpoints sit on whole runs of floors (review b80777c).
  const step = endgameRules.abyss.floorsPerRun
  const raw = typeof record.checkpoint === 'number' && Number.isFinite(record.checkpoint) ? Math.min(best, Math.floor(record.checkpoint)) : 0
  return { best, checkpoint: Math.max(0, Math.floor(raw / step) * step) }
}

function readShrine(value: unknown): Shrine | null {
  if (value == null || typeof value !== 'object') {
    return null
  }
  const shrine = value as Partial<Shrine>
  return {
    // Only heirlooms, each once (review 4c3aec1); fitShrine moves any extra to the stash.
    gear: Array.isArray(shrine.gear)
      ? shrine.gear.map((item) => normalizeGear(item, 'warrior')).filter((item, index, all) => item.heirloom != null && all.findIndex((other) => other.id === item.id) === index)
      : [],
    honoured: Array.isArray(shrine.honoured) ? shrine.honoured.filter((id): id is string => typeof id === 'string') : [],
  }
}

function readTavern(value: unknown): TavernState | null {
  if (value == null || typeof value !== 'object') {
    return null
  }
  const record = value as TavernState
  if (typeof record.season !== 'string' || typeof record.used !== 'number') {
    return null
  }
  const last = record.last && Array.isArray(record.last.heroIds) && typeof record.last.at === 'number' ? { heroIds: record.last.heroIds.filter((id): id is string => typeof id === 'string'), at: record.last.at } : undefined
  const cheers: Record<string, Cheer> = {}
  for (const [id, cheer] of Object.entries(record.cheers && typeof record.cheers === 'object' ? record.cheers : {})) {
    if (cheer && typeof cheer.trips === 'number' && cheer.trips > 0 && typeof cheer.power === 'number') cheers[id] = { trips: Math.floor(cheer.trips), power: cheer.power }
  }
  return { season: record.season, used: record.used, ...(last ? { last } : {}), ...(Object.keys(cheers).length ? { cheers } : {}) }
}

function readMarket(value: unknown, now: number): Market {
  if (value == null || typeof value !== 'object') {
    return freshMarket(now)
  }
  const record = value as Partial<Market>
  const fresh = freshMarket(now)
  const pressure: Market['pressure'] = {}
  for (const [key, amount] of Object.entries(record.pressure ?? {})) {
    if (typeof amount === 'number' && Number.isFinite(amount)) {
      pressure[key as MaterialName] = amount
    }
  }
  const merchant = record.merchant
  const okMerchant =
    merchant != null && typeof merchant.arriveAt === 'number' && typeof merchant.leaveAt === 'number' && Array.isArray(merchant.offers)
      ? {
          arriveAt: merchant.arriveAt,
          leaveAt: merchant.leaveAt,
          // Gear on sale is read like stored gear (review 3ad100c).
          offers: (merchant.offers as MerchantOffer[]).map((offer) => (offer.kind === 'gear' ? { ...offer, gear: normalizeGear(offer.gear, 'warrior') } : offer)),
        }
      : null
  return {
    pressure,
    pressureAt: numberOr(record.pressureAt, now),
    merchant: okMerchant,
    nextMerchantAt: numberOr(record.nextMerchantAt, fresh.nextMerchantAt),
    merchantNonce: numberOr(record.merchantNonce, 0),
    ...readOrders(record.orders),
  }
}

function readOrders(value: unknown): Pick<Market, 'orders'> {
  if (value == null || typeof value !== 'object') return {}
  const record = value as { week?: unknown; bought?: unknown }
  if (typeof record.week !== 'string' || record.bought == null || typeof record.bought !== 'object') return {}
  const bought: Partial<Record<OrderItem, number>> = {}
  for (const item of ORDER_ITEMS) {
    const count = (record.bought as Record<string, unknown>)[item]
    if (typeof count === 'number' && Number.isFinite(count) && count > 0) bought[item] = Math.floor(count)
  }
  return { orders: { week: record.week, bought } }
}

function readInterviews(value: unknown): Interviews | null {
  if (value == null || typeof value !== 'object') {
    return null
  }
  const record = value as Interviews
  return typeof record.season === 'string' && typeof record.used === 'number' ? { season: record.season, used: record.used } : null
}

// Visitors already looked over before interviews existed stay known (Docs/scouting.md).
function knownBefore18(record: Record<string, unknown>, hero: Hero): Hero {
  const version = typeof record.version === 'number' ? record.version : SAVE_VERSION
  return version < 18 && !hero.interviewed ? { ...hero, interviewed: 1 } : hero
}


function readLoot(value: unknown): LootEntry[] {
  if (!Array.isArray(value)) {
    return []
  }
  return value
    .filter((entry): entry is LootEntry => entry != null && typeof entry === 'object' && typeof entry.gearId === 'string' && typeof entry.source === 'string' && typeof entry.at === 'number')
    .slice(-lootRules.recent)
    .map((entry) => ({
      gearId: entry.gearId,
      source: entry.source,
      at: entry.at,
      ...(entry.gear && typeof entry.gear === 'object' ? { gear: normalizeGear(entry.gear, 'warrior') } : {}),
      ...(typeof entry.trip === 'string' ? { trip: entry.trip } : {}),
    }))
}

// Chosen auto parties and their dungeons from a save: strings only (2026-11-30).
function readAutoChoice(plan: AutoPlan): AutoPlan {
  const presets = Array.isArray(plan.presets) ? [...new Set(plan.presets.filter((id): id is string => typeof id === 'string'))] : undefined
  const targets =
    plan.targets && typeof plan.targets === 'object'
      ? Object.fromEntries(Object.entries(plan.targets).filter(([key, value]) => typeof key === 'string' && typeof value === 'string'))
      : undefined
  const latest =
    plan.latest && typeof plan.latest === 'object'
      ? Object.fromEntries(Object.entries(plan.latest).filter(([key, value]) => typeof key === 'string' && typeof value === 'string'))
      : undefined
  const { presets: _p, targets: _t, latest: _l, ...rest } = plan
  return { ...rest, ...(presets?.length ? { presets } : {}), ...(targets && Object.keys(targets).length ? { targets } : {}), ...(latest && Object.keys(latest).length ? { latest } : {}) }
}

// One starting visitor always has an inborn gift, so a new village meets
// what makes heroes different from the first minute (2026-11-30). The blood
// gift is left out: it would change potentials already rolled.
function giftOne(seed: number, visitors: Hero[]): Hero[] {
  if (visitors.length === 0 || visitors.some((hero) => hero.gift)) {
    return visitors
  }
  const gifts = giftRules.gifts.map((entry) => entry.id as GiftId).filter((id) => id !== 'heroBlood')
  const rng = createRng(seed + 7_777)
  const index = rng.int(visitors.length)
  const gift = rng.pick(gifts)
  return visitors.map((hero, at) => (at === index && gift ? { ...hero, gift } : hero))
}

// Heroes from before growth (Docs/growth.md) get the awakening their levels
// would have given, once, so long-raised heroes benefit at once.
// Save 35 and older: stats past 100 are capped and spread (2026-12-01).
// Now on every load: stats follow from age, training and potentials, so a
// change to the age table reaches every hero at once rather than at their next
// level, where it would look like a loss (2026-12-14).
function refreshStats(state: GameState): GameState {
  const recap = (hero: Hero): Hero => ({ ...hero, stats: deriveStats(hero.age, hero.training, hero.potentials, hero) })
  return { ...state, roster: state.roster.map(recap), visitors: state.visitors.map(recap), retirees: (state.retirees ?? []).map((retiree) => ({ ...retiree, hero: recap(retiree.hero) })) }
}

function awakenOldHeroes(state: GameState, version: unknown): GameState {
  if (typeof version !== 'number' || version >= 35) {
    return state
  }
  // Save 34: levels stop at the potential's limit, and awakening, which used
  // to stop lower, runs up to it (2026-12-01).
  if (version === 34) {
    return { ...state, roster: state.roster.map(capLevel), retirees: (state.retirees ?? []).map((retiree) => ({ ...retiree, hero: capLevel(retiree.hero) })) }
  }
  // Save 33 awakened past the level limit; trim it back (balance check 2026-11-30).
  if (version === 33) {
    return { ...state, roster: state.roster.map((hero) => { const trimmed = trimAwakening(hero); return trimmed === hero ? hero : createHero({ ...trimmed }) }) }
  }
  return { ...state, roster: state.roster.map((hero) => (hero.awakened ? hero : createHero({ ...awakenLevels(hero, 1, hero.level) }))) }
}

function capLevel(hero: Hero): Hero {
  const cap = levelLimit(hero.potential)
  const old = oldLevelLimit(hero.potential)
  const reached = Math.min(hero.level, cap)
  const grown = reached > old && hero.awakened != null ? awakenLevels(hero, old, reached) : hero
  if (grown === hero && hero.level <= cap) return hero
  return createHero({ ...grown, level: reached, ...(hero.level > cap ? { xp: 0 } : {}) })
}

// Now and then a visitor comes looking for one of the village's heroes: a
// sibling, an old friend, a mentor, a rival (Docs/growth.md). Their story
// is their own, told on the card; how they get on is still found out later.
function linkStory(state: GameState, seed: number, visitors: Hero[]): Hero[] {
  const rules = growthRules.story
  const rng = createRng(seed + 307)
  const grown = state.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead')
  if (visitors.length === 0 || grown.length < rules.minRoster || rng.next() >= rules.chance) {
    return visitors
  }
  const index = rng.int(visitors.length)
  const visitor = visitors[index]!
  const hero = rng.pick(grown)!
  const gap = visitor.age - hero.age
  const kinds: NonNullable<Hero['story']>['kind'][] = ['friend', 'rival']
  if (Math.abs(gap) <= rules.siblingAgeGap) kinds.push('sibling')
  if (gap >= rules.mentorAgeGap) kinds.push('mentor')
  const kind = rng.pick(kinds)!
  return visitors.map((entry, at) => (at === index ? { ...entry, story: { heroId: hero.id, kind } } : entry))
}

// A hired visitor with a story meets the one they came for.
function reunite(state: GameState, newId: string, now: number): GameState {
  const newcomer = state.roster.find((hero) => hero.id === newId)
  const story = newcomer?.story
  const other = story ? state.roster.find((hero) => hero.id === story.heroId) : undefined
  if (!newcomer || !story || !other) {
    return state
  }
  const rules = growthRules.story
  const bonds = addAffinity(state.bonds ?? [], newcomer.id, other.id, rules.affinity[story.kind])
  const roster = state.roster.map((hero) => {
    if (hero.id === newcomer.id) return chronicle(feel(hero, 'joy', rules.joy), 'reunion', now, { name: other.name, kind: story.kind })
    if (hero.id === other.id) return chronicle(feel(hero, 'joy', rules.joy), 'reunion', now, { name: newcomer.name, kind: story.kind, side: 'host' })
    return hero
  })
  return { ...state, bonds, roster }
}

// Departs one preset to a set dungeon, tagging the trip (Docs/squad.md).
// Idle mode sends a party the auto rules would send now, as a trip to watch (Docs/idle.md).
function idleDepart(state: GameState, presetId: string, now: number): GameState {
  const status = autoStatus(state).statuses.find((entry) => entry.presetId === presetId)
  if (!status || status.state !== 'ready' || !status.dungeonId) {
    return { ...state, notice: 'missing' }
  }
  if (state.expeditions.length >= expeditionSlots(state.buildings.guild)) {
    return { ...state, notice: 'slotsFull' }
  }
  return departTo(state, presetId, status.dungeonId, now, { idle: true })
}

function departTo(state: GameState, presetId: string, dungeonId: string, now: number, tag: Pick<Expedition, 'joint' | 'challenge' | 'idle'>): GameState {
  const sent = startExpedition({ ...state, dungeonId }, presetId, true, now)
  if (sent.notice) {
    return { ...state, notice: sent.notice }
  }
  const trip = sent.expeditions[sent.expeditions.length - 1]!
  return { ...sent, ...(tag.joint || tag.challenge ? { lastSpecial: 'squad' as const } : {}), dungeonId: state.dungeonId, expeditions: sent.expeditions.map((entry) => (entry === trip ? { ...entry, ...tag } : entry)) }
}

function jointDepart(state: GameState, presetIds: [string, string], now: number): GameState {
  const squad = state.squad
  const joint = squad?.joint
  if (!squad || !joint || joint.done || joint.trips?.length) {
    return { ...state, notice: 'missing' }
  }
  const [a, b] = presetIds.map((id) => presetById(state, id))
  if (!a || !b || a.id === b.id) {
    return { ...state, notice: 'missing' }
  }
  if (a.slots.some((slot) => b.slots.some((other) => other.id === slot.id))) {
    return { ...state, notice: 'busyHero' }
  }
  if (state.expeditions.length + 2 > expeditionSlots(state.buildings.guild)) {
    return { ...state, notice: 'slotsFull' }
  }
  const first = departTo(state, a.id, joint.dungeons[0], now, { joint: squad.week })
  if (first.notice) return { ...state, notice: first.notice }
  const second = departTo(first, b.id, joint.dungeons[1], now, { joint: squad.week })
  if (second.notice) return { ...state, notice: second.notice }
  const trips = second.expeditions.slice(-2).map((trip) => trip.id)
  return { ...second, notice: null, squad: { ...squad, joint: { ...joint, trips, wins: 0 } } }
}

function challengeDepart(state: GameState, challengeId: string, presetId: string, now: number): GameState {
  const challenge = state.squad?.challenges.find((entry) => entry.id === challengeId)
  const preset = presetById(state, presetId)
  if (!challenge || challenge.done || !preset) {
    return { ...state, notice: 'missing' }
  }
  const party = preset.slots.flatMap((slot) => state.roster.find((hero) => hero.id === slot.id && canDeploy(hero)) ?? [])
  if (!meetsRule(challenge, party)) {
    return { ...state, notice: 'challengeRule' }
  }
  return departTo(state, presetId, challenge.dungeonId, now, { challenge: challenge.id })
}
