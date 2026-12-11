// The magic workshop's advice (2026-12-11): for each party, the trinkets its
// dungeon calls for, and who should wear them. What already waits in storage
// comes first, as at the smith; then what the workshop can make now for the
// threats still unanswered.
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
  // The trinket to make, or the kind of the stored one.
  trinketId: TrinketId | null
  // The dungeon threat it answers; none for a spare from storage.
  threat?: ThreatId
  stored?: Gear
}

const MAX_ROWS = 8
const GRADES = ['common', 'fine', 'rare', 'epic', 'legend']

type Party = { presetId: string; number: number; dungeonId: string; heroes: Hero[] }

export function trinketNeeds(save: GameState): TrinketNeed[] {
  const parties: Party[] = save.presets.flatMap((preset, index) => {
    const dungeonId = autoDungeonFor(save, preset.id)
    if (!dungeonId) return []
    const heroes = preset.slots.map((slot) => save.roster.find((hero) => hero.id === slot.id)).filter((hero): hero is Hero => hero != null && canDeploy(hero))
    return heroes.length ? [{ presetId: preset.id, number: index + 1, dungeonId, heroes }] : []
  })
  const needs: TrinketNeed[] = []
  // Slots each hero has left, counting what this advice already gave them.
  const free = new Map<string, number>()
  const freeOf = (hero: Hero) => free.get(hero.id) ?? magicRules.trinketSlots - hero.gear.filter((item) => item.slot === 'trinket').length
  const kindOf = (item: Gear) => trinketOf(item) ?? item.recipeId
  const wears = (hero: Hero, kind: string) => hero.gear.some((item) => item.slot === 'trinket' && kindOf(item) === kind)
    || needs.some((need) => need.hero.id === hero.id && (need.stored ? kindOf(need.stored) : need.trinketId) === kind)
  const partyHas = (party: Party, kind: string) => party.heroes.some((hero) => wears(hero, kind))
  const taken = (item: Gear) => needs.some((need) => need.stored?.id === item.id)
  const give = (party: Party, hero: Hero, trinketId: TrinketId | null, threat?: ThreatId, stored?: Gear) => {
    needs.push({ presetId: party.presetId, number: party.number, dungeonId: party.dungeonId, hero, trinketId, ...(threat ? { threat } : {}), ...(stored ? { stored } : {}) })
    free.set(hero.id, freeOf(hero) - 1)
  }
  const takers = (party: Party, kind: string) => party.heroes.filter((hero) => !wears(hero, kind) && freeOf(hero) > 0)
  const answers = (party: Party) => dungeonThreats(party.dungeonId).flatMap((threat) =>
    (THREAT_ANSWERS[threat.id] ?? []).flatMap((answer) => (answer.kind === 'trinket' ? [{ threat: threat.id, trinketId: answer.id }] : [])))
  // 1. Stored trinkets that answer a threat of the party's dungeon.
  for (const party of parties) {
    for (const { threat, trinketId } of answers(party)) {
      const whole = PARTY_TRINKETS.includes(trinketId)
      if (whole && partyHas(party, trinketId)) continue
      for (const hero of whole ? takers(party, trinketId).slice(0, 1) : takers(party, trinketId)) {
        const stored = save.stash.find((item) => item.slot === 'trinket' && trinketOf(item) === trinketId && !taken(item))
        if (!stored) break
        give(party, hero, trinketId, threat, stored)
      }
    }
  }
  // 2. Other spares in storage, best first, to anyone with a free slot.
  const spares = save.stash.filter((item) => item.slot === 'trinket' && !taken(item))
    .sort((a, b) => Number(Boolean(b.unique)) - Number(Boolean(a.unique)) || GRADES.indexOf(b.grade) - GRADES.indexOf(a.grade))
  for (const item of spares) {
    const kind = kindOf(item)
    const whole = PARTY_TRINKETS.includes(kind as TrinketId)
    for (const party of parties) {
      if (whole && partyHas(party, kind)) continue
      const hero = takers(party, kind)[0]
      if (!hero) continue
      give(party, hero, trinketOf(item), undefined, item)
      break
    }
  }
  // 3. What the workshop can make now for the threats still open.
  for (const party of parties) {
    for (const { threat, trinketId } of answers(party)) {
      if (!trinketUnlocked(save, trinketId)) continue
      const whole = PARTY_TRINKETS.includes(trinketId)
      if (whole && partyHas(party, trinketId)) continue
      for (const hero of whole ? takers(party, trinketId).slice(0, 1) : takers(party, trinketId)) give(party, hero, trinketId, threat)
    }
  }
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
