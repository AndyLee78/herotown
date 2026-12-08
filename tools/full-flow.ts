// Run: SIM_SPEND_EARLY=1 SIM_PARTIES=3 npx tsx tools/full-flow.ts [days=30] [seeds=8]
// The whole game in one month (Docs/balance.md, 2026-12-03): town 2..10,
// first wins by tier, chapters, what holds the player, the two late classes,
// and what is left at the end. Uses the late-game player of village-balance.
import { simulateVillage } from './village-balance'
const days = Number(process.argv[2] ?? 30)
const seeds = Number(process.argv[3] ?? 8)
const hour = 3_600_000
const median = (values: number[]) => {
  if (!values.length) return '—'
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length / 2
  const value = sorted.length % 2 ? sorted[Math.floor(mid)]! : (sorted[mid - 1]! + sorted[mid]!) / 2
  return Number(value.toFixed(2))
}
const runs = Array.from({ length: seeds }, (_, index) => simulateVillage(index + 1, days, undefined, true, true))
const row = (goal: string) => {
  const samples = runs.flatMap(({ times }) => times[goal] == null ? [] : [times[goal]! / 24])
  return { goal, reached: `${samples.length}/${runs.length}`, 'median days': median(samples), min: samples.length ? Number(Math.min(...samples).toFixed(2)) : '—', max: samples.length ? Number(Math.max(...samples).toFixed(2)) : '—' }
}
console.log(`Seeds 1–${seeds}; ${days} days; parties ${process.env.SIM_PARTIES ?? 1}; spendEarly ${process.env.SIM_SPEND_EARLY ? 'yes' : 'no'}`)
console.table(Array.from({ length: 9 }, (_, index) => row(`town ${index + 2}`)))
console.table(Array.from({ length: 20 }, (_, index) => row(`tier ${index + 1}`)))
console.table(Array.from({ length: 18 }, (_, index) => row(`chapter ${index + 1}`)))
console.table(['marriage', 'birth', 'coming of age', 'retirement', 'hall legend'].map(row))
console.table(['house 1', '5 houses', 'estate 3', 'estate 5', 'line 2', 'blood class', 'blood class adult', '3 lines at 2', 'line 3', 'adult line 3', '5 lines at 3'].map(row))
console.table(runs.map(({ state }, index) => ({ seed: index + 1, houses: (state.houses ?? []).map((house) => `${house.bloodline}${house.estate}`).join(' '), lines: Object.entries(state.roster.filter((hero) => hero.condition !== 'dead').flatMap((hero) => [hero.blood?.main, hero.blood?.side]).reduce((acc, strand) => strand ? { ...acc, [strand.id]: Math.max(acc[strand.id] ?? 0, strand.level) } : acc, {} as Record<string, number>)).map(([id, level]) => `${id}${level}`).join(' '), roster: state.roster.length })))
console.table(['gold', 'materials', 'fame', 'idle', 'routine only', 'fatigue', 'injury', 'gold surplus', 'material surplus'].map((kind) => ({
  kind, 'online %': median(runs.map((run) => 100 * ((run.totals as Record<string, number>)[kind] ?? 0) / run.onlineMs)),
  'longest min': median(runs.map((run) => ((run.longest as Record<string, number>)[kind] ?? 0) / 60_000)),
})))
console.table(runs.map((run, index) => {
  const { state } = run
  const classes: Record<string, number> = {}
  for (const hero of state.roster) classes[hero.classId] = (classes[hero.classId] ?? 0) + 1
  const mats = state.materials as Record<string, number>
  return {
    seed: index + 1, chapter: state.chapter, cleared: state.cleared.length, fame: state.fame, gold: state.gold,
    heroes: state.roster.length, paladin: classes.paladin ?? 0, alchemist: classes.alchemist ?? 0,
    wood: mats.wood, stone: mats.stone, iron: mats.iron, bone: mats.bone, herb: mats.herb, crystal: mats.crystal,
    abyss: state.abyss.best, raidKills: state.raidKills, prosperity: state.prosperity ?? 0, orders: run.orderGold,
    monuments: Object.values(state.monuments ?? {}).join('/'),
    waitMat: Object.entries(run.materialWait).map(([key, ms]) => `${key} ${((ms ?? 0) / hour).toFixed(1)}h`).join(' '),
  }
}))
