import rules from '../data/intel.json'
import { classById, combatRules, dungeonById, monsterById, testsOf, withBossTests } from './data'
import type { GameState, PartyPreset } from './game'
import { heroTrinkets } from './magic'
import { ANSWERS, answerOpen, type Answer, type CauseId } from './analysis'
import { canDeploy, openClasses } from './hero'
import type { BossTests, DungeonFloor, DungeonReport, Hero, MonsterDef, Supplies } from './types'
import { hasTest } from './veteran'
import { perkOf } from './houses'
import { ordealClasses, ordealLines, solvedOrdeals, type Answerer, type OrdealId } from './ordeals'
import type { BloodlineId, ClassId } from './types'

// What the village knows of each monster, and the scouting report before a
// trip (Docs/combat-depth.md 2 and 8-1, 2026-12-03).
//
// Research stage of a monster:
//   0 never met: "???"
//   1 met: name and face
//   2 known: kind and traits (regular: 3 kills; a boss: once fought)
//   3 studied: its threats and weaknesses (regular: 10 kills; a boss: fought
//     twice or beaten once), or bought from the guild for the dungeon
//   4 is kept for the boss tests (Docs/combat-depth.md 1, stage C).

export const intelRules = rules
export type Study = { fights: number; kills: number }
export type Bestiary = Record<string, Study>
export type Stage = 0 | 1 | 2 | 3 | 4

export function monsterStage(state: Pick<GameState, 'bestiary' | 'intel' | 'codex'>, id: string, dungeonId?: string): Stage {
  const study = state.bestiary?.[id]
  // A boss whose test the village has beaten (Docs/combat-depth.md 8-1).
  if ((study?.kills ?? 0) > 0 && hasTest(safeMonster(id) ?? undefined)) return 4
  if (dungeonId && (state.intel ?? []).includes(dungeonId)) return 3
  const met = (study?.fights ?? 0) > 0 || (state.codex?.monsters ?? []).includes(id)
  if (!met) return 0
  const monster = safeMonster(id)
  const kills = study?.kills ?? 0
  const fights = study?.fights ?? 0
  if (monster?.boss) {
    if (fights >= rules.boss.studiedFights || kills >= rules.boss.studiedKills) return 3
    return 2
  }
  if (kills >= rules.regular.studied) return 3
  if (kills >= rules.regular.known) return 2
  return 1
}

// What a trip teaches: each monster met counts one fight, each one felled a kill.
export function studyReport(bestiary: Bestiary | undefined, report: DungeonReport): Bestiary {
  const refOf = new Map<string, string>()
  for (const floor of report.floors ?? []) for (const unit of floor) if (unit.side === 'enemy') refOf.set(unit.id, unit.refId)
  for (const entry of report.log) {
    if (entry.key !== 'log.summon') continue
    const units = String(entry.params.units ?? '').split(',')
    const refs = String(entry.params.refs ?? '').split(',')
    units.forEach((id, i) => { if (id && refs[i]) refOf.set(id.trim(), refs[i]!.trim()) })
  }
  const next: Bestiary = { ...(bestiary ?? {}) }
  for (const ref of new Set(refOf.values())) {
    if (!safeMonster(ref)) continue
    const study = next[ref] ?? { fights: 0, kills: 0 }
    next[ref] = { ...study, fights: study.fights + 1 }
  }
  for (const entry of report.log) {
    if (entry.key !== 'log.down') continue
    const ref = refOf.get(String(entry.params.actorId ?? ''))
    if (!ref || !next[ref]) continue
    next[ref] = { ...next[ref]!, kills: next[ref]!.kills + 1 }
  }
  return next
}

// A save from before the bestiary: monsters in the codex start known, the
// bosses of cleared dungeons studied.
export function readBestiary(value: unknown, codexMonsters: readonly string[], cleared: readonly string[]): Bestiary {
  if (value && typeof value === 'object') {
    const out: Bestiary = {}
    for (const [id, raw] of Object.entries(value as Record<string, unknown>)) {
      if (!safeMonster(id) || !raw || typeof raw !== 'object') continue
      const entry = raw as Record<string, unknown>
      const count = (key: string) => (typeof entry[key] === 'number' && Number.isFinite(entry[key]) ? Math.max(0, Math.floor(entry[key] as number)) : 0)
      out[id] = { fights: count('fights'), kills: count('kills') }
    }
    return out
  }
  const out: Bestiary = {}
  for (const id of codexMonsters) {
    const monster = safeMonster(id)
    if (!monster) continue
    out[id] = monster.boss ? { fights: 1, kills: 0 } : { fights: 1, kills: rules.regular.known }
  }
  for (const dungeonId of cleared) {
    const dungeon = safeDungeon(dungeonId)
    for (const id of dungeon?.floors.flatMap((floor) => floor.monsters) ?? []) {
      if (safeMonster(id)?.boss) out[id] = { fights: Math.max(1, out[id]?.fights ?? 0), kills: Math.max(1, out[id]?.kills ?? 0) }
    }
  }
  return out
}

export function readIntel(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string' && Boolean(safeDungeon(id))))] : []
}

