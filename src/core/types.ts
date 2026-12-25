import type { Genes } from './genes'

export const STAT_KEYS = ['str', 'agi', 'vit', 'int', 'wil', 'wis'] as const

export type StatKey = (typeof STAT_KEYS)[number]
export type Stats = Record<StatKey, number>
export type ClassId = 'warrior' | 'rogue' | 'archer' | 'mage' | 'cleric' | 'bard' | 'dancer' | 'paladin' | 'alchemist'
  // Bloodline classes (Docs/bloodline.md 8): born of a bloodline only, never at the inn.
  | 'guardian' | 'dragoon' | 'spellblade' | 'tracker' | 'nightshade' | 'apostle' | 'druid' | 'bladesinger'
export type Gender = 'male' | 'female'
export type Role = 'tank' | 'dps' | 'healer' | 'support'
export type Reach = 'melee' | 'ranged'
export type Row = 'front' | 'back'
export type SkillKind = 'attack' | 'taunt' | 'heal' | 'buff' | 'debuff'
export type TraitId = 'tough' | 'coward' | 'nocturnal' | 'treasure' | 'ironWill' | 'frail'
// Docs/personality.md
export type PersonalityId = 'social' | 'loner' | 'ambitious' | 'gentle' | 'hotheaded' | 'timid'
export type Condition = 'healthy' | 'fatigued' | 'injured' | 'critical' | 'dead'
export type TargetPriority = 'lowestHp' | 'backRow' | 'boss'
export type DefeatReason = 'ordeal' | 'noTank' | 'noHealer' | 'retreated' | 'wiped' | 'outmatched' | 'tooWeak' | 'poisoned' | 'paralyzed' | 'silenced' | 'trapped' | 'ambushed' | 'blasted'
export type PotionId = 'heal' | 'antidote' | 'tonic' | 'clarity' | 'might' | 'ward' | 'firebomb' | 'holy' | 'corrosive' | 'acid'
// Trinkets from the magic workshop (Docs/depth.md 3b).
// Seasonal dungeon modifiers in the dragon's nest (Docs/depth.md 3d).
export type AffixId = 'venom' | 'traps' | 'ambush' | 'charged' | 'silence' | 'paralyze' | 'swift' | 'noRest'
export type TrinketId = 'alert' | 'trapSense' | 'poisonWard' | 'steady' | 'calm' | 'thornGuard' | 'markWard' | 'curseWard'
// Potions by kind: the village stock, what a party carries, or what it used.
export type Supplies = Partial<Record<PotionId, number>>
export type CombatError = 'emptyParty' | 'partyTooLarge' | 'underage' | 'badFormation' | 'dead'

export type AgeBand = {
  id: string
  min: number
  max: number
  canDeploy: boolean
  physical: number
  mental: number
}

