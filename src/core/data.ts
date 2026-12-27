import adsFile from '../data/ads.json'
import alchemyFile from '../data/alchemy.json'
import ageBandsFile from '../data/ageBands.json'
import classesFile from '../data/classes.json'
import lifeFile from '../data/life.json'
import magicFile from '../data/magic.json'
import nestFile from '../data/nest.json'
import trainingFile from '../data/training.json'
import guildFile from '../data/guild.json'
import moraleFile from '../data/morale.json'
import automationFile from '../data/automation.json'
import scoutingFile from '../data/scouting.json'
import schoolFile from '../data/school.json'
import marketFile from '../data/market.json'
import personalityFile from '../data/personality.json'
import tavernFile from '../data/tavern.json'
import springFile from '../data/spring.json'
import ultimatesFile from '../data/ultimates.json'
import legendsFile from '../data/legends.json'
import endgameFile from '../data/endgame.json'
import smithFile from '../data/smith.json'
import lootFile from '../data/loot.json'
import combatFile from '../data/combat.json'
import dungeonsFile from '../data/dungeons.json'
import expeditionFile from '../data/expedition.json'
import familyFile from '../data/family.json'
import fountainFile from '../data/fountain.json'
import retirementFile from '../data/retirement.json'
import mayorFile from '../data/mayor.json'
import monstersFile from '../data/monsters.json'
import namesFile from '../data/names.json'
import progressionFile from '../data/progression.json'
import timeFile from '../data/time.json'
import traitsFile from '../data/traits.json'
import giftsFile from '../data/gifts.json'
import villageFile from '../data/village.json'
import type {
  AgeBand,
  ClassDef,
  ClassId,
  DungeonDef,
  MonsterDef,
  PhaseTests,
  BossTests,
  SkillKind,
  StatKey,
  Stats,
  TraitDef,
  TraitId,
  PotionId,
  TrinketId,
} from './types'

const SKILL_KINDS = new Set<SkillKind>(['attack', 'taunt', 'heal', 'buff', 'debuff'])
const TRAIT_IDS = new Set<TraitId>(['tough', 'coward', 'nocturnal', 'treasure', 'ironWill', 'frail'])

export type GameData = {
  ageBands: AgeBand[]
  maxAge: number
  classes: ClassDef[]
  traits: TraitDef[]
  monsters: MonsterDef[]
  dungeons: DungeonDef[]
  names: { male: string[]; female: string[] }
  progression: typeof progressionFile
  combat: typeof combatFile
  time: typeof timeFile
  village: typeof villageFile
  life: typeof lifeFile
  smith: typeof smithFile
  ads: typeof adsFile
}

