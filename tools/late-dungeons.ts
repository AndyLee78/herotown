// Run: npx tsx tools/late-dungeons.ts [samples=24] [battles=4]
// Win rates of the normal dungeons from the dragon nest up, at their
// recommended level and around it (2026-12-01, Docs/dungeons.md). Same method
// as the earlier tiers: starter parties raised to the level, recommended skills,
// no gear or supplies.
import { dungeons } from '../src/core/data'
import { skillLoadout, starterParties, starterWinRates } from './curve'

const samples = Number(process.argv[2] ?? 24)
const battles = Number(process.argv[3] ?? 4)
const parties = starterParties(samples)
const percent = (rate: number) => `${Math.round(rate * 100)}%`
const late = dungeons.filter((entry) => !entry.special && entry.tier >= 6)
console.table(late.map(({ id, recommendedLevel: level, monsterScale }) => {
  const at = (offset: number) => {
    const result = starterWinRates(parties, id, level + offset, skillLoadout(level + offset, 'recommended'), battles)
    return `${percent(result.median)}/${percent(result.lowerQuartile)}`
  }
  return { dungeon: id, level, scale: monsterScale, '-2': at(-2), rec: at(0), '+2': at(2), '+4': at(4) }
}))