// What a learned skill adds on top of the role's innate actions (Docs/skills.md).
export type SkillEffect = {
  attack?: number
  guard?: number
  speed?: number
  heal?: number
  threat?: number
  bleed?: number
  weaken?: number
  regen?: number
  partyGuard?: number
  partyAttack?: number
  volleyEvery?: number
  cleanse?: boolean
  // Docs/identity.md 5a.
  hp?: number
  crit?: number
  critDamage?: number
  pierce?: number
  lifesteal?: number
  execute?: number
  bossDamage?: number
  counter?: number
  dodge?: number
  stun?: number
  slow?: number
  burn?: number
  shield?: number
  firstStrike?: number
  lastStand?: number
  revive?: number
  partySpeed?: number
  partyCrit?: number
  enemyMiss?: number
  holy?: number
  partyHoly?: number
  aoePower?: number
  weakenPower?: number
  burnPower?: number
  partyFirstStrike?: number
  fatigueCut?: number
  selfFatigueCut?: number
  healTaken?: number
  dotGuard?: number
  twinStrike?: number
  lucky?: number
  trapGuard?: number
  // Gear options (Docs/identity.md 5b).
  blastGuard?: number
  xpGain?: number
  steadfast?: boolean
  alert?: boolean
  farsight?: boolean
  undying?: boolean
  vanguard?: boolean
  guardian?: boolean
  // Answers to boss tests (Docs/combat-depth.md 1).
  wound?: number
  curseGuard?: number
  charmGuard?: number
  intercept?: boolean
  exorcist?: boolean
  // New classes (Docs/combat-depth.md 7): a paladin mends the weakest ally
  // every few actions, an alchemist throws a free bomb every few and makes
  // the party's potions stronger.
  mendEvery?: number
  brewEvery?: number
  potionPower?: number
  // Class-unique effects that replace skills several classes shared
  // (Docs/skills.md "직업 고유 효과", 2026-12-08).
  cleave?: number
  rage?: number
  poisonFeast?: number
  pinpoint?: number
  spellEcho?: number
  shatter?: number
  calmMind?: number
  atonement?: number
  expose?: number
  requiem?: number
  flowStep?: number
  duet?: number
  dazzle?: number
  hpStrike?: number
  rescue?: number
  remedy?: number
  headStart?: number
  corrode?: number
  skyReach?: number
  highGround?: number
  emberSkin?: number
  runeStrike?: number
  arcSplash?: number
  wardSteal?: number
  hunterMark?: number
  rhythm?: number
  stagger?: number
  lastFoe?: number
  bramble?: number
  overgrowth?: number
  deepRoots?: number
  radiant?: number
  spiritEvery?: number
}

// A condition on a skill: when it holds as the party sets out, `bonus` adds on (Docs/identity.md 5a).
export type SkillWhen = {
  personality?: PersonalityId
  moraleAbove?: number
  moraleBelow?: number
  withClass?: ClassId
  bonded?: boolean
  bonus: SkillEffect
}

export type SkillDef = {
  id: string
  kind: SkillKind
  power: number
  // Branch index and the step in it (1-3); the innate skill has neither.
  branch?: number
  tier?: number
  effect?: SkillEffect
  when?: SkillWhen
}

// A branch's once-a-fight move (Docs/ultimates.md, 2026-12-08). 'act' says
// what it does; the rest are its numbers and extras.
export type UltimateAct = 'strike' | 'sweep' | 'heal' | 'shield' | 'rally' | 'hex'
export type UltimateDef = {
  id: string
  classId: ClassId
  branch: number
  act: UltimateAct
  // strike/sweep: damage as a multiple of a normal blow.
  power?: number
  // heal/shield: share of each ally's health healed or held off.
  share?: number
  // heal: fallen allies stand up with this share of their health.
  raise?: number
  // heal/shield: clears poison, burning and curses.
  cleanse?: boolean
  // strike/sweep/hex: what the targets suffer.
  stun?: boolean
  slow?: boolean
  weaken?: boolean
  burn?: number
  dot?: number
  // strike: an ordinary foe left under this share of health falls.
  execute?: number
  // rally (and shield's guard): the party's lift for the rest of the floor.
  attack?: number
  crit?: number
  speed?: number
  guard?: number
  // The user draws the enemies' eyes.
  taunt?: boolean
}

export type BranchDef = {
  id: string
  // Added when all three skills of the branch are learned.
  mastery: SkillEffect
}

// Bloodlines a house carries (Docs/bloodline.md 6.2).
export type BloodlineId = 'steel' | 'radiance' | 'arcane' | 'hawk' | 'shadow' | 'melody' | 'grove' | 'dragon'

export type GiftStage = 1 | 2 | 3
export type GiftId = 'undying' | 'vanguard' | 'twinStrike' | 'farsight' | 'ironBody' | 'healingHands' | 'dragonBlood' | 'marksman' | 'lucky' | 'tactician' | 'lateBloomer' | 'heroBlood' | 'guardian' | 'songbird'
export type MonsterKind = 'beast' | 'undead' | 'human' | 'construct' | 'dragon' | 'spirit'
export type MonsterTrait = 'armor' | 'evasive' | 'nodot' | 'fireproof' | 'healer' | 'thorns' | 'purge'

