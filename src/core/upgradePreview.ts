// What one more building level changes, for the town screen (Docs/village.md
// "업그레이드 미리보기", 2026-12-08). Every number comes from the same rule
// tables the game uses, so the preview cannot drift from what happens.
import { retirementRules, alchemyRules, familyRules, fountainRules, legendsRules, lifeRules, magicRules, marketRules, schoolRules, scoutingRules, smithRules, springRules, tavernRules, trainingRules, villageRules } from './data'
import { bedCount, expeditionSlots, visitorCap, visitorStay, type BuildingId } from './game'
import { guildLevel } from './guild'

export type UpgradeLine = { key: string; from: number | null; to: number }
export type UpgradeUnlock = { kind: 'recipe' | 'potion' | 'trinket'; id: string }
export type UpgradePreview = { level: number; lines: UpgradeLine[]; unlocks: UpgradeUnlock[]; fame: number }

const pct = (value: number) => Math.round(value * 1000) / 10
const minutes = (ms: number) => Math.round(ms / 6000) / 10
const at = <T>(table: readonly T[], level: number): T => table[Math.max(0, Math.min(table.length, level) - 1)]!

// The building's effects at one level; level 0 means not built.
function facts(id: BuildingId, level: number): Record<string, number> {
  if (level < 1 && id !== 'guild') return {}
  switch (id) {
    case 'inn':
      return {
        visitors: visitorCap(level),
        stay: minutes(visitorStay(level)),
        scouts: Math.max(1, level * scoutingRules.freePerInnLevel),
        deepScout: level >= scoutingRules.deepInnLevel ? 1 : 0,
      }
    case 'house':
      return {
        beds: bedCount(level),
        recover: lifeRules.fatigue.recoverPerHour + lifeRules.fatigue.recoverPerHouseLevel * Math.max(0, level - 1),
        affinity: familyRules.affinityPerSeason + level * familyRules.affinityPerHouseLevel,
      }
    case 'guild': {
      const rule = guildLevel(level)
      return { parties: expeditionSlots(level), autoParties: rule.autoParties, contracts: rule.contracts, appraisal: pct(rule.appraisal) }
    }
    case 'smith':
      return { enhance: pct(smithRules.enhanceChance[0]! + at(smithRules.smithBonus, level + 1)) }
    case 'fountain': {
      const rule = at(fountainRules.levels, level)
      return { wishEvery: minutes(rule.intervalMs), wishCap: rule.cap, wishGold: rule.gold, jackpot: pct(rule.jackpotChance), jackpotTimes: rule.jackpotMultiplier }
    }
    case 'alchemy':
      return { brewTime: pct(at(alchemyRules.speedByLevel, level)) }
    case 'magic':
      return { craftTime: pct(at(magicRules.speedByLevel, level)) }
    case 'training':
      return { drills: level, drillTime: minutes(at(trainingRules.sessionMs, level)) }
    case 'school':
      return { special: at(schoolRules.special.gain, level), lesson: at(schoolRules.potentialPerSeason, level) }
    case 'market':
      return { sell: pct(at(marketRules.sellRatio, level)) }
    case 'tavern':
      return { gatherings: at(tavernRules.sessionsPerSeason, level), gatherGold: at(tavernRules.cost, level), gatherAffinity: at(tavernRules.affinity, level) }
    case 'legends':
      return { shrines: at(legendsRules.shrineSlots, level), legendGift: at(legendsRules.legendPotential, level) }
    case 'spring':
      return { springRest: pct(at(springRules.restBonus, level)), soaks: at(springRules.soaksPerDay, level), soakAmount: at(springRules.soakAmount, level) }
    case 'retreat':
      return { retreatRoom: at(retirementRules.room, level) }
    default:
      return {}
  }
}

function unlocksAt(id: BuildingId, level: number): UpgradeUnlock[] {
  switch (id) {
    case 'smith':
      return smithRules.recipes.filter((recipe) => recipe.smithLevel === level).map((recipe) => ({ kind: 'recipe' as const, id: recipe.id }))
    case 'alchemy':
      return alchemyRules.potions.filter((potion) => potion.alchemyLevel === level).map((potion) => ({ kind: 'potion' as const, id: potion.id }))
    case 'magic':
      return magicRules.trinkets.filter((trinket) => trinket.magicLevel === level).map((trinket) => ({ kind: 'trinket' as const, id: trinket.id }))
    default:
      return []
  }
}

// What building `id` gains going from `current` to the next level. Lines that
// stay the same are left out; a first build shows the new values alone.
export function upgradePreview(id: BuildingId, current: number): UpgradePreview {
  const level = current + 1
  const before = facts(id, current)
  const after = facts(id, level)
  const fresh = current < 1
  const lines: UpgradeLine[] = []
  for (const [key, to] of Object.entries(after)) {
    const from = before[key]
    if (from === to) continue
    lines.push({ key, from: fresh || from == null ? null : from, to })
  }
  return { level, lines, unlocks: unlocksAt(id, level), fame: villageRules.buildingFame }
}
