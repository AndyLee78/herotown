// The magic workshop's advice (2026-12-11): for each party, the trinkets its
// dungeon calls for, and who should wear them. A trinket already in storage
// is worn first; otherwise the workshop can make one for that hero.
import { magicRules, trinketById } from './data'
import { autoDungeonFor, type GameState } from './game'
import { canDeploy } from './hero'
import { dungeonThreats, THREAT_ANSWERS, type ThreatId } from './intel'
import { splitTrinketOrder, trinketOf } from './magic'
import type { Gear, Hero, TrinketId } from './types'

// One watcher or one trap finder is enough for the whole party.
export const PARTY_TRINKETS: readonly TrinketId[] = ['alert', 'trapSense']

export type TrinketNeed = {
  presetId: string
  number: number
  dungeonId: string
  hero: Hero
  trinketId: TrinketId
  threat: ThreatId
  stored?: Gear
}

const MAX_ROWS = 8

export function trinketNeeds(save: GameState): TrinketNeed[] {
  const needs: TrinketNeed[] = []
  // Slots each hero has left, counting what this advice already gave them.
  const free = new Map<string, number>()
  const freeOf = (hero: Hero) => free.get(hero.id) ?? magicRules.trinketSlots - hero.gear.filter((item) => item.slot === 'trinket').length
  const wears = (hero: Hero, id: TrinketId) => hero.gear.some((item) => trinketOf(item) === id) || needs.some((need) => need.hero.id === hero.id && need.trinketId === id)
  save.presets.forEach((preset, index) => {
    const dungeonId = autoDungeonFor(save, preset.id)
    if (!dungeonId) return
    const heroes = preset.slots.map((slot) => save.roster.find((hero) => hero.id === slot.id)).filter((hero): hero is Hero => hero != null && canDeploy(hero))
    if (heroes.length === 0) return
    for (const threat of dungeonThreats(dungeonId)) {
      for (const answer of THREAT_ANSWERS[threat.id] ?? []) {
        if (answer.kind !== 'trinket') continue
        const trinketId = answer.id
        const whole = PARTY_TRINKETS.includes(trinketId)
        if (whole && heroes.some((hero) => wears(hero, trinketId))) continue
        const takers = heroes.filter((hero) => !wears(hero, trinketId) && freeOf(hero) > 0)
        for (const hero of whole ? takers.slice(0, 1) : takers) {
          const stored = save.stash.find((item) => trinketOf(item) === trinketId && !needs.some((need) => need.stored?.id === item.id))
          needs.push({ presetId: preset.id, number: index + 1, dungeonId, hero, trinketId, threat: threat.id, ...(stored ? { stored } : {}) })
          free.set(hero.id, freeOf(hero) - 1)
        }
      }
    }
  })
  return needs.slice(0, MAX_ROWS)
}

// Whether a trinket for this hero is being made or waits in the queue.
export function trinketOrdered(save: GameState, heroId: string, trinketId: TrinketId): boolean {
  if (save.magic?.forHeroId === heroId && save.magic.trinketId === trinketId) return true
  return save.automation.queues.magic.some((order) => {
    const parts = splitTrinketOrder(order)
    return parts.heroId === heroId && parts.trinketId === trinketId
  })
}

export function trinketUnlocked(save: GameState, trinketId: TrinketId): boolean {
  return save.buildings.magic >= (trinketById(trinketId)?.magicLevel ?? 99)
}