export type ClassDef = {
  id: ClassId
  role: Role
  femaleOnly: boolean
  reach: Reach
  aoe: boolean
  hpBase: number
  hpPerVit: number
  attackStat: StatKey
  attackScale: number
  defenseScale: number
  healScale: number
  // Can break a boss's charged blast (Docs/depth.md 3c).
  interrupt?: boolean
  // Strikes with holy power, as a cleric does.
  holy?: boolean
  // Potions the party may carry on top of the per-trip limit.
  carry?: number
  // Comes to the inn only once the village has reached this (Docs/combat-depth.md 7).
  unlock?: { chapter?: number; alchemy?: number }
  // A bloodline class: its line, the parents' classes (one from each list; an
  // empty list takes anyone) and the class it counts as otherwise.
  bloodline?: { line: BloodlineId; parents: ClassId[][]; base: ClassId }
  // Fights with spells as a mage does (answers shells).
  spell?: boolean
  skills: SkillDef[]
  branches: BranchDef[]
  potentialBias: Stats
}

export type TraitDef = {
  id: TraitId
}

export type MonsterDef = {
  id: string
  tier: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20
  boss: boolean
  row: Row
  reach: Reach
  hp: number
  attack: number
  defense: number
  speed: number
  dot: number
  kind?: MonsterKind
  traits?: MonsterTrait[]
  resist?: number
  weakHoly?: boolean
  weakSilver?: boolean
  // Late undead: minions rise once and a boss shrugs off this share of every
  // blow, until hallowed (Docs/combat-depth.md).
  graveWard?: number
  weakFlame?: boolean
  // Status chances on a hit (Docs/depth.md 3a). Poison is `dot`.
  paralyze?: number
  slow?: number
  silence?: number
  // Every n-th action hits the whole party.
  aoeEvery?: number
  // Poison this monster can stack up to (default combatRules.dotCap).
  poisonCap?: number
  // Starts a floor ready to strike the back row, unless someone is on watch (3b).
  ambush?: boolean
  // Boss patterns (Docs/depth.md 3c): every n-th action charges, the next blasts.
  blastEvery?: number
  blastPower?: number
  phases?: BossPhase[]
  // Boss tests (Docs/combat-depth.md 1).
  regen?: number
  shell?: number
  markEvery?: number
  markPower?: number
  curseEvery?: number
  shockEvery?: number
  charmEvery?: number
  // Harder versions of a test for late bosses (Docs/combat-depth.md 4).
  curseCut?: number
  charmActions?: number
  enrage?: { at: number; power: number }
}

export type BossPhase = {
  // Starts when the boss's health falls to this share.
  at: number
  summon?: string[]
  blastEvery?: number
  // Multiplies the boss's attack (1.25 = a quarter harder).
  attackUp?: number
  // Swaps the boss's tests for these (Docs/combat-depth.md 4): any test not
  // named here stops.
  tests?: PhaseTests
}

export type PhaseTests = Partial<Pick<MonsterDef, 'regen' | 'shell' | 'markEvery' | 'markPower' | 'curseEvery' | 'charmEvery'>>

export type DungeonFloor = {
  monsters: string[]
  // Chance of a trap before the fight (Docs/depth.md 3b).
  trapChance?: number
  // This floor's own monster scale, for the abyss that grows floor by floor (Docs/endgame.md 4a).
  scale?: number
  // The tests this floor's boss puts, in place of its own (Docs/combat-depth.md 5).
  bossTests?: BossTests
  // Bloodline trials on this floor's boss (Docs/bloodline.md 9).
  ordeals?: import('./ordeals').Ordeal
}

// A boss's whole set of tests; any not named here it does not put.
export type BossTests = Partial<Pick<MonsterDef, 'regen' | 'shell' | 'markEvery' | 'markPower' | 'curseEvery' | 'charmEvery' | 'curseCut' | 'charmActions' | 'enrage' | 'phases'>>

