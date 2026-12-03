// Run: node run-tool.mjs tools/endgame-tests.ts [samples=8]
// The abyss, raids and invasions with their boss tests (Docs/combat-depth.md 5):
// geared starter parties, unprepared and prepared from the scouting report.
// Scores: share of abyss floors cleared, of raid boss health taken, of
// invasion waves held.
import { endgameRules } from '../src/core/data'
import { DEFAULT_TACTICS, runDungeon } from '../src/core/dungeon'
import { forgeGear, recipeById } from '../src/core/gear'
import { createHero } from '../src/core/hero'
import { abyssFloors } from '../src/core/trials'
import type { BossTests, DungeonFloor, PartyMember, Supplies } from '../src/core/types'
import { preparedLoadout, skillLoadout, starterParties, type Loadout } from './curve'

const samples = Number(process.argv[2] ?? 8)
const parties = starterParties(samples)
type Grade = 'fine' | 'rare' | 'epic'
const gradeAt = (level: number): Grade => (level < 20 ? 'fine' : level < 28 ? 'rare' : 'epic')
function geared(members: PartyMember[], level: number): PartyMember[] {
  const grade = gradeAt(level)
  const blade = { fine: 'fine.blade', rare: 'flame.blade', epic: 'epic.blade' } as const
  const mail = { fine: 'fine.mail', rare: 'fine.mail', epic: 'epic.mail' } as const
  return members.map(({ hero, row }) => ({ row, hero: createHero({ ...hero, level, training: level - 1, gear: [forgeGear(recipeById(blade[grade])!, `${hero.id}-b`), forgeGear(recipeById(mail[grade])!, `${hero.id}-m`)] }) }))
}
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
// Prepared parties read the floors they will meet, as the scouting report does.
function loadout(prepared: boolean, dungeonId: string, level: number, floors?: DungeonFloor[]): Loadout {
  return prepared ? preparedLoadout(dungeonId, level, floors) : skillLoadout(level, 'recommended')
}
function run(dungeonId: string, floors: DungeonFloor[], level: number, prepared: boolean) {
  return parties.map((party, index) => {
    const kit = loadout(prepared, dungeonId, level, floors)
    const members = kit.prepare?.(geared(party, level)) ?? geared(party, level)
    const tactics = kit.blast ? { ...DEFAULT_TACTICS, blast: kit.blast } : DEFAULT_TACTICS
    const supplies: Supplies = kit.supplies
    const result = runDungeon(members, dungeonId, tactics, 900 + index * 37, supplies, { floors })
    return { result }
  })
}
const rows: Record<string, string>[] = []
const both = (id: string, score: (prepared: boolean) => number) => {
  rows.push({ id, bare: score(false).toFixed(2), prep: score(true).toFixed(2) })
  console.log(JSON.stringify(rows[rows.length - 1]))
}
for (const from of [0, 10, 20]) {
  const floors = abyssFloors(from)
  both(`abyss.${from}`, (prepared) => mean([28 + from / 2, 34 + from / 2].flatMap((level) => run('abyss', floors, level, prepared).map(({ result }) => (result.ok ? result.report.floorsCleared : 0) / floors.length))))
}
// Share of the raid boss's health one run takes off.
function raidShare(boss: RaidBoss, prepared: boolean) {
  const floors: DungeonFloor[] = [{ monsters: [...boss.minions], scale: boss.scale * 0.6 }, { monsters: [boss.boss, boss.minions[0]!], scale: boss.scale, ...(boss.tests ? { bossTests: boss.tests } : {}) }]
  return mean([20, 24, 28].flatMap((level) => parties.map((party, index) => {
    const kit = loadout(prepared, 'raid', level, floors)
    const members = kit.prepare?.(geared(party, level)) ?? geared(party, level)
    const raid: { hpScale: number; hp: number | null; left?: number; max?: number } = { hpScale: boss.hpScale, hp: null }
    runDungeon(members, 'raid', kit.blast ? { ...DEFAULT_TACTICS, blast: kit.blast } : DEFAULT_TACTICS, 500 + index * 97, kit.supplies, { floors, raid } as never)
    return raid.left != null && (raid.max ?? 0) > 0 ? 1 - raid.left / raid.max! : 0
  })))
}
type RaidBoss = { id: string; scale: number; hpScale: number; boss: string; minions: string[]; tests?: BossTests }
// RAID=wyrm:0.06,lich:0.2 fits each boss's scale to that prepared share.
const targets = Object.fromEntries((process.env.RAID ?? '').split(',').filter(Boolean).map((pair) => pair.split(':')).map(([id, share]) => [id!, Number(share)]))
for (const boss of endgameRules.raid.bosses as RaidBoss[]) {
  const target = targets[boss.id]
  if (target != null) {
    let low = boss.scale * 0.3, high = boss.scale * 2
    for (let i = 0; i < 8; i += 1) {
      const mid = (low + high) / 2
      boss.scale = mid
      if (raidShare(boss, true) >= target) low = mid
      else high = mid
    }
    boss.scale = Math.round(low * 20) / 20
    console.log(boss.id, 'scale', boss.scale)
  }
  both(`raid.${boss.id}`, (prepared) => raidShare(boss, prepared))
}
const invasion = endgameRules.invasion as { scale: number; waves: string[][]; tests?: BossTests[] }
for (const count of [0, 1, 2, 3]) {
  const test = invasion.tests?.[count % invasion.tests.length]
  const scale = invasion.scale * (1 + 0.25 * count)
  const floors: DungeonFloor[] = invasion.waves.map((monsters, index, all) => ({ monsters: [...monsters], scale, ...(test && index === all.length - 1 ? { bossTests: test } : {}) }))
  both(`invasion.${count}`, (prepared) => mean([30, 36].flatMap((level) => run('invasion', floors, level, prepared).map(({ result }) => (result.ok ? result.report.floorsCleared : 0) / floors.length))))
}
console.table(rows)
