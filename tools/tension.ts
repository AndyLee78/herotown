// Run: npx tsx tools/tension.ts [samples=12] [battles=4] [levelOffset=0] [prepared=1] [gear=1] [maxTier=10]
// How close level-matched fights come to going wrong, tier by tier
// (Docs/balance.md "긴장감"): wins, health left at the end, how often a
// hero falls on the way, and how low the party's health dips.
import { dungeons } from '../src/core/data'
import type { PartyMember } from '../src/core/types'
import { DEFAULT_TACTICS, runDungeon } from '../src/core/dungeon'
import { forgedGear, partyAtLevel, preparedLoadout, skillLoadout, starterParties } from './curve'

const samples = Number(process.argv[2] ?? 12)
const battles = Number(process.argv[3] ?? 4)
const offset = Number(process.argv[4] ?? 0)
const prepared = (process.argv[5] ?? '1') === '1'
const withGear = (process.argv[6] ?? '1') === '1'
const maxTier = Number(process.argv[7] ?? 10)
const geared = (members: PartyMember[], level: number) => withGear ? forgedGear(members, level) : members
const parties = starterParties(samples)
const list = dungeons.filter((d) => !('special' in d) && d.tier >= 3 && d.tier <= maxTier)
console.log(`level offset ${offset}, ${prepared ? 'prepared (potions, trinkets, answer skills)' : 'skills only'}${withGear ? ', forged gear' : ''}`)
console.log('tier dungeon            Lv   win   endHp  fall  dip<30%')
for (const d of list) {
  const level = d.recommendedLevel + offset
  let wins = 0, runs = 0, hp = 0, falls = 0, dips = 0
  for (const party of parties) {
    const loadout = prepared ? preparedLoadout(d.id, level) : skillLoadout(level, 'recommended')
    const lineup = geared(partyAtLevel(loadout.prepare ? loadout.prepare(party) : party, level), level)
    for (let b = 1; b <= battles; b += 1) {
      const result = runDungeon(lineup, d.id, loadout.blast ? { ...DEFAULT_TACTICS, blast: loadout.blast } : DEFAULT_TACTICS, b, loadout.supplies)
      if (!result.ok) continue
      const report = result.report
      runs += 1
      if (report.victory) wins += 1
      const units = report.units ?? []
      hp += units.length ? units.reduce((t, u) => t + Math.max(0, u.hp) / Math.max(1, u.maxHp), 0) / units.length : 0
      const heroIds = new Set(lineup.map(({ hero }) => hero.id))
      if (report.log.some((entry) => entry.key === 'log.down' && heroIds.has(String(entry.params?.actorId)))) falls += 1
      // The lowest any one hero got, as a share of max health.
      const low = units.some((u) => u.hp / Math.max(1, u.maxHp) < 0.3)
      if (low) dips += 1
    }
  }
  const pct = (n: number) => `${Math.round((n / runs) * 100)}%`.padStart(5)
  console.log(`${String(d.tier).padStart(4)} ${d.id.padEnd(18)} ${String(level).padStart(3)} ${pct(wins)} ${pct(hp)} ${pct(falls)} ${pct(dips)}`)
}
