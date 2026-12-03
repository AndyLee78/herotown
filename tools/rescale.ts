// Run: node run-tool.mjs tools/rescale.ts baseline.json [only]
// Refit monster scales after every ready unit got its turn each tick
// (2026-12-03): find the largest scale at which the fixed lineup and starter
// parties still win as often at the recommended level as they did before.
import { readFileSync } from 'node:fs'
import { dungeons } from '../src/core/data'
import { skillLoadout, starterParties, starterWinRates, winRate } from './curve'

const baseline = JSON.parse(readFileSync(process.argv[2]!, 'utf8')) as Record<string, { rec: number; fixed: number; m3: number }>
const only = process.argv[3]
const parties = starterParties(12)
const rows: Record<string, unknown>[] = []
const result: Record<string, number> = {}
for (const dungeon of dungeons) {
  if (only && dungeon.id !== only) continue
  const before = baseline[dungeon.id]
  if (!before) continue
  const base = dungeon.monsterScale ?? 1
  const level = dungeon.recommendedLevel
  // About two in three at the recommended level; three levels under should mostly fail.
  const targetFixed = 0.67
  const targetRec = 0.67
  const median = (at: number) => starterWinRates(parties, dungeon.id, at, skillLoadout(at, 'recommended'), 3).median
  const ok = () => winRate(dungeon.id, level, 12) >= targetFixed && median(level) >= targetRec
  let low = 0.2, high = base * 1.2
  for (let i = 0; i < 10; i += 1) {
    const mid = (low + high) / 2
    dungeon.monsterScale = mid
    if (ok()) low = mid
    else high = mid
  }
  const scale = Math.floor(low * 20) / 20
  dungeon.monsterScale = scale
  result[dungeon.id] = scale
  rows.push({ dungeon: dungeon.id, level, before: base, after: scale, fixed: winRate(dungeon.id, level, 12).toFixed(2), was: before.fixed.toFixed(2), rec: median(level).toFixed(2), wasRec: before.rec.toFixed(2), m3: median(level - 3).toFixed(2), wasM3: before.m3.toFixed(2), p4: median(level + 4).toFixed(2) })
}
console.table(rows)
console.log(JSON.stringify(result))
