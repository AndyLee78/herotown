// Run: npx tsx tools/town-pace.ts [days=30] [seeds=6]
// When each town level comes and what holds back the next promotion.
import { simulateVillage } from './village-balance'
const days = Number(process.argv[2] ?? 30)
const seeds = Number(process.argv[3] ?? 6)
const hour = 3_600_000
for (let seed = 1; seed <= seeds; seed += 1) {
  const { times, promotionWait, state, specialRuns, income, manualRuns } = simulateVillage(seed, days, undefined, true, true)
  const levels = Array.from({ length: 9 }, (_, index) => index + 2).map((level) => times[`town ${level}`] == null ? '—' : (times[`town ${level}`]! / 24).toFixed(1))
  const waits = Object.entries(promotionWait).map(([level, wait]) => `${level}: ${Object.entries(wait ?? {}).filter(([, ms]) => ms > 0).map(([kind, ms]) => `${kind} ${(ms / hour / 24).toFixed(1)}d`).join(', ')}`)
  console.log(`runs ${JSON.stringify(specialRuns)} manual ${manualRuns} income ${JSON.stringify(income)} party ${JSON.stringify(state.presets[0]?.slots.map(({ id }) => { const h = state.roster.find((x) => x.id === id); return h ? `${h.classId}${h.level}` : id }))}`)
  console.log(`vault ${JSON.stringify(state.vault)} materials ${JSON.stringify(state.materials)} gold ${state.gold}`)
  console.log(`seed ${seed} days to town 2..10: ${levels.join(' ')} | waits ${waits.join(' / ')} | abyss ${state.abyss.best} raidKills ${state.raidKills} invasionWins ${state.invasion?.wins ?? 0} fame ${state.fame}`)
}
