import { awaken, levelLimit } from './growth'
import { classById, combatRules, dungeonById, monsterById, giftRules, lifeRules, magicRules, nestRules, progression, trainingRules } from './data'
import { giftStageOf, heroSkillEffects } from './skills'
import { applyAuras, createHeroUnit, heroUnitsToReport, simulateFloor, type BattleUnit, type Kit, type RaidPool } from './combat'
import { canDeploy, createHero, xpToNext } from './hero'
import { createRng, type Rng } from './rng'
import { unsolvedOrdeals } from './ordeals'
import type { AffixId, Condition, DungeonFloor, DungeonReport, DungeonResult, Hero, PartyMember, Supplies, Tactics } from './types'

export const DEFAULT_TACTICS: Tactics = {
  target: 'lowestHp',
  healBelow: 70,
  retreatBelow: 0,
  potionBelow: 40,
}

// The nest passes this season's lineup and affixes (Docs/depth.md 3d).
// `raid` carries a raid boss's health pool in and out of the fight (Docs/endgame.md 4c).
// descentTicks: time spent walking down to each next floor (the abyss, 2026-12-11).
export type DungeonVariant = { floors?: DungeonFloor[]; affixes?: AffixId[]; raid?: RaidPool; stopAt?: number; descentTicks?: number }

// Docs/balance.md "긴장감": ordinary dungeons from tier 4 on bring more elites,
// heal less between floors and grow tougher floor by floor.
export function tenseDungeon(dungeon: { tier: number; special?: unknown }): boolean {
  return dungeon.special == null && dungeon.tier >= combatRules.attrition.fromTier
}

