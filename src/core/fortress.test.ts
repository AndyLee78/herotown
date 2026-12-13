import { describe, expect, it } from 'vitest'
import { createHeroUnit, simulateFloor, springTrap } from './combat'
import { combatRules, dungeonById, dungeons, magicRules, villageRules } from './data'
import { DEFAULT_TACTICS, defeatReason, runDungeon } from './dungeon'
import { dungeonUnlocked, freshState, migrate, reduce, type GameState } from './game'
import { createHero } from './hero'
import { enchantTime, heroTrinkets } from './magic'
import { dungeonThreats } from './intel'
import { trinketNeeds } from './trinketFit'
import { createRng, type Rng } from './rng'
import type { ClassId, Gear, LogEntry, PartyMember, TrinketId } from './types'
import { forgedGear } from '../../tools/curve'

// Docs/depth.md 3b: traps, ambushes, trinkets and the magic workshop.

const now = 1_700_000_000_000
const stats = { str: 14, agi: 12, vit: 14, int: 12, wil: 12, wis: 14 }

function trinket(id: TrinketId, n = 1): Gear {
  return { id: `t-${id}-${n}`, recipeId: `trinket.${id}`, slot: 'trinket', grade: 'common', enhance: 0 }
}

function member(id: string, classId: ClassId, row: 'front' | 'back' = 'front', wear: TrinketId[] = [], level = 14): PartyMember {
  const hero = createHero({ id, name: id, gender: 'male', classId, age: 25, potentials: stats, level, training: level - 1 })
  return { row, hero: { ...hero, gear: [...hero.gear, ...wear.map((t) => trinket(t))] } }
}

// Draws always succeed: every trap goes off and every disarm works.
const lucky: Rng = { next: () => 0, int: (min: number) => min, pick: <T>(items: readonly T[]) => items[0] as T } as Rng

describe('traps', () => {
  it('hurts everyone without knocking anyone out when nobody can disarm it', () => {
    const heroes = [createHeroUnit(member('w', 'warrior'), 0), createHeroUnit(member('c', 'cleric', 'back'), 1)]
    heroes[1]!.hp = 3
    heroes[0]!.gauge = 80
    const log: LogEntry[] = []
    expect(springTrap(heroes, 1, lucky, log)).toBe('sprung')
    expect(heroes[0]!.hp).toBe(heroes[0]!.maxHp - Math.round(heroes[0]!.maxHp * magicRules.trapDamage))
    expect(heroes[1]!.hp).toBe(1)
    expect(heroes[0]!.gauge).toBe(0)
    expect(heroes[0]!.trapTaken).toBeGreaterThan(0)
    expect(log.map((entry) => entry.key)).toContain('log.trap')
  })

  it('is disarmed by a rogue, or by a trap sense ring at a lower chance', () => {
    const rogue = createHeroUnit(member('r', 'rogue'), 0)
    const ringed = createHeroUnit(member('c', 'cleric', 'back', ['trapSense']), 1)
    expect(rogue.disarm).toBe(magicRules.disarm)
    expect(ringed.disarm).toBe(magicRules.senseDisarm)
    expect(createHeroUnit(member('w', 'warrior'), 0).disarm).toBe(0)
    const log: LogEntry[] = []
    expect(springTrap([ringed, rogue], 1, lucky, log)).toBe('disarmed')
    expect(log[0]).toMatchObject({ key: 'log.disarm', params: { actorId: 'r' } })
    expect(rogue.hp).toBe(rogue.maxHp)
  })

  it('pays a little gold for each disarmed trap and counts traps in the report', () => {
    // In forged gear, as the fort is tuned for (Docs/balance.md "긴장감").
    const withRogue = forgedGear([member('w', 'warrior'), member('r', 'rogue'), member('a', 'archer', 'back'), member('m', 'mage', 'back'), member('c', 'cleric', 'back')], 14)
    let seen = false
    for (let seed = 1; seed <= 10 && !seen; seed += 1) {
      const result = runDungeon(withRogue, 'bandit_fort', DEFAULT_TACTICS, seed)
      if (!result.ok || !result.report.victory || !result.report.traps || result.report.traps.disarmed === 0) continue
      seen = true
      const fort = dungeonById('bandit_fort')
      const bonus = result.report.traps.disarmed * Math.round(fort.gold * magicRules.disarmGold)
      expect([fort.gold, Math.round(fort.gold * 1.25)]).toContain(result.report.gold - bonus)
    }
    expect(seen).toBe(true)
  })

  it('leaves dungeons without traps as they were: no trap report, no extra draws', () => {
    const lineup = [member('w', 'warrior'), member('c', 'cleric', 'back')]
    const result = runDungeon(lineup, 'abandoned_mine', DEFAULT_TACTICS, 7)
    expect(result.ok && result.report.traps).toBeUndefined()
    const log: LogEntry[] = []
    const heroes = lineup.map((entry, index) => createHeroUnit(entry, index))
    expect(springTrap(heroes, 0, createRng(1), log)).toBe('none')
    expect(log).toEqual([])
  })
})

