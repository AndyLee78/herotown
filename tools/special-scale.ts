// Run: node run-tool.mjs tools/special-scale.ts measure > base.json
//      node run-tool.mjs tools/special-scale.ts fit base.json
// Refit the scales of trials, events, the abyss, raids and invasions after
// every ready unit got its turn each tick (2026-12-03): find the multiplier
// at which geared starter parties do as well as they did before.
import { readFileSync } from 'node:fs'
import { endgameRules, specialDungeons } from '../src/core/data'
import { DEFAULT_TACTICS, runDungeon } from '../src/core/dungeon'
import { forgeGear, recipeById } from '../src/core/gear'
import { createHero } from '../src/core/hero'
import { abyssFloors } from '../src/core/trials'
import type { PartyMember } from '../src/core/types'
import { starterParties } from './curve'

const parties = starterParties(10)
type Grade = 'fine' | 'rare' | 'epic'
function withLevel(members: PartyMember[], level: number, grade: Grade): PartyMember[] {
  const blade = { fine: 'fine.blade', rare: 'flame.blade', epic: 'epic.blade' } as const
  const mail = { fine: 'fine.mail', rare: 'fine.mail', epic: 'epic.mail' } as const
  return members.map(({ hero, row }) => ({
    row,
    hero: createHero({ ...hero, level, training: level - 1, gear: [forgeGear(recipeById(blade[grade])!, `${hero.id}-b`), forgeGear(recipeById(mail[grade])!, `${hero.id}-m`)] }),
  }))
}
const gradeAt = (level: number): Grade => (level < 20 ? 'fine' : level < 28 ? 'rare' : 'epic')

type Encounter = { id: string; get: () => number; set: (value: number) => void; score: () => number }
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
// Share of floors cleared over parties, seeds and two levels.
function floorsScore(run: (party: PartyMember[], seed: number) => { cleared: number; of: number }, levels: number[]) {
  return mean(levels.flatMap((level) => parties.flatMap((party, index) => [1, 2].map((seed) => {
    const { cleared, of } = run(withLevel(party, level, gradeAt(level)), 700 + index * 31 + seed)
    return cleared / of
  }))))
}

const encounters: Encounter[] = []
for (const dungeon of specialDungeons.filter(({ special }) => special === 'weekday' || special === 'event')) {
  const level = dungeon.recommendedLevel
  encounters.push({
    id: dungeon.id,
    get: () => dungeon.monsterScale ?? 1,
    set: (value) => { dungeon.monsterScale = value },
    score: () => floorsScore((party, seed) => {
      const result = runDungeon(party, dungeon.id, DEFAULT_TACTICS, seed)
      return { cleared: result.ok ? result.report.floorsCleared : 0, of: dungeon.floors.length }
    }, [level - 2, level + 2]),
  })
}
const abyss = endgameRules.abyss as { baseScale: number; floorsPerRun: number }
encounters.push({
  id: 'abyss',
  get: () => abyss.baseScale,
  set: (value) => { abyss.baseScale = value },
  score: () => mean([0, 10, 20].map((from) => floorsScore((party, seed) => {
    const result = runDungeon(party, 'abyss', DEFAULT_TACTICS, seed, {}, { floors: abyssFloors(from) })
    return { cleared: result.ok ? result.report.floorsCleared : 0, of: abyss.floorsPerRun }
  }, [28 + from / 2, 34 + from / 2]))),
})
for (const boss of endgameRules.raid.bosses as { id: string; scale: number; hpScale: number; boss: string; minions: string[] }[]) {
  encounters.push({
    id: `raid.${boss.id}`,
    get: () => boss.scale,
    set: (value) => { boss.scale = value },
    // Share of the raid boss's health one run takes off.
    score: () => mean([[18, 'fine'], [20, 'rare'], [24, 'epic']].flatMap(([level, grade]) => parties.map((party, index) => {
      const raid: { hpScale: number; hp: number | null; left?: number; max?: number } = { hpScale: boss.hpScale, hp: null }
      const floors = [{ monsters: [...boss.minions], scale: boss.scale * 0.6 }, { monsters: [boss.boss, boss.minions[0]!], scale: boss.scale }]
      runDungeon(withLevel(party, level as number, grade as Grade), 'raid', DEFAULT_TACTICS, 500 + index * 97, {}, { floors, raid } as never)
      const start = raid.max ?? 1
      return raid.left != null && start > 0 ? 1 - raid.left / start : 0
    }))),
  })
}
const invasion = endgameRules.invasion as { scale: number; waves: string[][] }
encounters.push({
  id: 'invasion',
  get: () => invasion.scale,
  set: (value) => { invasion.scale = value },
  score: () => floorsScore((party, seed) => {
    const floors = invasion.waves.map((monsters) => ({ monsters: [...monsters], scale: invasion.scale }))
    const result = runDungeon(party, 'invasion', DEFAULT_TACTICS, seed, {}, { floors })
    return { cleared: result.ok ? result.report.floorsCleared : 0, of: floors.length }
  }, [30, 36]),
})

const [mode, file] = process.argv.slice(2)
if (mode === 'measure') {
  console.log(JSON.stringify(Object.fromEntries(encounters.map((encounter) => [encounter.id, { scale: encounter.get(), score: encounter.score() }]))))
} else {
  const base = JSON.parse(readFileSync(file!, 'utf8')) as Record<string, { scale: number; score: number }>
  const out: Record<string, number> = {}
  for (const encounter of encounters) {
    const before = base[encounter.id]
    if (!before) continue
    const original = encounter.get()
    let low = original * 0.1, high = original * 1.3
    for (let i = 0; i < 10; i += 1) {
      const mid = (low + high) / 2
      encounter.set(mid)
      if (encounter.score() >= before.score - 0.02) low = mid
      else high = mid
    }
    encounter.set(low)
    out[encounter.id] = Math.round(low * 20) / 20
    console.error(encounter.id, original, '->', out[encounter.id], 'score', before.score.toFixed(2), '->', encounter.score().toFixed(2))
  }
  console.log(JSON.stringify(out))
}
