// Run: node run-tool.mjs tools/boss-tests.ts [samples=16] [battles=3] [only]
// Boss tests (Docs/combat-depth.md 1): puts each test on its boss, finds the
// monster scale where prepared starter parties win about 90% at the
// recommended level, then shows how unprepared parties do.
import { dungeons, monsterById } from '../src/core/data'
import type { MonsterDef } from '../src/core/types'
import { preparedLoadout, skillLoadout, starterParties, starterWinRates } from './curve'

const samples = Number(process.argv[2] ?? 16)
const battles = Number(process.argv[3] ?? 3)
const only = process.argv[4]
const parties = starterParties(samples)
const pct = (r: number) => Math.round(r * 100)

// Each test from weak to strong; the tool keeps the monster scale and picks
// the strongest step prepared parties still clear.
export const BOSS_TESTS: Record<string, { boss: string; steps: Partial<MonsterDef>[] }> = {
  bandit_fort: { boss: 'bandit_chief', steps: [1.3, 1.6, 1.9].map((markPower) => ({ markEvery: 3, markPower })) },
  haunted_citadel: { boss: 'citadel_lord', steps: [4, 3, 2].map((curseEvery) => ({ curseEvery })) },
  pirate_cove: { boss: 'pirate_captain', steps: [[10, 2.5], [8, 2.8], [8, 3.2]].map(([at, power]) => ({ traits: ['thorns'], enrage: { at: at!, power: power! } })) },
  frost_pass: { boss: 'frost_giant', steps: [0.35, 0.45, 0.55].map((shell) => ({ shell })) },
  ember_forge: { boss: 'forge_tyrant', steps: [[10, 2.3], [9, 2.6], [8, 3]].map(([at, power]) => ({ enrage: { at: at!, power: power! } })) },
  ash_wastes: { boss: 'phoenix', steps: [0.03, 0.035, 0.04].map((regen) => ({ regen })) },
  sky_ruins: { boss: 'storm_roc', steps: [3, 2].map((charmEvery) => ({ charmEvery })) },
  thunder_peak: { boss: 'thunder_titan', steps: [1.3, 1.6, 1.9].map((markPower) => ({ markEvery: 3, markPower })) },
  demon_throne: { boss: 'demon_king', steps: [[3, 12, 2.5], [2, 10, 2.8]].map(([curseEvery, at, power]) => ({ curseEvery, enrage: { at: at!, power: power! } })) },
  void_rift: { boss: 'void_herald', steps: [0.45, 0.55, 0.65].map((shell) => ({ shell })) },
}

const rate = (id: string, level: number, prepared: boolean) =>
  starterWinRates(parties, id, level, prepared ? preparedLoadout(id, level) : skillLoadout(level, 'recommended'), battles)
const show = (r: { median: number; lowerQuartile: number }) => `${pct(r.median)}/${pct(r.lowerQuartile)}`

// For each step: the largest monster scale (not below the original) at which
// unprepared parties still win about 80% four levels above the mark, then how
// prepared and unprepared parties do at the recommended level on that scale.
const fitScale = (dungeonId: string, level: number, base: number) => {
  const dungeon = dungeons.find((entry) => entry.id === dungeonId)!
  let low = base, high = base * 2.5
  dungeon.monsterScale = base
  if (rate(dungeonId, level + 4, false).median < 0.8) return base
  for (let i = 0; i < 6; i += 1) {
    const mid = (low + high) / 2
    dungeon.monsterScale = mid
    if (rate(dungeonId, level + 4, false).median >= 0.8) low = mid
    else high = mid
  }
  return Math.round(low * 20) / 20
}

for (const [dungeonId, { boss, steps }] of Object.entries(BOSS_TESTS)) {
  if (only && only !== dungeonId) continue
  const dungeon = dungeons.find((entry) => entry.id === dungeonId)!
  const monster = monsterById(boss) as MonsterDef
  const original = structuredClone(monster)
  const base = dungeon.monsterScale
  const level = dungeon.recommendedLevel
  const rows: Record<string, string>[] = []
  ;[{} as Partial<MonsterDef>, ...steps].forEach((test, index) => {
    Object.assign(monster, structuredClone(original), test, test.traits ? { traits: [...new Set([...(original.traits ?? []), ...test.traits])] } : {})
    const scale = base
    dungeon.monsterScale = scale
    rows.push({ step: index ? String(index) : 'none', scale: String(scale), prep: show(rate(dungeonId, level, true)), bare: show(rate(dungeonId, level, false)), 'bare +2': show(rate(dungeonId, level + 2, false)), 'bare +4': show(rate(dungeonId, level + 4, false)) })
  })
  Object.assign(monster, structuredClone(original))
  dungeon.monsterScale = base
  console.log(`${dungeonId} (Lv ${level}, scale ${base})`)
  console.table(rows)
}
