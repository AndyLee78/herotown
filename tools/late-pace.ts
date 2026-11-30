// Run: SIM_SPEND_EARLY=1 npx tsx tools/late-pace.ts [days=30] [seeds=4]
// Late-game pace: days to town 8-10, and what the month earns (Docs/balance.md).
import { simulateVillage } from './village-balance'
const days = Number(process.argv[2] ?? 30)
const seeds = Number(process.argv[3] ?? 4)
for (let seed = 1; seed <= seeds; seed += 1) {
  const run = simulateVillage(seed, days, undefined, true, true)
  const at = (level: number) => run.times[`town ${level}`] == null ? '—' : (run.times[`town ${level}`]! / 24).toFixed(1)
  const income = run.income as Record<string, number>
  console.log(`seed ${seed} town8 ${at(8)} town9 ${at(9)} town10 ${at(10)} autoRuns ${run.autoRuns} abyss ${run.state.abyss.best} raidKills ${run.state.raidKills} valor ${income.valor ?? 0} flame ${income.flame ?? 0} abyssShards ${income.abyss ?? 0} fame ${run.fame} gold ${run.gold} heroes ${run.state.roster.length} prosperity ${run.state.prosperity ?? 0} monuments ${JSON.stringify(run.state.monuments)}`)
}
