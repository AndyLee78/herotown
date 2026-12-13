// A fixed lineup for comparison and starter lineups drawn from the real game.
import { tripRoom } from '../src/core/alchemy'
import { classById, combatRules, dungeonById, nestRules, progression } from '../src/core/data'
import { ordealLines } from '../src/core/ordeals'
import { DEFAULT_TACTICS, runDungeon } from '../src/core/dungeon'
import { freshState, presetById, reduce } from '../src/core/game'
import { createHero, EVEN_APTITUDE, generateHero } from '../src/core/hero'
import { createRng } from '../src/core/rng'
import { awaken, levelLimit, VISITOR_POTENTIAL_MAX } from '../src/core/growth'
import { forgeGear, recipeById } from '../src/core/gear'
import { AFFIX_IDS } from '../src/core/nest'
import { skillPicks } from '../src/core/skills'
import type { AffixId, ClassId, DungeonFloor, Hero, PartyMember, PotionId, Row, Supplies, Tactics, TrinketId } from '../src/core/types'
import { dungeonThreats, type ThreatId } from '../src/core/intel'

const LINEUP: [ClassId, Row][] = [
  ['warrior', 'front'],
  ['rogue', 'front'],
  ['archer', 'back'],
  ['mage', 'back'],
  ['cleric', 'back'],
]

export const DEFAULT_PARTY_SAMPLES = 40
export const BATTLES_PER_PARTY = 10
export const MARSH_ID = 'venom_marsh'
export type Loadout = { supplies: Supplies; withoutHealer?: boolean; prepare?: (party: PartyMember[]) => PartyMember[]; blast?: Tactics['blast']; affixes?: AffixId[]; prepareNest?: boolean }
export const FORT_ID = 'bandit_fort'
export const CITADEL_ID = 'haunted_citadel'
export const NEST_ID = 'dragon_nest'
export const skillModes = ['first', 'last', 'recommended'] as const
type SkillMode = typeof skillModes[number]
const recommendedSkills: Partial<Record<ClassId, [string, string]>> = {
  warrior: ['guard', 'slam'], rogue: ['bleed', 'shadow'], archer: ['aim', 'volley'],
  mage: ['ward', 'burst'], cleric: ['purify', 'heal'], bard: ['anthem', 'hymn'], dancer: ['veil', 'flourish'],
  paladin: ['mend', 'oath'], alchemist: ['tincture', 'draught'],
}

export function skillChoices(classId: ClassId, mode: SkillMode) {
  const extras = classById(classId).skills.slice(1).map(({ id }) => id)
  if (mode === 'first') return extras.slice(0, 2)
  if (mode === 'last') return extras.slice(-2)
  return (recommendedSkills[classId] ?? []).map((id) => `${classId}.${id}`)
}

export function skillLoadout(level: number, mode: SkillMode | 'none', single?: string): Loadout {
  return { supplies: {}, prepare(party) {
    const picks = skillPicks(level)
    let carrier = false
    return party.map((member) => {
      const { hero } = member
      const chosen = single
        ? !carrier && classById(hero.classId).skills.some(({ id }) => id === single) ? [single] : []
        : mode === 'none' ? [] : skillChoices(hero.classId, mode)
      if (chosen.length) carrier = true
      return { ...member, hero: { ...hero, learned: chosen.slice(0, picks) } }
    })
  } }
}
export const nestPairs = AFFIX_IDS.flatMap((a, index) => AFFIX_IDS.slice(index + 1).map((b): AffixId[] => [a, b]))

export function nestPreparation(party: Hero[], affixes: readonly AffixId[]) {
  const tank = party.find((hero) => classById(hero.classId).role === 'tank') ?? party[0]
  const healer = party.find((hero) => classById(hero.classId).role === 'healer') ?? tank
  const trinkets: { id: TrinketId; heroId: string }[] = []
  const equip = (id: TrinketId, hero: Hero | undefined) => { if (hero) trinkets.push({ id, heroId: hero.id }) }
  const supplies: Supplies = {}
  for (const affix of affixes) {
    if (affix === 'venom') { supplies.antidote = 3; equip('poisonWard', tank) }
    if (affix === 'traps' && !party.some((hero) => hero.classId === 'rogue')) equip('trapSense', tank)
    if (affix === 'ambush') equip('alert', tank)
    if (affix === 'silence') { supplies.clarity = 3; equip('calm', healer) }
    if (affix === 'paralyze') { supplies.tonic = 3; equip('steady', tank) }
    if (affix === 'noRest') supplies.heal = 3
  }
  const breakers = party.filter((hero) => classById(hero.classId).interrupt).length
  const blast: Tactics['blast'] = affixes.includes('charged') && breakers < 2 ? 'brace' : 'interrupt'
  return { supplies, trinkets, blast }
}

