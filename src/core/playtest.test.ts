import { describe, expect, it } from 'vitest'
import { openAll } from './unlocks'
import { FEATURES } from './firstTry'
import { adRules, classById, villageRules } from './data'
import { guideStatus, guideSteps } from './guide'
import { drillGold, drillXp } from './drill'
import { passOnXp, totalXp } from './mentor'
import { offerReward, rewardRules } from './rewards'
import { autoStatus, bedCount, expeditionSlots, freshState, migrate, reduce, type GameState } from './game'
import { createHero, xpToNext } from './hero'
import type { ClassId, Hero } from './types'

// Fixes from the 2026-11-30 playtest list.

const now = 1_700_000_000_000
const stats = { str: 14, agi: 12, vit: 14, int: 12, wil: 12, wis: 12 }

function hero(id: string, classId: ClassId = 'warrior', level = 3): Hero {
  const starter = classById(classId).skills[0]!.id
  return createHero({ id, name: id, gender: 'female', classId, age: 22, potentials: stats, level, training: level - 1, learned: [starter], personality: 'loner' })
}

function village(extra: Partial<GameState> = {}): GameState {
  const base = freshState(5, now)
  return { ...base, tried: [...FEATURES], gold: 1000, lastTickAt: now, buildings: { ...base.buildings, training: 2 }, roster: [hero('a', 'warrior', 2), hero('b', 'mage', 9), hero('c', 'cleric', 9)], ...extra }
}

describe('training', () => {
  it('repeats a hero training until gold runs short, and stops when asked (2026-12-11)', () => {
    const state = village()
    const started = reduce(state, { type: 'drill', heroId: 'a', now })
    const cost = drillGold(state.roster[0]!)
    const repeating = reduce(started, { type: 'repeatDrill', heroId: 'a', on: true })
    expect(repeating.drills[0]?.repeat).toBe(true)
    const session = repeating.drills[0]!.finishAt - now
    // Three sessions pass: the hero is still training, paid for each new one.
    const later = reduce(repeating, { type: 'catchUp', now: now + session * 3 + 1000 })
    expect(later.drills.find((drill) => drill.heroId === 'a')?.repeat).toBe(true)
    expect(later.roster.find((hero) => hero.id === 'a')!.xp + later.roster.find((hero) => hero.id === 'a')!.level * 1000).toBeGreaterThan(state.roster[0]!.xp + state.roster[0]!.level * 1000)
    expect(later.gold).toBeLessThan(started.gold - cost)
    // Short of gold the repeat ends with the session.
    const poor = reduce({ ...repeating, gold: 0 }, { type: 'catchUp', now: now + session + 1000 })
    expect(poor.drills.some((drill) => drill.heroId === 'a')).toBe(false)
    // Turned off, the session ends as before.
    const off = reduce(repeating, { type: 'repeatDrill', heroId: 'a', on: false })
    expect(off.drills[0]?.repeat).toBeUndefined()
    expect(reduce(off, { type: 'catchUp', now: now + session + 1000 }).drills).toHaveLength(0)
  })

  it('teaches little at party level, tires the hero and stops repeating once caught up or exhausted (2026-12-11)', () => {
    const state = village()
    const top = state.roster.find((entry) => entry.id === 'b')!
    // Within a level of the party a session is worth 3% of a level.
    expect(drillXp(state, top) / xpToNext(top.level)).toBeCloseTo(0.03, 2)
    // A session tires the hero.
    const started = reduce(state, { type: 'drill', heroId: 'a', now })
    const session = started.drills[0]!.finishAt - now
    const done = reduce(started, { type: 'catchUp', now: now + session + 1000 })
    expect(done.roster.find((entry) => entry.id === 'a')!.fatigue).toBeGreaterThan(0)
    // An exhausted hero learns half as much, and a repeat ends with the session.
    const worn = village({ roster: state.roster.map((entry) => (entry.id === 'a' ? { ...entry, fatigue: 85 } : entry)) })
    expect(drillXp(worn, worn.roster[0]!)).toBe(Math.round(drillXp(state, state.roster[0]!) / 2))
    const tired = reduce(reduce(worn, { type: 'drill', heroId: 'a', now }), { type: 'repeatDrill', heroId: 'a', on: true })
    expect(reduce(tired, { type: 'catchUp', now: now + session + 1000 }).drills).toHaveLength(0)
    // A hero at party level does not train again on repeat.
    const atLevel = reduce(reduce(state, { type: 'drill', heroId: 'b', now }), { type: 'repeatDrill', heroId: 'b', on: true })
    expect(reduce(atLevel, { type: 'catchUp', now: now + session + 1000 }).drills).toHaveLength(0)
  })

  it('can be cancelled for a full refund', () => {
    const state = village()
    const started = reduce(state, { type: 'drill', heroId: 'a', now })
    expect(started.drills).toHaveLength(1)
    const cancelled = reduce(started, { type: 'cancelDrill', heroId: 'a' })
    expect(cancelled.drills).toHaveLength(0)
    expect(cancelled.gold).toBe(state.gold)
    expect(cancelled.gold - started.gold).toBe(drillGold(state.roster[0]!))
    expect(reduce(cancelled, { type: 'cancelDrill', heroId: 'a' }).notice).toBe('missing')
  })

  it('is shortened by a fixed 30 minutes, which finishes a session at once (2026-12-11)', () => {
    const started = reduce(village(), { type: 'drill', heroId: 'a', now })
    const before = started.drills[0]!.finishAt
    expect(adRules.training.shortenMs).toBe(30 * 60_000)
    expect(before - now).toBeLessThanOrEqual(adRules.training.shortenMs)
    const cut = reduce(started, { type: 'adReward', placement: 'training', now, heroId: 'a' })
    expect(cut.drills).toHaveLength(0)
    expect(cut.ads.counts.training).toBe(1)
    const late = reduce(started, { type: 'adReward', placement: 'training', now: before - 1000, heroId: 'a' })
    expect(late.drills).toHaveLength(0)
    expect(late.roster.find((entry) => entry.id === 'a')!.xp + late.roster.find((entry) => entry.id === 'a')!.level).toBeGreaterThan(started.roster[0]!.xp + started.roster[0]!.level)
    expect(reduce(started, { type: 'adReward', placement: 'training', now, heroId: 'b' }).notice).toBe('missing')
  })
})