export function runDungeon(party: PartyMember[], dungeonId: string, tactics: Tactics, seed: number, supplies: Supplies = {}, variant: DungeonVariant = {}): DungeonResult {
  if (party.length === 0) {
    return { ok: false, error: 'emptyParty' }
  }
  if (party.length > combatRules.maxParty) {
    return { ok: false, error: 'partyTooLarge' }
  }
  if (party.some((member) => !canDeploy(member.hero))) {
    return { ok: false, error: party.some((member) => member.hero.condition === 'dead') ? 'dead' : 'underage' }
  }
  const front = party.filter((member) => member.row === 'front').length
  const back = party.length - front
  if (front > combatRules.frontRowSize || back > combatRules.backRowSize) {
    return { ok: false, error: 'badFormation' }
  }

  const base = dungeonById(dungeonId)
  const affixes = variant.affixes ?? []
  // From tier 4 the regular dungeons wear a party down (Docs/balance.md 긴장감).
  const attrition = combatRules.attrition
  const tense = tenseDungeon(base)
  const dungeon = {
    ...base,
    floors: (variant.floors ?? base.floors).map((floor, index, all) =>
      affixes.includes('traps') && index < all.length - 1 ? { ...floor, trapChance: Math.max(floor.trapChance ?? 0, nestRules.trapChance) } : floor,
    ),
    betweenHeal: affixes.includes('noRest') ? 0 : tense ? Math.min(base.betweenHeal, attrition.betweenHeal) : base.betweenHeal,
  }
  const rng = createRng(seed)
  // Skills that answer to who comes along see the party's classes (Docs/identity.md 5a).
  const allies = party.map((member) => member.hero.classId)
  // Conditions are judged once at departure, the same for battle and settling up (review 318455b).
  const effects = new Map(party.map((member) => [member.hero.id, heroSkillEffects(member.hero, { allies: member.allies ?? allies, bonded: (member.healBonus ?? member.bonus ?? 0) > 0 })]))
  const heroes = party.map((member, index) => createHeroUnit({ ...member, allies: member.allies ?? allies }, index))
  applyAuras(heroes)
  const elite = tense
    ? Math.min(attrition.eliteCap, attrition.eliteChance + attrition.elitePerTier * (dungeon.tier - attrition.fromTier))
    : dungeon.tier >= combatRules.eliteTier ? combatRules.eliteChance : 0
  const eliteAttack = tense ? attrition.eliteAttack : 1
  const kit: Kit = { stock: { ...supplies }, used: {} }
  const carried = Object.values(supplies).some((count) => (count ?? 0) > 0)
  const log: DungeonReport['log'] = []
  const floors: NonNullable<DungeonReport['floors']> = []
  let ticks = 0
  let floorsCleared = 0
  let openOrdeals: DungeonReport['openOrdeals']
  let elites = 0
  let outcome: 'victory' | 'wipe' | 'retreat' | 'timeout' = 'victory'
  const hasTraps = dungeon.floors.some((entry) => (entry.trapChance ?? 0) > 0)
  const traps = { sprung: 0, disarmed: 0 }

  for (let floor = 0; floor < dungeon.floors.length; floor += 1) {
    const floorDef = dungeon.floors[floor]
    if (!floorDef) {
      break
    }
    const logStart = log.length
    kit.saveTonic = dungeon.floors.slice(floor + 1).some((entry) => entry.monsters.some((id) => (monsterById(id).shockEvery ?? 0) > 0)) ? combatRules.tests.tonicReserve : 0
    // Trials are answered by whoever still stands when the floor begins (Docs/bloodline.md 9).
    const ordeal = floorDef.ordeals ? { ids: floorDef.ordeals.ids, unsolved: unsolvedOrdeals(party.filter((_, index) => (heroes[index]?.hp ?? 0) > 0), floorDef.ordeals) } : undefined
    const result = simulateFloor(heroes, floorDef.monsters, tactics, rng, log, floor + 1, floors, (floorDef.scale ?? dungeon.monsterScale ?? 1) * (tense ? 1 + attrition.depthRamp * floor : 1), carried ? kit : undefined, floorDef.trapChance ?? 0, affixes, variant.raid, elite, variant.stopAt, floorDef.bossTests, ordeal, eliteAttack)
    if (elite > 0) {
      // Enemy IDs may recur on later floors. Count defeats in this floor's log only.
      const remainingElites = new Set(floors[floor]?.filter((unit) => unit.side === 'enemy' && unit.elite).map(({ id }) => id))
      for (let index = logStart; remainingElites.size && index < log.length; index += 1) {
        const { key, params } = log[index]!
        if (key === 'log.down' && typeof params.actorId === 'string' && remainingElites.delete(params.actorId)) {
          elites += 1
        }
      }
    }
    ticks += result.ticks
    if (result.trap !== 'none') {
      traps[result.trap] += 1
    }
    if (result.outcome !== 'victory') {
      outcome = result.outcome
      // An unanswered trial cannot be beaten, whatever the levels or the party's make-up.
      if (ordeal?.unsolved.length && outcome !== 'retreat') openOrdeals = { ids: ordeal.unsolved, grade: floorDef.ordeals!.grade }
      break
    }
    floorsCleared += 1
    if (floor < dungeon.floors.length - 1) {
      for (const hero of heroes) {
        if (hero.hp > 0) {
          hero.hp = Math.min(hero.maxHp, Math.round(hero.hp + hero.maxHp * dungeon.betweenHeal))
          hero.dot = 0
        }
      }
      // The walk down to the next floor takes a while on the clock (2026-12-11).
      if (variant.descentTicks) {
        log.push({ tick: 0, key: 'log.descend', params: { floor: floor + 2 } })
        ticks += variant.descentTicks
      }
    }
  }

  const victory = outcome === 'victory' && floorsCleared === dungeon.floors.length
  const hadTank = party.some((member) => classById(member.hero.classId).role === 'tank')
  // Healing potions stand in for a healer (Docs/depth.md 3a).
  const hadHealer = party.some((member) => classById(member.hero.classId).role === 'healer') || (supplies.heal ?? 0) > 0
  const treasure = party.some((member) => member.hero.traitIds.includes('treasure') && member.hero.condition !== 'dead')
  // A lucky hero's share of the spoils (Docs/identity.md 5a).
  const luck = Math.max(0, ...party.map((member) => (member.hero.condition !== 'dead' ? effects.get(member.hero.id)!.lucky : 0)))
  // A loss still brings home a little loot from the floors that were cleared,
  // so a struggling village always has some income.
  // A disarmed trap also gives up what it guarded (Docs/depth.md 3b).
  const gold =
    (victory
      ? Math.round(dungeon.gold * (treasure ? 1.25 : 1) * (1 + luck))
      : Math.round((dungeon.gold * progression.defeatGoldShare * floorsCleared) / dungeon.floors.length)) +
    traps.disarmed * Math.round(dungeon.gold * magicRules.disarmGold)
  // A loss still teaches something: half the XP, for the share of floors cleared.
  const xp = victory ? dungeon.xp : Math.round((dungeon.xp * progression.defeatXpShare * floorsCleared) / dungeon.floors.length)
  if (victory) {
    log.push({ tick: ticks, key: 'log.victory', params: {} })
  }

  const fatigueCut = Math.min(trainingRules.partyAuraCap.fatigue, party.reduce((sum, member) => sum + effects.get(member.hero.id)!.fatigueCut, 0))
  const fatigueOwn = new Map(party.map((member) => [member.hero.id, effects.get(member.hero.id)!.selfFatigueCut]))
  // How worn each hero set out, for the strain of going out exhausted.
  const worn = new Map(party.map((member) => [member.hero.id, member.hero.fatigue]))
  const report: DungeonReport = {
    dungeonId,
    party: party.map(({ hero }) => ({ id: hero.id, classId: hero.classId, gender: hero.gender, age: hero.age, ...(hero.genes ? { genes: hero.genes } : {}) })),
    floors,
    victory,
    defeatReason: victory
      ? null
      : openOrdeals ? 'ordeal' : defeatReason(outcome, dungeon.tier, hadTank, hadHealer, averageLevel(party), dungeon.recommendedLevel, statusToll(heroes)),
    ...(openOrdeals ? { openOrdeals } : {}),
    ticks,
    floorsCleared,
    ...(elites ? { elites } : {}),
    gold,
    xp,
    ...(carried ? { potionsUsed: kit.used } : {}),
    ...(hasTraps ? { traps } : {}),
    ...(affixes.length ? { affixes } : {}),
    ...(luck > 0 ? { luck } : {}),
    units: heroUnitsToReport(heroes),
    log,
    conditions: heroes.map((hero) => ({
      id: hero.refId,
      ...strained(judgeCondition(hero), worn.get(hero.refId) ?? 0, rng),
      // Short early trips tire a hero a little; deeper ones more (Docs/fatigue.md).
      // Solace and the iron body take the edge off the road (Docs/identity.md 5a).
      fatigue: Math.round(tripFatigue(dungeon.tier) * (1 - fatigueCut) * (1 - (fatigueOwn.get(hero.refId) ?? 0))) + (hero.hp > 0 ? 0 : lifeRules.fatigue.downedExtra),
    })),
  }
  return { ok: true, report }
}

