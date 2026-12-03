// Run: node run-tool.mjs tools/new-classes.ts [samples=12] [battles=3] [only]
// The paladin and the alchemist (Docs/combat-depth.md 7) against the classes
// they stand beside: each starter party swaps its tank, healer or support for
// a typical hire of the class, and the scouting-report preparation follows.
import { dungeons } from '../src/core/data'
import { generateHero } from '../src/core/hero'
import { createRng } from '../src/core/rng'
import type { ClassId, PartyMember, Role } from '../src/core/types'
import { classById } from '../src/core/data'
import { preparedLoadout, starterParties, starterWinRates } from './curve'

const samples = Number(process.argv[2] ?? 12)
const battles = Number(process.argv[3] ?? 3)
const only = process.argv[4]
const ALL = ['warrior', 'rogue', 'archer', 'mage', 'cleric', 'bard', 'dancer', 'paladin', 'alchemist'] as ClassId[]
const DUNGEONS = ['goblin_warren', 'bandit_fort', 'haunted_citadel', 'pirate_cove', 'frost_pass', 'ember_forge', 'sky_ruins', 'demon_throne', 'void_rift', 'sunken_capital', 'world_root']
const parties = starterParties(samples)

// The first visitor of the class from a fixed seed, so each variant compares like with like.
const hire = (classId: ClassId, sample: number, slot: number) => {
  for (let seed = sample * 1000 + slot * 97; ; seed += 1) {
    const hero = generateHero(createRng(seed), `n${sample}-${slot}`, 0, 0.5, classId, 0, false, false, 1, ALL)
    if (hero.classId === classId) return hero
  }
}
const swap = (role: Role, classId: ClassId) => parties.map((party, sample) => {
  const slot = party.findIndex(({ hero }) => classById(hero.classId).role === role)
  return slot < 0 ? party : party.map((member, index): PartyMember => index === slot ? { row: member.row, hero: { ...hire(classId, sample, slot), id: member.hero.id } } : member)
})
const VARIANTS: [string, PartyMember[][]][] = [
  ['tank: warrior', swap('tank', 'warrior')],
  ['tank: paladin', swap('tank', 'paladin')],
  ['healer: cleric', swap('healer', 'cleric')],
  ['healer: paladin', swap('healer', 'paladin')],
  ['healer: warrior', swap('healer', 'warrior')],
  ['support: bard', swap('support', 'bard')],
  ['support: alchemist', swap('support', 'alchemist')],
]
const rows: Record<string, string>[] = []
for (const dungeonId of DUNGEONS) {
  if (only && !only.split(',').includes(dungeonId)) continue
  const level = dungeons.find(({ id }) => id === dungeonId)!.recommendedLevel
  const row: Record<string, string> = { dungeon: dungeonId, level: String(level) }
  for (const [name, lineups] of VARIANTS) {
    row[name] = String(Math.round(starterWinRates(lineups, dungeonId, level, preparedLoadout(dungeonId, level), battles).mean * 100))
  }
  rows.push(row)
  console.log(JSON.stringify(row))
}
console.table(rows)