describe('auto runs per party', () => {
  function guildTown(): GameState {
    const roster = ['w1', 'c1', 'w2', 'c2'].map((id, index) => ({ ...hero(id, index % 2 ? 'cleric' : 'warrior', 9) }))
    const base = village({ roster, buildings: { ...freshState(5, now).buildings, guild: 5 } })
    return {
      ...base,
      cleared: ['hill_cave', 'moss_path'],
      presets: base.presets.map((preset, index) =>
        index === 0 ? { ...preset, slots: [{ id: 'w1', row: 'front' as const }, { id: 'c1', row: 'back' as const }] } : index === 1 ? { ...preset, slots: [{ id: 'w2', row: 'front' as const }, { id: 'c2', row: 'back' as const }] } : preset,
      ),
      auto: { ...base.auto, enabled: true, dungeonId: 'hill_cave' },
    }
  }

  it('sends only the chosen parties, each to its own dungeon', () => {
    let state = guildTown()
    const second = state.presets[1]!.id
    state = reduce(state, { type: 'autoPreset', presetId: second, enabled: true })
    state = reduce(state, { type: 'autoTarget', presetId: second, dungeonId: 'moss_path' })
    expect(state.auto.presets).toEqual([second])
    const status = autoStatus(state)
    expect(status.statuses.map((entry) => entry.presetId)).toEqual([second])
    expect(status.statuses[0]).toMatchObject({ dungeonId: 'moss_path', state: 'ready' })
    const later = reduce(state, { type: 'catchUp', now: now + 3 * 1_200_000 })
    const xp = (target: GameState, id: string) => {
      const entry = target.roster.find((member) => member.id === id)!
      return entry.level * 1000 + entry.xp
    }
    expect(xp(later, 'w2')).toBeGreaterThan(xp(state, 'w2'))
    expect(xp(later, 'w1')).toBe(xp(state, 'w1'))
  })

  it('keeps the whole party home while one member is in the spring (2026-12-11)', () => {
    let state = guildTown()
    const second = state.presets[1]!.id
    state = reduce(state, { type: 'autoPreset', presetId: second, enabled: true })
    state = { ...state, baths: [{ heroId: 'c2', finishAt: now + 10 * 3_600_000, amount: 40 }] }
    expect(autoStatus(state).statuses[0]).toMatchObject({ state: 'away', waiting: ['c2'] })
    const xp = (target: GameState, id: string) => {
      const entry = target.roster.find((member) => member.id === id)!
      return entry.level * 1000 + entry.xp
    }
    const later = reduce(state, { type: 'catchUp', now: now + 3 * 1_200_000 })
    expect(xp(later, 'w2')).toBe(xp(state, 'w2'))
  })

  it('rests the auto runs while the player is at the game', () => {
    const state = guildTown()
    const xp = (target: GameState) => target.roster.reduce((sum, entry) => sum + entry.level * 1000 + entry.xp, 0)
    let live = state
    for (let step = 1; step <= 12; step += 1) live = reduce(live, { type: 'catchUp', now: now + step * 300_000, live: true })
    expect(xp(live)).toBe(xp(state))
    // The same hour away sends them out.
    expect(xp(reduce(state, { type: 'catchUp', now: now + 3_600_000 }))).toBeGreaterThan(xp(state))
    // A long gap between live ticks (a sleeping computer) counts as away.
    expect(xp(reduce(state, { type: 'catchUp', now: now + 2 * 3_600_000, live: true }))).toBeGreaterThan(xp(state))
  })

  it('follows the newest clear when set to', () => {
    let state = guildTown()
    const first = state.presets[0]!.id
    state = reduce(state, { type: 'autoTarget', presetId: first, dungeonId: 'latest' })
    expect(state.notice).toBeNull()
    // Each party follows its own newest win (2026-12-09).
    state = { ...state, auto: { ...state.auto, latest: { [first]: 'moss_path' } } }
    expect(autoStatus(state).statuses[0]).toMatchObject({ dungeonId: 'moss_path' })
    // Another party's new first clear does not move it.
    state = { ...state, cleared: [...state.cleared, 'abandoned_mine'] }
    expect(autoStatus(state).statuses[0]).toMatchObject({ dungeonId: 'moss_path' })
    // Its own win there does.
    state = { ...state, auto: { ...state.auto, latest: { [first]: 'abandoned_mine' } } }
    expect(autoStatus(state).statuses[0]).toMatchObject({ dungeonId: 'abandoned_mine' })
  })

  it('refuses a dungeon not cleared, and says why a party waits', () => {
    let state = guildTown()
    const first = state.presets[0]!.id
    expect(reduce(state, { type: 'autoTarget', presetId: first, dungeonId: 'dragon_nest' }).notice).toBe('autoLocked')
    state = { ...state, roster: state.roster.map((entry) => (entry.id === 'w1' || entry.id === 'c1' ? { ...entry, fatigue: 90 } : entry)) }
    const status = autoStatus(state).statuses.find((entry) => entry.presetId === first)!
    expect(status.state).toBe('tired')
    expect(status.waiting.sort()).toEqual(['c1', 'w1'])
    expect(autoStatus(state).nextRunMs).toBeGreaterThan(0)
  })

  it('reads the choice from a save and drops junk', () => {
    const state = guildTown()
    const saved = JSON.parse(JSON.stringify({ ...state, auto: { ...state.auto, presets: ['p2', 7, 'p2'], targets: { p2: 'moss_path', p3: 5 } } }))
    const loaded = migrate(saved, now)
    expect(loaded.auto.presets).toEqual(['p2'])
    expect(loaded.auto.targets).toEqual({ p2: 'moss_path' })
  })
})