export const citadelLoadouts = Object.fromEntries([0, 1, 2].flatMap((extra) =>
  (['interrupt', 'brace'] as const).map((blast): [string, Loadout] => [`extra${extra}-${blast}`, {
    supplies: {},
    blast,
    prepare(party) {
      // Pair the same stat/trait samples, keeping a tank, a healer and three damage dealers.
      const warrior = party.find(({ hero }) => hero.classId === 'warrior')!
      const cleric = party.find(({ hero }) => hero.classId === 'cleric')!
      const damage = party.filter((member) => member !== warrior && member !== cleric)
      return [warrior, cleric, ...damage.map((member, index) => {
        const classId = index < extra ? (index === 0 ? 'rogue' : 'archer') : 'mage'
        return { hero: createHero({ ...member.hero, classId }), row: index === 0 ? 'front' as const : 'back' as const }
      })]
    },
  }]),
))

export function wear(member: PartyMember, ids: readonly TrinketId[]): PartyMember {
  const gear = ids.map((id) => ({ id: `${member.hero.id}-${id}`, recipeId: `trinket.${id}`, slot: 'trinket' as const, grade: 'common' as const, enhance: 0 }))
  return { ...member, hero: createHero({ ...member.hero, gear: [...member.hero.gear, ...gear] }) }
}

export function fortLoadout(rogue: boolean, trinkets: readonly TrinketId[]): Loadout {
  return { supplies: {}, prepare(party) {
    // Keep the same hero draws in each pair; ensure the remaining slots are damage dealers.
    const existingRogue = party.findIndex(({ hero }) => hero.classId === 'rogue')
    const recruit = existingRogue >= 0 ? existingRogue : party.findIndex(({ hero }) => classById(hero.classId).role === 'dps')
    let keptWarrior = false
    let keptCleric = false
    let front = 0
    let back = 0
    const heroes = party.map(({ hero }, index) => {
      let classId = hero.classId
      if (classId === 'warrior' && !keptWarrior) keptWarrior = true
      else if (classId === 'cleric' && !keptCleric) keptCleric = true
      else if (rogue && index === (recruit < 0 ? 2 : recruit)) classId = 'rogue'
      else if (classId === 'rogue' || classById(classId).role !== 'dps') classId = 'archer'
      const frontRow = classById(classId).reach === 'melee' ? front < combatRules.frontRowSize : back >= combatRules.backRowSize
      if (frontRow) front += 1
      else back += 1
      return { hero: createHero({ ...hero, classId }), row: frontRow ? 'front' as const : 'back' as const }
    })
    return heroes.map((member, index) => index === heroes.length - 1 ? wear(member, trinkets) : member)
  } }
}

export const fortLoadouts = Object.fromEntries([false, true].flatMap((rogue) =>
  ([['none', []], ['alert', ['alert']], ['both', ['alert', 'trapSense']]] as const)
    .map(([name, trinkets]) => [`${rogue ? 'rogue' : 'noRogue'}-${name}`, fortLoadout(rogue, trinkets)]),
))

export function wardLoadout(count: number): Loadout {
  return { supplies: {}, prepare(party) {
    const carriers = [...party].sort((a, b) => Number(b.hero.classId === 'warrior') - Number(a.hero.classId === 'warrior')
      || Number(b.row === 'front') - Number(a.row === 'front')).slice(0, count)
    return party.map((member) => carriers.includes(member) ? wear(member, ['poisonWard']) : member)
  } }
}
export const marshLoadouts = {
  none: { supplies: {} },
  antidote2: { supplies: { antidote: 2 } },
  mixed: { supplies: { heal: 2, antidote: 2 } },
  noHealer: { supplies: { heal: 4, antidote: 1 }, withoutHealer: true },
  antidote4: { supplies: { antidote: 4 } },
} satisfies Record<string, Loadout>

export function starterParties(samples: number): PartyMember[][] {
  return Array.from({ length: samples }, (_, index) => {
    const initial = freshState(index + 1, 0)
    const heroes = initial.visitors.slice(0, 5)
    // Use the actual preset row assignment; sampling does not depend on hire costs.
    let state = { ...initial, roster: heroes }
    for (const hero of heroes) state = reduce(state, { type: 'add', id: hero.id })
    const slots = presetById(state, state.presetId)?.slots ?? []
    // The curve is tuned for the average aptitude; real heroes spread around it.
    return heroes.map((hero, slot) => ({ hero: createHero({ ...hero, aptitude: EVEN_APTITUDE }), row: slots[slot]!.row }))
  })
}

