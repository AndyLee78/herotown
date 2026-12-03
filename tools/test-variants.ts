// Run: node run-tool.mjs tools/test-variants.ts dungeon scale boss '[{patch},...]' [samples=12]
// Prepared vs unprepared win rates for a boss with each patch applied in turn.
import { combatRules, dungeons, monsterById } from '../src/core/data'
import { preparedLoadout, preparedPlan, skillLoadout, starterParties, starterWinRates, wear, type Loadout } from './curve'

const [dungeonId, scaleArg, bossId, patchesArg, samplesArg] = process.argv.slice(2)
const parties = starterParties(Number(samplesArg ?? 12))
if (process.env.MIGHT) (combatRules as { tests: { mightAttack: number } }).tests.mightAttack = Number(process.env.MIGHT)
const dungeon = dungeons.find((entry) => entry.id === dungeonId)!
dungeon.monsterScale = Number(scaleArg)
const boss = monsterById(bossId!)
const original = structuredClone(boss)
const pct = (r: { median: number; lowerQuartile: number }) => `${Math.round(r.median * 100)}/${Math.round(r.lowerQuartile * 100)}`
const rows = (JSON.parse(patchesArg!) as Record<string, unknown>[]).map((patch) => {
  for (const key of Object.keys(boss)) delete (boss as Record<string, unknown>)[key]
  Object.assign(boss, structuredClone(original), patch)
  for (const [key, value] of Object.entries(patch)) if (value === null) delete (boss as Record<string, unknown>)[key]
  const level = dungeon.recommendedLevel
  return {
    patch: JSON.stringify(patch).slice(0, 60),
    prep: pct(starterWinRates(parties, dungeon.id, level, preparedLoadout(dungeon.id, level), 3)),
    kit: pct(starterWinRates(parties, dungeon.id, level, kitOnly(dungeon.id, level), 3)),
    bare: pct(starterWinRates(parties, dungeon.id, level, skillLoadout(level, 'recommended'), 3)),
  }
})
console.table(rows)

// The prepared potions and trinkets, but the recommended skills kept.
function kitOnly(dungeonId: string, level: number): Loadout {
  const base = skillLoadout(level, 'recommended')
  const loadout: Loadout = {
    supplies: {},
    prepare(party) {
      const skilled = base.prepare!(party)
      const plan = preparedPlan(dungeonId, skilled.map(({ hero }) => hero))
      loadout.supplies = plan.supplies
      loadout.blast = plan.blast
      return skilled.map((member) => wear(member, plan.trinkets.filter(({ heroId }) => heroId === member.hero.id).map(({ id }) => id)))
    },
  }
  return loadout
}
