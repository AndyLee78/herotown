// Run: node run-tool.mjs tools/hard-dungeons.ts [samples=12] [battles=3] [only] [nofit]
// Late dungeons (Docs/combat-depth.md 4): for each tier 12-14 dungeon, finds
// the largest monster scale at which prepared starter parties still win about
// 90% at the recommended level, then shows how unprepared parties do there.
import { dungeons } from '../src/core/data'
import { preparedLoadout, skillLoadout, starterParties, starterWinRates } from './curve'

const samples = Number(process.argv[2] ?? 12)
const battles = Number(process.argv[3] ?? 3)
const only = process.argv[4] || undefined
const fit = process.argv[5] !== 'nofit'
const parties = starterParties(samples)
const pct = (r: number) => Math.round(r * 100)

const rate = (id: string, level: number, prepared: boolean) =>
  starterWinRates(parties, id, level, prepared ? preparedLoadout(id, level) : skillLoadout(level, 'recommended'), battles)
const show = (r: { median: number; lowerQuartile: number }) => `${pct(r.median)}/${pct(r.lowerQuartile)}`

const late = dungeons.filter((entry) => entry.tier >= 12 && !entry.special)
const rows: Record<string, string>[] = []
for (const dungeon of late) {
  if (only && only !== dungeon.id) continue
  const level = dungeon.recommendedLevel
  if (fit) {
    let low = 2, high = 16
    for (let i = 0; i < 7; i += 1) {
      const mid = (low + high) / 2
      dungeon.monsterScale = mid
      if (rate(dungeon.id, level, true).median >= 0.9) low = mid
      else high = mid
    }
    dungeon.monsterScale = Math.floor(low * 20) / 20
  }
  rows.push({
    dungeon: dungeon.id,
    level: String(level),
    scale: String(dungeon.monsterScale),
    prep: show(rate(dungeon.id, level, true)),
    bare: show(rate(dungeon.id, level, false)),
    'bare +2': show(rate(dungeon.id, level + 2, false)),
    'bare +4': show(rate(dungeon.id, level + 4, false)),
  })
  console.log(JSON.stringify(rows[rows.length - 1]))
}
console.table(rows)