// A typical hire for each class: the first visitor of that class from fixed seeds.
function typicalParty(sample: number): Hero[] {
  return LINEUP.map(([classId], slot) => {
    for (let seed = sample * 1000 + slot * 97; ; seed += 1) {
      const hero = generateHero(createRng(seed), `c${slot}-${seed}`, 0)
      if (hero.classId === classId) {
        return createHero({ ...hero, aptitude: EVEN_APTITUDE })
      }
    }
  })
}

export function partyAtLevel(party: PartyMember[], level: number): PartyMember[] {
  return party.map(({ hero, row }) => ({
    row,
    hero: createHero({ ...hero, level, training: (level - 1) * progression.trainingPerLevel }),
  }))
}

// A family party (Docs/tiers-20.md): heroes born with the potential a level
// needs, past what inn visitors reach, and awakened level by level like the game.
export function familyAtLevel(party: PartyMember[], level: number): PartyMember[] {
  let potential = VISITOR_POTENTIAL_MAX
  while (levelLimit(potential) < level) potential += 1
  return party.map(({ hero, row }) => {
    const woke = awaken({ ...hero, potential, level: 1 }, 1, level)
    return { row, hero: createHero({ ...woke, level, training: (level - 1) * progression.trainingPerLevel }) }
  })
}

// kitted() for a family party: the prepared loadout, born and awakened.
export function familyKitted(level: number, base: Loadout): Loadout {
  const loadout: Loadout = { ...base, prepare(party) {
    const prepared = base.prepare ? base.prepare(party) : party
    loadout.supplies = base.supplies
    loadout.blast = base.blast
    return forgedGear(familyAtLevel(prepared, level), level)
  } }
  return loadout
}

// What a player has forged by a level: iron, then fine, then rare blades, then
// epic. Trinkets the party already wears stay on.
export function forgedGear(members: PartyMember[], level: number): PartyMember[] {
  const [blade, mail] = level < 12 ? ['iron.blade', 'iron.mail'] : level < 20 ? ['fine.blade', 'fine.mail'] : level < 28 ? ['flame.blade', 'fine.mail'] : ['epic.blade', 'epic.mail']
  return members.map(({ hero, row }) => ({ row, hero: createHero({ ...hero, gear: [...hero.gear.filter((item) => item.slot === 'trinket'), forgeGear(recipeById(blade!)!, `${hero.id}-b`), forgeGear(recipeById(mail!)!, `${hero.id}-m`)] }) }))
}

// A loadout (skills only by default) that also levels the party and puts it in
// forged gear. Gear goes on after levelling: a level-1 hero re-made with gear
// would lose skills it cannot have learned yet.
export function kitted(level: number, base: Loadout = skillLoadout(level, 'recommended')): Loadout {
  const loadout: Loadout = { ...base, prepare(party) {
    const prepared = base.prepare ? base.prepare(party) : party
    // preparedLoadout picks its potions and blast tactic while it prepares.
    loadout.supplies = base.supplies
    loadout.blast = base.blast
    return forgedGear(partyAtLevel(prepared, level), level)
  } }
  return loadout
}

export function winRate(dungeonId: string, level: number, samples: number, gear = false): number {
  let wins = 0
  for (let sample = 0; sample < samples; sample += 1) {
    const party = typicalParty(sample).map((hero, index) => ({ hero, row: LINEUP[index]![1] }))
    const leveled = partyAtLevel(party, level)
    const result = runDungeon(gear ? forgedGear(leveled, level) : leveled, dungeonId, DEFAULT_TACTICS, sample + 1)
    if (result.ok && result.report.victory) {
      wins += 1
    }
  }
  return wins / samples
}