export function intelCost(dungeonId: string): number {
  return Math.round(dungeonById(dungeonId).gold * rules.intelGold)
}

export function buyDungeonIntel(state: GameState, dungeonId: string): GameState {
  const dungeon = safeDungeon(dungeonId)
  if (!dungeon || (state.intel ?? []).includes(dungeonId)) return { ...state, notice: 'missing' }
  if ((state.buildings.guild ?? 0) < rules.intelGuild) return { ...state, notice: 'noGuild' }
  const cost = intelCost(dungeonId)
  if (state.gold < cost) return { ...state, notice: 'resources' }
  return { ...state, gold: state.gold - cost, intel: [...(state.intel ?? []), dungeonId], notice: null }
}

// Threats a dungeon brings, from its monsters and floors.
export type ThreatId =
  | 'poison' | 'stun' | 'silence' | 'ambush' | 'trap' | 'blast' | 'sweep' | 'thorns' | 'summon' | 'armor' | 'enrage'
  | 'evasive' | 'healer' | 'purge' | 'nodot' | 'fireproof' | 'resist' | 'weakHoly' | 'weakSilver' | 'weakFlame'
  // Boss tests (Docs/combat-depth.md 1).
  | 'regen' | 'mark' | 'curse' | 'charm' | 'shell' | 'grave'
export type Threat = { id: ThreatId; monsters: string[] }

// Threats a party can prepare for, and the answers that count.
const THREAT_CAUSE: Partial<Record<ThreatId, CauseId>> = {
  poison: 'poison', stun: 'stun', silence: 'silence', ambush: 'ambush', trap: 'trap', blast: 'blast', sweep: 'sweep', thorns: 'thorns',
  enrage: 'enrage', regen: 'regen', mark: 'mark', curse: 'curse', charm: 'charm', shell: 'shell', grave: 'grave',
}
export const THREAT_ANSWERS: Partial<Record<ThreatId, Answer[]>> = {
  ...Object.fromEntries(Object.entries(THREAT_CAUSE).map(([threat, cause]) => [threat, ANSWERS[cause]])),
  // Only a heal on hand helps between sweeps as well; the tactic answers of a blast need their class.
  thorns: [{ kind: 'trinket', id: 'thornGuard' }, ...ANSWERS.thorns],
  summon: [{ kind: 'potion', id: 'firebomb' }, { kind: 'skill', id: 'warrior.slam' }, { kind: 'skill', id: 'archer.volley' }, { kind: 'skill', id: 'bard.scream' }, { kind: 'skill', id: 'dancer.whirl' }],
  armor: [{ kind: 'skill', id: 'archer.pierce' }, { kind: 'skill', id: 'rogue.vital' }, { kind: 'skill', id: 'archer.weakspot' }],




  weakHoly: [{ kind: 'class', id: 'cleric' }, { kind: 'class', id: 'paladin' }],
}

export function monsterThreats(monster: MonsterDef): ThreatId[] {
  const out: ThreatId[] = []
  const traits = new Set(monster.traits ?? [])
  if (monster.dot > 0) out.push('poison')
  if ((monster.paralyze ?? 0) > 0 || (monster.slow ?? 0) > 0 || (monster.shockEvery ?? 0) > 0) out.push('stun')
  if ((monster.silence ?? 0) > 0) out.push('silence')
  if (monster.ambush) out.push('ambush')
  if ((monster.blastEvery ?? 0) > 0 || (monster.phases ?? []).some((phase) => phase.blastEvery)) out.push('blast')
  if ((monster.aoeEvery ?? 0) > 0) out.push('sweep')
  if ((monster.phases ?? []).some((phase) => phase.summon?.length)) out.push('summon')
  if (monster.boss && (monster.enrage || monster.tier >= combatRules.enrageTier)) out.push('enrage')
  const tests = testsOf(monster)
  if ((tests.regen ?? 0) > 0) out.push('regen')
  if ((tests.markEvery ?? 0) > 0) out.push('mark')
  if ((tests.curseEvery ?? 0) > 0) out.push('curse')
  if ((tests.charmEvery ?? 0) > 0) out.push('charm')
  if ((tests.shell ?? 0) > 0) out.push('shell')
  if ((monster.graveWard ?? 0) > 0) out.push('grave')
  for (const trait of ['thorns', 'armor', 'evasive', 'healer', 'purge', 'nodot', 'fireproof'] as const) if (traits.has(trait)) out.push(trait)
  if ((monster.resist ?? 1) < 1) out.push('resist')
  if (monster.weakHoly) out.push('weakHoly')
  if (monster.weakSilver) out.push('weakSilver')
  if (monster.weakFlame) out.push('weakFlame')
  return out
}

// The tests a set puts, as threats, in the order the scouting report uses.
export function testThreats(tests: BossTests): ThreatId[] {
  const all = testsOf({ id: '', tier: 1, boss: true, row: 'front', reach: 'melee', hp: 1, attack: 1, defense: 0, speed: 1, dot: 0, ...tests })
  const out: ThreatId[] = []
  if (all.regen) out.push('regen')
  if (all.shell) out.push('shell')
  if (all.markEvery) out.push('mark')
  if (all.curseEvery) out.push('curse')
  if (all.charmEvery) out.push('charm')
  if (tests.enrage) out.push('enrage')
  return out
}