// The chance an exhausted hero comes home hurt though still standing
// (Docs/fatigue.md, 2026-12-10): none below 'strain.from', then rising to
// 'strain.max' at 100.
export function strainChance(fatigue: number): number {
  const { from, min, max } = lifeRules.fatigue.strain
  if (fatigue < from) return 0
  return min + ((max - min) * Math.min(1, (fatigue - from) / Math.max(1, 100 - from)))
}

function strained(condition: Condition, fatigue: number, rng: Rng): { condition: Condition; strain?: true } {
  if (condition !== 'healthy' && condition !== 'fatigued') return { condition }
  const chance = strainChance(fatigue)
  return chance > 0 && rng.next() < chance ? { condition: 'injured', strain: true } : { condition }
}

export function tripFatigue(tier: number): number {
  const gain = lifeRules.fatigue.gainByTier
  return gain[Math.max(0, Math.min(gain.length, tier) - 1)] ?? 0
}

export function applyReport(hero: Hero, report: DungeonReport): Hero {
  const next = report.conditions.find((entry) => entry.id === hero.id)
  if (!next) {
    return hero
  }
  const grown = gainXp(hero, report.xp)
  const rank = { healthy: 0, fatigued: 1, injured: 2, critical: 3, dead: 4 }
  const condition = rank[next.condition] > rank[hero.condition] ? next.condition : hero.condition
  return {
    ...grown,
    condition,
    fatigue: Math.min(100, hero.fatigue + next.fatigue),
  }
}

// Experience from a trip or the training ground. Each level is a round of
// hard-won experience: every stat grows by the training it adds, and skill
// picks open at their levels.
// Gear experience options count for trips and training, not festivals (review 3ad100c).
export function gainXp(hero: Hero, amount: number, { gear = true }: { gear?: boolean } = {}): Hero {
  // A late bloomer learns faster past the middle levels (Docs/identity.md 5a).
  // A stronger bloodline blooms more, and a stage-3 one sooner (Docs/bloodline.md 6.3).
  const bloomStage = giftStageOf(hero) - 1
  const bloom = hero.gift === 'lateBloomer' && hero.level >= giftRules.lateBloomerLevelByStage[bloomStage] ? 1 + giftRules.lateBloomerXpByStage[bloomStage] : 1
  // Gear with an experience option (Docs/identity.md 5b).
  const study = gear ? 1 + heroSkillEffects(hero).xpGain : 1
  let xp = hero.xp + Math.round(amount * bloom * study)
  let level = hero.level
  // A hero grows only as far as the potential allows (2026-12-01).
  const cap = levelLimit(hero.potential)
  while (level < cap && xp >= xpToNext(level)) {
    xp -= xpToNext(level)
    level += 1
  }
  if (level >= cap) xp = 0
  if (level === hero.level) {
    return { ...hero, xp }
  }
  // Each level a hero reaches with the village awakens some potential (Docs/growth.md).
  const grown = awaken(hero, hero.level, level)
  return { ...createHero({ ...grown, level, training: hero.training + (level - hero.level) * progression.trainingPerLevel }), xp, level }
}