export type DungeonDef = {
  id: string
  tier: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20
  recommendedLevel: number
  // Multiplies monster health and attack in this dungeon (1 = as listed).
  monsterScale?: number
  betweenHeal: number
  gold: number
  xp: number
  floors: DungeonFloor[]
  // Weekday trials and the endless abyss (Docs/endgame.md 4a) live apart from
  // the regular dungeon ladder.
  special?: 'weekday' | 'endless' | 'raid' | 'invasion' | 'event'
  // The game season a seasonal event dungeon opens in (Docs/endgame.md 4d).
  season?: 'spring' | 'summer' | 'autumn' | 'winter'
  element?: Essence
  difficulty?: 1 | 2 | 3
  // The town level a late normal dungeon also waits for (2026-12-01).
  unlockTown?: number
  // A side dungeon (2026-12-03): opens with its tier but is never needed to
  // open the next one.
  side?: boolean
}

// The weekday essences (Docs/endgame.md 4a).
export type Essence = 'flame' | 'frost' | 'light'

export type GearSlot = 'weapon' | 'armor' | 'trinket'
// Heroic and legendary gear come with smith levels 4 and 5 (Docs/endgame.md).
export type GearGrade = 'common' | 'fine' | 'rare' | 'epic' | 'legend'
export type GearElement = 'flame' | 'silver'
// Weapon and armour types and rolled options (Docs/identity.md 5b).
export type WeaponType = 'sword' | 'axe' | 'shieldsword' | 'dagger' | 'bow' | 'crossbow' | 'staff' | 'tome' | 'scepter' | 'lute' | 'drum' | 'fan'
export type ArmorType = 'plate' | 'leather' | 'robe'
export type GearType = WeaponType | ArmorType
export type GearOptionId = 'power' | 'guard' | 'hp' | 'crit' | 'speed' | 'heal' | 'blastGuard' | 'dotGuard' | 'bossDamage' | 'holy' | 'xp' | 'lucky'
export type GearOption = { id: GearOptionId; value: number }

export type Gear = {
  id: string
  recipeId: string
  slot: GearSlot
  grade: GearGrade
  element?: GearElement
  // Missing: the wearer's balanced weapon, or plain armour.
  type?: GearType
  options?: GearOption[]
  // A boss or raid unique (Docs/identity.md 5c).
  unique?: string
  enhance: number
  // Left behind or handed down by a hero (Docs/tavern.md).
  heirloom?: { ownerId: string; ownerName: string; family?: string; generations: number; comforted?: string[] }
}