// The floors given are the ones the party will meet, when a special fight
// lays them out itself (this week's raid, the abyss below the checkpoint).
export function dungeonThreats(dungeonId: string, planned?: DungeonFloor[]): Threat[] {
  const floors = planned ?? dungeonById(dungeonId).floors
  const byThreat = new Map<ThreatId, string[]>()
  for (const floor of floors) {
    for (const id of new Set(floor.monsters)) {
      const found = safeMonster(id)
      if (!found) continue
      for (const threat of monsterThreats(withBossTests(found, floor.bossTests))) {
        const seen = byThreat.get(threat) ?? []
        if (!seen.includes(id)) byThreat.set(threat, [...seen, id])
      }
    }
  }
  if (floors.some((floor) => (floor.trapChance ?? 0) > 0)) byThreat.set('trap', [])
  return [...byThreat.entries()].map(([id, monsters]) => ({ id, monsters }))
}

// Bloodline trials ahead (Docs/bloodline.md 9): for each, whether this party
// answers it, what answers it, and who in the village could.
export type OrdealCheck = { id: OrdealId; grade: number; solved: boolean | null; lines: BloodlineId[]; classes: ClassId[]; village: string[] }
export function ordealChecks(state: GameState, dungeonId: string, heroes: readonly Hero[] = [], planned?: DungeonFloor[]): OrdealCheck[] {
  const floors = planned ?? dungeonById(dungeonId).floors
  const answerer = (hero: Hero): Answerer => {
    const perk = perkOf(state, hero)
    return { hero, ...(perk ? { house: { bloodline: perk.bloodline, stage: perk.stage } } : {}) }
  }
  const out: OrdealCheck[] = []
  for (const floor of floors) {
    if (!floor.ordeals) continue
    const grade = floor.ordeals.grade
    const solved = heroes.length ? solvedOrdeals(heroes.map(answerer), floor.ordeals) : []
    for (const id of floor.ordeals.ids) {
      if (out.some((entry) => entry.id === id && entry.grade >= grade)) continue
      const village = state.roster.filter((hero) => canDeploy(hero) && solvedOrdeals([answerer(hero)], { ids: [id], grade }).length).map((hero) => hero.id)
      out.push({ id, grade, solved: heroes.length ? solved.includes(id) : null, lines: ordealLines(id), classes: ordealClasses(id, grade), village })
    }
  }
  return out
}

export type Readiness = 'good' | 'warn' | 'bad' | 'info'
export type ThreatCheck = Threat & { known: boolean; readiness: Readiness; answers: { answer: Answer; ready: boolean }[] }

// Whether this party already carries an answer.
export function answerReady(answer: Answer, heroes: readonly Hero[], supplies: Supplies, stock: Supplies, preset?: Pick<PartyPreset, 'tactics'>): boolean {
  switch (answer.kind) {
    case 'potion': return Math.min(supplies[answer.id] ?? 0, stock[answer.id] ?? 0) > 0
    case 'trinket': return heroes.some((hero) => heroTrinkets(hero).has(answer.id))
    case 'skill': return heroes.some((hero) => hero.learned.includes(answer.id))
    case 'class': return heroes.some((hero) => hero.classId === answer.id)
    case 'tactic':
      if (answer.id === 'interrupt') return (preset?.tactics.blast ?? 'interrupt') === 'interrupt' && heroes.some((hero) => classById(hero.classId).interrupt)
      if (answer.id === 'brace') return preset?.tactics.blast === 'brace'
      return false
    case 'place': return false
  }
}

// The scouting report: every threat, whether the village knows it yet, and
// how ready this party is for it. A party left out gives the dungeon alone.
export function scoutReport(state: GameState, dungeonId: string, heroes: readonly Hero[] = [], preset?: PartyPreset, planned?: DungeonFloor[]): ThreatCheck[] {
  const supplies = preset?.supplies ?? {}
  const tried = (state.research?.[dungeonId]?.length ?? 0) > 0 || state.cleared.includes(dungeonId)
  return dungeonThreats(dungeonId, planned).map((threat) => {
    const known = threat.id === 'trap' ? tried || (state.intel ?? []).includes(dungeonId) : threat.monsters.some((id) => monsterStage(state, id, dungeonId) >= 3)
    const open = openClasses(state)
    const options = THREAT_ANSWERS[threat.id]?.filter((answer) => answerOpen(answer, open))
    if (!options) return { ...threat, known, readiness: 'info' as const, answers: [] }
    const answers = options.map((answer) => ({ answer, ready: heroes.length > 0 && answerReady(answer, heroes, supplies, state.potions ?? {}, preset) }))
    const count = answers.filter((entry) => entry.ready).length
    return { ...threat, known, readiness: count >= 2 ? 'good' : count === 1 ? 'warn' : 'bad', answers }
  })
}

function safeMonster(id: string) {
  try {
    return monsterById(id)
  } catch {
    return null
  }
}

function safeDungeon(id: string) {
  try {
    return dungeonById(id)
  } catch {
    return null
  }
}
