import { postRules } from './growth'
import { alchemyRules, classById, combatRules, giftRules, lifeRules, magicRules, monsterById, nestRules, potionById, smithRules, trainingRules, withBossTests } from './data'
import { heroGearMods } from './gear'
import { heroTrinkets } from './magic'
import { giftStageOf, heroSkillEffects } from './skills'
import { moraleScale } from './morale'
import type { Rng } from './rng'
import { ultimateRules } from './data'
import { heroUltimate } from './ultimates'
import type { UltimateDef } from './types'
import type { AffixId, BossPhase, BossTests, LogEntry, MonsterDef, MonsterKind, MonsterTrait, PartyMember, PotionId, ReplayUnit, Row, Supplies, Tactics, TestId, UnitReport } from './types'
import { seasonedOf } from './veteran'
import houseData from '../data/houses.json'
import { awakenRules, ordealRules } from './ordeals'
import type { OrdealId } from './ordeals'

export type BattleUnit = {
  id: string
  refId: string
  name: string
  nameKey: string
  index: number
  side: 'hero' | 'enemy'
  row: Row
  reach: 'melee' | 'ranged'
  role: 'tank' | 'dps' | 'healer' | 'support'
  boss: boolean
  aoe: boolean
  hasBuff: boolean
  hasDebuff: boolean
  hp: number
  maxHp: number
  attack: number
  defense: number
  heal: number
  speed: number
  gauge: number
  threat: number
  dot: number
  dotOnHit: number
  buffed: boolean
  debuffed: boolean
  opened: boolean
  dealt: number
  taken: number
  healed: number
  overkill: number
  coward: boolean
  ironWill: boolean
  frail: boolean
  resist: number
  weakHoly: boolean
  weakSilver: boolean
  weakFlame: boolean
  element?: 'flame' | 'silver'
  holy: boolean
  // Status effects (Docs/depth.md 3a). Chances are what this unit inflicts.
  paralyzeOnHit: number
  slowOnHit: number
  silenceOnHit: number
  aoeEvery: number
  poisonCap: number
  actions: number
  paralyzed: boolean
  paralyzeGuard: boolean
  slowed: number
  silenced: number
  immunePoison: number
  immuneStun: number
  // For the defeat report.
  poisonTaken: number
  stunned: number
  muted: number
  // Traps and ambushes (Docs/depth.md 3b). Wards multiply status chances or poison.
  ambush: boolean
  ambushing: boolean
  disarm: number
  alert: boolean
  poisonWard: number
  steady: number
  calm: number
  trapTaken: number
  ambushTaken: number
  // Boss patterns (Docs/depth.md 3c).
  interrupt: boolean
  blastEvery: number
  blastPower: number
  phases: BossPhase[]
  phase: number
  sinceBlast: number
  charging: boolean
  blastAt: number
  braced: boolean
  blastTaken: number
  // Less from charged blasts (Docs/identity.md 5b).
  blastGuard: number
  // Natural silencers hunt healers first; the nest's silence affix does not.
  huntsCasters: boolean
  // How hard the opening ambush strikes (the nest's affix is gentler, 3d).
  ambushPower: number
  // Learned skills (Docs/skills.md).
  guard: number
  volleyEvery: number
  // New classes (Docs/combat-depth.md 7): mending, free bombs, stronger potions.
  mendEvery: number
  brewEvery: number
  potionPower: number
  weaken: number
  cleanse: boolean
  regen: number
  partyGuard: number
  partyAttack: number
  // Branches, gifts and monster traits (Docs/identity.md 5a).
  crit: number
  critDamage: number
  pierce: number
  lifesteal: number
  execute: number
  bossDamage: number
  counter: number
  dodge: number
  burnOnHit: number
  burn: number
  barrier: number
  firstStrike: number
  struck: boolean
  lastStand: number
  revive: number
  reviveUsed: boolean
  holyBonus: number
  aoePower: number
  healTaken: number
  twinStrike: number
  trapGuard: number
  farsight: boolean
  undying: boolean
  undyingUsed: boolean
  vanguard: boolean
  vanguardUsed: boolean
  // The hero's ultimate and this floor's use of it (Docs/ultimates.md).
  ultimate?: UltimateDef
  ultUsed?: boolean
  ultFrom?: number
  // What a rally or shield left on the party for the rest of the floor.
  ultAttack?: number
  ultCrit?: number
  ultGuard?: number
  // Class-unique effects (Docs/skills.md "직업 고유 효과"); heroes only, and
  // the stacks they build up within a floor.
  sig?: Signature
  rageStacks?: number
  focusId?: string
  focusStacks?: number
  calmStacks?: number
  rhythmStacks?: number
  flowReady?: boolean
  rescueUsed?: boolean
  markedPrey?: BattleUnit
  allies?: BattleUnit[]
  foes?: BattleUnit[]
  // Enemy side: what those effects leave on a foe.
  dazzled?: boolean
  exposed?: number
  preyMark?: number
  etched?: number
  guardian: boolean
  // How much hp the angel gives back; higher for a stronger gift (Docs/bloodline.md 6.3).
  guardianHp: number
  guardianUsed: boolean
  // What the party-wide skills of this hero add (applyAuras).
  partySpeed: number
  partyCrit: number
  enemyMiss: number
  shieldShare: number
  partyHoly: number
  partyFirstStrike: number
  kind?: MonsterKind
  armor: boolean
  evasion: number
  nodot: boolean
  fireproof: boolean
  mender: boolean
  thorns: boolean
  // Less from burning: a dragon house's passive (Docs/bloodline.md 7).
  fireWard?: number
  // Bloodline trials on a boss, and what they do to the party (Docs/bloodline.md 9).
  ordeals?: OrdealId[]
  ordealActs?: number
  veilTarget?: string
  fires?: number
  blightBase?: number
  blighted?: boolean
  bound?: boolean
  // Awakened lines at strength 3 (Docs/bloodline.md 6).
  shellPierce?: boolean
  selfRegen?: number
  purify?: boolean
  unmarkable?: boolean
  clearSong?: boolean
  cutsRegen?: boolean
  purgeEvery: number
  enrageAt: number
  enraged: boolean
  elite: boolean
  // Boss tests (Docs/combat-depth.md 1). Hero side: what answers them.
  spell: boolean
  wound: number
  intercept: boolean
  curseGuard: number
  charmGuard: number
  markWard: number
  // What a hero learned from earlier boss tests: a share off each (Docs/combat-depth.md 8-4).
  seasoned: Partial<Record<TestId, number>>
  thornGuard: number
  curseWard: number
  might: number
  cursed: number
  // How much of a cursed hero's healing this curse takes (its boss's, or the rule's).
  curseCut: number
  immuneCurse: number
  charmed: number
  marked: boolean
  markGuard: boolean
  markTaken: number
  charmTaken: number
  // Enemy side: the tests a boss sets.
  regenShare: number
  regenHealed: number
  wounded: number
  corroded: number
  shell: number
  acid: number
  // The grave's ward (Docs/combat-depth.md): late undead minions rise once and
  // their bosses shrug blows off, unless holy water or an exorcist lifts it.
  graveWard: number
  warded: boolean
  risen: boolean
  hallowed: number
  exorcist: boolean
  markEvery: number
  markPower: number
  markTarget: string
  curseEvery: number
  // Every n-th action, a shock through the whole party (2026-12-13).
  shockEvery: number
  // Turns a shocked hero still loses; until then every blow lands harder.
  shocked: number
  charmEvery: number
  // Late bosses put harder tests (Docs/combat-depth.md 4); 0 keeps the rule.
  bossCurseCut: number
  bossCharmActions: number
  enragePower: number
}

// The class-unique effects a hero fights with; party-wide ones (requiem,
// last foe, bramble, remedy, head start) hold the party's best after applyAuras.
export type Signature = {
  cleave: number; rage: number; poisonFeast: number; pinpoint: number; spellEcho: number; shatter: number; calmMind: number
  atonement: number; expose: number; requiem: number; flowStep: number; duet: number; dazzle: number; hpStrike: number
  rescue: number; remedy: number; headStart: number; corrode: number; skyReach: number; highGround: number; emberSkin: number
  runeStrike: number; arcSplash: number; wardSteal: number; hunterMark: number; rhythm: number; stagger: number; lastFoe: number
  bramble: number; overgrowth: number; deepRoots: number; radiant: number; spiritEvery: number
}
const SIGNATURE_KEYS = [
  'cleave', 'rage', 'poisonFeast', 'pinpoint', 'spellEcho', 'shatter', 'calmMind', 'atonement', 'expose', 'requiem', 'flowStep', 'duet',
  'dazzle', 'hpStrike', 'rescue', 'remedy', 'headStart', 'corrode', 'skyReach', 'highGround', 'emberSkin', 'runeStrike', 'arcSplash',
  'wardSteal', 'hunterMark', 'rhythm', 'stagger', 'lastFoe', 'bramble', 'overgrowth', 'deepRoots', 'radiant', 'spiritEvery',
] as const
const sigRules = combatRules.signature
// A hero's signature effects, or none when every one is zero, so fights
// without them roll and replay as before.
function signatureOf(learned: Record<string, unknown>): Signature | undefined {
  const sig = Object.fromEntries(SIGNATURE_KEYS.map((key) => [key, Number(learned[key] ?? 0)])) as Signature
  return SIGNATURE_KEYS.some((key) => sig[key] > 0) ? sig : undefined
}
const PARTY_SIGNATURES = ['requiem', 'lastFoe', 'bramble', 'remedy', 'headStart'] as const

// Potions a party carries into a fight and what it has drunk.
// saveTonic: tonics held back for a boss further down that shocks the whole party.
export type Kit = { stock: Supplies; used: Supplies; saveTonic?: number }

const STATUS_FREE = {
  paralyzeOnHit: 0,
  slowOnHit: 0,
  silenceOnHit: 0,
  aoeEvery: 0,
  poisonCap: 0,
  actions: 0,
  paralyzed: false,
  paralyzeGuard: false,
  slowed: 0,
  silenced: 0,
  immunePoison: 0,
  immuneStun: 0,
  poisonTaken: 0,
  stunned: 0,
  muted: 0,
  ambush: false,
  ambushing: false,
  disarm: 0,
  alert: false,
  poisonWard: 1,
  steady: 1,
  calm: 1,
  trapTaken: 0,
  ambushTaken: 0,
  interrupt: false,
  blastEvery: 0,
  blastPower: 1,
  phases: [] as BossPhase[],
  phase: 0,
  sinceBlast: 0,
  charging: false,
  blastAt: 0,
  braced: false,
  blastTaken: 0,
  blastGuard: 0,
  huntsCasters: false,
  ambushPower: 1,
  guard: 0,
  volleyEvery: 0,
  mendEvery: 0,
  brewEvery: 0,
  potionPower: 0,
  weaken: 0,
  cleanse: false,
  regen: 0,
  partyGuard: 0,
  partyAttack: 0,
  crit: 0,
  critDamage: 0,
  pierce: 0,
  lifesteal: 0,
  execute: 0,
  bossDamage: 0,
  counter: 0,
  dodge: 0,
  burnOnHit: 0,
  burn: 0,
  barrier: 0,
  firstStrike: 0,
  struck: false,
  lastStand: 0,
  revive: 0,
  reviveUsed: false,
  holyBonus: 0,
  aoePower: 0,
  healTaken: 0,
  twinStrike: 0,
  trapGuard: 0,
  farsight: false,
  undying: false,
  undyingUsed: false,
  vanguard: false,
  vanguardUsed: false,
  guardian: false,
  guardianHp: 0,
  guardianUsed: false,
  partySpeed: 0,
  partyCrit: 0,
  enemyMiss: 0,
  shieldShare: 0,
  partyHoly: 0,
  partyFirstStrike: 0,
  armor: false,
  evasion: 0,
  nodot: false,
  fireproof: false,
  mender: false,
  thorns: false,
  purgeEvery: 0,
  enrageAt: 0,
  enraged: false,
  elite: false,
  spell: false,
  wound: 0,
  intercept: false,
  curseGuard: 0,
  charmGuard: 0,
  markWard: 1,
  seasoned: {},
  thornGuard: 1,
  curseWard: 1,
  might: 0,
  cursed: 0,
  curseCut: 0,
  immuneCurse: 0,
  charmed: 0,
  marked: false,
  markGuard: false,
  markTaken: 0,
  charmTaken: 0,
  regenShare: 0,
  regenHealed: 0,
  wounded: 0,
  corroded: 0,
  shell: 0,
  acid: 0,
  graveWard: 0,
  warded: false,
  risen: false,
  hallowed: 0,
  exorcist: false,
  markEvery: 0,
  markPower: 0,
  markTarget: '',
  curseEvery: 0,
  shockEvery: 0,
  shocked: 0,
  charmEvery: 0,
  bossCurseCut: 0,
  bossCharmActions: 0,
  enragePower: 1,
}

export type FloorOutcome = 'victory' | 'wipe' | 'retreat' | 'timeout'