export type DeedKey = 'wins' | 'losses' | 'bossKills' | 'dragonKills' | 'undeadKills' | 'eliteKills' | 'raidKills' | 'downed' | 'healed' | 'abyssBest' | 'threeStars'
export type TitleId = 'veteran' | 'resilient' | 'bossHunter' | 'dragonslayer' | 'undeadBane' | 'eliteHunter' | 'raider' | 'deathKnown' | 'healerSaint' | 'abyssWalker' | 'conqueror'
export type TitleRecord = { heroId: string; title: TitleId; at: number }
export type TitleHistory = {
  deeds?: Partial<Record<DeedKey, number>>
  titles?: TitleId[]
  titleDates?: Partial<Record<TitleId, number>>
}
export type Hero = TitleHistory & {
  id: string
  name: string
  gender: Gender
  classId: ClassId
  age: number
  training: number
  potentials: Stats
  stats: Stats
  // How much each stat grows per point of training (Docs/growth.md
  // aptitude, 2026-12-09): heroes of one class and level now differ.
  aptitude?: Stats
  // Training already done when a save first got aptitude; it stays at one
  // point a level so nobody's stats jumped.
  aptFrom?: number
  potential: number
  traitIds: TraitId[]
  level: number
  xp: number
  skillPoints: number
  learned: string[]
  // The one ultimate learned, from a finished branch (Docs/ultimates.md).
  ultimate?: string
  // 0-100; missing means the base (Docs/morale.md).
  morale?: number
  // Scouting (Docs/scouting.md): how much an interview revealed, and a hidden prodigy.
  interviewed?: number
  prodigy?: boolean
  // A child at school (Docs/school.md).
  school?: { career?: ClassId; seasons: number; special?: { stat: StatKey; left: number; gain: number; paid: number } }
  // Missing on heroes from before personalities: personalityOf derives one from the id.
  personality?: PersonalityId
  // An inborn gift (Docs/identity.md 5a); most heroes have none.
  gift?: GiftId
  // How strong the gift runs (Docs/bloodline.md 6.3): absent is stage 1;
  // a gift both parents carry may come down a stage stronger.
  giftStage?: GiftStage
  // Growth (Docs/growth.md): potential gained by awakening, a promotion, a young prospect.
  awakened?: number
  promoted?: true
  prospect?: true
  // The player's own marks: a chronicle of moments, a star, a nickname (2026-11-30).
  chronicle?: import('./chronicle').ChronicleEntry[]
  favorite?: true
  nickname?: string
  // A visitor who came looking for one of the village's heroes (Docs/growth.md).
  story?: { heroId: string; kind: 'sibling' | 'friend' | 'mentor' | 'rival' }
  // The hero's own three-step quest (Docs/quests.md).
  quest?: import('./quests').HeroQuest
  // Defeats in a row, and trips watched from home while friends went (Docs/personality.md).
  losses?: number
  benched?: number
  // Boss tests lived through, by kind (Docs/combat-depth.md 8-4).
  trials?: Partial<Record<TestId, number>>
  gear: Gear[]
  clears: string[]
  deaths: number
  fatigue: number
  condition: Condition
  arrivedAt?: number
  resurrectAt?: number
  treatAt?: number
  recoverAt?: number
  // Family (stage 2). Missing on heroes from before families existed.
  family?: string
  parents?: [string, string]
  // Both sets of grandparents, so cousins do not marry (Docs/bloodline.md).
  grandparents?: string[]
  // Bloodlines: a main line from the father's house, a side line from the mother (Docs/bloodline.md 6.2).
  blood?: import('./blood').Blood
  // A husband who joined his wife's house (Docs/bloodline.md, 2026-12-25), and the family name he had before.
  joined?: { from?: string }
  spouseId?: string
  widowedAt?: number
  // A child on the way: decided at conception, born at dueAt.
  // 'news': the player has not been told yet (2026-12-12).
  expecting?: { dueAt: number; child: Hero; news?: boolean }
  // A newborn the player has not been told of yet (2026-12-12).
  bornNews?: boolean
  // A new father stays home caring for the baby as long as the mother carried it (2026-12-12).
  nursing?: { untilAt: number }
  genes?: Genes
}

// Affinity between two heroes, stored once per pair with a < b.
export type Bond = {
  a: string
  b: string
  affinity: number
  // No new proposal from this pair before this time (after a refusal).
  cooldownUntil?: number
}

export type Proposal = {
  a: string
  b: string
  at: number
}

export type BondStage = 'stranger' | 'friend' | 'lover' | 'spouse'

export type Tactics = {
  target: TargetPriority
  healBelow: number
  retreatBelow: number
  // Drink a healing potion below this HP %. Missing on older presets.
  potionBelow?: number
  // Against a charged blast: break it, or brace for it (Docs/depth.md 3c).
  blast?: 'interrupt' | 'brace'
}

export type PartyMember = {
  hero: Hero
  row: Row
  // Bonds and personality fit with the party: attack goes up (or down) by this share.
  bonus?: number
  // Healing goes up by the bond share only (review 49c92da); missing means the bonus, if positive.
  healBonus?: number
  // Extra attack and defense from family heirlooms the hero wears (Docs/tavern.md).
  heirloom?: { attack: number; defense: number }
  // A legend among their forebears: attack goes up by this share (Docs/legends.md).
  blessing?: number
  // The party's classes, for skills that answer to who comes along (Docs/identity.md 5a).
  allies?: ClassId[]
  // The party's captain (Docs/growth.md): a small lift for everyone.
  captain?: boolean
  // Fired up by a party round at the tavern: attack and defense up by this share (2026-12-11).
  cheer?: number
  // House perks by crest stage, and whether kin of the same house go along (Docs/bloodline.md 7).
  house?: { bloodline: BloodlineId; stage: number; bond: boolean; annex?: 'shrine' | 'hall' | 'library' }
}