export function validateGameData(data: GameData): void {
  if (data.classes.length !== 17) {
    throw new Error(`Expected 17 classes, found ${data.classes.length}`)
  }
  const classIds = new Set<string>()
  for (const klass of data.classes) {
    if (classIds.has(klass.id)) {
      throw new Error(`Duplicate class ${klass.id}`)
    }
    classIds.add(klass.id)
    // One innate skill and three branches of three (Docs/identity.md 5a).
    if (klass.skills.length !== 10 || klass.branches.length !== 3) {
      throw new Error(`${klass.id} must have 10 skills in 3 branches`)
    }
    for (let branch = 0; branch < 3; branch += 1) {
      const steps = klass.skills.filter((skill) => skill.branch === branch).map((skill) => skill.tier).sort()
      if (steps.join() !== '1,2,3') {
        throw new Error(`${klass.id} branch ${branch} must have steps 1, 2 and 3`)
      }
    }
    if (klass.skills[0]?.branch != null) {
      throw new Error(`${klass.id} must start with its innate skill`)
    }
    for (const skill of klass.skills) {
      if (!SKILL_KINDS.has(skill.kind)) {
        throw new Error(`${klass.id} has unknown skill kind ${skill.kind}`)
      }
    }
    const kinds = new Set(klass.skills.map((skill) => skill.kind))
    if (klass.role === 'tank' && !kinds.has('taunt')) {
      throw new Error(`${klass.id} is a tank without taunt`)
    }
    if (klass.role === 'healer' && !kinds.has('heal')) {
      throw new Error(`${klass.id} is a healer without heal`)
    }
    if (klass.role === 'support' && !kinds.has('buff') && !kinds.has('debuff')) {
      throw new Error(`${klass.id} is a support without buff or debuff`)
    }
    if (klass.role === 'dps' && !kinds.has('attack')) {
      throw new Error(`${klass.id} is a damage class without attack`)
    }
  }
  if (!data.classes.some((klass) => klass.id === 'dancer' && klass.femaleOnly)) {
    throw new Error('Dancer must be female-only')
  }
  if (data.traits.length < 5) {
    throw new Error('Need at least 5 traits')
  }
  for (const trait of data.traits) {
    if (!TRAIT_IDS.has(trait.id)) {
      throw new Error(`Unknown trait ${trait.id}`)
    }
  }
  if (data.names.male.length < 100 || data.names.female.length < 100) {
    throw new Error('Name pools must contain at least 100 names each')
  }
  const monsterIds = new Set<string>()
  let bosses = 0
  for (const monster of data.monsters) {
    if (monsterIds.has(monster.id)) {
      throw new Error(`Duplicate monster ${monster.id}`)
    }
    monsterIds.add(monster.id)
    if (monster.boss) {
      bosses += 1
    }
    if (monster.hp <= 0 || monster.speed <= 0) {
      throw new Error(`Monster ${monster.id} has invalid combat numbers`)
    }
  }
  if (data.monsters.length < 8 || bosses < 2) {
    throw new Error('Need at least 8 monsters and 2 bosses')
  }
  if (data.life.injury.recoverMs <= 0 || data.life.injury.recoverMs > data.time.seasonMs) {
    throw new Error('Injury recovery must be positive and at most one season')
  }
  if (data.life.fatigue.tiredAt >= data.life.fatigue.exhaustedAt) {
    throw new Error('Exhaustion must start after tiredness')
  }
  if (data.dungeons.length < 2) {
    throw new Error('Need at least 2 dungeons')
  }
  const needed = ['hall', 'inn', 'house', 'guild', 'smith', 'temple', 'fountain', 'alchemy', 'magic', 'training', 'school', 'market', 'tavern', 'legends', 'spring', 'retreat']
  if (data.village.buildings.length !== needed.length || needed.some((id) => !data.village.buildings.some((building) => building.id === id))) {
    throw new Error(`The town needs exactly these buildings: ${needed.join(', ')}`)
  }
  const buildingIds = new Set(data.village.buildings.map((building) => building.id))
  if (buildingIds.size !== data.village.buildings.length) {
    throw new Error('Duplicate building id')
  }
  for (const level of data.village.levels) {
    if (level.fame < 0 || level.visitorPotential < 0) {
      throw new Error(`Village level ${level.level} has a negative requirement`)
    }
  }
  for (const dungeon of data.dungeons) {
    if (!Number.isInteger(dungeon.recommendedLevel) || dungeon.recommendedLevel < 1) {
      throw new Error(`${dungeon.id} needs a recommended level of at least 1`)
    }
    if (dungeon.floors.length < 2) {
      throw new Error(`${dungeon.id} needs multiple floors`)
    }
    const last = dungeon.floors[dungeon.floors.length - 1]
    const hasBoss = last?.monsters.some((id) => data.monsters.find((monster) => monster.id === id)?.boss)
    if (!hasBoss) {
      throw new Error(`${dungeon.id} must end on a boss floor`)
    }
    for (const floor of dungeon.floors) {
      const summoned = floor.monsters.flatMap((id) => data.monsters.find((monster) => monster.id === id)?.phases?.flatMap((phase) => phase.summon ?? []) ?? [])
      for (const id of [...floor.monsters, ...summoned]) {
        if (!monsterIds.has(id)) {
          throw new Error(`${dungeon.id} references missing monster ${id}`)
        }
      }
    }
  }
}