export function createHeroUnit(member: PartyMember, index: number): BattleUnit {
  const hero = member.hero
  const klass = classById(hero.classId)
  const tough = hero.traitIds.includes('tough')
  // The opening buff or debuff follows the innate skill and each branch's first step, as before branches.
  const skills = new Set(klass.skills.filter((skill) => (skill.tier ?? 1) <= 1).map((skill) => skill.kind))
  const learned = heroSkillEffects(hero, { allies: member.allies, bonded: (member.healBonus ?? member.bonus ?? 0) > 0 })
  const baseHp = Math.max(1, Math.round((klass.hpBase + hero.stats.vit * klass.hpPerVit) * (tough ? combatRules.toughHp : 1) * (1 + learned.hp)))
  const gear = heroGearMods(hero)
  // Heirlooms in a descendant's hands (Docs/tavern.md).
  gear.attack += member.heirloom?.attack ?? 0
  gear.defense += member.heirloom?.defense ?? 0
  const element = hero.gear.find((item) => item.element)?.element
  const fatiguePenalty =
    hero.fatigue >= lifeRules.fatigue.exhaustedAt
      ? lifeRules.fatigue.exhaustedPenalty
      : hero.fatigue >= lifeRules.fatigue.tiredAt
        ? lifeRules.fatigue.tiredPenalty
        : 0
  const injuryPenalty =
    hero.condition === 'critical'
      ? lifeRules.injury.criticalPenalty
      : hero.condition === 'injured'
        ? lifeRules.injury.injuredPenalty
        : 0
  const fatigueScale = 1 - fatiguePenalty
  const injuryScale = 1 - injuryPenalty
  // Bonds and personalities: a lift beside friends, a small drag beside a clash (Docs/personality.md).
  const bondScale = 1 + (member.bonus ?? 0)
  const maxHp = Math.max(1, Math.round(baseHp * injuryScale))
  const trinkets = heroTrinkets(hero)
  const spirit = moraleScale(hero)
  const unit: BattleUnit = {
    id: hero.id,
    refId: hero.id,
    name: hero.name,
    nameKey: '',
    index,
    side: 'hero',
    row: member.row,
    reach: klass.reach,
    role: klass.role,
    boss: false,
    aoe: klass.aoe,
    hasBuff: skills.has('buff'),
    hasDebuff: skills.has('debuff'),
    hp: maxHp,
    maxHp,
    attack: (hero.stats[klass.attackStat] * klass.attackScale + gear.attack) * fatigueScale * injuryScale * bondScale * (1 + learned.attack) * spirit.attack * (1 + (member.blessing ?? 0)) * (1 + (member.cheer ?? 0)),
    defense: (hero.stats.vit * klass.defenseScale + gear.defense) * (1 + (member.cheer ?? 0)),
    heal: hero.stats.wis * klass.healScale * (1 + (member.healBonus ?? Math.max(0, member.bonus ?? 0))) * (1 + learned.heal),
    speed: Math.max(1, (hero.stats.agi + (hero.traitIds.includes('nocturnal') ? combatRules.nocturnalSpeed : 0)) * fatigueScale * (1 + learned.speed) * spirit.speed),
    gauge: 0,
    threat: (klass.role === 'tank' ? combatRules.tankThreat : combatRules.baseThreat) + learned.threat,
    dot: 0,
    dotOnHit: learned.bleed,
    buffed: false,
    debuffed: false,
    opened: false,
    dealt: 0,
    taken: 0,
    healed: 0,
    overkill: 0,
    coward: hero.traitIds.includes('coward'),
    ironWill: hero.traitIds.includes('ironWill'),
    frail: hero.traitIds.includes('frail'),
    resist: 1,
    weakHoly: false,
    weakSilver: false,
    weakFlame: false,
    element,
    holy: klass.holy ?? false,
    ...STATUS_FREE,
    disarm: Math.max(hero.classId === 'rogue' ? magicRules.disarm : 0, trinkets.has('trapSense') ? magicRules.senseDisarm : 0),
    alert: trinkets.has('alert') || learned.alert,
    poisonWard: (trinkets.has('poisonWard') ? magicRules.ward : 1) * (1 - learned.dotGuard),
    // Steadfast heroes cannot be stunned or slowed.
    steady: learned.steadfast ? 0 : trinkets.has('steady') ? magicRules.ward : 1,
    calm: trinkets.has('calm') ? magicRules.ward : 1,
    spell: klass.spell ?? hero.classId === 'mage',
    wound: learned.wound,
    intercept: learned.intercept,
    curseGuard: learned.curseGuard,
    charmGuard: learned.charmGuard,
    markWard: trinkets.has('markWard') ? 1 - magicRules.markWard : 1,
    seasoned: seasonedOf(hero),
    thornGuard: trinkets.has('thornGuard') ? magicRules.ward : 1,
    curseWard: trinkets.has('curseWard') ? magicRules.ward : 1,
    interrupt: klass.interrupt ?? false,
    guard: learned.guard,
    volleyEvery: learned.volleyEvery,
    mendEvery: learned.mendEvery,
    brewEvery: learned.brewEvery,
    potionPower: learned.potionPower,
    weaken: learned.weaken * (1 + learned.weakenPower),
    cleanse: learned.cleanse,
    exorcist: learned.exorcist,
    regen: learned.regen,
    partyGuard: learned.partyGuard + (member.captain ? postRules.captain.partyGuard : 0),
    partyAttack: learned.partyAttack + (member.captain ? postRules.captain.partyAttack : 0),
    crit: learned.crit,
    critDamage: learned.critDamage,
    pierce: Math.min(1, learned.pierce),
    lifesteal: learned.lifesteal,
    execute: learned.execute,
    bossDamage: learned.bossDamage,
    counter: learned.counter,
    dodge: learned.dodge,
    paralyzeOnHit: learned.stun,
    slowOnHit: learned.slow,
    burnOnHit: Math.round(learned.burn * (1 + learned.burnPower)),
    firstStrike: learned.firstStrike,
    lastStand: learned.lastStand,
    revive: learned.revive,
    holyBonus: learned.holy,
    aoePower: learned.aoePower,
    healTaken: learned.healTaken,
    twinStrike: learned.twinStrike,
    trapGuard: learned.trapGuard,
    blastGuard: Math.min(smithRules.blastGuardCap, learned.blastGuard),
    farsight: learned.farsight,
    undying: learned.undying,
    vanguard: learned.vanguard,
    guardian: learned.guardian,
    guardianHp: learned.guardian ? giftRules.guardianHpByStage[Math.max(1, giftStageOf(hero)) - 1] : 0,
    partySpeed: learned.partySpeed,
    partyCrit: learned.partyCrit,
    enemyMiss: learned.enemyMiss,
    shieldShare: learned.shield,
    partyHoly: learned.partyHoly,
    partyFirstStrike: learned.partyFirstStrike,
    ...(heroUltimate(hero) ? { ultimate: heroUltimate(hero) } : {}),
    ...(signatureOf(learned) ? { sig: signatureOf(learned) } : {}),
  }
  applyHouse(unit, member, klass.attackStat === 'int')
  applyAwakening(unit, member)
  return unit
}

// Awakened lines (Docs/bloodline.md 6): strength 3 opens the line's ability,
// and a hero born to the line's own class uses it more strongly (8).
function applyAwakening(unit: BattleUnit, member: PartyMember) {
  const hero = member.hero
  const own = classById(hero.classId).bloodline?.line
  for (const strand of [hero.blood?.main, hero.blood?.side]) {
    if (!strand || strand.level < 3) continue
    const born = own === strand.id
    const power = born ? awakenRules.classPower : 1
    if (strand.id === 'steel') {
      unit.guard = 1 - (1 - unit.guard) * (1 - awakenRules.steelGuard * power)
    } else if (strand.id === 'radiance') {
      unit.purify = true
      if (born) unit.cleanse = true
    } else if (strand.id === 'arcane') {
      unit.shellPierce = true
      if (born) unit.pierce = Math.min(1, unit.pierce + awakenRules.arcanePierce)
    } else if (strand.id === 'hawk') {
      unit.cutsRegen = true
      if (born) unit.crit += awakenRules.hawkCrit
    } else if (strand.id === 'shadow') {
      unit.unmarkable = true
      if (born) unit.dodge = Math.min(trainingRules.dodgeCap, unit.dodge + awakenRules.shadowDodge)
    } else if (strand.id === 'melody') {
      unit.clearSong = true
      if (born) unit.calm *= 1 / awakenRules.classPower
    } else if (strand.id === 'grove') {
      unit.selfRegen = awakenRules.groveRegen * power
      unit.poisonWard = 0
    } else if (strand.id === 'dragon') {
      unit.fireWard = 0
      unit.blastGuard = 1 - (1 - unit.blastGuard) * (1 - awakenRules.dragonBlast * power)
    }
  }
}

type PerkTable = Record<string, Record<string, number> | undefined>
const perks = houseData.perks as unknown as { passive: PerkTable; bond: PerkTable; skill: PerkTable; skillLevel: number; secret: { share: number; tests: Record<string, TestId[] | undefined> } }

// House perks by crest stage (Docs/bloodline.md 7): 1 a passive for every
// member, 2 a bond when kin go together, 3 the house skill (from Lv10; a
// training hall annex makes it stronger), 5 the secret art against the
// line's boss tests. Stage 4 (heirlooms) is in heirloom.ts.
function applyHouse(unit: BattleUnit, member: PartyMember, caster: boolean) {
  const house = member.house
  if (!house || house.stage < 1) return
  const line = house.bloodline
  const passive = perks.passive[line] ?? {}
  unit.defense *= 1 + (passive.defense ?? 0)
  unit.heal *= 1 + (passive.heal ?? 0)
  if (caster) unit.attack *= 1 + (passive.spell ?? 0)
  unit.crit += passive.crit ?? 0
  unit.dodge = Math.min(trainingRules.dodgeCap, unit.dodge + (passive.dodge ?? 0))
  unit.poisonWard *= 1 - (passive.poison ?? 0)
  unit.fireWard = 1 - (passive.fire ?? 0)
  if (house.stage >= 2 && house.bond) {
    const bond = perks.bond[line] ?? {}
    unit.guard = 1 - (1 - unit.guard) * (1 - (bond.guard ?? 0))
    unit.healTaken += bond.healTaken ?? 0
    unit.pierce = Math.min(1, unit.pierce + (bond.pierce ?? 0))
    unit.critDamage += bond.critDamage ?? 0
    unit.dodge = Math.min(trainingRules.dodgeCap, unit.dodge + (bond.dodge ?? 0))
    unit.speed *= 1 + (bond.speed ?? 0)
    unit.regen += bond.regen ?? 0
    unit.attack *= 1 + (bond.attack ?? 0)
  }
  if (house.stage >= 3 && member.hero.level >= perks.skillLevel) {
    const skill = perks.skill[line] ?? {}
    const power = house.annex === 'hall' ? houseData.annexes.hall.skill : 1
    unit.partyGuard += (skill.partyGuard ?? 0) * power
    unit.partyAttack += (skill.partyAttack ?? 0) * power
    unit.partyHoly += (skill.partyHoly ?? 0) * power
    unit.partyCrit += (skill.partyCrit ?? 0) * power
    unit.partySpeed += (skill.partySpeed ?? 0) * power
    unit.enemyMiss += (skill.enemyMiss ?? 0) * power
    unit.regen += (skill.regen ?? 0) * power
  }
  if (house.stage >= 5) {
    for (const test of perks.secret.tests[line] ?? []) {
      unit.seasoned = { ...unit.seasoned, [test]: Math.max(unit.seasoned[test] ?? 0, perks.secret.share) }
    }
  }
}

// Party-wide skills (ward, veil, bless, anthem) apply when the party sets
// out, added up to a cap (Docs/skills.md).
export function applyAuras(heroes: BattleUnit[]) {
  const cap = trainingRules.partyAuraCap
  const total = (key: 'partyGuard' | 'partyAttack' | 'partySpeed' | 'partyCrit' | 'enemyMiss' | 'shieldShare' | 'partyHoly' | 'partyFirstStrike', most: number) =>
    Math.min(most, heroes.reduce((sum, hero) => sum + hero[key], 0))
  const guard = total('partyGuard', cap.guard)
  const attack = total('partyAttack', cap.attack)
  const speed = total('partySpeed', cap.speed)
  const crit = total('partyCrit', cap.crit)
  const miss = total('enemyMiss', cap.miss)
  const shield = total('shieldShare', cap.shield)
  const holy = total('partyHoly', cap.holy)
  const first = total('partyFirstStrike', cap.firstStrike)
  // One singer or dancer is enough to steady the whole party against curses and charms.
  // Party-wide class effects: the party's best one counts for everyone.
  const partySig = Object.fromEntries(PARTY_SIGNATURES.map((key) => [key, Math.max(0, ...heroes.map((hero) => hero.sig?.[key] ?? 0))])) as Pick<Signature, (typeof PARTY_SIGNATURES)[number]>
  const anyPartySig = PARTY_SIGNATURES.some((key) => partySig[key] > 0)
  const curseGuard = Math.max(0, ...heroes.map((hero) => hero.curseGuard))
  const charmGuard = Math.max(0, ...heroes.map((hero) => hero.charmGuard))
  for (const hero of heroes) {
    if (guard > 0) {
      hero.guard = 1 - (1 - hero.guard) * (1 - guard)
    }
    if (attack > 0) {
      hero.attack *= 1 + attack
    }
    hero.speed *= 1 + speed
    hero.crit += crit
    hero.dodge = Math.min(trainingRules.dodgeCap, hero.dodge + miss)
    hero.shieldShare = shield
    hero.holyBonus += holy
    hero.firstStrike += first
    hero.curseGuard = curseGuard
    hero.charmGuard = charmGuard
    if (anyPartySig) {
      hero.sig = { ...(hero.sig ?? (Object.fromEntries(SIGNATURE_KEYS.map((key) => [key, 0])) as Signature)), ...partySig }
    }
  }
}

