import { describe, expect, it } from 'vitest'
import { classById, smithRules } from './data'
import { freshState, migrate, reduce, type GameState } from './game'
import { canWield, fitType, forgeGear, normalizeGear, orderId, recipeById, salvageYield, splitOrder } from './gear'
import { createHero } from './hero'
import type { ClassId, Gear, Hero } from './types'

// Docs/smith.md: the early smith makes gear for a hero, fast, and melts down what nobody needs.

const now = 1_700_000_000_000
const stats = { str: 16, agi: 14, vit: 16, int: 14, wil: 14, wis: 16 }
const plenty = { wood: 99, stone: 99, iron: 99, bone: 0, herb: 0, crystal: 0 }

function hero(id: string, classId: ClassId, gear: Gear[] = []): Hero {
  const starter = classById(classId).skills[0]!.id
  return { ...createHero({ id, name: id, gender: 'female', classId, age: 25, potentials: stats, level: 3, training: 2, learned: [starter], personality: 'loner' }), gear }
}

function smithy(roster: Hero[], extra: Partial<GameState> = {}): GameState {
  const base = freshState(5, now)
  return { ...base, gold: 500, materials: plenty, buildings: { ...base.buildings, smith: 1 }, roster, ...extra }
}

describe('the early smith', () => {
  it('picks a plain type each class can use', () => {
    for (const id of ['warrior', 'rogue', 'archer', 'mage', 'cleric', 'bard', 'dancer'] as ClassId[]) {
      const type = fitType(id, classById(id).role, 'weapon')
      expect(canWield(id, forgeGear(recipeById('iron.blade')!, 'x', 1, type))).toBe(true)
    }
    expect(fitType('warrior', 'tank', 'armor')).toBe('plate')
    expect(fitType('cleric', 'healer', 'armor')).toBe('robe')
    expect(fitType('mage', 'dps', 'armor')).toBe('robe')
  })

  it('keeps the hero in a queued order', () => {
    expect(orderId('iron.blade', 'bow', 'h1')).toBe('iron.blade@bow>h1')
    expect(splitOrder('iron.blade@bow>h1')).toEqual({ recipeId: 'iron.blade', type: 'bow', heroId: 'h1' })
    expect(splitOrder('iron.mail>h2')).toEqual({ recipeId: 'iron.mail', heroId: 'h2' })
    expect(splitOrder('iron.blade@sword')).toEqual({ recipeId: 'iron.blade', type: 'sword' })
  })

  it('makes a weapon in minutes and puts it on the hero it was made for', () => {
    const archer = hero('a', 'archer')
    const state = smithy([archer])
    const job = reduce(state, { type: 'craft', recipeId: 'iron.blade', gearType: 'bow', forHeroId: 'a', now })
    expect(job.smith?.forHeroId).toBe('a')
    expect(job.smith!.finishAt - now).toBe(5 * 60_000)
    const done = reduce(job, { type: 'catchUp', now: now + 5 * 60_000 })
    const weapon = done.roster[0]!.gear.find((item) => item.slot === 'weapon')
    expect(weapon?.recipeId).toBe('iron.blade')
    expect(weapon?.type).toBe('bow')
    expect(done.stash.some((item) => item.recipeId === 'iron.blade')).toBe(false)
  })

  it('leaves the piece in storage when the hero already wears better', () => {
    const better = forgeGear(recipeById('fine.blade')!, 'fine', 3, 'bow')
    const state = smithy([hero('a', 'archer', [better])])
    const job = reduce(state, { type: 'craft', recipeId: 'iron.blade', gearType: 'bow', forHeroId: 'a', now })
    const done = reduce(job, { type: 'catchUp', now: now + 5 * 60_000 })
    expect(done.roster[0]!.gear.find((item) => item.slot === 'weapon')?.id).toBe('fine')
    expect(done.stash.some((item) => item.recipeId === 'iron.blade')).toBe(true)
  })

  it('carries the hero through the queue', () => {
    const state = smithy([hero('a', 'archer'), hero('w', 'warrior')])
    const first = reduce(state, { type: 'craft', recipeId: 'iron.blade', gearType: 'bow', forHeroId: 'a', now })
    const second = reduce(first, { type: 'craft', recipeId: 'iron.mail', gearType: 'plate', forHeroId: 'w', now })
    expect(second.automation.queues.smith).toEqual(['iron.mail@plate>w'])
    const done = reduce(second, { type: 'catchUp', now: now + 10 * 60_000 + 1000 })
    expect(done.roster.find((entry) => entry.id === 'w')!.gear.some((item) => item.recipeId === 'iron.mail')).toBe(true)
    expect(reduce(state, { type: 'craft', recipeId: 'iron.blade', forHeroId: 'nobody', now }).notice).toBe('missing')
  })

  it('melts a stored piece down, but not a unique or an heirloom', () => {
    const blade = forgeGear(recipeById('fine.blade')!, 'b', 1, 'axe')
    const mail = forgeGear(recipeById('iron.mail')!, 'm', 2, 'plate')
    const state = smithy([], { stash: [blade, mail, { ...mail, id: 'u', unique: 'x' }, { ...mail, id: 'h', heirloom: { ownerId: 'x', ownerName: 'x', generations: 1 } }] })
    const melted = reduce(state, { type: 'salvage', gearId: 'b' })
    expect(salvageYield(blade)).toEqual({ iron: smithRules.salvage.fine, wood: Math.ceil(smithRules.salvage.fine / 2), stone: 0 })
    expect(melted.materials.iron).toBe(99 + smithRules.salvage.fine)
    expect(melted.materials.wood).toBe(99 + Math.ceil(smithRules.salvage.fine / 2))
    expect(melted.stash.map((item) => item.id)).toEqual(['m', 'u', 'h'])
    expect(reduce(melted, { type: 'salvage', gearId: 'm' }).materials.stone).toBe(99 + 1)
    expect(reduce(state, { type: 'salvage', gearId: 'u' }).notice).toBe('keepGear')
    expect(reduce(state, { type: 'salvage', gearId: 'h' }).notice).toBe('keepGear')
  })

  it('melts one starting piece at a time, though two share a name', () => {
    const plain = normalizeGear({ slot: 'weapon' }, 'cleric')
    const state = smithy([], {})
    // An older save already holding namesakes is put right as it opens.
    const opened = migrate({ ...state, stash: [plain, { ...plain }, { ...plain }] }, now)
    expect(opened.stash.map((item) => item.id)).toEqual(['cleric.weapon', 'cleric.weapon~2', 'cleric.weapon~3'])
    const melted = reduce(opened, { type: 'salvage', gearId: 'cleric.weapon' })
    expect(melted.stash.map((item) => item.id)).toEqual(['cleric.weapon~2', 'cleric.weapon~3'])
    const again = reduce(melted, { type: 'salvage', gearId: 'cleric.weapon~2' })
    expect(again.notice).toBeNull()
    expect(again.stash).toHaveLength(1)
  })

  it('gives gear taken off into storage an id of its own', () => {
    const plain = normalizeGear({ slot: 'weapon' }, 'cleric')
    const state = smithy([{ ...hero('a', 'cleric'), gear: [plain] }, { ...hero('b', 'cleric'), gear: [{ ...plain }] }], { stash: [] })
    const first = reduce(state, { type: 'unequip', heroId: 'a', slot: 'weapon' })
    const second = reduce(first, { type: 'unequip', heroId: 'b', slot: 'weapon' })
    expect(second.stash.map((item) => item.id)).toEqual(['cleric.weapon', 'cleric.weapon~2'])
  })

  it('enhances at once, worn or stored, and leaves the bench alone (2026-12-31)', () => {
    const blade = forgeGear(recipeById('iron.blade')!, 'b', 1, 'sword')
    const making = { kind: 'craft' as const, recipeId: 'iron.mail', gear: null, finishAt: now + 1000 }
    const base = smithy([{ ...hero('a', 'warrior'), gear: [blade] }, { ...hero('c', 'warrior'), gear: [{ ...blade }] }], { stash: [], smith: making })
    const seeds = Array.from({ length: 40 }, (_, index) => index + 1)
    const run = (seed: number) => reduce({ ...base, seed }, { type: 'enhance', gearId: 'b', heroId: 'a', now })
    const good = seeds.find((seed) => run(seed).roster[0]!.gear[0]!.enhance === 1)!
    const bad = seeds.find((seed) => run(seed).roster[0]!.gear[0]!.enhance === 0)!
    for (const seed of [good, bad]) {
      const done = run(seed)
      expect(done.notice).toBeNull()
      expect(done.smith).toEqual(making)
      expect(done.materials.iron).toBe(base.materials.iron - smithRules.enhanceCost.iron)
      expect(done.gold).toBe(base.gold - smithRules.enhanceCost.gold)
      expect(done.craftNonce).toBe(base.craftNonce + 1)
      // Another hero's piece with the same id is left alone.
      expect(done.roster[1]!.gear[0]!.enhance).toBe(0)
    }
    const stored = reduce({ ...base, seed: good, stash: [{ ...blade, id: 's' }] }, { type: 'enhance', gearId: 's', now })
    expect(stored.stash.map((item) => item.enhance)).toEqual([1])
    // Away on a trip is fine; a piece the hero does not wear, or no iron, is not.
    const away = { ...base, seed: good, expeditions: [{ id: 't', heroIds: ['a'] }] } as unknown as GameState
    expect(reduce(away, { type: 'enhance', gearId: 'b', heroId: 'a', now }).roster[0]!.gear[0]!.enhance).toBe(1)
    expect(reduce(base, { type: 'enhance', gearId: 'x', heroId: 'a', now }).craftNonce).toBe(base.craftNonce)
    expect(reduce({ ...base, materials: { ...plenty, iron: 0 } }, { type: 'enhance', gearId: 'b', heroId: 'a', now }).notice).toBe('resources')
  })

  it('ends an enhancement an older save still had on the bench', () => {
    const blade = forgeGear(recipeById('iron.blade')!, 'b', 1, 'sword')
    const load = (state: GameState) => reduce(migrate(JSON.parse(JSON.stringify(state)), now), { type: 'catchUp', now: now + 1000 })
    const job = { kind: 'enhance' as const, recipeId: blade.recipeId, gear: blade, finishAt: now + 9_000_000 }
    const stored = load(smithy([], { stash: [], smith: job }))
    expect(stored.smith).toBeNull()
    expect(stored.stash.map((item) => item.id)).toEqual(['b'])
    const worn = load(smithy([{ ...hero('a', 'warrior'), gear: [blade] }], { stash: [], smith: { ...job, wornBy: 'a' } }))
    expect(worn.smith).toBeNull()
    expect(worn.stash).toEqual([])
    expect(worn.roster[0]!.gear).toHaveLength(1)
  })

})