export type StatusToll = { poisonShare: number; stunned: number; muted: number; trapShare?: number; ambushShare?: number; blastShare?: number }

// How much the statuses cost the party: poison's share of the damage taken,
// turns lost to paralysis or slow, and support turns lost to silence.
function statusToll(heroes: BattleUnit[]): StatusToll {
  const taken = heroes.reduce((sum, hero) => sum + hero.taken, 0)
  const poison = heroes.reduce((sum, hero) => sum + hero.poisonTaken, 0)
  return {
    poisonShare: taken > 0 ? poison / taken : 0,
    stunned: heroes.reduce((sum, hero) => sum + hero.stunned, 0),
    muted: heroes.reduce((sum, hero) => sum + hero.muted, 0),
    trapShare: taken > 0 ? heroes.reduce((sum, hero) => sum + hero.trapTaken, 0) / taken : 0,
    ambushShare: taken > 0 ? heroes.reduce((sum, hero) => sum + hero.ambushTaken, 0) / taken : 0,
    blastShare: taken > 0 ? heroes.reduce((sum, hero) => sum + hero.blastTaken, 0) / taken : 0,
  }
}

export function defeatReason(
  outcome: 'wipe' | 'retreat' | 'timeout' | 'victory',
  tier: number,
  hadTank: boolean,
  hadHealer: boolean,
  averageLevel: number,
  recommendedLevel: number,
  toll: StatusToll = { poisonShare: 0, stunned: 0, muted: 0 },
): DungeonReport['defeatReason'] {
  if (outcome === 'retreat') {
    return 'retreated'
  }
  // Missing a tank or a healer is named first at every tier: it is the most useful advice.
  if (!hadTank && tier >= 1) {
    return 'noTank'
  }
  if (!hadHealer && tier >= 1) {
    return 'noHealer'
  }
  // Then the status that hurt most, with the potion that answers it.
  if (toll.poisonShare >= combatRules.poisonedShare) {
    return 'poisoned'
  }
  if (toll.muted >= combatRules.silencedTurns) {
    return 'silenced'
  }
  if (toll.stunned >= combatRules.stunnedTurns) {
    return 'paralyzed'
  }
  // Then the fortress dangers, with the rogue or trinket that answers them.
  if ((toll.trapShare ?? 0) >= combatRules.trappedShare) {
    return 'trapped'
  }
  if ((toll.ambushShare ?? 0) >= combatRules.ambushedShare) {
    return 'ambushed'
  }
  // A boss blast nobody broke or braced for (Docs/depth.md 3c).
  if ((toll.blastShare ?? 0) >= combatRules.blastedShare) {
    return 'blasted'
  }
  if ((outcome === 'wipe' || outcome === 'timeout') && averageLevel < recommendedLevel) {
    return 'tooWeak'
  }
  if (outcome === 'timeout') {
    return 'outmatched'
  }
  return 'wiped'
}

function averageLevel(party: PartyMember[]): number {
  return party.reduce((sum, member) => sum + member.hero.level, 0) / party.length
}

function judgeCondition(unit: BattleUnit): Condition {
  if (unit.hp <= 0) {
    const ratio = unit.overkill / unit.maxHp
    if (ratio >= 0.55) {
      return 'dead'
    }
    if (ratio >= 0.3 || unit.frail) {
      return 'critical'
    }
    return 'injured'
  }
  if (unit.hp / unit.maxHp < 0.6) {
    return 'fatigued'
  }
  return 'healthy'
}

// One number to compare heroes on cards. It reads the same combat unit the
// battle uses (so fatigue and injuries count) but never decides a fight.
export function heroPower(hero: Hero): number {
  const unit = createHeroUnit({ hero, row: 'front' }, 0)
  return Math.round(unit.attack * 2 + unit.defense * 2 + unit.maxHp / 4 + unit.speed + unit.heal)
}