// A raid boss's health pool across attempts: `hp` in (null for a fresh boss),
// `left` and `max` out (Docs/endgame.md 4c).
export type RaidPool = { hpScale: number; hp: number | null; left?: number; max?: number }

export function simulateFloor(
  heroes: BattleUnit[],
  monsterIds: string[],
  tactics: Tactics,
  rng: Rng,
  log: LogEntry[],
  floorNumber: number,
  floors?: ReplayUnit[][],
  monsterScale = 1,
  kit?: Kit,
  trapChance = 0,
  affixes: AffixId[] = [],
  raid?: RaidPool,
  elite = 0,
  // A mock fight in the war room ends once the boss falls to this share of its health (Docs/combat-depth.md 8-3).
  stopAt?: number,
  // A special fight sets its boss's tests (Docs/combat-depth.md 5).
  bossTests?: BossTests,
  // Bloodline trials on this floor and which the party cannot answer (Docs/bloodline.md 9).
  ordeal?: { ids: OrdealId[]; unsolved: OrdealId[] },
  // Elites in the tense tiers also hit harder (Docs/balance.md 긴장감).
  eliteAttack = 1,
): { outcome: FloorOutcome; ticks: number; trap: TrapResult } {
  const enemies = monsterIds.map((id, index) => enemyUnit(withBossTests(monsterById(id), bossTests), index, monsterScale))
  // Elites in the deeper dungeons (Docs/identity.md 5a): only where the chance is set, so other fights roll the same.
  if (elite > 0) {
    for (const enemy of enemies) {
      if (!enemy.boss && rng.next() < elite) {
        makeElite(enemy, rng)
        enemy.attack *= eliteAttack
      }
    }
  }
  // A raid boss has a far deeper pool of health and keeps what it lost
  // between attempts (Docs/endgame.md 4c).
  const raidBoss = raid ? enemies.find((enemy) => enemy.boss) : undefined
  if (raid && raidBoss) {
    raidBoss.maxHp = Math.round(raidBoss.maxHp * raid.hpScale)
    raidBoss.hp = raid.hp == null ? raidBoss.maxHp : Math.max(1, Math.min(raidBoss.maxHp, raid.hp))
    raid.max = raidBoss.maxHp
  }
  const done = <T,>(result: T): T => {
    if (raid && raidBoss) {
      raid.left = Math.max(0, raidBoss.hp)
    }
    return result
  }
  applyAffixes(enemies, affixes)
  floors?.push([...heroes, ...enemies].map(replayUnit))
  push(log, 0, 'log.floor', { floor: floorNumber })
  const holder = ordeal?.ids.length ? (enemies.find((enemy) => enemy.boss) ?? [...enemies].sort((a, b) => b.maxHp - a.maxHp || a.index - b.index)[0]) : undefined
  if (ordeal && holder) {
    holder.ordeals = [...ordeal.unsolved]
    holder.ordealActs = 0
    holder.fires = 0
    holder.veilTarget = ''
    for (const id of ordeal.ids) {
      push(log, 0, ordeal.unsolved.includes(id) ? 'log.ordealOpen' : 'log.ordealAnswered', { ...actorParams(holder), ordeal: id })
    }
  }
  for (const hero of heroes) {
    if (hero.blightBase != null) {
      hero.maxHp = hero.blightBase
      hero.blightBase = undefined
    }
    hero.blighted = false
    if (hero.bound) {
      hero.bound = false
      hero.charmed = 0
    }
    hero.braced = false
    hero.struck = false
    hero.vanguardUsed = false
    hero.reviveUsed = false
    hero.undyingUsed = false
    if (hero.ultimate) {
      hero.ultUsed = false
      hero.ultFrom = hero.actions
      hero.ultAttack = 0
      hero.ultCrit = 0
      hero.ultGuard = 0
    }
    if (hero.sig) {
      hero.rageStacks = 0
      hero.focusId = ''
      hero.focusStacks = 0
      hero.calmStacks = 0
      hero.rhythmStacks = 0
      hero.flowReady = false
      hero.rescueUsed = false
      hero.markedPrey = undefined
      hero.allies = heroes
      hero.foes = enemies
      // A stimulant at the start of each floor (alchemist).
      if (hero.sig.headStart > 0 && hero.hp > 0) hero.gauge += combatRules.gaugeThreshold * hero.sig.headStart
    }
    hero.barrier = hero.hp > 0 && hero.shieldShare > 0 ? Math.round(hero.maxHp * hero.shieldShare) : 0
    hero.might = 0
    hero.shocked = 0
    hero.marked = false
    hero.markGuard = false
    hero.cursed = 0
    hero.immuneCurse = 0
    hero.charmed = 0
  }
  // Mind control: the strongest hero is the boss's for the whole fight.
  if (holder?.ordeals?.includes('mindControl')) {
    const strongest = [...living(heroes)].sort((a, b) => b.attack - a.attack || a.index - b.index)[0]
    if (strongest && living(heroes).length > 1) {
      strongest.bound = true
      strongest.charmed = Number.MAX_SAFE_INTEGER
      push(log, 0, 'log.ordealBound', { ...actorParams(holder), ...targetParams(strongest) })
    }
  }
  const wardHolder = enemies.find((enemy) => enemy.boss && enemy.graveWard) ?? enemies.find((enemy) => enemy.graveWard)
  if (wardHolder) {
    const exorcist = living(heroes).find(canExorcise)
    push(log, 0, exorcist ? 'log.graveLift' : 'log.graveWard', actorParams(exorcist ?? wardHolder))
  }
  const trap = springTrap(heroes, trapChance, rng, log)
  // Ambushers start ready to strike, unless a hero on watch spots them.
  const ambushers = enemies.filter((enemy) => enemy.ambush)
  if (ambushers.length) {
    const watcher = living(heroes).find((hero) => hero.alert)
    if (watcher) {
      push(log, 0, 'log.alert', actorParams(watcher))
    } else {
      for (const enemy of ambushers) {
        enemy.gauge = combatRules.gaugeThreshold
        enemy.ambushing = true
      }
    }
  }
  let tick = 0
  while (tick < combatRules.maxTicks) {
    updateWards(heroes, enemies)
    reviveFallen(heroes, tick, log)
    // The guardian angel stands the whole party up once a trip.
    const angel = !living(heroes).length ? heroes.find((hero) => hero.guardian && !hero.guardianUsed) : undefined
    if (angel) {
      // Once a trip for the whole party, however many angels it carries; the strongest one lifts.
      const lift = Math.max(...heroes.filter((hero) => hero.guardian).map((hero) => hero.guardianHp || giftRules.guardianHpByStage[0]))
      for (const hero of heroes) {
        hero.guardianUsed = true
        hero.hp = Math.max(1, Math.round(hero.maxHp * lift))
        hero.dot = 0
        hero.burn = 0
      }
      push(log, tick, 'log.guardian', actorParams(angel))
    }
    if (!living(heroes).length) {
      push(log, tick, 'log.defeat')
      return done({ outcome: 'wipe' as const, ticks: tick, trap })
    }
    const bossNow = stopAt != null ? enemies.find((enemy) => enemy.boss) : undefined
    if (!living(enemies).length || (bossNow && bossNow.hp <= bossNow.maxHp * stopAt!)) {
      push(log, tick, 'log.floorClear', { floor: floorNumber })
      return done({ outcome: 'victory' as const, ticks: tick, trap })
    }
    tick += 1
    for (const unit of [...heroes, ...enemies]) {
      if (unit.hp > 0) {
        unit.gauge += unit.slowed > 0 ? unit.speed * combatRules.slowFactor : unit.speed
      }
    }
    const ready = [...heroes, ...enemies]
      .filter((unit) => unit.hp > 0 && unit.gauge >= combatRules.gaugeThreshold)
      .sort((a, b) => b.gauge - a.gauge || a.index - b.index || a.id.localeCompare(b.id))
    // A charged blast lands on its own clock, ahead of anyone's gauge (Docs/depth.md 3c).
    const blaster = enemies.find((enemy) => enemy.hp > 0 && enemy.charging && tick >= enemy.blastAt)
    if (blaster) {
      enemyAct(blaster, heroes, rng, tick, log, enemies)
      endTurn(blaster, false)
      advancePhases(enemies, monsterScale, tick, log, affixes)
      continue
    }
    // Everyone whose gauge is full acts this tick, fullest first, so fast
    // parties cannot starve slower enemies of their turns.
    for (const actor of ready) {
      if (!living(heroes).length || !living(enemies).length) break
      if (actor.hp <= 0 || actor.gauge < combatRules.gaugeThreshold) continue
      actor.gauge -= combatRules.gaugeThreshold
      if (actor.dot > 0) {
        const dotDamage = Math.max(1, Math.round(actor.dot * (actor.ironWill ? combatRules.ironWillDot : 1) * actor.poisonWard))
        actor.poisonTaken += dotDamage
        hurt(actor, dotDamage, tick, log, 'log.dot')
        advancePhases(enemies, monsterScale, tick, log, affixes)
        if (actor.hp <= 0) {
          continue
        }
      }
      if (actor.burn > 0) {
        hurt(actor, Math.max(1, Math.round(actor.burn * actor.poisonWard * (actor.fireWard ?? 1))), tick, log, 'log.burn')
        advancePhases(enemies, monsterScale, tick, log, affixes)
        if (actor.hp <= 0) {
          continue
        }
      }
      if (actor.side === 'hero') {
        const average = averageHpRatio(heroes)
        if (average * 100 < tactics.retreatBelow) {
          push(log, tick, 'log.retreat', { hp: Math.round(average * 100) })
          return done({ outcome: 'retreat' as const, ticks: tick, trap })
        }
        // A tonic costs no turn: it clears paralysis and slow from the whole
        // party, guards everyone for a while, and the hero acts (2026-12-13).
        if ((actor.paralyzed || actor.slowed > 0) && kit && (kit.stock.tonic ?? 0) > (kit.saveTonic ?? 0)) {
          drinkTonic(actor, heroes, kit, tick, log)
        }
        // Paralysis takes this turn; the next one cannot be paralysed again.
        if (actor.paralyzed) {
          // A shock holds for more than one turn.
          actor.shocked = Math.max(0, actor.shocked - 1)
          actor.paralyzed = actor.shocked > 0
          actor.paralyzeGuard = true
          actor.stunned += 1
          push(log, tick, 'log.paralyzed', { ...actorParams(actor), ...(actor.paralyzed ? { held: 1 } : {}) })
          endTurn(actor, true)
          continue
        }
        // A charmed hero strikes an ally, unless a clarity potion clears the head (Docs/combat-depth.md 1).
        if (actor.charmed > 0) {
          if (kit && (kit.stock.clarity ?? 0) > 0 && !actor.bound) {
            kit.stock.clarity = (kit.stock.clarity ?? 0) - 1
            kit.used.clarity = (kit.used.clarity ?? 0) + 1
            push(log, tick, 'log.potion', { ...actorParams(actor), potion: 'clarity' })
            actor.charmed = 0
          } else {
            const allies = living(heroes).filter((hero) => hero !== actor)
            const victim = allies[Math.floor(rng.next() * allies.length)]
            if (victim) {
              push(log, tick, 'log.charmed', { ...actorParams(actor), ...targetParams(victim) })
              const before = victim.taken
              strike(actor, victim, rng, tick, log, tests.charmPower, true)
              victim.charmTaken += victim.taken - before
            }
          }
          endTurn(actor, false)
          advancePhases(enemies, monsterScale, tick, log, affixes)
          continue
        }
        // A bracing hero holds still: no potions until the blast lands (review 7eaca30).
        if (!(kit && !actor.braced && drinkPotion(actor, kit, tactics, tick, log, heroes, enemies))) {
          heroAct(actor, heroes, enemies, tactics, rng, tick, log)
        }
        if (actor.sig) signatureAfterTurn(actor, enemies, rng, tick, log)
        // The vanguard's first turn of a floor comes round again at once.
        if (actor.vanguard && !actor.vanguardUsed) {
          actor.vanguardUsed = true
          actor.gauge += combatRules.gaugeThreshold
        }
        // Roots of life: an awakened grove hero mends a little each turn.
        if ((actor.selfRegen ?? 0) > 0 && actor.hp > 0) {
          const healed = Math.min(actor.maxHp - actor.hp, Math.round(actor.maxHp * actor.selfRegen! * healFactor(actor)))
          if (healed > 0) {
            actor.hp += healed
            actor.healed += healed
            push(log, tick, 'log.heal', { ...actorParams(actor), ...targetParams(actor), amount: healed })
          }
        }
        // Hymn: a little healing for everyone on each of the singer's turns.
        if (actor.regen > 0) {
          for (const ally of living(heroes)) {
            const roots = actor.sig && actor.sig.deepRoots > 0 && ally.hp / ally.maxHp < sigRules.deepRootsBelow ? 1 + actor.sig.deepRoots : 1
            const healed = ally.blighted ? 0 : Math.min(ally.maxHp - ally.hp, Math.max(1, Math.round(ally.maxHp * actor.regen * roots * healFactor(ally))))
            if (healed > 0) {
              ally.hp += healed
              actor.healed += healed
              push(log, tick, 'log.heal', { ...actorParams(actor), ...targetParams(ally), amount: healed })
            }
          }
        }
      } else if (actor.paralyzed) {
        // A stunned monster loses this turn; the next one cannot be stunned again.
        actor.paralyzed = false
        actor.paralyzeGuard = true
        push(log, tick, 'log.paralyzed', actorParams(actor))
        endTurn(actor, true)
        continue
      } else {
        enemyAct(actor, heroes, rng, tick, log, enemies)
        // With the brace tactic the whole party takes its stance at the warning.
        if (tactics.blast === 'brace' && actor.charging && actor.blastAt === tick + combatRules.chargeTicks) {
          for (const hero of living(heroes)) {
            hero.braced = true
            push(log, tick, 'log.brace', actorParams(hero))
          }
        }
      }
      endTurn(actor, false)
      advancePhases(enemies, monsterScale, tick, log, affixes)
    }
  }
  push(log, tick, 'log.defeat')
  return done({ outcome: 'timeout' as const, ticks: tick, trap })
}