export function starterWinRates(parties: PartyMember[][], dungeonId: string, level: number, loadout?: Loadout, battles = BATTLES_PER_PARTY) {
  const defeats: Record<string, number> = {}
  let charges = 0
  let interrupts = 0
  const tactics = loadout?.blast ? { ...DEFAULT_TACTICS, blast: loadout.blast } : DEFAULT_TACTICS
  const outcomes = parties.map((party, index) => {
    let prepared = loadout?.prepare?.(party) ?? party
    if (loadout?.prepareNest && loadout.affixes?.includes('swift')) {
      const alternatives = parties[(index + 1) % parties.length]!
      const recruited = new Set<string>()
      prepared = prepared.map((member) => {
        const faster = alternatives.find(({ hero }) => hero.classId === member.hero.classId
          && hero.stats.agi > member.hero.stats.agi && !recruited.has(hero.id))
        if (!faster) return member
        recruited.add(faster.hero.id)
        return { ...member, hero: { ...faster.hero, id: member.hero.id } }
      })
    }
    const plan = loadout?.prepareNest && loadout.affixes ? nestPreparation(prepared.map(({ hero }) => hero), loadout.affixes) : undefined
    if (plan) prepared = prepared.map((member) => wear(member, plan.trinkets.filter(({ heroId }) => heroId === member.hero.id).map(({ id }) => id)))
    const lineup = loadout?.withoutHealer ? prepared.filter(({ hero }) => classById(hero.classId).role !== 'healer') : prepared
    const leveled = partyAtLevel(lineup, level)
    // A prepared loadout picks its blast tactic while it prepares the party.
    const chosenTactics = plan ? { ...tactics, blast: plan.blast } : loadout?.blast ? { ...DEFAULT_TACTICS, blast: loadout.blast } : tactics
    let wins = 0
    for (let seed = 1; seed <= battles; seed += 1) {
      const variant = loadout?.affixes ? {
        affixes: loadout.affixes,
        floors: nestRules.floors.map((options, floor) => ({ monsters: options[(index + (seed - 1) * (floor + 1) + floor) % options.length]! })),
      } : undefined
      const result = runDungeon(leveled, dungeonId, chosenTactics, seed, plan?.supplies ?? loadout?.supplies, variant)
      if (result.ok && loadout?.blast) {
        for (const { key } of result.report.log) {
          if (key === 'log.charge') charges += 1
          if (key === 'log.interrupt') interrupts += 1
        }
      }
      if (result.ok && result.report.victory) wins += 1
      else {
        const reason = result.ok ? result.report.defeatReason ?? 'unknown' : result.error
        defeats[reason] = (defeats[reason] ?? 0) + 1
      }
    }
    return { partySeed: index + 1, classes: lineup.map(({ hero }) => hero.classId), rate: wins / battles }
  }).sort((a, b) => a.rate - b.rate)
  const middle = Math.floor(outcomes.length / 2)
  const lowerMiddle = Math.floor((outcomes.length - 1) / 2)
  return {
    median: (outcomes[lowerMiddle]!.rate + outcomes[middle]!.rate) / 2,
    mean: outcomes.reduce((sum, { rate }) => sum + rate, 0) / outcomes.length,
    lowerQuartile: outcomes[Math.ceil(outcomes.length / 4) - 1]!.rate,
    weakest: outcomes[0]!,
    defeats,
    charges,
    interrupts,
  }
}

// What a player does after reading the scouting report (Docs/combat-depth.md 1):
// potions for each threat (test answers first, then cures, then healing),
// trinkets on the heroes they protect, answer skills where the class is
// there, and the blast tactic the party can use.
const POTION_FOR: Partial<Record<ThreatId, [PotionId, number]>> = {
  grave: ['holy', 2], regen: ['corrosive', 2], shell: ['acid', 2], enrage: ['might', 1], mark: ['ward', 2], curse: ['holy', 2], charm: ['clarity', 2],
  summon: ['firebomb', 1], poison: ['antidote', 2], stun: ['tonic', 2], silence: ['clarity', 2],
}
const POTION_ORDER: ThreatId[] = ['grave', 'regen', 'shell', 'mark', 'curse', 'charm', 'enrage', 'poison', 'silence', 'stun', 'summon']
const ANSWER_SKILLS: Partial<Record<ThreatId, string[]>> = {
  regen: ['rogue.poison', 'rogue.toxin', 'alchemist.flask', 'alchemist.bomb'], mark: ['warrior.guard', 'warrior.wall', 'paladin.oath', 'paladin.shelter'], curse: ['cleric.purify', 'bard.lullaby', 'bard.solace'],
  charm: ['dancer.veil', 'dancer.charm'], shell: ['archer.aim', 'archer.weakspot', 'archer.pierce', 'alchemist.flask', 'alchemist.bomb'], armor: ['archer.aim', 'archer.weakspot', 'archer.pierce'],
}

