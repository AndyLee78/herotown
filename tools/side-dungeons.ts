// Run: node run-tool.mjs tools/side-dungeons.ts [samples=16] [battles=3]
// Finds the monster scale for each side dungeon (Docs/dungeons.md, 2026-12-03)
// so starter parties at the recommended level win about as often as in the
// main dungeon of the same tier. Same method as tools/late-dungeons.ts.
import { dungeons } from '../src/core/data'
import { skillLoadout, starterParties, starterWinRates } from './curve'

const samples = Number(process.argv[2] ?? 16)
const battles = Number(process.argv[3] ?? 3)
const parties = starterParties(samples)
const percent = (rate: number) => `${Math.round(rate * 100)}%`
const median = (id: string, level: number) => starterWinRates(parties, id, level, skillLoadout(level, 'recommended'), battles).median

const rows = []
for (const side of dungeons.filter((entry) => entry.side)) {
  const main = dungeons.find((entry) => entry.tier === side.tier && !entry.side)!
  const level = side.recommendedLevel
  const target = 0.9
  let low = 0.5
  let high = 30
  for (let step = 0; step < 12; step += 1) {
    const mid = (low + high) / 2
    side.monsterScale = mid
    if (median(side.id, level) >= target) low = mid
    else high = mid
  }
  side.monsterScale = Math.round(low * 20) / 20
  rows.push({
    dungeon: side.id, level, scale: side.monsterScale, main: main.id, 'main rec': percent(median(main.id, level)), 'main scale': main.monsterScale,
    '-3': percent(median(side.id, level - 3)), '-2': percent(median(side.id, level - 2)), rec: percent(median(side.id, level)), '+2': percent(median(side.id, level + 2)),
  })
}
console.table(rows)