export type TrapResult = 'none' | 'disarmed' | 'sprung'

// A trap before the fight (Docs/depth.md 3b). The best disarmer tries first;
// a sprung trap hurts everyone but never knocks anyone out, and costs the
// party its head start. Rolls only happen where traps exist.
export function springTrap(heroes: BattleUnit[], chance: number, rng: Rng, log: LogEntry[]): TrapResult {
  // A far-sighted hero walks the party round every trap (Docs/identity.md 5a).
  if (!(chance > 0) || living(heroes).some((hero) => hero.farsight) || rng.next() >= chance) {
    return 'none'
  }
  const alive = living(heroes)
  const best = [...alive].sort((a, b) => b.disarm - a.disarm || a.index - b.index)[0]
  if (best && best.disarm > 0 && rng.next() < best.disarm) {
    push(log, 0, 'log.disarm', actorParams(best))
    return 'disarmed'
  }
  push(log, 0, 'log.trap')
  for (const hero of alive) {
    const amount = Math.min(hero.hp - 1, Math.round(hero.maxHp * magicRules.trapDamage * (1 - hero.trapGuard)))
    if (amount > 0) {
      hero.hp -= amount
      hero.taken += amount
      hero.trapTaken += amount
      push(log, 0, 'log.trapHit', { ...actorParams(hero), amount })
    }
    hero.gauge = 0
  }
  return 'sprung'
}

export function heroUnitsToReport(units: BattleUnit[]): UnitReport[] {
  return units.map((unit) => ({
    id: unit.id,
    name: unit.name,
    nameKey: unit.nameKey,
    side: unit.side,
    hp: unit.hp,
    maxHp: unit.maxHp,
    dealt: unit.dealt,
    taken: unit.taken,
    healed: unit.healed,
  }))
}

function heroAct(
  actor: BattleUnit,
  heroes: BattleUnit[],
  enemies: BattleUnit[],
  tactics: Tactics,
  rng: Rng,
  tick: number,
  log: LogEntry[],
) {
  // A boss is gathering power: break it, or brace for it (Docs/depth.md 3c).
  const charger = living(enemies).find((enemy) => enemy.charging)
  if (charger) {
    if (actor.braced) {
      // Bracing heroes hold their stance until the blast lands; a healer still heals.
      const patient = actor.role === 'healer' && actor.silenced <= 0 ? lowestRatio(living(heroes)) : undefined
      if (!(patient && patient.hp / patient.maxHp < tactics.healBelow / 100)) {
        return
      }
    } else if (tactics.blast !== 'brace' && actor.interrupt && actor.silenced <= 0) {
      const reach = actor.reach === 'melee' ? frontOrAll(enemies) : living(enemies)
      if (reach.includes(charger)) {
        charger.charging = false
        charger.sinceBlast = 0
        push(log, tick, 'log.interrupt', { ...actorParams(actor), ...targetParams(charger) })
        return
      }
    }
  }
  // Silence leaves only plain attacks: no taunt, healing, buffs or debuffs.
  if (actor.silenced > 0) {
    if (actor.role === 'healer' || actor.role === 'support' || (actor.role === 'tank' && !actor.opened)) {
      actor.muted += 1
    }
    attack(actor, enemies, tactics, rng, tick, log)
    return
  }
  if (actor.ultimate && !actor.ultUsed && unleash(actor, actor.ultimate, heroes, enemies, tactics, rng, tick, log)) {
    return
  }
  if (actor.role === 'tank' && !actor.opened) {
    actor.opened = true
    actor.threat += combatRules.tauntThreat
    push(log, tick, 'log.taunt', actorParams(actor))
    return
  }
  // A paladin's rescue: once a floor, an ally near death is pulled back at once.
  if (actor.sig && actor.sig.rescue > 0 && !actor.rescueUsed) {
    const patient = lowestRatio(living(heroes))
    if (patient && patient.hp / patient.maxHp < sigRules.rescueBelow) {
      actor.rescueUsed = true
      const healed = Math.min(patient.maxHp - patient.hp, Math.round(patient.maxHp * actor.sig.rescue * healFactor(patient)))
      patient.hp += healed
      actor.healed += healed
      push(log, tick, 'log.rescue', { ...actorParams(actor), ...targetParams(patient) })
      push(log, tick, 'log.heal', { ...actorParams(actor), ...targetParams(patient), amount: healed })
      return
    }
  }
  if (actor.role === 'healer') {
    const patient = lowestRatio(living(heroes))
    if (patient && patient.hp / patient.maxHp < tactics.healBelow / 100) {
      heal(actor, patient, rng, tick, log)
      return
    }
  }
  // A paladin lays hands on the weakest ally every few actions (Docs/combat-depth.md 7).
  if (actor.mendEvery > 0 && (actor.actions + 1) % actor.mendEvery === 0) {
    const patient = lowestRatio(living(heroes))
    if (patient && patient.hp / patient.maxHp < tactics.healBelow / 100) {
      heal(actor, patient, rng, tick, log)
      return
    }
  }
  if (actor.role === 'support' && !actor.opened && (actor.hasBuff || actor.hasDebuff)) {
    actor.opened = true
    if (actor.hasBuff) {
      for (const ally of living(heroes)) {
        ally.buffed = true
      }
      push(log, tick, 'log.buff', actorParams(actor))
      return
    }
    for (const enemy of living(enemies)) {
      enemy.debuffed = true
    }
    push(log, tick, 'log.debuff', actorParams(actor))
    return
  }
  attack(actor, enemies, tactics, rng, tick, log)
}

// An ultimate, once a floor (Docs/ultimates.md). Blows and spells wait for
// the hero's 'at'-th action of the floor; healing waits for an ally in
// danger, a shield for a hurt party or a gathering blast. True when used.
function unleash(actor: BattleUnit, ult: UltimateDef, heroes: BattleUnit[], enemies: BattleUnit[], tactics: Tactics, rng: Rng, tick: number, log: LogEntry[]): boolean {
  const allies = living(heroes)
  const foes = living(enemies)
  if (!foes.length) return false
  if (ult.act === 'heal') {
    const weakest = lowestRatio(allies)
    const down = ult.raise ? heroes.some((hero) => hero.hp <= 0) : false
    if (!down && !(weakest && weakest.hp / weakest.maxHp < ultimateRules.healBelow)) return false
  } else if (ult.act === 'shield') {
    const charging = foes.some((enemy) => enemy.charging)
    if (!charging && averageHpRatio(heroes) >= ultimateRules.shieldBelow) return false
  } else if (actor.actions - (actor.ultFrom ?? 0) + 1 < ultimateRules.at) {
    return false
  }
  actor.ultUsed = true
  push(log, tick, 'log.ultimate', { ...actorParams(actor), ultimate: ult.id })
  if (ult.taunt) {
    actor.threat += combatRules.tauntThreat
  }
  if (ult.act === 'strike') {
    // The blow follows the party's targeting, as any other would.
    const target = chooseTarget(foes, tactics)
    strike(actor, target, rng, tick, log, ult.power!, true)
    afflict(ult, target, tick, log)
    if (ult.execute && target.hp > 0 && !target.boss && target.hp / target.maxHp < ult.execute) {
      hurt(target, target.hp, tick, log, 'log.attack', actor)
    }
  } else if (ult.act === 'sweep') {
    for (const target of foes) {
      strike(actor, target, rng, tick, log, ult.power!, true)
      afflict(ult, target, tick, log)
    }
  } else if (ult.act === 'hex') {
    for (const target of foes) afflict(ult, target, tick, log)
  } else if (ult.act === 'heal') {
    for (const ally of heroes) {
      if (ally.hp <= 0) {
        if (!ult.raise) continue
        ally.hp = Math.max(1, Math.round(ally.maxHp * ult.raise))
        ally.dot = 0
        ally.burn = 0
        push(log, tick, 'log.revive', { ...actorParams(actor), ...targetParams(ally) })
        continue
      }
      const healed = ally.blighted ? 0 : Math.min(ally.maxHp - ally.hp, Math.round(ally.maxHp * ult.share! * healFactor(ally)))
      if (healed > 0) {
        ally.hp += healed
        actor.healed += healed
        push(log, tick, 'log.heal', { ...actorParams(actor), ...targetParams(ally), amount: healed })
      }
    }
  } else if (ult.act === 'shield') {
    for (const ally of allies) ally.barrier += Math.round(ally.maxHp * ult.share!)
  }
  if (ult.cleanse) {
    for (const ally of living(heroes)) {
      ally.dot = 0
      ally.burn = 0
      ally.cursed = 0
    }
  }
  // Lifts that last the floor: a rally's, and the guard a shield leaves.
  if (ult.attack || ult.crit || ult.guard || ult.speed) {
    for (const ally of living(heroes)) {
      ally.ultAttack = (ally.ultAttack ?? 0) + (ult.attack ?? 0)
      ally.ultCrit = (ally.ultCrit ?? 0) + (ult.crit ?? 0)
      ally.ultGuard = (ally.ultGuard ?? 0) + (ult.guard ?? 0)
      if (ult.speed && ally !== actor) ally.gauge += combatRules.gaugeThreshold * ult.speed
    }
  }
  actor.struck = true
  return true
}

// What a strike, sweep or hex leaves on a foe still standing. Steady foes
// (bosses) shrug off stuns as they do any other.
function afflict(ult: UltimateDef, target: BattleUnit, tick: number, log: LogEntry[]) {
  if (target.hp <= 0) return
  if (ult.stun && target.steady > 0 && !target.paralyzed && !target.paralyzeGuard && target.immuneStun <= 0 && !target.boss) {
    target.paralyzed = true
    push(log, tick, 'log.paralyze', targetParams(target))
  }
  if (ult.slow && target.steady > 0 && target.immuneStun <= 0) {
    if (target.slowed <= 0) target.stunned += 1
    target.slowed = combatRules.slowActions
  }
  if (ult.weaken && !target.debuffed) {
    target.debuffed = true
    push(log, tick, 'log.weaken', targetParams(target))
  }
  if (ult.burn && !target.fireproof) target.burn = Math.min(combatRules.dotCap, target.burn + ult.burn)
  if (ult.dot && !target.nodot && target.immunePoison <= 0) target.dot = Math.min(combatRules.dotCap, target.dot + ult.dot)
}

