// Run: npx tsx tools/growth-month.ts [days=30] [seeds=8]
// The growth systems over a month (Docs/growth.md, Docs/squad.md).
// SIM_NO_REWARDS=1 or SIM_NO_SQUAD=1 leave reward choices or the weekly operations alone.
import { townLevelOf } from '../src/core/game'
import { isChild } from '../src/core/hero'
import { levelLimit } from '../src/core/growth'
import { simulateVillage } from './village-balance'

const days = Number(process.argv[2] ?? 30)
const seeds = Number(process.argv[3] ?? 8)
const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted.length ? Number(((sorted[Math.floor((sorted.length - 1) / 2)]! + sorted[Math.floor(sorted.length / 2)]!) / 2).toFixed(1)) : NaN
}
const rows = Array.from({ length: seeds }, (_, index) => {
  const seed = index + 1
  const { state, growth } = simulateVillage(seed, days, undefined, true, true)
  const adults = state.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead')
  const levels = adults.map((hero) => hero.level)
  const capped = adults.filter((hero) => hero.level >= levelLimit(hero.potential)).length
  const row = {
    seed, town: townLevelOf(state).level, adults: adults.length,
    topLv: Math.max(...levels), medLv: median(levels), capped,
    awakenMed: median(adults.map((hero) => hero.awakened ?? 0)),
    hires: growth.hires.length, hireGold: growth.hires.reduce((sum, hire) => sum + hire.cost, 0),
    vets: growth.hires.filter((hire) => hire.level >= 5).length, prospects: growth.hires.filter((hire) => hire.prospect).length,
    bestPot: Math.max(0, ...growth.hires.map((hire) => hire.potential)),
    refresh: growth.refreshes, refreshGold: growth.refreshGold,
    promos: growth.promotions.length, firstPromo: growth.promotions[0] == null ? '—' : growth.promotions[0].toFixed(1),
    rewards: growth.rewards, captain: growth.captainAt?.toFixed(1) ?? '—', coach: growth.postsAt?.toFixed(1) ?? '—',
    joint: `${growth.joint.won}/${growth.joint.tried}`, chal: `${growth.challenges.done}/${growth.challenges.tried}`,
    gold: state.gold, valor: state.vault.valor,
  }
  return { row, growth }
})
console.table(rows.map(({ row }) => row))
const hires = rows.flatMap(({ growth }) => growth.hires)
console.log('hires by day bucket (level / cost):')
for (const [from, to] of [[0, 1], [1, 3], [3, 7], [7, 14], [14, 31]] as const) {
  const bucket = hires.filter((hire) => hire.day >= from && hire.day < to)
  console.log(`  day ${from}-${to}: n=${bucket.length} lv=${median(bucket.map((h) => h.level))} cost=${median(bucket.map((h) => h.cost))} pot=${median(bucket.map((h) => h.potential))}`)
}
console.log('reward picks:', JSON.stringify(rows.reduce((all, { growth }) => { for (const [k, v] of Object.entries(growth.rewardKinds)) all[k] = (all[k] ?? 0) + v; return all }, {} as Record<string, number>)))
