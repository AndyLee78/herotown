// Run: npx tsx tools/wood-check.ts [days=10] [seeds=4]
// How long building waits on each material (Docs/balance.md).
import { simulateVillage } from './village-balance'
const days = Number(process.argv[2] ?? 10)
const seeds = Number(process.argv[3] ?? 4)
const hour = 3_600_000
for (let seed = 1; seed <= seeds; seed += 1) {
  const run = simulateVillage(seed, days)
  const wait = Object.fromEntries(Object.entries(run.materialWait).map(([key, ms]) => [key, Number(((ms ?? 0) / hour).toFixed(1))]))
  const town = Object.keys(run.times).filter((key) => key.startsWith('town ')).length + 1
  console.log(`seed ${seed} town ${town} shortage hours ${JSON.stringify(wait)} wood ${run.state.materials.wood} materials-blocked % ${(100 * (run.totals.materials ?? 0) / run.onlineMs).toFixed(1)}`)
}