function attack(actor: BattleUnit, enemies: BattleUnit[], tactics: Tactics, rng: Rng, tick: number, log: LogEntry[]) {
  // A dragoon leaps over the front row every few actions.
  const leap = actor.sig != null && actor.sig.skyReach > 0 && (actor.actions + 1) % sigRules.skyReachEvery === 0
  const pool = actor.reach === 'melee' && !leap ? frontOrAll(enemies) : living(enemies)
  if (!pool.length) {
    return
  }
  // An alchemist throws a free bomb every few actions (Docs/combat-depth.md 7).
  if (actor.brewEvery > 0 && (actor.actions + 1) % actor.brewEvery === 0 && throwBomb(actor, enemies, rng, tick, log)) {
    actor.struck = true
    return
  }
  // Slam and volley: every few actions the hit lands on everyone in reach.
  if (actor.aoe || (actor.volleyEvery > 0 && (actor.actions + 1) % actor.volleyEvery === 0)) {
    if (!actor.aoe) {
      push(log, tick, 'log.volley', actorParams(actor))
    }
    for (const target of pool) {
      strike(actor, target, rng, tick, log, combatRules.aoeMultiplier + actor.aoePower, true)
    }
    // Spell echo: sometimes the whole spell rings out again, softer.
    if (actor.sig && actor.sig.spellEcho > 0 && rng.next() < actor.sig.spellEcho) {
      const again = living(enemies).filter((enemy) => pool.includes(enemy))
      if (again.length) {
        push(log, tick, 'log.echo', actorParams(actor))
        for (const target of again) {
          strike(actor, target, rng, tick, log, (combatRules.aoeMultiplier + actor.aoePower) * sigRules.echoPower, true)
        }
      }
    }
    afterAttack(actor)
    actor.struck = true
    return
  }
  const target = chooseTarget(pool, tactics)
  strike(actor, target, rng, tick, log, 1)
  // Twin strike: sometimes the blow lands twice.
  if (actor.twinStrike > 0 && target.hp > 0 && rng.next() < actor.twinStrike) {
    push(log, tick, 'log.twin', actorParams(actor))
    strike(actor, target, rng, tick, log, 1)
  }
  // A dancer's duet: the strongest ally follows the step.
  if (actor.sig && actor.sig.duet > 0 && target.hp > 0 && rng.next() < actor.sig.duet) {
    const partner = [...living(actor.allies ?? [])].filter((ally) => ally !== actor && ally.charmed <= 0).sort((a, b) => b.attack - a.attack || a.index - b.index)[0]
    if (partner) {
      push(log, tick, 'log.duet', { ...actorParams(actor), ...targetParams(partner) })
      strike(partner, target, rng, tick, log, sigRules.duetPower, true)
    }
  }
  afterAttack(actor)
  actor.struck = true
}

// A bladesinger's rhythm builds with every blow of the floor.
function afterAttack(actor: BattleUnit) {
  if (actor.sig && actor.sig.rhythm > 0) actor.rhythmStacks = Math.min(sigRules.rhythmCap, (actor.rhythmStacks ?? 0) + 1)
}

// After a hero's turn: a calm mind settles further, and a druid's spirit beast strikes.
function signatureAfterTurn(actor: BattleUnit, enemies: BattleUnit[], rng: Rng, tick: number, log: LogEntry[]) {
  const sig = actor.sig!
  if (sig.calmMind > 0) actor.calmStacks = Math.min(sigRules.calmCap, (actor.calmStacks ?? 0) + 1)
  if (sig.spiritEvery > 0 && actor.hp > 0 && (actor.actions + 1) % sig.spiritEvery === 0) {
    const foes = living(enemies)
    const foe = foes[Math.floor(rng.next() * foes.length)]
    if (foe) {
      // The beast's own claws: no poisons or curses of the druid's ride on them.
      const amount = Math.max(combatRules.minDamage, Math.round(actor.attack * sigRules.spiritPower - foe.defense))
      actor.dealt += amount
      push(log, tick, 'log.spirit', actorParams(actor))
      hurt(foe, amount, tick, log, 'log.attack', actor)
    }
  }
}

// What an alchemist throws without spending the party's stock: acid on a
// shell, a corrosive on a mending boss, else fire on the crowd.
function throwBomb(actor: BattleUnit, enemies: BattleUnit[], rng: Rng, tick: number, log: LogEntry[]): boolean {
  const power = 1 + actor.potionPower
  const shelled = living(enemies).find((enemy) => enemy.shell > 0 && enemy.acid <= 0)
  if (shelled) {
    shelled.acid = Math.round(tests.acidActions * power)
    push(log, tick, 'log.brew', { ...actorParams(actor), ...targetParams(shelled), potion: 'acid' })
    return true
  }
  const mending = living(enemies).find((enemy) => enemy.regenShare > 0 && enemy.corroded <= 0 && enemy.hp < enemy.maxHp)
  if (mending) {
    mending.corroded = Math.round(tests.corrodeActions * power)
    push(log, tick, 'log.brew', { ...actorParams(actor), ...targetParams(mending), potion: 'corrosive' })
    return true
  }
  const pool = living(enemies)
  if (!pool.length) {
    return false
  }
  push(log, tick, 'log.brew', { ...actorParams(actor), ...targetParams(pool[0]!), potion: 'firebomb' })
  for (const target of pool) {
    strike(actor, target, rng, tick, log, tests.brewPower * power, true)
  }
  return true
}

// A hero drinks at most one potion instead of acting: cures first, then healing.
// An alchemist in the party makes each one stronger (Docs/combat-depth.md 7).
function drinkPotion(actor: BattleUnit, kit: Kit, tactics: Tactics, tick: number, log: LogEntry[], heroes: BattleUnit[], enemies: BattleUnit[]): boolean {
  const has = (id: PotionId) => (kit.stock[id] ?? 0) > 0
  const power = 1 + Math.max(0, ...living(heroes).map((hero) => hero.potionPower))
  const drink = (id: PotionId) => {
    kit.stock[id] = (kit.stock[id] ?? 0) - 1
    kit.used[id] = (kit.used[id] ?? 0) + 1
    push(log, tick, 'log.potion', { ...actorParams(actor), potion: id })
  }
  // Immunity counts the turns after drinking, so it starts one higher.
  if (actor.dot >= alchemyRules.antidoteAt && has('antidote')) {
    drink('antidote')
    actor.dot = 0
    actor.immunePoison = combatRules.immuneActions + 1
    return true
  }
  if (actor.silenced > 0 && (actor.role === 'healer' || actor.role === 'support') && has('clarity')) {
    drink('clarity')
    actor.silenced = 0
    return true
  }
  // Answers to the boss tests (Docs/combat-depth.md 1): a ward against the
  // marked blow, holy water against a curse, and things thrown at the boss.
  if (actor.marked && !actor.markGuard && has('ward')) {
    drink('ward')
    actor.markGuard = true
    return true
  }
  // Holy water also strips the grave's ward from every undead and leaves them
  // open to blows. The last flasks wait for an undead boss.
  const graves = living(enemies).filter((enemy) => enemy.kind === 'undead' && enemy.hallowed <= 0)
  const hallow = graves.some((enemy) => enemy.boss) || (graves.some((enemy) => enemy.warded) && (kit.stock.holy ?? 0) > tests.holyReserve)
  if ((actor.cursed > 0 || hallow) && has('holy')) {
    drink('holy')
    for (const enemy of graves) {
      enemy.hallowed = Math.round(tests.hallowActions * power)
      enemy.warded = false
    }
    if (graves.length) push(log, tick, 'log.hallow', actorParams(actor))
    for (const hero of living(heroes)) {
      hero.cursed = 0
      hero.immuneCurse = Math.round(tests.holyImmune * power) + 1
    }
    return true
  }
  const shelled = living(enemies).find((enemy) => enemy.shell > 0 && enemy.acid <= 0)
  if (shelled && has('acid')) {
    drink('acid')
    shelled.acid = Math.round(tests.acidActions * power)
    return true
  }
  const mending = living(enemies).find((enemy) => enemy.regenShare > 0 && enemy.corroded <= 0 && enemy.hp < enemy.maxHp)
  if (mending && has('corrosive')) {
    drink('corrosive')
    mending.corroded = Math.round(tests.corrodeActions * power)
    return true
  }
  if (living(enemies).some((enemy) => enemy.boss && enemy.enrageAt > 0) && !heroes.some((hero) => hero.might > 0) && has('might')) {
    drink('might')
    for (const hero of heroes) {
      hero.might = tests.mightAttack * power
    }
    return true
  }
  const adds = living(enemies).filter((enemy) => !enemy.boss)
  if (adds.length >= tests.firebombAt && has('firebomb')) {
    drink('firebomb')
    for (const enemy of adds) {
      hurt(enemy, Math.max(1, Math.round(enemy.maxHp * Math.min(1, tests.firebombShare * power))), tick, log, 'log.attack', actor)
    }
    return true
  }
  const below = tactics.potionBelow ?? alchemyRules.potionBelow
  if (actor.hp / actor.maxHp < below / 100 && has('heal')) {
    drink('heal')
    const amount = Math.round(actor.maxHp * (potionById('heal')?.heal ?? 0) * power * healFactor(actor))
    const healed = Math.min(actor.maxHp - actor.hp, amount)
    actor.hp += healed
    push(log, tick, 'log.heal', { ...actorParams(actor), ...targetParams(actor), amount: healed })
    // An alchemist's remedy: the rest of the party shares in the draught.
    const remedy = actor.sig?.remedy ?? 0
    if (remedy > 0) {
      for (const ally of living(heroes)) {
        if (ally === actor) continue
        const shared = Math.min(ally.maxHp - ally.hp, Math.round(ally.maxHp * (potionById('heal')?.heal ?? 0) * power * remedy * healFactor(ally)))
        if (shared > 0) {
          ally.hp += shared
          push(log, tick, 'log.heal', { ...actorParams(actor), ...targetParams(ally), amount: shared })
        }
      }
    }
    return true
  }
  return false
}

function drinkTonic(actor: BattleUnit, heroes: BattleUnit[], kit: Kit, tick: number, log: LogEntry[]) {
  kit.stock.tonic = (kit.stock.tonic ?? 0) - 1
  kit.used.tonic = (kit.used.tonic ?? 0) + 1
  push(log, tick, 'log.potion', { ...actorParams(actor), potion: 'tonic' })
  for (const hero of living(heroes)) {
    hero.paralyzed = false
    hero.shocked = 0
    hero.slowed = 0
    hero.immuneStun = tests.tonicImmune + 1
  }
}

// Smite and exorcism keep the grave's ward down while their hero stands.
function canExorcise(hero: BattleUnit): boolean {
  return hero.hp > 0 && hero.exorcist && !hero.bound
}

function updateWards(heroes: BattleUnit[], enemies: BattleUnit[]) {
  if (!enemies.some((enemy) => enemy.graveWard)) return
  const lifted = heroes.some(canExorcise)
  for (const enemy of enemies) enemy.warded = enemy.graveWard > 0 && !lifted && enemy.hallowed <= 0
}

// Counts down timed effects after each of the unit's turns.
function endTurn(actor: BattleUnit, skipped: boolean) {
  actor.actions += 1
  if (!skipped) {
    actor.paralyzeGuard = false
  }
  actor.slowed = Math.max(0, actor.slowed - 1)
  actor.silenced = Math.max(0, actor.silenced - 1)
  actor.immunePoison = Math.max(0, actor.immunePoison - 1)
  actor.immuneStun = Math.max(0, actor.immuneStun - 1)
  actor.cursed = Math.max(0, actor.cursed - 1)
  actor.immuneCurse = Math.max(0, actor.immuneCurse - 1)
  actor.charmed = Math.max(0, actor.charmed - 1)
  actor.wounded = Math.max(0, actor.wounded - 1)
  actor.corroded = Math.max(0, actor.corroded - 1)
  actor.acid = Math.max(0, actor.acid - 1)
  actor.hallowed = Math.max(0, actor.hallowed - 1)
  // Radiant cleansing: an awakened radiance hero sheds a curse each turn.
  if (actor.purify) actor.cursed = 0
}

const tests = combatRules.tests

// Healing a cursed hero gets is cut, less with a singer's or dancer's guard.
function healFactor(target: BattleUnit): number {
  if (target.blighted) return 0
  return target.cursed > 0 ? 1 - (target.curseCut || tests.curseCut) * (1 - target.curseGuard) * (1 - (target.seasoned.curse ?? 0)) : 1
}

