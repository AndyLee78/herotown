// Run: npx tsx tools/gift-stages.ts [level=13] [parties=8]
// Gift stages 1–3 against no gift (Docs/bloodline.md 6.3): the last hero of
// each starter party carries the gift; the rest stay as they are. Same
// reference dungeons as tools/identity-5a.ts.
import { dungeons, dungeonById, endgameRules, giftRules, progression, classById } from '../src/core/data'
import { DEFAULT_TACTICS, gainXp, runDungeon, type DungeonVariant } from '../src/core/dungeon'
import { createHero, withGiftPotentials } from '../src/core/hero'
import { skillPicks } from '../src/core/skills'
import { abyssFloors } from '../src/core/trials'
import type { GiftId, GiftStage, PartyMember } from '../src/core/types'
import { starterParties } from './curve'

const level = Number(process.argv[2] ?? 13)
const parties = starterParties(Number(process.argv[3] ?? 8))
const battles = 3
const tactics = { ...DEFAULT_TACTICS, blast: 'interrupt' as const }
const referenceIds = [...dungeons.filter(({ tier }) => tier >= 3).map(({ id }) => id), 'trial_light_2', 'abyss', 'invasion']
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
const rounded = (value: number) => Number(value.toFixed(2))

function learned(classId: string) {
  const skills = classById(classId as never).skills
  const used = [0, 0, 0]
  return [0, 1, 2, 0, 1, 2].slice(0, skillPicks(level)).map((branch) => {
    used[branch] = used[branch]! + 1
    return skills.find((skill) => skill.branch === branch && skill.tier === used[branch])!.id
  })
}

function lineup(gift?: GiftId, stage: GiftStage = 1): PartyMember[][] {
  return parties.map((party) => party.map((member, index) => {
    const target = index === party.length - 1
    const hero = member.hero
    // Take off any rolled hero's-blood lift so every comparison starts level.
    const base = hero.gift === 'heroBlood' ? Object.fromEntries(Object.entries(hero.potentials).map(([key, value]) => [key, value - giftRules.heroBloodByStage[Math.max(1, hero.giftStage ?? 1) - 1]!])) as typeof hero.potentials : hero.potentials
    const nextGift = target ? gift : undefined
    return { ...member, hero: createHero({
      ...hero, potentials: withGiftPotentials(base, nextGift, stage), level, training: (level - 1) * progression.trainingPerLevel,
      learned: learned(hero.classId), gift: nextGift, giftStage: nextGift && stage > 1 ? stage : undefined,
    }) }
  }))
}

function variantFor(id: string): DungeonVariant | undefined {
  if (id === 'abyss') return { floors: abyssFloors(15) }
  if (id === 'invasion') return { floors: endgameRules.invasion.waves.map((monsters) => ({ monsters, scale: endgameRules.invasion.scale })) }
  const dungeon = dungeonById(id)
  return { floors: dungeon.floors.map((floor) => ({ ...floor, scale: floor.scale ?? dungeon.monsterScale ?? 1 })) }
}

function measure(lineups: PartyMember[][]) {
  let wins = 0
  let runs = 0
  let fatigue = 0
  let gold = 0
  for (const id of referenceIds) {
    lineups.forEach((party, index) => {
      for (let seed = 1; seed <= battles; seed += 1) {
        const result = runDungeon(party, id, tactics, index * 107 + seed, {}, variantFor(id))
        if (!result.ok) throw new Error(`${id}: ${result.error}`)
        runs += 1
        if (result.report.victory) wins += 1
        gold += result.report.gold
        fatigue += result.report.conditions.at(-1)?.fatigue ?? 0
      }
    })
  }
  return { win: wins / runs, fatigue: fatigue / runs, gold: gold / runs }
}

const base = measure(lineup())
console.log(`level ${level}, ${parties.length} parties × ${battles} runs × ${referenceIds.length} dungeons; no gift: win ${rounded(base.win * 100)}%`)
console.table(giftRules.gifts.map(({ id }) => {
  const row: Record<string, unknown> = { id }
  for (const stage of [1, 2, 3] as GiftStage[]) {
    const lineups = lineup(id, stage)
    const result = measure(lineups)
    row[`win${stage}`] = rounded((result.win - base.win) * 100)
    if (id === 'ironBody') row[`fatigue${stage}`] = rounded(result.fatigue - base.fatigue)
    if (id === 'lucky') row[`gold${stage}`] = rounded(result.gold - base.gold)
    if (id === 'lateBloomer') {
      const hero = lineups[0]!.at(-1)!.hero
      row[`xpLv12_${stage}`] = gainXp({ ...hero, level: 12, xp: 0 }, 100).xp
      row[`xpLv20_${stage}`] = gainXp({ ...hero, level: 20, xp: 0 }, 100).xp
    }
  }
  return row
}))