export type LogEntry = {
  tick: number
  key: string
  params: Record<string, string | number>
}

export type UnitReport = {
  id: string
  name: string
  nameKey: string
  side: 'hero' | 'enemy'
  hp: number
  maxHp: number
  dealt: number
  taken: number
  healed: number
}

// Boss tests (Docs/combat-depth.md 1).
export type TestId = 'mark' | 'curse' | 'charm' | 'regen' | 'shell' | 'enrage'

// A unit as it stood when a floor began, for replaying the battle.
export type ReplayUnit = {
  id: string
  refId: string
  side: 'hero' | 'enemy'
  row: Row
  reach: Reach
  hp: number
  maxHp: number
  boss: boolean
  elite?: boolean
}

export type ReplayHero = {
  id: string
  classId: ClassId
  gender: Gender
  age: number
  genes?: Genes
}

export type DungeonReport = {
  titlesEarned?: TitleRecord[]
  // Mastery stars won on this trip, and the boss tests met (Docs/combat-depth.md 8-4, 8-5).
  stars?: (1 | 2 | 3)[]
  tests?: TestId[]
  // Replay data. Missing on reports saved before replays existed.
  dungeonId?: string
  party?: ReplayHero[]
  floors?: ReplayUnit[][]
  // Filled in when an expedition comes home.
  presetId?: string
  finishedAt?: number
  // The trip it came from, and how each hero grew on it (2026-12-01).
  tripId?: string
  growth?: HeroGrowth[]
  gained?: { gold: number; fame: number; materials: Partial<Record<'wood' | 'stone' | 'iron' | 'bone' | 'herb' | 'crystal', number>>; vault?: Partial<Record<'flame' | 'frost' | 'light' | 'abyss' | 'scale' | 'crown' | 'core' | 'valor' | 'token' | 'lethe', number>> }
  // Where an abyss run started and the deepest floor after it (Docs/endgame.md 4a).
  abyss?: { from: number; best: number }
  potionsUsed?: Supplies
  // What the party met on the road and what came of it (Docs/trail.md).
  trail?: import('./trail').TrailOutcome
  // Hero quests that began, moved or ended on this trip (Docs/quests.md).
  quests?: import('./quests').QuestEvent[]
  // What a raid trip did to the week's boss (Docs/endgame.md, 2026-12-25).
  raid?: import('./raid').RaidOutcome
  // Traps met on the way, in dungeons that have them.
  traps?: { sprung: number; disarmed: number }
  // The nest's affixes on this trip (Docs/depth.md 3d).
  affixes?: AffixId[]
  // A lucky hero's share, also on the materials (Docs/identity.md 5a).
  luck?: number
  victory: boolean
  defeatReason: DefeatReason | null
  // The bloodline trials nobody could answer, when they lost the trip (2026-12-12).
  openOrdeals?: { ids: string[]; grade: number }
  ticks: number
  floorsCleared: number
  // Elite enemies defeated, including on an uncleared floor.
  elites?: number
  gold: number
  xp: number
  units: UnitReport[]
  log: LogEntry[]
  // strain: hurt from going out worn out, not from falling (Docs/fatigue.md, 2026-12-10).
  conditions: { id: string; condition: Condition; fatigue: number; strain?: true }[]
}

// One hero's change over a trip, for the return report (2026-12-01).
export type HeroGrowth = {
  id: string
  name: string
  levelFrom: number
  levelTo: number
  xpFrom: number
  xpTo: number
  skillPoints: number
  condition: Condition
  fatigue: number
  lost?: boolean
}

export type DungeonResult =
  | { ok: true; report: DungeonReport }
  | { ok: false; error: CombatError }
