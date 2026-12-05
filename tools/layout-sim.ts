// Layout measurements (Docs/layout.md L8): the same seeds with and without a
// player who lays the town out (SIM_LAYOUT in village-balance.ts).
//   npx vite-node tools/layout-sim.ts [days] [seeds]
import { townLevelOf } from '../src/core/game'
import { housing } from '../src/core/houses'
import { simulateVillage } from './village-balance'

const days = Number(process.argv[2] ?? 30)
const seeds = Number(process.argv[3] ?? 6)
const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
}

function run(layout: boolean) {
  if (layout) process.env.SIM_LAYOUT = '1'
  else delete process.env.SIM_LAYOUT
  return Array.from({ length: seeds }, (_, index) => simulateVillage(index + 1, days, undefined, true, true))
}

const plain = run(false)
const laid = run(true)

console.log(`\n${days} days, ${seeds} seeds`)
console.table(laid.map(({ layout, state }, index) => ({
  seed: index + 1,
  'arrange h': layout.arrangeAt == null ? '-' : Math.round(layout.arrangeAt * 10) / 10,
  pairs: layout.pairs.join(' '),
  lodges: layout.lodges,
  decor: layout.decor,
  land: `${layout.land} (days ${layout.landAt.join(',')})`,
  'rest %': Math.round(layout.rest * 100),
  'festival %': Math.round(layout.festival * 100),
  'spent lodges': layout.spent.lodges,
  'spent decor': layout.spent.decor,
  'spent land': layout.spent.land,
  'gold left': state.gold,
})))

const summary = (label: string, runs: ReturnType<typeof run>) => ({
  run: label,
  'town Lv': median(runs.map(({ state }) => townLevelOf(state).level)),
  fame: median(runs.map(({ state }) => state.fame)),
  beds: median(runs.map(({ state }) => housing(state).common.total)),
  roster: median(runs.map(({ state }) => state.roster.filter((hero) => hero.condition !== 'dead').length)),
  'gold left': median(runs.map(({ state }) => state.gold)),
  cleared: median(runs.map(({ state }) => state.cleared.length)),
})
console.table([summary('plain', plain), summary('laid out', laid)])