function enemyAct(actor: BattleUnit, heroes: BattleUnit[], rng: Rng, tick: number, log: LogEntry[], allies: BattleUnit[] = []) {
  const pool = actor.reach === 'melee' ? frontOrAll(heroes) : living(heroes)
  if (!pool.length) {
    return
  }
  if (actor.ordeals?.length && ordealAct(actor, heroes, rng, tick, log)) {
    return
  }
  // Bosses grow furious in a long fight (Docs/identity.md 5a).
  if (actor.enrageAt > 0 && !actor.enraged && actor.actions + 1 >= actor.enrageAt) {
    actor.enraged = true
    actor.attack *= actor.enragePower
    push(log, tick, 'log.enrage', actorParams(actor))
  }
  // Some bosses shake off weakness and slow every few turns.
  if (actor.purgeEvery > 0 && (actor.actions + 1) % actor.purgeEvery === 0 && (actor.debuffed || actor.slowed > 0)) {
    actor.debuffed = false
    actor.slowed = 0
    push(log, tick, 'log.purge', actorParams(actor))
  }
  // Menders patch up a hurt ally instead of striking.
  if (actor.mender && !actor.charging) {
    const patient = lowestRatio(living(allies))
    if (patient && patient.hp / patient.maxHp < combatRules.mobHealBelow) {
      const healed = Math.min(patient.maxHp - patient.hp, Math.max(1, Math.round(actor.attack * combatRules.mobHealPower)))
      patient.hp += healed
      actor.healed += healed
      push(log, tick, 'log.heal', { ...actorParams(actor), ...targetParams(patient), amount: healed })
      return
    }
  }
  // Boss tests (Docs/combat-depth.md 1): a mending boss heals on each of its turns.
  if (actor.regenShare > 0 && actor.hp < actor.maxHp && !actor.charging) {
    const share = actor.regenShare * (actor.wounded > 0 ? 1 - tests.woundCut : 1) * (actor.corroded > 0 ? 1 - tests.corrodeCut : 1)
    const healed = Math.min(actor.maxHp - actor.hp, Math.max(1, Math.round(actor.maxHp * share)))
    actor.hp += healed
    actor.regenHealed += healed
    push(log, tick, 'log.regen', { ...actorParams(actor), amount: healed })
  }
  // Boss pattern: every few actions it charges, and the next one blasts everyone.
  if (actor.blastEvery > 0) {
    // While charging, the boss waits for its blast clock (review 7eaca30).
    if (actor.charging && tick < actor.blastAt) {
      return
    }
    if (actor.charging) {
      actor.charging = false
      actor.sinceBlast = 0
      push(log, tick, 'log.blast', actorParams(actor))
      for (const target of living(heroes)) {
        const before = target.taken
        strike(actor, target, rng, tick, log, actor.blastPower * (target.braced ? combatRules.braceFactor : 1) * (1 - target.blastGuard))
        target.blastTaken += target.taken - before
      }
      for (const hero of heroes) {
        hero.braced = false
      }
      return
    }
    if (actor.sinceBlast + 1 >= actor.blastEvery) {
      actor.charging = true
      // The blast lands a few ticks later: only heroes about to act can break it.
      actor.blastAt = tick + combatRules.chargeTicks
      push(log, tick, 'log.charge', actorParams(actor))
      return
    }
    actor.sinceBlast += 1
  }
  if (bossTest(actor, heroes, rng, tick, log)) {
    return
  }
  // An ambusher's first strike goes past the front row (Docs/depth.md 3b).
  if (actor.ambushing) {
    actor.ambushing = false
    const back = living(heroes).filter((unit) => unit.row === 'back')
    const victim = lowestHp(back.length ? back : living(heroes))
    push(log, tick, 'log.ambush', { ...actorParams(actor), ...targetParams(victim) })
    const before = victim.taken
    strike(actor, victim, rng, tick, log, actor.ambushPower)
    victim.ambushTaken += victim.taken - before
    return
  }
  // Some bosses sweep the whole party every few turns.
  if (actor.aoeEvery > 0 && (actor.actions + 1) % actor.aoeEvery === 0) {
    push(log, tick, 'log.sweep', actorParams(actor))
    for (const target of living(heroes)) {
      // Blast ward covers sweeps too (review 3ad100c).
      strike(actor, target, rng, tick, log, combatRules.aoeMultiplier * (1 - target.blastGuard))
    }
    return
  }
  // Silencers go for the healers and supporters they can reach first.
  const casters = actor.huntsCasters ? pool.filter((unit) => unit.role === 'healer' || unit.role === 'support') : []
  const targets = casters.length ? casters : pool
  const target = [...targets].sort((a, b) => b.threat - a.threat || a.hp - b.hp || a.index - b.index)[0]
  if (!target) {
    return
  }
  strike(actor, target, rng, tick, log, 1)
}

function chooseTarget(pool: BattleUnit[], tactics: Tactics): BattleUnit {
  if (tactics.target === 'boss') {
    const boss = pool.find((unit) => unit.boss)
    if (boss) {
      return boss
    }
  }
  if (tactics.target === 'backRow') {
    const back = pool.filter((unit) => unit.row === 'back')
    if (back.length) {
      return lowestHp(back)
    }
  }
  return lowestHp(pool)
}

function strike(actor: BattleUnit, target: BattleUnit, rng: Rng, tick: number, log: LogEntry[], power: number, spread = false) {
  // A dazzled foe's next blow goes wide (dancer).
  if (actor.dazzled) {
    actor.dazzled = false
    push(log, tick, 'log.miss', { ...actorParams(actor), ...targetParams(target) })
    return
  }
  // Evasive monsters and nimble heroes slip single blows; sweeps still land.
  // Rolls only where someone can dodge, so older fights replay the same.
  const dodge = target.side === 'enemy' ? target.evasion : target.dodge
  if (!spread && dodge > 0 && rng.next() < dodge) {
    push(log, tick, 'log.miss', { ...actorParams(actor), ...targetParams(target) })
    if (target.sig && target.sig.flowStep > 0) target.flowReady = true
    return
  }
  // A paladin's blows carry the weight of their own health.
  let attack = (actor.attack + (actor.sig && actor.sig.hpStrike > 0 ? actor.maxHp * actor.sig.hpStrike : 0)) * power * (actor.buffed ? combatRules.buffMultiplier : 1)
  if (actor.debuffed) {
    attack *= combatRules.debuffMultiplier
  }
  if (actor.coward && actor.hp / actor.maxHp < 0.5) {
    attack *= combatRules.cowardMultiplier
  }
  let multiplier = 1
  if (!actor.element && !actor.holy) {
    multiplier *= target.resist
  }
  // Veterans of a test hit a mending boss a little harder and brace for its fury.
  if (target.regenShare > 0) {
    multiplier *= 1 + (actor.seasoned.regen ?? 0)
  }
  if (actor.enraged) {
    multiplier *= 1 - (target.seasoned.enrage ?? 0)
  }
  if (actor.holy && target.weakHoly) {
    multiplier *= 1.6
  }
  if (actor.element === 'silver' && target.weakSilver) {
    multiplier *= 1.6
  }
  if (actor.element === 'flame' && target.weakFlame) {
    multiplier *= 1.6
  }
  if (actor.element === 'flame' && target.fireproof) {
    multiplier *= 1 - combatRules.fireproofCut
  }
  // A shell turns blows aside until acid eats it; spells and piercing get through (Docs/combat-depth.md 1).
  if (target.shell > 0 && target.acid <= 0 && !actor.spell && !actor.shellPierce) {
    multiplier *= 1 - target.shell * (1 - Math.min(1, actor.pierce)) * (1 - (actor.seasoned.shell ?? 0))
  }
  if (target.shocked > 0) {
    multiplier *= 1 + tests.shockHurt
  }
  if (target.hallowed > 0) {
    multiplier *= 1 + tests.hallowHurt
  }
  if (actor.might > 0) {
    multiplier *= 1 + actor.might
  }
  // A rally's lift for the rest of the floor (Docs/ultimates.md).
  if (actor.ultAttack) {
    multiplier *= 1 + actor.ultAttack
  }
  // Branch and gift bonuses (Docs/identity.md 5a).
  const low = combatRules.lowHp
  if (target.boss) {
    multiplier *= 1 + actor.bossDamage
  }
  if (target.kind === 'undead' || target.kind === 'spirit') {
    multiplier *= 1 + actor.holyBonus
  }
  if (actor.lastStand > 0 && actor.hp / actor.maxHp < low) {
    multiplier *= 1 + actor.lastStand
  }
  if (actor.firstStrike > 0 && !actor.struck) {
    multiplier *= 1 + actor.firstStrike
  }
  if (actor.execute > 0 && target.hp / target.maxHp < low) {
    multiplier *= 1 + actor.execute
  }
  if (actor.sig) multiplier *= signatureMultiplier(actor, target, spread)
  // Foes the party has exposed or marked take more from every hero.
  if (actor.side === 'hero' && target.side === 'enemy') {
    if (target.exposed) multiplier *= 1 + target.exposed
    if (target.preyMark) multiplier *= 1 + target.preyMark
  }
  const runed = actor.sig != null && actor.sig.runeStrike > 0 && actor.actions % 2 === 1
  const critChance = actor.crit + (actor.ultCrit ?? 0)
  const crit = critChance > 0 && rng.next() < critChance
  if (crit) {
    multiplier *= combatRules.critMultiplier + actor.critDamage
  } else if (target.armor && !runed) {
    // Armour turns plain blows; a critical hit gets through, and piercing
    // wears the cut down in step with the defence it ignores (review 318455b).
    multiplier *= 1 - combatRules.armorCut * (1 - Math.min(1, actor.pierce))
  }
  attack *= multiplier
  const rolled = vary(rng, attack - target.defense * (1 - actor.pierce))
  // Guarding skills shave the blow before rounding (review 8e25753); only
  // heroes who learned them take this path, so older fights match.
  let guard = target.guard
  if (target.lastStand > 0 && target.hp / target.maxHp < low) {
    guard = 1 - (1 - guard) * (1 - target.lastStand)
  }
  if (target.ultGuard) {
    guard = 1 - (1 - guard) * (1 - target.ultGuard)
  }
  const amount = Math.max(combatRules.minDamage, Math.round(guard !== 0 ? rolled * (1 - guard) : rolled))
  actor.dealt += amount
  if (crit) {
    push(log, tick, 'log.crit', actorParams(actor))
    // Severing arrows: an awakened hawk's crits stop a boss mending.
    if (actor.cutsRegen && target.regenShare > 0) target.wounded = tests.woundActions
  }
  hurt(target, amount, tick, log, 'log.attack', actor)
  if (actor.sig || target.sig) signatureOnHit(actor, target, amount, rng, tick, log, spread)
  if (actor.lifesteal > 0 && actor.hp > 0 && !actor.blighted) {
    const healed = Math.min(actor.maxHp - actor.hp, Math.round(amount * actor.lifesteal))
    if (healed > 0) {
      actor.hp += healed
      actor.healed += healed
      push(log, tick, 'log.heal', { ...actorParams(actor), ...targetParams(actor), amount: healed })
    }
  }
  if (target.thorns && actor.hp > 0) {
    hurt(actor, Math.max(1, Math.round(amount * combatRules.thorns * actor.thornGuard)), tick, log, 'log.thorns', target)
  }
  if (!spread && target.counter > 0 && target.hp > 0 && actor.hp > 0 && rng.next() < target.counter) {
    push(log, tick, 'log.counter', actorParams(target))
    strike(target, actor, rng, tick, log, combatRules.counterPower, true)
  }
  if (target.hp > 0 && actor.dotOnHit > 0 && target.immunePoison <= 0 && !target.nodot) {
    target.dot = Math.min(Math.max(combatRules.dotCap, actor.poisonCap), target.dot + actor.dotOnHit)
  }
  if (target.hp > 0 && actor.wound > 0 && target.side === 'enemy') {
    target.wounded = tests.woundActions
  }
  if (target.hp > 0 && actor.burnOnHit > 0 && !target.fireproof) {
    target.burn = Math.min(combatRules.dotCap, target.burn + actor.burnOnHit)
  }
  // Weakening skills: the target hits softer for the rest of the floor.
  if (target.hp > 0 && actor.weaken > 0 && !target.debuffed && rng.next() < actor.weaken) {
    target.debuffed = true
    push(log, tick, 'log.weaken', targetParams(target))
  }
  // Status chances roll only for units that have them, so older fights replay the same.
  if (target.hp > 0 && actor.paralyzeOnHit > 0 && rng.next() < actor.paralyzeOnHit * target.steady) {
    if (!target.paralyzed && !target.paralyzeGuard && target.immuneStun <= 0) {
      target.paralyzed = true
      push(log, tick, 'log.paralyze', targetParams(target))
    }
  }
  if (target.hp > 0 && actor.slowOnHit > 0 && rng.next() < actor.slowOnHit * target.steady && target.immuneStun <= 0) {
    if (target.slowed <= 0) {
      target.stunned += 1
      push(log, tick, 'log.slow', targetParams(target))
    }
    target.slowed = combatRules.slowActions
  }
  if (target.hp > 0 && actor.silenceOnHit > 0 && rng.next() < actor.silenceOnHit * target.calm) {
    if (target.silenced <= 0) {
      push(log, tick, 'log.silence', targetParams(target))
    }
    target.silenced = combatRules.silenceActions
  }
}

// What a hero's class effects add to one blow, and the stacks they build.
function signatureMultiplier(actor: BattleUnit, target: BattleUnit, spread: boolean): number {
  const sig = actor.sig!
  let multiplier = 1
  if (sig.rage > 0) multiplier *= 1 + sig.rage * (actor.rageStacks ?? 0)
  if (sig.poisonFeast > 0 && (target.dot > 0 || target.burn > 0)) multiplier *= 1 + sig.poisonFeast
  if (sig.pinpoint > 0 && !spread) {
    const streak = actor.focusId === target.id ? (actor.focusStacks ?? 0) : 0
    multiplier *= 1 + sig.pinpoint * streak
    actor.focusId = target.id
    actor.focusStacks = Math.min(sigRules.pinpointCap, streak + 1)
  }
  if (sig.shatter > 0 && (target.slowed > 0 || target.paralyzed)) multiplier *= 1 + sig.shatter
  if (sig.calmMind > 0) multiplier *= 1 + sig.calmMind * (actor.calmStacks ?? 0)
  if (sig.flowStep > 0 && actor.flowReady) {
    actor.flowReady = false
    multiplier *= 1 + sig.flowStep
  }
  if (sig.skyReach > 0 && target.row === 'back') multiplier *= 1 + sig.skyReach
  if (sig.highGround > 0 && actor.hp / actor.maxHp > sigRules.highGroundAbove) multiplier *= 1 + sig.highGround
  if (sig.runeStrike > 0 && actor.actions % 2 === 1) multiplier *= 1 + sig.runeStrike
  if (sig.rhythm > 0) multiplier *= 1 + sig.rhythm * (actor.rhythmStacks ?? 0)
  if (sig.lastFoe > 0 && living(actor.foes ?? []).length === 1) multiplier *= 1 + sig.lastFoe
  return multiplier
}