export const ageBands = ageBandsFile.bands as AgeBand[]
export const maxAge = ageBandsFile.maxAge
export const classList = classesFile.classes as ClassDef[]
export const traits = traitsFile.traits as TraitDef[]
export const giftRules = giftsFile as Omit<typeof giftsFile, 'gifts'> & { gifts: { id: import('./types').GiftId; effect: import('./types').SkillEffect; stages: import('./types').SkillEffect[] }[] }
export const monsters = monstersFile.monsters as MonsterDef[]
const allDungeons = dungeonsFile.dungeons as DungeonDef[]
// The regular ladder; the weekday trials and the abyss are kept apart (Docs/endgame.md 4a).
export const dungeons = allDungeons.filter((dungeon) => !dungeon.special)
export const specialDungeons = allDungeons.filter((dungeon) => dungeon.special)
export const names = namesFile
export const progression = progressionFile
export const combatRules = combatFile
export const timeRules = timeFile
export const villageRules = villageFile
export const lifeRules = lifeFile
export const smithRules = smithFile
export const lootRules = lootFile
export const adRules = adsFile
export const expeditionRules = expeditionFile
export const retirementRules = retirementFile
export const mayorRules = mayorFile

// The tier of a dungeon on the normal ladder; 0 for special ones.
export function ladderTier(id: string): number {
  const dungeon = dungeons.find((entry) => entry.id === id)
  return dungeon && !dungeon.special ? dungeon.tier : 0
}
export const familyRules = familyFile
export const alchemyRules = alchemyFile as {
  potionsPerTrip: number
  batch: number
  potionBelow: number
  antidoteAt: number
  speedByLevel: number[]
  potions: { id: PotionId; alchemyLevel: number; gold: number; herb: number; bone: number; ms: number; heal?: number }[]
}

export function potionById(id: string) {
  return alchemyRules.potions.find((potion) => potion.id === id)
}

if (alchemyRules.potions.some((potion) => potion.alchemyLevel < 1 || potion.ms <= 0 || potion.herb < 0)) {
  throw new Error('Every potion needs a workshop level and a brewing time')
}
export const magicRules = magicFile as {
  trinketSlots: number
  speedByLevel: number[]
  disarm: number
  senseDisarm: number
  disarmGold: number
  trapDamage: number
  ambushPower: number
  ward: number
  markWard: number
  trinkets: { id: TrinketId; magicLevel: number; gold: number; crystal: number; ms: number }[]
}

export function trinketById(id: string) {
  return magicRules.trinkets.find((trinket) => trinket.id === id)
}

if (magicRules.trinkets.some((trinket) => trinket.magicLevel < 1 || trinket.ms <= 0 || trinket.crystal < 0)) {
  throw new Error('Every trinket needs a workshop level and a making time')
}
export const trainingRules = trainingFile
export const moraleRules = moraleFile
export const automationRules = automationFile
export const scoutingRules = scoutingFile
export const schoolRules = schoolFile
export const marketRules = marketFile
export const tavernRules = tavernFile
export const legendsRules = legendsFile
// Heirlooms on display must not hold everyone at high morale for good (Docs/legends.md).
if (moraleFile.base + Math.max(...legendsRules.shrineSlots) * legendsRules.shrineWorth.max * legendsRules.shrineMorale >= moraleFile.high) {
  throw new Error('A full display must leave resting morale below the high mark')
}
export const springRules = springFile
export const ultimateRules = ultimatesFile as Omit<typeof ultimatesFile, 'ultimates'> & { ultimates: import('./types').UltimateDef[] }