describe('ambushes', () => {
  it('lets an ambusher strike the back row first with extra force', () => {
    const tank = createHeroUnit(member('w', 'warrior'), 0)
    const healer = createHeroUnit(member('c', 'cleric', 'back'), 1)
    tank.threat = 999
    const log: LogEntry[] = []
    simulateFloor([tank, healer], ['cutthroat'], DEFAULT_TACTICS, createRng(1), log, 1, undefined, 3.8)
    const first = log.find((entry) => entry.params.actorId === 'cutthroat-1')
    expect(first).toMatchObject({ key: 'log.ambush', params: { targetId: 'c' } })
    expect(healer.ambushTaken).toBeGreaterThan(0)
  })

  it('is spotted by a hero wearing a watchful charm', () => {
    const tank = createHeroUnit(member('w', 'warrior', 'front', ['alert']), 0)
    const healer = createHeroUnit(member('c', 'cleric', 'back'), 1)
    const log: LogEntry[] = []
    simulateFloor([tank, healer], ['cutthroat'], DEFAULT_TACTICS, createRng(1), log, 1, undefined, 3.8)
    expect(log.some((entry) => entry.key === 'log.alert')).toBe(true)
    expect(log.some((entry) => entry.key === 'log.ambush')).toBe(false)
    expect(healer.ambushTaken).toBe(0)
  })
})

describe('trinket wards', () => {
  it('halves poison and status chances, and the same trinket twice counts once', () => {
    const warded = createHeroUnit(member('w', 'warrior', 'front', ['poisonWard', 'steady']), 0)
    expect(warded.poisonWard).toBe(magicRules.ward)
    expect(warded.steady).toBe(magicRules.ward)
    expect(warded.calm).toBe(1)
    const doubled = member('c', 'cleric', 'back', ['calm', 'calm'])
    expect([...heroTrinkets(doubled.hero)]).toEqual(['calm'])
    expect(createHeroUnit(doubled, 0).calm).toBe(magicRules.ward)
  })

  it('takes half the poison damage per tick', () => {
    const plain = createHeroUnit(member('a', 'warrior'), 0)
    const warded = createHeroUnit(member('b', 'warrior', 'front', ['poisonWard']), 0)
    for (const unit of [plain, warded]) {
      unit.dot = 20
      unit.gauge = combatRules.gaugeThreshold
    }
    const logA: LogEntry[] = []
    const logB: LogEntry[] = []
    simulateFloor([plain], ['wolf'], DEFAULT_TACTICS, createRng(1), logA, 1)
    simulateFloor([warded], ['wolf'], DEFAULT_TACTICS, createRng(1), logB, 1)
    const dot = (log: LogEntry[]) => log.find((entry) => entry.key === 'log.dot')?.params.amount
    expect(dot(logA)).toBe(20)
    expect(dot(logB)).toBe(10)
  })
})