describe('passing on experience', () => {
  it('hands half of a dismissed hero\'s experience to the heir', () => {
    const veteran = hero('v', 'warrior', 12)
    const rookie = hero('r', 'mage', 2)
    const state = village({ roster: [veteran, rookie, hero('x', 'cleric', 5)] })
    const amount = passOnXp(veteran)
    expect(amount).toBe(Math.round(totalXp(veteran) * 0.5))
    const after = reduce(state, { type: 'dismiss', id: 'v', heirId: 'r' })
    expect(after.roster.some((entry) => entry.id === 'v')).toBe(false)
    expect(totalXp(after.roster.find((entry) => entry.id === 'r')!)).toBe(totalXp(rookie) + amount)
    const plain = reduce(state, { type: 'dismiss', id: 'v' })
    expect(totalXp(plain.roster.find((entry) => entry.id === 'r')!)).toBe(totalXp(rookie))
  })

  it('passes on when retiring, and nothing when the retirement is refused', () => {
    const elder = { ...hero('e', 'warrior', 15), age: 45 }
    const young = { ...hero('y', 'archer', 3), age: 20 }
    const state = village({ roster: [elder, young] })
    const retired = reduce(state, { type: 'retire', id: 'e', heirId: 'y' })
    expect(retired.retirees.some(({ hero: entry }) => entry.id === 'e')).toBe(true)
    expect(totalXp(retired.roster.find((entry) => entry.id === 'y')!)).toBe(totalXp(young) + passOnXp(elder))
    const tooYoung = reduce(state, { type: 'retire', id: 'y', heirId: 'e' })
    expect(tooYoung.notice).not.toBeNull()
    expect(totalXp(tooYoung.roster.find((entry) => entry.id === 'e')!)).toBe(totalXp(elder))
  })
})