// What a landed blow sets off: on the foe the hero struck, and on a hero who was struck.
function signatureOnHit(actor: BattleUnit, target: BattleUnit, amount: number, rng: Rng, tick: number, log: LogEntry[], spread: boolean) {
  const sig = actor.sig
  if (sig && actor.side === 'hero' && target.side === 'enemy') {
    if (sig.atonement > 0) {
      const patient = lowestRatio(living(actor.allies ?? []))
      const healed = patient ? Math.min(patient.maxHp - patient.hp, Math.round(amount * sig.atonement * healFactor(patient))) : 0
      if (patient && healed > 0) {
        patient.hp += healed
        actor.healed += healed
        push(log, tick, 'log.heal', { ...actorParams(actor), ...targetParams(patient), amount: healed })
      }
    }
    if (sig.wardSteal > 0 && actor.hp > 0) actor.barrier = Math.min(Math.round(actor.maxHp * sigRules.wardCap), actor.barrier + Math.round(amount * sig.wardSteal))
    if (target.hp > 0) {
      if (sig.expose > 0) target.exposed = Math.min(sig.expose * sigRules.exposeCap, (target.exposed ?? 0) + sig.expose)
      if (sig.corrode > 0 && (target.etched ?? 0) < sigRules.corrodeCap) {
        target.etched = (target.etched ?? 0) + 1
        target.defense *= 1 - sig.corrode
      }
      if (sig.stagger > 0) target.gauge = Math.max(0, target.gauge - combatRules.gaugeThreshold * sig.stagger)
      if (sig.dazzle > 0 && !target.dazzled && rng.next() < sig.dazzle) {
        target.dazzled = true
        push(log, tick, 'log.dazzle', targetParams(target))
      }
      if (sig.hunterMark > 0 && !(actor.markedPrey && actor.markedPrey.hp > 0)) {
        actor.markedPrey = target
        target.preyMark = sig.hunterMark
        push(log, tick, 'log.prey', { ...actorParams(actor), ...targetParams(target) })
      }
    }
    if (!spread) {
      // Arc splash: a share of the blow crackles through every other foe.
      if (sig.arcSplash > 0) {
        for (const other of living(actor.foes ?? [])) {
          if (other !== target) hurt(other, Math.max(1, Math.round(amount * sig.arcSplash)), tick, log, 'log.attack', actor)
        }
      }
      // Cleave: the swing carries on into a second foe in reach.
      if (sig.cleave > 0) {
        const reach = actor.reach === 'melee' ? frontOrAll(actor.foes ?? []) : living(actor.foes ?? [])
        const next = reach.filter((other) => other !== target).sort((a, b) => a.hp - b.hp || a.index - b.index)[0]
        if (next) strike(actor, next, rng, tick, log, sig.cleave, true)
      }
    }
    // Requiem: a fallen foe lifts the whole party a little.
    if (target.hp === 0 && sig.requiem > 0) {
      for (const ally of living(actor.allies ?? [])) {
        const healed = Math.min(ally.maxHp - ally.hp, Math.round(ally.maxHp * sig.requiem * healFactor(ally)))
        if (healed > 0) {
          ally.hp += healed
          push(log, tick, 'log.heal', { ...actorParams(actor), ...targetParams(ally), amount: healed })
        }
      }
    }
  }
  const guard = target.sig
  if (guard && target.side === 'hero' && actor.side === 'enemy') {
    if (guard.rage > 0) target.rageStacks = Math.min(sigRules.rageCap, (target.rageStacks ?? 0) + 1)
    if (guard.calmMind > 0) target.calmStacks = 0
    if (actor.hp > 0 && guard.emberSkin > 0 && !actor.fireproof) actor.burn = Math.min(combatRules.dotCap, actor.burn + guard.emberSkin)
    if (actor.hp > 0 && guard.bramble > 0 && actor.reach === 'melee') hurt(actor, Math.max(1, Math.round(amount * guard.bramble)), tick, log, 'log.thorns', target)
  }
}

function hurt(
  target: BattleUnit,
  amount: number,
  tick: number,
  log: LogEntry[],
  key: string,
  actor?: BattleUnit,
) {
  // Iron wall: an unanswered boss shrugs off nearly everything (Docs/bloodline.md 9).
  if (target.ordeals?.includes('ironwall')) {
    amount = Math.round(amount * (1 - ordealRules.wallCut))
  }
  if (target.boss && target.warded) {
    amount = Math.max(1, Math.round(amount * (1 - target.graveWard)))
  }
  // A holy shield soaks blows first (Docs/identity.md 5a).
  const absorbed = target.barrier > 0 ? Math.min(target.barrier, amount) : 0
  if (absorbed > 0) {
    target.barrier -= absorbed
    amount -= absorbed
  }
  // The undying hold on at 1 once a floor.
  if (target.undying && !target.undyingUsed && amount >= target.hp && target.hp > 0) {
    target.undyingUsed = true
    amount = target.hp - 1
    push(log, tick, 'log.undying', actorParams(target))
  }
  target.taken += amount
  target.hp = Math.max(0, target.hp - amount)
  const params = actor ? { ...actorParams(actor), ...targetParams(target), amount, ...(absorbed ? { absorbed } : {}) } : { ...actorParams(target), amount, ...(absorbed ? { absorbed } : {}) }
  push(log, tick, key, params)
  // Undying: an unanswered boss stands up whole every time it falls.
  if (target.hp === 0 && target.ordeals?.includes('undying')) {
    target.hp = target.maxHp
    push(log, tick, 'log.ordealRevive', actorParams(target))
    return
  }
  // The grave's ward: a fallen minion gets up once.
  if (target.hp === 0 && target.warded && !target.boss && !target.risen) {
    target.risen = true
    target.hp = Math.max(1, Math.round(target.maxHp * tests.graveRise))
    target.dot = 0
    target.burn = 0
    push(log, tick, 'log.rise', { ...actorParams(target), amount: target.hp })
    return
  }
  if (target.hp === 0) {
    target.overkill = amount
    push(log, tick, 'log.down', { ...actorParams(target), ...(actor ? { killerId: actor.id } : {}), ...(target.side === 'enemy' ? { kind: target.kind ?? '', elite: Number(target.elite ?? false), boss: Number(target.boss) } : {}) })
  }
}

function heal(actor: BattleUnit, target: BattleUnit, rng: Rng, tick: number, log: LogEntry[]) {
  const amount = target.blighted ? 0 : Math.max(1, Math.round(vary(rng, actor.heal) * (1 + target.healTaken) * healFactor(target)))
  const healed = Math.min(target.maxHp - target.hp, amount)
  target.hp += healed
  actor.healed += healed
  push(log, tick, 'log.heal', { ...actorParams(actor), ...targetParams(target), amount: healed })
  if (actor.sig && amount > 0) {
    // A druid's overgrowth: bark grows over the mended wound.
    if (actor.sig.overgrowth > 0) target.barrier = Math.min(Math.round(target.maxHp * sigRules.overgrowthCap), target.barrier + Math.round(amount * actor.sig.overgrowth))
    // An apostle's radiant heal: the light that mends burns every foe.
    if (actor.sig.radiant > 0 && living(actor.foes ?? []).length) {
      push(log, tick, 'log.radiant', actorParams(actor))
      for (const foe of living(actor.foes ?? [])) {
        const burn = Math.max(1, Math.round(amount * actor.sig.radiant))
        actor.dealt += burn
        hurt(foe, burn, tick, log, 'log.attack', actor)
      }
    }
  }
  // Purify eases poison by half; antidotes still clear it (Docs/skills.md).
  if (actor.cleanse && (target.dot > 0 || target.cursed > 0)) {
    target.dot = Math.floor(target.dot / 2)
    // Purify lifts a curse too (Docs/combat-depth.md 1).
    target.cursed = 0
    push(log, tick, 'log.cleanse', targetParams(target))
  }
}

// Unanswered bloodline trials (Docs/bloodline.md 9), on each of the boss's
// actions: the deep curse eats everyone's health, the shadow veil kills the
// marked hero and marks the next, and the dragon's fire, every few actions,
// burns the whole party past every guard, hotter each time. True when the turn is spent.
function ordealAct(actor: BattleUnit, heroes: BattleUnit[], rng: Rng, tick: number, log: LogEntry[]): boolean {
  const has = (id: OrdealId) => actor.ordeals!.includes(id)
  actor.ordealActs = (actor.ordealActs ?? 0) + 1
  if (has('deepCurse')) {
    push(log, tick, 'log.ordealBlight', actorParams(actor))
    for (const hero of living(heroes)) {
      hero.blightBase ??= hero.maxHp
      hero.blighted = true
      hero.maxHp = Math.max(0, hero.maxHp - Math.round(hero.blightBase * ordealRules.blightShare))
      hero.hp = Math.min(hero.hp, hero.maxHp)
      if (hero.hp <= 0) {
        hero.hp = 0
        push(log, tick, 'log.down', { ...actorParams(hero), killerId: actor.id })
      }
    }
  }
  // The wall mends what little gets through.
  if (has('ironwall') && actor.hp < actor.maxHp) {
    actor.hp = Math.min(actor.maxHp, actor.hp + Math.round(actor.maxHp * ordealRules.wallMend))
  }
  if (has('shadowVeil')) {
    const marked = heroes.find((hero) => hero.id === actor.veilTarget && hero.hp > 0)
    if (marked) {
      marked.marked = false
      push(log, tick, 'log.ordealVeilKill', { ...actorParams(actor), ...targetParams(marked) })
      trueDamage(actor, marked, marked.hp, tick, log)
    }
    const open = living(heroes)
    const next = open[Math.floor(rng.next() * open.length)]
    if (next) {
      actor.veilTarget = next.id
      next.marked = true
      push(log, tick, 'log.ordealVeil', { ...actorParams(actor), ...targetParams(next) })
    }
  }
  if (has('dragonFire') && actor.ordealActs % ordealRules.fireEvery === 0) {
    const power = ordealRules.firePower + ordealRules.fireGrowth * (actor.fires ?? 0)
    actor.fires = (actor.fires ?? 0) + 1
    push(log, tick, 'log.ordealFire', actorParams(actor))
    for (const hero of living(heroes)) {
      trueDamage(actor, hero, Math.round(hero.maxHp * power), tick, log)
    }
    return true
  }
  return false
}

// Damage past barriers, guards and the undying hold.
function trueDamage(actor: BattleUnit, target: BattleUnit, amount: number, tick: number, log: LogEntry[]) {
  const dealt = Math.min(target.hp, Math.max(1, amount))
  target.taken += dealt
  target.hp -= dealt
  actor.dealt += dealt
  push(log, tick, 'log.attack', { ...actorParams(actor), ...targetParams(target), amount: dealt })
  if (target.hp === 0) {
    push(log, tick, 'log.down', { ...actorParams(target), killerId: actor.id })
  }
}

