// Run: node run-tool.mjs tools/attack-up.ts [samples=16] [battles=4] [only]
// With env CHECK=1, keeps the scales in the data and only measures.
// Boss phases' attackUp multiplies attack; eight bosses had 0.15–0.25 written
// as the increase, so their last phases hit about a quarter as hard
// (2026-12-03). With the fix, finds the scale where prepared and unprepared
// starter parties win about as often as they did before.
import { dungeons, monsterById } from '../src/core/data'
import { preparedLoadout, skillLoadout, starterParties, starterWinRates } from './curve'

const samples = Number(process.argv[2] ?? 16)
const battles = Number(process.argv[3] ?? 4)
const only = process.argv[4]
const parties = starterParties(samples)
const FIXED: Record<string, string> = {
  goblin_warren: 'goblin_king', pirate_cove: 'pirate_captain', frost_pass: 'frost_giant', ember_forge: 'forge_tyrant',
  ash_wastes: 'phoenix', sky_ruins: 'storm_roc', demon_throne: 'demon_king', void_rift: 'void_herald',
}
const pct = (value: number) => Math.round(value * 100)
const rows: Record<string, string>[] = []
for (const [dungeonId, bossId] of Object.entries(FIXED)) {
  if (only && only !== dungeonId) continue
  const dungeon = dungeons.find(({ id }) => id === dungeonId)!
  const level = dungeon.recommendedLevel
  const phases = monsterById(bossId).phases!
  const fixed = phases.map(({ attackUp }) => attackUp)
  const setBug = (bug: boolean) => phases.forEach((phase, index) => { if (fixed[index]) phase.attackUp = bug ? fixed[index]! - 1 : fixed[index] })
  // Prepared parties set the scale; unprepared ones are shown.
  const score = () => {
    const prep = starterWinRates(parties, dungeonId, level, preparedLoadout(dungeonId, level), battles)
    const bare = starterWinRates(parties, dungeonId, level, skillLoadout(level, 'recommended'), battles)
    return { prep, bare, sum: prep.mean }
  }
  const base = dungeon.monsterScale
  setBug(true)
  const before = score()
  setBug(false)
  const raw = score()
  let low = base * 0.6, high = base
  for (let i = 0; i < (process.env.CHECK ? 0 : 7); i += 1) {
    const mid = (low + high) / 2
    dungeon.monsterScale = mid
    if (score().sum >= before.sum) low = mid
    else high = mid
  }
  dungeon.monsterScale = process.env.CHECK ? base : Math.floor(low * 20) / 20
  const after = score()
  rows.push({ dungeon: dungeonId, level: String(level), was: String(base), scale: String(dungeon.monsterScale),
    'bug prep/bare': `${pct(before.prep.mean)}/${pct(before.bare.mean)}`, 'fixed same scale': `${pct(raw.prep.mean)}/${pct(raw.bare.mean)}`,
    'fixed new scale': `${pct(after.prep.mean)}/${pct(after.bare.mean)}`, 'prep median/lq': `${pct(after.prep.median)}/${pct(after.prep.lowerQuartile)}` })
  console.log(JSON.stringify(rows.at(-1)))
}
console.table(rows)