describe('early resources and the longer guide', () => {
  it('pays wood, stone and iron from deeper dungeons too', () => {
    for (const id of ['barrow', 'sunken_crypt', 'venom_marsh', 'bandit_fort']) {
      const drop = villageRules.drops[id as keyof typeof villageRules.drops] as Record<string, unknown>
      expect(['wood', 'stone', 'iron'].some((key) => typeof drop[key] === 'number' || drop.material === key)).toBe(true)
    }
  })

  // Gear, skills and contracts are the unlock chain's cards now; the guide
  // keeps the main road of dungeons and levels (Docs/unlock.md U5).
  it('walks the main road: the team, the cave, the wish, then dungeons and a hero level', () => {
    expect(guideSteps.map((step) => step.id)).toEqual(['hire', 'team', 'cave', 'wish', 'build', 'house', 'mine', 'barrow', 'level10', 'crypt', 'marsh'])
    const level10 = guideSteps.findIndex((step) => step.id === 'level10')
    expect(guideStatus({ ...village(), guideStep: level10 }).current).toBe(9)
  })
})

describe('the first half hour', () => {
  it('always has a gifted visitor in a new village', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      expect(freshState(seed, now).visitors.some((visitor) => visitor.gift)).toBe(true)
    }
  })

  it('marks the first hero for a welcome, once', () => {
    let state = { ...freshState(3, now), gold: 1000 }
    const [first, second] = state.visitors
    state = reduce(state, { type: 'hire', id: first!.id, now })
    expect(state.firstHero).toBe(first!.id)
    state = reduce(state, { type: 'seenFirstHero' })
    expect(state.firstHero).toBeNull()
    state = reduce(state, { type: 'hire', id: second!.id, now })
    expect(state.firstHero).toBeNull()
  })

  it('waits for its step of the unlock chain before the first incident (Docs/unlock.md)', () => {
    let state = { ...freshState(3, now), gold: 1000 }
    const [first, second] = state.visitors
    state = reduce(reduce(state, { type: 'hire', id: first!.id, now }), { type: 'hire', id: second!.id, now })
    expect(reduce(state, { type: 'catchUp', now: now + 600_001 }).incident).toBeNull()
  })

  it('brings the first incident ten minutes after two heroes, and makes it gentle', () => {
    let state = openAll({ ...freshState(3, now), gold: 1000 })
    const [first, second] = state.visitors
    state = reduce(state, { type: 'hire', id: first!.id, now })
    const late = state.nextIncidentAt
    state = reduce(state, { type: 'hire', id: second!.id, now })
    expect(state.nextIncidentAt).toBe(Math.min(late, now + 600_000))
    const later = reduce(state, { type: 'catchUp', now: now + 600_001 })
    expect(later.incident?.id).toBe('oldTraveler')
  })
})