// The marked blow, curses and charms (Docs/combat-depth.md 1). True when the turn is spent.
function bossTest(actor: BattleUnit, heroes: BattleUnit[], rng: Rng, tick: number, log: LogEntry[]): boolean {
  if (actor.markTarget) {
    const marked = heroes.find((hero) => hero.id === actor.markTarget && hero.hp > 0)
    actor.markTarget = ''
    if (marked) {
      marked.marked = false
      // A guardian steps in front of the blow and takes it softened.
      const guard = living(heroes).find((hero) => hero.intercept && hero !== marked)
      const victim = guard ?? marked
      // A heavy blow, so armour and levels still soften it.
      let power = actor.markPower * victim.markWard * (1 - (victim.seasoned.mark ?? 0))
      if (guard) power *= 1 - tests.interceptCut
      if (marked.markGuard) power *= 1 - tests.markGuardCut
      marked.markGuard = false
      push(log, tick, 'log.markHit', { ...actorParams(actor), ...targetParams(victim) })
      const before = victim.taken
      strike(actor, victim, rng, tick, log, power, true)
      victim.markTaken += victim.taken - before
      return true
    }
  }
  const turn = actor.actions + 1
  if (actor.shockEvery > 0 && turn % actor.shockEvery === 0) {
    push(log, tick, 'log.shock', actorParams(actor))
    for (const hero of living(heroes)) {
      if (hero.paralyzed || hero.paralyzeGuard || hero.immuneStun > 0) continue
      if (rng.next() < tests.shockChance * hero.steady) {
        hero.paralyzed = true
        hero.shocked = tests.shockTurns
        push(log, tick, 'log.paralyze', targetParams(hero))
      }
    }
  }
  if (actor.markEvery > 0 && turn % actor.markEvery === 0) {
    // An awakened shadow hero is never marked.
    const open = living(heroes).filter((hero) => !hero.unmarkable)
    const others = open.filter((hero) => hero.role !== 'tank')
    const target = [...(others.length ? others : open)].sort((a, b) => a.maxHp - b.maxHp || a.index - b.index)[0]
    if (target) {
      actor.markTarget = target.id
      target.marked = true
      push(log, tick, 'log.mark', { ...actorParams(actor), ...targetParams(target) })
      return true
    }
  }
  if (actor.curseEvery > 0 && turn % actor.curseEvery === 0) {
    for (const hero of living(heroes)) {
      if (hero.immuneCurse <= 0) {
        hero.cursed = Math.max(1, Math.round(tests.curseActions * hero.curseWard)) + 1
        hero.curseCut = actor.bossCurseCut
      }
    }
    push(log, tick, 'log.curse', actorParams(actor))
    return true
  }
  if (actor.charmEvery > 0 && turn % actor.charmEvery === 0) {
    const others = living(heroes).filter((hero) => hero.role !== 'tank' && hero.charmed <= 0)
    const target = others[Math.floor(rng.next() * others.length)]
    // A clear song keeps the whole party's heads (awakened melody).
    if (target && living(heroes).some((hero) => hero.clearSong)) {
      push(log, tick, 'log.charmResist', { ...actorParams(actor), ...targetParams(target) })
      return true
    }
    if (target) {
      if (rng.next() < tests.charmChance * target.calm * (1 - target.charmGuard) * (1 - (target.seasoned.charm ?? 0))) {
        target.charmed = (actor.bossCharmActions || tests.charmActions) + 1
        push(log, tick, 'log.charm', { ...actorParams(actor), ...targetParams(target) })
      } else {
        push(log, tick, 'log.charmResist', { ...actorParams(actor), ...targetParams(target) })
      }
      return true
    }
  }
  return false
}

function vary(rng: Rng, amount: number): number {
  const swing = (rng.next() * 2 - 1) * combatRules.variance
  return amount * (1 + swing)
}

function enemyUnit(monster: MonsterDef, index: number, scale: number): BattleUnit {
  const hp = Math.round(monster.hp * scale)
  return {
    id: `${monster.id}-${index + 1}`,
    refId: monster.id,
    name: '',
    nameKey: `enemy.${monster.id}`,
    index,
    side: 'enemy',
    row: monster.row,
    reach: monster.reach,
    role: 'dps',
    boss: monster.boss,
    aoe: false,
    hasBuff: false,
    hasDebuff: false,
    hp,
    maxHp: hp,
    attack: monster.attack * scale,
    defense: monster.defense,
    heal: 0,
    speed: monster.speed,
    gauge: 0,
    threat: 0,
    dot: 0,
    dotOnHit: monster.dot,
    buffed: false,
    debuffed: false,
    opened: false,
    dealt: 0,
    taken: 0,
    healed: 0,
    overkill: 0,
    coward: false,
    ironWill: false,
    frail: false,
    resist: monster.resist ?? 1,
    weakHoly: monster.weakHoly ?? false,
    weakSilver: monster.weakSilver ?? false,
    weakFlame: monster.weakFlame ?? false,
    holy: false,
    ...STATUS_FREE,
    paralyzeOnHit: monster.paralyze ?? 0,
    slowOnHit: monster.slow ?? 0,
    silenceOnHit: monster.silence ?? 0,
    aoeEvery: monster.aoeEvery ?? 0,
    poisonCap: monster.poisonCap ?? 0,
    ambush: monster.ambush ?? false,
    blastEvery: monster.blastEvery ?? 0,
    blastPower: monster.blastPower ?? 1,
    phases: monster.phases ?? [],
    huntsCasters: (monster.silence ?? 0) > 0,
    ambushPower: magicRules.ambushPower,
    ...monsterTraits(monster),
    ...(monster.enrage ? { enrageAt: monster.enrage.at } : {}),
    enragePower: monster.enrage?.power ?? combatRules.enrageAttack,
    regenShare: monster.regen ?? 0,
    shell: monster.shell ?? 0,
    graveWard: monster.graveWard ?? 0,
    markEvery: monster.markEvery ?? 0,
    markPower: monster.markPower ?? 0,
    curseEvery: monster.curseEvery ?? 0,
    shockEvery: monster.shockEvery ?? 0,
    charmEvery: monster.charmEvery ?? 0,
    bossCurseCut: monster.curseCut ?? 0,
    bossCharmActions: monster.charmActions ?? 0,
  }
}

// Kinds and traits (Docs/identity.md 5a). Bosses hold steady against stuns
// and slows, and the deeper ones grow furious in a long fight.
function monsterTraits(monster: MonsterDef): Pick<BattleUnit, 'kind' | 'armor' | 'evasion' | 'nodot' | 'fireproof' | 'mender' | 'thorns' | 'purgeEvery' | 'enrageAt' | 'steady'> {
  const has = (trait: MonsterTrait) => monster.traits?.includes(trait) ?? false
  return {
    kind: monster.kind,
    armor: has('armor'),
    evasion: has('evasive') ? combatRules.evasion : 0,
    nodot: has('nodot'),
    fireproof: has('fireproof'),
    mender: has('healer'),
    thorns: has('thorns'),
    purgeEvery: has('purge') ? combatRules.purgeEvery : 0,
    enrageAt: monster.boss && monster.tier >= combatRules.enrageTier ? combatRules.enrageActions : 0,
    steady: monster.boss ? combatRules.bossSteady : 1,
  }
}

function makeElite(enemy: BattleUnit, rng: Rng) {
  enemy.elite = true
  enemy.maxHp = Math.round(enemy.maxHp * combatRules.eliteHp)
  enemy.hp = enemy.maxHp
  const open = (combatRules.eliteTraits as MonsterTrait[]).filter((trait) =>
    trait === 'armor' ? !enemy.armor : trait === 'evasive' ? enemy.evasion === 0 : trait === 'thorns' ? !enemy.thorns : !enemy.nodot,
  )
  const trait = open.length ? rng.pick(open) : undefined
  if (trait === 'armor') {
    enemy.armor = true
  } else if (trait === 'evasive') {
    enemy.evasion = combatRules.evasion
  } else if (trait === 'thorns') {
    enemy.thorns = true
  } else if (trait === 'nodot') {
    enemy.nodot = true
  }
}

// A miracle: a healer brings one fallen ally back once a floor.
function reviveFallen(heroes: BattleUnit[], tick: number, log: LogEntry[]) {
  const fallen = heroes.find((hero) => hero.hp <= 0)
  if (!fallen) {
    return
  }
  const saint = heroes.find((hero) => hero.hp > 0 && hero.revive > 0 && !hero.reviveUsed)
  if (!saint) {
    return
  }
  saint.reviveUsed = true
  fallen.hp = Math.max(1, Math.round(fallen.maxHp * saint.revive))
  fallen.dot = 0
  fallen.burn = 0
  push(log, tick, 'log.revive', { ...actorParams(saint), ...targetParams(fallen) })
}

// The nest's affixes change its monsters (Docs/depth.md 3d). Older dungeons
// pass none, so nothing here touches them.
function applyAffixes(enemies: BattleUnit[], affixes: AffixId[]) {
  if (!affixes.length) {
    return
  }
  const has = (id: AffixId) => affixes.includes(id)
  // The ambush comes from the floor's weakest hitter, so it stings without one-shotting.
  const ambusher = has('ambush') ? [...enemies].filter((enemy) => !enemy.boss).sort((a, b) => a.attack - b.attack || a.index - b.index)[0] : undefined
  if (ambusher) {
    ambusher.ambush = true
    ambusher.ambushPower = nestRules.ambushPower
  }
  // One silencer per floor, the fastest in the back: silencers hunt healers,
  // so a whole back row of them would just be a focus fire.
  const silencer = has('silence') ? [...enemies].filter((enemy) => !enemy.boss && enemy.row === 'back').sort((a, b) => b.speed - a.speed || a.index - b.index)[0] : undefined
  if (silencer) {
    silencer.silenceOnHit = Math.max(silencer.silenceOnHit, nestRules.silenceChance)
  }
  for (const enemy of enemies) {
    applyLasting(enemy, affixes)
  }
}

// The affixes every enemy carries, summoned ones too (review f47daff).
function applyLasting(enemy: BattleUnit, affixes: AffixId[]) {
  const has = (id: AffixId) => affixes.includes(id)
  if (has('swift')) {
    enemy.speed *= nestRules.swiftSpeed
  }
  if (enemy.boss) {
    if (has('charged') && enemy.blastEvery === 0) {
      enemy.blastEvery = nestRules.chargedEvery
      enemy.blastPower = nestRules.chargedPower
    }
    return
  }
  if (has('venom')) {
    enemy.dotOnHit += nestRules.venomDot
    enemy.poisonCap = Math.max(enemy.poisonCap, nestRules.venomCap)
  }
  if (has('paralyze') && enemy.row === 'front') {
    enemy.paralyzeOnHit = Math.max(enemy.paralyzeOnHit, nestRules.paralyzeChance)
  }
}

// A boss crossing a health line moves to its next phase: it may call help,
// blast more often, or hit harder. Two lines at once run in order.
function advancePhases(enemies: BattleUnit[], scale: number, tick: number, log: LogEntry[], affixes: AffixId[] = []) {
  for (const boss of [...enemies]) {
    while (boss.hp > 0 && boss.phase < boss.phases.length && boss.hp / boss.maxHp <= boss.phases[boss.phase]!.at) {
      const phase = boss.phases[boss.phase]!
      boss.phase += 1
      push(log, tick, 'log.phase', { ...actorParams(boss), phase: boss.phase + 1 })
      if (phase.blastEvery) {
        boss.blastEvery = phase.blastEvery
      }
      if (phase.attackUp) {
        boss.attack *= phase.attackUp
      }
      if (phase.tests) {
        const next = phase.tests
        boss.regenShare = next.regen ?? 0
        boss.shell = next.shell ?? 0
        boss.markEvery = next.markEvery ?? 0
        boss.markPower = next.markPower ?? boss.markPower
        boss.curseEvery = next.curseEvery ?? 0
        boss.charmEvery = next.charmEvery ?? 0
      }
      if (phase.summon?.length) {
        const called = phase.summon.map((id) => enemyUnit(monsterById(id), enemies.length, scale))
        for (const unit of called) {
          unit.index = enemies.length
          unit.id = `${unit.refId}-${unit.index + 1}`
          applyLasting(unit, affixes)
          enemies.push(unit)
        }
        push(log, tick, 'log.summon', { ...actorParams(boss), units: called.map((unit) => unit.id).join(','), refs: called.map((unit) => unit.refId).join(','), hps: called.map((unit) => unit.maxHp).join(',') })
      }
    }
  }
}

function living(units: BattleUnit[]): BattleUnit[] {
  return units.filter((unit) => unit.hp > 0)
}

function frontOrAll(units: BattleUnit[]): BattleUnit[] {
  const alive = living(units)
  const front = alive.filter((unit) => unit.row === 'front')
  return front.length ? front : alive
}

function lowestHp(units: BattleUnit[]): BattleUnit {
  return [...units].sort((a, b) => a.hp - b.hp || a.index - b.index)[0] as BattleUnit
}

function lowestRatio(units: BattleUnit[]): BattleUnit | undefined {
  return [...units].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.hp - b.hp)[0]
}

function averageHpRatio(units: BattleUnit[]): number {
  const alive = living(units)
  if (!alive.length) {
    return 0
  }
  return alive.reduce((sum, unit) => sum + unit.hp / unit.maxHp, 0) / alive.length
}

function replayUnit(unit: BattleUnit): ReplayUnit {
  return {
    id: unit.id,
    refId: unit.refId,
    side: unit.side,
    row: unit.row,
    reach: unit.reach,
    hp: unit.hp,
    maxHp: unit.maxHp,
    boss: unit.boss,
    ...(unit.elite ? { elite: true } : {}),
  }
}

// Ids let a replay find the unit; names and keys are for the text log.
function actorParams(unit: BattleUnit): LogEntry['params'] {
  if (unit.nameKey) {
    return { actorKey: unit.nameKey, actorIndex: unit.index + 1, actorId: unit.id }
  }
  return { actorName: unit.name, actorId: unit.id }
}

function targetParams(unit: BattleUnit): LogEntry['params'] {
  if (unit.nameKey) {
    return { targetKey: unit.nameKey, targetIndex: unit.index + 1, targetId: unit.id }
  }
  return { targetName: unit.name, targetId: unit.id }
}

function push(log: LogEntry[], tick: number, key: string, params: LogEntry['params'] = {}) {
  log.push({ tick, key, params })
}
