// Run: node run-tool.mjs tools/depth-probe.ts [samples=16] [battles=3]
// How much preparation (potions, trinkets, blast tactic) changes the win rate
// in each normal dungeon, at the recommended level and one below (2026-12-03).
import { dungeons, monsterById } from '../src/core/data'
import { skillLoadout, starterParties, starterWinRates } from './curve'
import { classById } from '../src/core/data'
import { createHero } from '../src/core/hero'
import type { PartyMember, Supplies, TrinketId } from '../src/core/types'

const samples = Number(process.argv[2] ?? 16)
const battles = Number(process.argv[3] ?? 3)
const parties = starterParties(samples)
const pct = (r: number) => `${Math.round(r * 100)}`

function threats(id: string) {
  const d = dungeons.find((x) => x.id === id)!
  const mons = d.floors.flatMap((f) => f.monsters).map(monsterById) as any[]
  return {
    poison: mons.some((m) => (m.dot ?? 0) > 0), paralyze: mons.some((m) => (m.paralyze ?? 0) > 0) || mons.some((m) => (m.slow ?? 0) > 0),
    silence: mons.some((m) => (m.silence ?? 0) > 0), ambush: mons.some((m) => m.ambush), blast: mons.some((m) => (m.blastEvery ?? 0) > 0 || (m.phases ?? []).some((p: any) => p.blastEvery)),
    traps: (d.floors as any[]).some((f) => (f.trapChance ?? 0) > 0),
  }
}

function wear(member: PartyMember, ids: TrinketId[]): PartyMember {
  const gear = ids.map((id) => ({ id: `${member.hero.id}-${id}`, recipeId: `trinket.${id}`, slot: 'trinket' as const, grade: 'common' as const, enhance: 0 }))
  return { ...member, hero: createHero({ ...member.hero, gear: [...member.hero.gear, ...gear] }) }
}

function prepared(id: string, level: number) {
  const t = threats(id)
  const base = skillLoadout(level, 'recommended')
  const supplies: Supplies = { heal: 2 }
  if (t.poison) supplies.antidote = 3
  if (t.paralyze) supplies.tonic = 2
  if (t.silence) supplies.clarity = 2
  return { ...base, supplies, blast: t.blast ? 'interrupt' as const : undefined, prepare(party: PartyMember[]) {
    const skilled = base.prepare!(party)
    const tank = skilled.findIndex(({ hero }) => classById(hero.classId).role === 'tank')
    const healer = skilled.findIndex(({ hero }) => classById(hero.classId).role === 'healer')
    return skilled.map((m, i) => {
      const ids: TrinketId[] = []
      if (i === Math.max(0, tank)) { if (t.ambush) ids.push('alert'); if (t.poison) ids.push('poisonWard'); else if (t.paralyze) ids.push('steady') }
      if (i === healer && t.silence) ids.push('calm')
      if (i === Math.max(0, tank) && t.traps && !skilled.some(({ hero }) => hero.classId === 'rogue') && ids.length < 2) ids.push('trapSense')
      return ids.length ? wear(m, ids.slice(0, 2)) : m
    })
  } }
}

const rows = []
for (const d of dungeons.filter((x) => x.tier <= 11 && !x.id.startsWith('trial') && !['abyss', 'raid', 'invasion'].includes(x.id) && !x.id.startsWith('event'))) {
  const rec = d.recommendedLevel
  const t = threats(d.id)
  const row: Record<string, string> = { dungeon: d.id, rec: String(rec), threats: Object.entries(t).filter(([, v]) => v).map(([k]) => k).join(',') }
  for (const off of [-2, -1, 0]) {
    const bare = starterWinRates(parties, d.id, rec + off, skillLoadout(rec + off, 'recommended'), battles)
    const prep = starterWinRates(parties, d.id, rec + off, prepared(d.id, rec + off), battles)
    row[`${off} bare`] = `${pct(bare.median)}/${pct(bare.lowerQuartile ?? 0)}`
    row[`${off} prep`] = `${pct(prep.median)}/${pct(prep.lowerQuartile ?? 0)}`
  }
  rows.push(row)
}
console.table(rows)