describe('reward choices after a win sent by hand', () => {
  it('offers three different cards, kept until claimed, capped at five', () => {
    let state = village()
    const heroIds = state.roster.map((entry) => entry.id)
    for (let trip = 0; trip < 7; trip += 1) {
      state = offerReward(state, 'hill_cave', heroIds, now)
    }
    expect(state.rewardChoices).toHaveLength(rewardRules.maxPending)
    const first = state.rewardChoices![0]!
    expect(first.options).toHaveLength(3)
    expect(new Set(first.options.map((option) => option.kind)).size).toBe(3)
  })

  it('gives the picked card and nothing else', () => {
    const state = offerReward(village(), 'hill_cave', ['a', 'b'], now)
    const choice = state.rewardChoices![0]!
    const gold = choice.options.findIndex((option) => option.kind === 'gold')
    const index = gold >= 0 ? gold : 0
    const picked = reduce(state, { type: 'claimReward', id: choice.id, index })
    expect(picked.rewardChoices).toHaveLength(0)
    if (gold >= 0) {
      const option = choice.options[gold] as { amount: number }
      expect(picked.gold).toBe(state.gold + option.amount)
    }
    expect(reduce(picked, { type: 'claimReward', id: choice.id, index }).notice).toBe('missing')
  })

  it('pays the oldest choice\'s first card when the queue overflows', () => {
    let state = village()
    for (let trip = 0; trip < rewardRules.maxPending; trip += 1) {
      state = offerReward(state, 'hill_cave', ['a'], now)
    }
    const oldest = state.rewardChoices![0]!
    const before = state
    state = offerReward(state, 'hill_cave', ['a'], now)
    expect(state.rewardChoices!.some((entry) => entry.id === oldest.id)).toBe(false)
    const changed = state.gold !== before.gold || JSON.stringify(state.materials) !== JSON.stringify(before.materials) || JSON.stringify(state.potions) !== JSON.stringify(before.potions) || state.stash.length !== before.stash.length || JSON.stringify(state.roster) !== JSON.stringify(before.roster)
    expect(changed).toBe(true)
  })

  it('comes from a real won expedition, not from auto runs, and survives a save', () => {
    const start = freshState(8, now)
    const tank = createHero({ id: 'tank', name: 'Tank', gender: 'male', classId: 'warrior', age: 28, potentials: { str: 18, agi: 12, vit: 18, int: 6, wil: 8, wis: 6 }, gear: [] })
    const healer = createHero({ id: 'heal', name: 'Heal', gender: 'female', classId: 'cleric', age: 28, potentials: { str: 6, agi: 8, vit: 12, int: 8, wil: 12, wis: 18 }, gear: [] })
    const ready = { ...start, roster: [tank, healer], presets: start.presets.map((preset, index) => (index === 0 ? { ...preset, slots: [{ id: 'tank', row: 'front' as const }, { id: 'heal', row: 'back' as const }] } : preset)) }
    const sent = reduce(ready, { type: 'depart' })
    const back = reduce(sent, { type: 'catchUp', now: Math.max(sent.lastTickAt + 1, ...sent.expeditions.map((expedition) => expedition.returnAt)) })
    expect(back.history[0]?.victory).toBe(true)
    expect(back.rewardChoices).toHaveLength(1)
    expect(migrate(JSON.parse(JSON.stringify(back)), now).rewardChoices).toEqual(back.rewardChoices)
  })
})

describe('a long absence (UX pass 2026-11-30)', () => {
  it('adds each 12-hour piece to one open report', () => {
    const start = 1_700_000_000_000
    const base = freshState(6, start)
    const later = start + 30 * 3_600_000
    const first = reduce(base, { type: 'catchUp', now: later })
    expect(first.absence?.elapsedMs).toBe(12 * 3_600_000)
    expect(first.absence?.capped).toBe(true)
    const second = reduce(first, { type: 'catchUp', now: later })
    const third = reduce(second, { type: 'catchUp', now: later })
    expect(third.lastTickAt).toBe(later)
    expect(third.absence?.elapsedMs).toBe(30 * 3_600_000)
    expect(third.absence?.capped).toBe(false)
    // Once read and closed, the next absence starts a fresh report.
    const closed = reduce(third, { type: 'dismissAbsence' })
    const again = reduce(closed, { type: 'catchUp', now: later + 7 * 3_600_000 })
    expect(again.absence?.elapsedMs).toBe(7 * 3_600_000)
  })
})

describe('five parties (2026-11-30)', () => {
  it('gives five presets, and fills an older save of three up to five', () => {
    const start = 1_700_000_000_000
    const base = freshState(4, start)
    expect(base.presets.map((preset) => preset.id)).toEqual(['p1', 'p2', 'p3', 'p4', 'p5'])
    const old = JSON.parse(JSON.stringify({ ...base, presets: base.presets.slice(0, 3).map((preset, index) => index === 0 ? { ...preset, slots: [{ id: 'x', row: 'front' }] } : preset), version: 34 }))
    const loaded = migrate(old, start)
    expect(loaded.presets).toHaveLength(5)
    expect(loaded.presets[0]?.slots).toEqual([{ id: 'x', row: 'front' }])
  })

  it('lets the guild send five and the house hold five parties and their children', () => {
    expect(expeditionSlots(5)).toBe(5)
    expect(bedCount(1)).toBe(5)
    expect(bedCount(6)).toBe(38)
    expect(bedCount(6)).toBeGreaterThan(5 * 5)
  })
})