// Three ultimates a class, one for each branch, with known acts (Docs/ultimates.md).
for (const klass of classesFile.classes) {
  const own = ultimateRules.ultimates.filter((entry) => entry.classId === klass.id)
  if (own.length !== klass.branches.length || klass.branches.some((_, index) => own.filter((entry) => entry.branch === index).length !== 1)) {
    throw new Error(`${klass.id} needs one ultimate for each branch`)
  }
}
for (const entry of ultimateRules.ultimates) {
  if (!['strike', 'sweep', 'heal', 'shield', 'rally', 'hex'].includes(entry.act)) throw new Error(`${entry.id} has an unknown act`)
  if ((entry.act === 'strike' || entry.act === 'sweep') && !(entry.power! > 0)) throw new Error(`${entry.id} needs power`)
  if ((entry.act === 'heal' || entry.act === 'shield') && !(entry.share! > 0)) throw new Error(`${entry.id} needs a share`)
}
export const endgameRules = endgameFile
export const personalityRules = personalityFile as {
  ids: string[]
  emotion: Record<import('./types').PersonalityId, Record<'grief' | 'joy' | 'pride' | 'anxiety' | 'resentment', number>>
  bondGrowth: Record<import('./types').PersonalityId, number>
  pairs: { a: string; b: string; affinity: number; party: number }[]
  partyMin: number
  inherit: number
  anxiety: { lossStreak: number; loss: number; familyCritical: number }
  resentment: { benchedTrips: number; loss: number }
  affinityScale: number
  affinity: Record<import('./types').PersonalityId, string[]>
}
export const guildRules = guildFile as typeof guildFile & { deliverAmount: Record<string, number>; materialValue: Record<string, number> }
export const nestRules = nestFile as typeof nestFile & { floors: string[][][] }
export const fountainRules = fountainFile

fountainRules.levels.forEach((level, index) => {
  if (level.level !== index + 1 || level.intervalMs <= 0 || level.cap < 1 || level.gold < 1 || level.jackpotChance < 0 || level.jackpotChance > 1 || level.jackpotMultiplier < 1) {
    throw new Error(`Fountain level ${index + 1} has bad numbers`)
  }
})

if (familyRules.friendAt >= familyRules.loverAt || familyRules.loverAt > familyRules.proposeAt || familyRules.proposeAt > 100) {
  throw new Error('Family thresholds must rise: friend < lover <= propose <= 100')
}
for (const key of ['birthChance', 'proposeChance', 'traitInherit', 'traitMutation', 'geniusChance', 'visitorBalanceChance'] as const) {
  if (familyRules[key] < 0 || familyRules[key] > 1) {
    throw new Error(`Family rule ${key} must be a chance between 0 and 1`)
  }
}
if (familyRules.oldAgeChancePerYear <= 0 || familyRules.oldAgeFrom >= maxAge) {
  throw new Error('Old age must start before the oldest age and carry a positive chance')
}
if (!Number.isInteger(familyRules.childYearsPerYear) || familyRules.childYearsPerYear < 1) {
  throw new Error('Children must age at least one year per year')
}

if (![familyRules.firstborn.yearsPerTurn, familyRules.firstborn.lessonsPerTurn].every((value) => Number.isInteger(value) && value >= 1)) {
  throw new Error('Firstborn rules must be whole numbers of one or more')
}
if (![familyRules.firstCouple.tripScale, familyRules.firstCouple.missingGender].every((value) => value > 0 && value <= 1)) {
  throw new Error('family.json: firstCouple values must be above 0 and at most 1')
}
if (!Number.isInteger(familyRules.firstCouple.yearsLeft) || familyRules.firstCouple.yearsLeft < 0) {
  throw new Error('family.json: firstCouple.yearsLeft must be a whole number of years')
}
if (familyRules.ageEveryMs <= 0 || !Number.isInteger(familyRules.childAgeTurns) || familyRules.childAgeTurns < 1) {
  throw new Error('Birthdays need a positive time of play and a whole number of turns for children')
}

if (retirementRules.minAge > retirementRules.adviseAge) {
  throw new Error('Retirement must be allowed before it is advised')
}
if (retirementRules.ability.from >= retirementRules.ability.to || retirementRules.ability.min <= 0 || retirementRules.ability.max < retirementRules.ability.min) {
  throw new Error('A keeper bonus must grow with ability')
}
for (const [id, bonus] of Object.entries(retirementRules.bonus)) {
  if (bonus > 0 && (retirementRules.postStats as Record<string, string[]>)[id]?.length !== 2) {
    throw new Error(`Post ${id} needs two stats`)
  }
}

