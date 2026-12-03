// Run: node run-tool.mjs tools/special-tests.ts [samples=12] [only] [fit]
// Special fights with boss tests (Docs/combat-depth.md 5): geared starter
// parties at the recommended level, prepared from the scouting report or not.
// With "fit", finds the largest scale where prepared parties win about 90%.
import { specialDungeons } from '../src/core/data'
import { forgeGear, recipeById } from '../src/core/gear'
import { createHero } from '../src/core/hero'
import type { PartyMember } from '../src/core/types'
import { preparedLoadout, skillLoadout, starterParties, starterWinRates } from './curve'

const samples = Number(process.argv[2] ?? 12)
const only = process.argv[3] || undefined
const fit = process.argv[4] === 'fit'
type Grade = 'fine' | 'rare' | 'epic'
const gradeAt = (level: number): Grade => (level < 20 ? 'fine' : level < 28 ? 'rare' : 'epic')
// The same gear the special scales were fitted with (tools/special-scale.ts).
function geared(members: PartyMember[], level: number): PartyMember[] {
  const grade = gradeAt(level)
  const blade = { fine: 'fine.blade', rare: 'flame.blade', epic: 'epic.blade' } as const
  const mail = { fine: 'fine.mail', rare: 'fine.mail', epic: 'epic.mail' } as const
  return members.map(({ hero, row }) => ({ row, hero: { ...hero, gear: [forgeGear(recipeById(blade[grade])!, `${hero.id}-b`), forgeGear(recipeById(mail[grade])!, `${hero.id}-m`)] } }))
}
const pct = (r: { median: number; lowerQuartile: number }) => `${Math.round(r.median * 100)}/${Math.round(r.lowerQuartile * 100)}`
const parties = (level: number) => starterParties(samples).map((party) => geared(party.map(({ hero, row }) => ({ row, hero: createHero({ ...hero, level, training: level - 1 }) })), level))

const rows: Record<string, string>[] = []
for (const dungeon of specialDungeons.filter(({ special }) => special === 'weekday' || special === 'event')) {
  if (only && !dungeon.id.startsWith(only)) continue
  const level = dungeon.recommendedLevel
  const lineups = parties(level)
  // starterWinRates raises the party to the level again; the gear rides along.
  const rate = (prepared: boolean) => starterWinRates(lineups, dungeon.id, level, prepared ? preparedLoadout(dungeon.id, level) : skillLoadout(level, 'recommended'), 3)
  const before = dungeon.monsterScale ?? 1
  if (fit) {
    let low = before * 0.5, high = before * 2
    for (let i = 0; i < 6; i += 1) {
      const mid = (low + high) / 2
      dungeon.monsterScale = mid
      if (rate(true).median >= 0.9) low = mid
      else high = mid
    }
    dungeon.monsterScale = Math.floor(low * 20) / 20
  }
  rows.push({ dungeon: dungeon.id, level: String(level), was: String(before), scale: String(dungeon.monsterScale), prep: pct(rate(true)), bare: pct(rate(false)) })
  console.log(JSON.stringify(rows[rows.length - 1]))
}
console.table(rows)