export function preparedPlan(dungeonId: string, heroes: Hero[], floors?: DungeonFloor[]) {
  const threats = new Set(dungeonThreats(dungeonId, floors).map((threat) => threat.id))
  const supplies: Supplies = {}
  let room = tripRoom(heroes.map((hero) => hero.classId))
  for (const threat of POTION_ORDER) {
    const pick = POTION_FOR[threat]
    if (!pick || !threats.has(threat) || room <= 0) continue
    const [id, count] = pick
    const add = Math.min(room, count - (supplies[id] ?? 0))
    if (add > 0) {
      supplies[id] = (supplies[id] ?? 0) + add
      room -= add
    }
  }
  if (room > 0) supplies.heal = (supplies.heal ?? 0) + room
  const byRole = (role: string) => heroes.filter((hero) => classById(hero.classId).role === role)
  const tank = byRole('tank')[0] ?? heroes[0]
  const healer = byRole('healer')[0] ?? byRole('support')[0] ?? tank
  const trinkets: { id: TrinketId; heroId: string }[] = []
  const worn = new Map<string, number>()
  const equip = (id: TrinketId, hero: Hero | undefined) => {
    if (!hero || (worn.get(hero.id) ?? 0) >= 2 || trinkets.some((entry) => entry.id === id && entry.heroId === hero.id)) return
    worn.set(hero.id, (worn.get(hero.id) ?? 0) + 1)
    trinkets.push({ id, heroId: hero.id })
  }
  const frail = [...heroes].filter((hero) => hero !== tank).sort((a, b) => a.stats.vit - b.stats.vit).slice(0, 2)
  if (threats.has('ambush')) equip('alert', tank)
  if (threats.has('trap') && !heroes.some((hero) => hero.classId === 'rogue')) equip('trapSense', tank)
  if (threats.has('poison')) equip('poisonWard', tank)
  if (threats.has('stun')) equip('steady', tank)
  if (threats.has('silence') || threats.has('charm')) equip('calm', healer)
  if (threats.has('curse')) equip('curseWard', healer)
  if (threats.has('mark')) for (const hero of frail) equip('markWard', hero)
  if (threats.has('thorns')) for (const hero of heroes.filter((entry) => classById(entry.classId).reach === 'melee')) equip('thornGuard', hero)
  const skills = new Map<string, string[]>()
  for (const [threat, ids] of Object.entries(ANSWER_SKILLS)) {
    if (!threats.has(threat as ThreatId)) continue
    for (const id of ids!) {
      const classId = id.split('.')[0]!
      skills.set(classId, [...new Set([...(skills.get(classId) ?? []), id])])
    }
  }
  const breakers = heroes.filter((hero) => classById(hero.classId).interrupt).length
  const blast: Tactics['blast'] = breakers >= 1 ? 'interrupt' : 'brace'
  return { supplies, trinkets, skills, blast, threats }
}

// A party ready for a dungeon's bloodline trials (Docs/bloodline.md 9): each
// trial gets its own hero, whose main line answers it at the trial's grade.
export function answerOrdeals(party: PartyMember[], dungeonId: string, floors?: DungeonFloor[]): PartyMember[] {
  const ordeals = (floors ?? dungeonById(dungeonId).floors).flatMap((floor) => floor.ordeals ? [floor.ordeals] : [])
  if (!ordeals.length) return party
  const grade = Math.max(...ordeals.map((entry) => entry.grade))
  const ids = [...new Set(ordeals.flatMap((entry) => entry.ids))]
  const used = new Set<string>()
  const lines = ids.map((id) => {
    const line = ordealLines(id).find((entry) => !used.has(entry)) ?? ordealLines(id)[0]!
    used.add(line)
    return line
  })
  return party.map((member, index) => lines[index] ? { ...member, hero: { ...member.hero, blood: { main: { id: lines[index]!, level: grade } } } } : member)
}

export function preparedLoadout(dungeonId: string, level: number, floors?: DungeonFloor[]): Loadout {
  const base = skillLoadout(level, 'recommended')
  let lastPlan: ReturnType<typeof preparedPlan> | null = null
  const loadout: Loadout = {
    supplies: {},
    prepare(party) {
      const skilled = base.prepare!(party)
      const plan = preparedPlan(dungeonId, skilled.map(({ hero }) => hero), floors)
      lastPlan = plan
      loadout.supplies = plan.supplies
      loadout.blast = plan.blast
      const picks = skillPicks(level)
      return answerOrdeals(skilled, dungeonId, floors).map((member) => {
        const answer = plan.skills.get(member.hero.classId)
        const learned = answer ? [...answer, ...member.hero.learned.filter((id) => !answer.includes(id))].slice(0, picks) : member.hero.learned
        const hero = { ...member.hero, learned }
        return wear({ ...member, hero }, plan.trinkets.filter(({ heroId }) => heroId === hero.id).map(({ id }) => id))
      })
    },
  }
  void lastPlan
  return loadout
}