describe('defeat reasons for the fortress', () => {
  it('names traps, then ambushes, after the status reasons', () => {
    const toll = { poisonShare: 0, stunned: 0, muted: 0 }
    expect(defeatReason('wipe', 5, true, true, 14, 14, { ...toll, trapShare: combatRules.trappedShare })).toBe('trapped')
    expect(defeatReason('wipe', 5, true, true, 14, 14, { ...toll, ambushShare: combatRules.ambushedShare })).toBe('ambushed')
    expect(defeatReason('wipe', 5, true, true, 14, 14, { ...toll, poisonShare: 1, trapShare: 1 })).toBe('poisoned')
    expect(defeatReason('wipe', 5, true, true, 14, 14, toll)).toBe('wiped')
  })
})

describe('trinkets and the magic workshop', () => {
  function ready(): GameState {
    const base = freshState(5, now)
    return { ...base, gold: 500, buildings: { ...base.buildings, magic: 1 }, materials: { ...base.materials, crystal: 20 } }
  }

  it('makes a trinket into the stash after its time', () => {
    const state = ready()
    const started = reduce(state, { type: 'enchant', trinketId: 'alert', now })
    expect(started.notice).toBeNull()
    expect(started.materials.crystal).toBe(20 - 4)
    // A busy workshop queues the order instead (Docs/automation.md).
    expect(reduce(started, { type: 'enchant', trinketId: 'trapSense', now }).automation.queues.magic).toEqual(['trapSense'])
    const done = reduce(started, { type: 'catchUp', now: now + enchantTime(state, 'alert') + 1 })
    expect(done.magic).toBeNull()
    expect(done.stash.at(-1)).toMatchObject({ slot: 'trinket', recipeId: 'trinket.alert' })
  })

  it('makes a trinket for a hero and puts it on when a slot is free (2026-12-11)', () => {
    const base = ready()
    const hero = base.roster[0] ?? base.visitors[0]!
    const state: GameState = { ...base, roster: [{ ...hero, gear: hero.gear.filter((item) => item.slot !== 'trinket') }] }
    const started = reduce(state, { type: 'enchant', trinketId: 'alert', forHeroId: hero.id, now })
    expect(started.magic).toMatchObject({ trinketId: 'alert', forHeroId: hero.id })
    const queued = reduce(started, { type: 'enchant', trinketId: 'trapSense', forHeroId: hero.id, now })
    expect(queued.automation.queues.magic).toEqual([`trapSense>${hero.id}`])
    // Cancelling the hero's order pays it back like any other.
    const back = reduce(queued, { type: 'dequeue', building: 'magic', index: 0 })
    expect(back.gold).toBe(started.gold)
    expect(back.materials.crystal).toBe(started.materials.crystal)
    const done = reduce(queued, { type: 'catchUp', now: now + enchantTime(state, 'alert') * 3 })
    const worn = done.roster[0]!.gear.filter((item) => item.slot === 'trinket').map((item) => item.recipeId)
    expect(worn).toEqual(['trinket.alert', 'trinket.trapSense'])
    expect(done.stash.some((item) => item.slot === 'trinket')).toBe(false)
    // With both slots taken the next one waits in storage.
    const third = reduce(reduce(done, { type: 'enchant', trinketId: 'alert', forHeroId: hero.id, now: done.lastTickAt }), { type: 'catchUp', now: done.lastTickAt + enchantTime(state, 'alert') + 1 })
    expect(third.roster[0]!.gear.filter((item) => item.slot === 'trinket')).toHaveLength(2)
    expect(third.stash.at(-1)).toMatchObject({ recipeId: 'trinket.alert' })
  })

  it('advises trinkets against what a party\'s dungeon brings (2026-12-11)', () => {
    const base = ready()
    const trapped = dungeons.find((dungeon) => dungeonThreats(dungeon.id).some((threat) => threat.id === 'trap'))!.id
    // Two heroes, two slots each: the watcher and trap finder go to one of them only.
    const [a, b] = base.visitors.slice(0, 2).map((hero) => ({ ...hero, gear: hero.gear.filter((item) => item.slot !== 'trinket') }))
    const preset = { ...base.presets[0]!, slots: [{ id: a!.id, row: 'front' as const }, { id: b!.id, row: 'back' as const }] }
    const state: GameState = { ...base, roster: [a!, b!], presets: [preset], cleared: [trapped], auto: { ...base.auto, dungeonId: trapped, policy: 'safe' } }
    const needs = trinketNeeds(state)
    expect(needs.filter((need) => need.trinketId === 'trapSense')).toHaveLength(1)
    expect(needs.filter((need) => need.trinketId === 'alert').length).toBeLessThanOrEqual(1)
    for (const hero of [a!, b!]) expect(needs.filter((need) => need.hero.id === hero.id).length).toBeLessThanOrEqual(2)
    // One in storage is offered first.
    const stored = trinketNeeds({ ...state, stash: [trinket('trapSense', 9)] }).find((need) => need.trinketId === 'trapSense')
    expect(stored?.stored?.id).toBe('t-trapSense-9')
    // Someone in the party wears it already: nothing more for traps.
    const wearing = { ...state, roster: [a!, { ...b!, gear: [...b!.gear, trinket('trapSense', 8)] }] }
    expect(trinketNeeds(wearing).some((need) => need.trinketId === 'trapSense')).toBe(false)
    // Spares in storage are offered before anything is made, even with no threat to answer,
    // and what the workshop cannot make yet takes no slot (2026-12-11).
    const crown: Gear = { id: 'crown-1', recipeId: 'unique.crown', slot: 'trinket', grade: 'epic', enhance: 0, unique: 'crypt_crown' } as Gear
    const spare = trinketNeeds({ ...state, stash: [crown, trinket('calm', 7)] })
    expect(spare[0]?.stored?.id).toBe('crown-1')
    expect(spare[0]?.threat).toBeUndefined()
    expect(spare.findIndex((need) => need.stored == null)).toBeGreaterThan(spare.findIndex((need) => need.stored?.id === 't-calm-7'))
    expect(spare.some((need) => need.stored == null && need.trinketId === 'calm')).toBe(false)
  })

  it('needs the workshop, its level, and crystals', () => {
    const base = freshState(5, now)
    expect(reduce(base, { type: 'enchant', trinketId: 'alert', now }).notice).toBe('noMagic')
    expect(reduce(ready(), { type: 'enchant', trinketId: 'calm', now }).notice).toBe('locked')
    expect(reduce({ ...ready(), materials: { ...ready().materials, crystal: 0 } }, { type: 'enchant', trinketId: 'alert', now }).notice).toBe('resources')
    const faster = { ...ready(), buildings: { ...ready().buildings, magic: 3 } }
    expect(enchantTime(faster, 'alert')).toBeLessThan(enchantTime(ready(), 'alert'))
  })

  it('wears two trinkets, swaps out the oldest for a third, and takes one off by id', () => {
    const base = ready()
    const hero = base.roster[0] ?? base.visitors[0]!
    let state: GameState = { ...base, roster: [hero], stash: [trinket('alert', 1), trinket('trapSense', 2), trinket('calm', 3)] }
    state = reduce(state, { type: 'equip', heroId: hero.id, gearId: 't-alert-1' })
    state = reduce(state, { type: 'equip', heroId: hero.id, gearId: 't-trapSense-2' })
    const worn = () => state.roster[0]!.gear.filter((gear) => gear.slot === 'trinket').map((gear) => gear.id)
    expect(worn()).toEqual(['t-alert-1', 't-trapSense-2'])
    expect(state.roster[0]!.gear.some((gear) => gear.slot === 'weapon')).toBe(true)
    state = reduce(state, { type: 'equip', heroId: hero.id, gearId: 't-calm-3' })
    expect(worn()).toEqual(['t-trapSense-2', 't-calm-3'])
    expect(state.stash.map((gear) => gear.id)).toEqual(['t-alert-1'])
    state = reduce(state, { type: 'unequip', heroId: hero.id, slot: 'trinket', gearId: 't-calm-3' })
    expect(worn()).toEqual(['t-trapSense-2'])
  })

  it('locks the gear of a hero who is away, and never enhances a trinket (review 1f690a1)', () => {
    const base = ready()
    const hero = base.roster[0] ?? base.visitors[0]!
    const worn = { ...hero, gear: [...hero.gear, trinket('alert', 1)] }
    const away = { ...base, roster: [worn], stash: [trinket('calm', 2)], expeditions: [{ heroIds: [hero.id] }] } as unknown as GameState
    expect(reduce(away, { type: 'unequip', heroId: hero.id, slot: 'trinket', gearId: 't-alert-1' }).notice).toBe('busyHero')
    expect(reduce(away, { type: 'equip', heroId: hero.id, gearId: 't-calm-2' }).notice).toBe('busyHero')
    // Training does not read the gear, so it may change meanwhile (2026-12-13).
    const training = { ...away, expeditions: [], drills: [{ heroId: hero.id, finishAt: 1, xp: 0 }] } as unknown as GameState
    expect(reduce(training, { type: 'equip', heroId: hero.id, gearId: 't-calm-2' }).notice).toBeNull()
    expect(reduce(training, { type: 'unequip', heroId: hero.id, slot: 'trinket', gearId: 't-alert-1' }).notice).toBeNull()
    const smithy = { ...base, buildings: { ...base.buildings, smith: 1 }, materials: { ...base.materials, iron: 50 }, stash: [trinket('alert', 3)] }
    const tried = reduce(smithy, { type: 'enhance', gearId: 't-alert-3', now })
    expect(tried.notice).toBe('recipe')
    expect(tried.smith).toBeNull()
    expect(tried.gold).toBe(smithy.gold)
  })

  it('opens the fortress after the marsh, drops crystals, and opens the workshop at town level 5', () => {
    const base = freshState(5, now)
    const tier3 = ['hill_cave', 'abandoned_mine', 'barrow', 'sunken_crypt']
    expect(dungeonUnlocked({ ...base, cleared: tier3 }, 'bandit_fort')).toBe(false)
    expect(dungeonUnlocked({ ...base, cleared: [...tier3, 'venom_marsh'] }, 'bandit_fort')).toBe(true)
    const drops = villageRules.drops as Record<string, { material: string; crystal?: number }>
    expect(drops.bandit_fort?.material).toBe('crystal')
    expect(drops.sunken_crypt?.crystal).toBeGreaterThan(0)
    expect(villageRules.buildings.find((building) => building.id === 'magic')?.unlockLevel).toBe(5)
    expect(villageRules.levels.find((level) => level.level === 5)).toBeDefined()
  })

  it('opens a version 11 save with no workshop job and no crystals, keeping worn trinkets', () => {
    const old = { ...freshState(5, now), version: 11 } as Record<string, unknown>
    delete old.magic
    old.materials = { wood: 1, stone: 2, iron: 3, bone: 4, herb: 5 }
    old.stash = [trinket('alert')]
    const loaded = migrate(JSON.parse(JSON.stringify(old)), now)
    expect(loaded.magic).toBeNull()
    expect(loaded.materials.crystal).toBe(0)
    expect(loaded.buildings.magic).toBe(0)
    expect(loaded.stash[0]).toMatchObject({ slot: 'trinket', recipeId: 'trinket.alert' })
  })
})