for (const key of ['travelMs', 'returnMs', 'msPerTick', 'presets', 'history'] as const) {
  if (!Number.isInteger(expeditionRules[key]) || expeditionRules[key] < 1) {
    throw new Error(`Expedition rule ${key} must be a positive integer`)
  }
}

for (const key of ['cost', 'affinity'] as const) {
  if (tavernRules[key].length !== tavernRules.sessionsPerSeason.length || tavernRules[key].some((value) => !(value > 0))) {
    throw new Error(`Tavern ${key} needs one positive value a level`)
  }
}

const adPlacements = ['absence', 'construction', 'temple', 'tavern', 'spring'] as const
for (const placement of adPlacements) {
  const rule = adRules[placement]
  if (!Number.isInteger(rule.daily) || rule.daily < 1) {
    throw new Error(`${placement} ads need a daily cap of at least 1`)
  }
}
for (const placement of ['construction', 'training'] as const) {
  if (!Number.isInteger(adRules[placement].shortenMs) || adRules[placement].shortenMs < 1) {
    throw new Error(`${placement} ads need a positive shorten time`)
  }
}

validateGameData({
  ageBands,
  maxAge,
  classes: classList,
  traits,
  monsters,
  dungeons: allDungeons,
  names,
  progression,
  combat: combatRules,
  time: timeFile,
  village: villageFile,
  life: lifeFile,
  smith: smithFile,
  ads: adsFile,
})

const PHYSICAL: ReadonlySet<StatKey> = new Set(['str', 'agi', 'vit'])

export function bandForAge(age: number): AgeBand {
  const band = ageBands.find((entry) => age >= entry.min && age <= entry.max)
  if (!band) {
    throw new Error(`No age band for ${age}`)
  }
  return band
}

export function classById(id: ClassId): ClassDef {
  const found = classList.find((entry) => entry.id === id)
  if (!found) {
    throw new Error(`Unknown class ${id}`)
  }
  return found
}

export function monsterById(id: string): MonsterDef {
  const found = monsters.find((entry) => entry.id === id)
  if (!found) {
    throw new Error(`Unknown monster ${id}`)
  }
  return found
}

// Every test a monster puts, in any phase (Docs/combat-depth.md 4): the
// strongest value each one reaches.
export function testsOf(monster: MonsterDef): PhaseTests {
  const out: PhaseTests = {}
  for (const source of [monster, ...(monster.phases ?? []).map((phase) => phase.tests ?? {})]) {
    for (const key of ['regen', 'shell', 'markEvery', 'markPower', 'curseEvery', 'charmEvery'] as const) {
      const value = source[key]
      if (value && value > (out[key] ?? 0)) out[key] = value
    }
  }
  return out
}

// A boss with a special fight's tests in place of its own (Docs/combat-depth.md 5).
export function withBossTests(monster: MonsterDef, tests: BossTests | undefined): MonsterDef {
  if (!tests || !monster.boss) return monster
  const { regen: _regen, shell: _shell, markEvery: _mark, markPower: _power, curseEvery: _curse, charmEvery: _charm, curseCut: _cut, charmActions: _charmActions, enrage: _enrage, ...rest } = monster
  return { ...rest, ...tests }
}

export function dungeonById(id: string): DungeonDef {
  const found = allDungeons.find((entry) => entry.id === id)
  if (!found) {
    throw new Error(`Unknown dungeon ${id}`)
  }
  return found
}

export function ageMultiplier(age: number, stat: StatKey): number {
  const band = bandForAge(age)
  return PHYSICAL.has(stat) ? band.physical : band.mental
}

export function emptyStats(): Stats {
  return { str: 0, agi: 0, vit: 0, int: 0, wil: 0, wis: 0 }
}
