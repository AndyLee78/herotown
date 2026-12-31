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

  it('enhances worn gear on its hero, even away, and keeps track of it (2026-12-31)', () => {
    const blade = forgeGear(recipeById('iron.blade')!, 'b', 1, 'sword')
    const base = smithy([{ ...hero('a', 'warrior'), gear: [blade] }, { ...hero('c', 'warrior'), gear: [{ ...blade }] }], { stash: [] })
    // Find a seed whose first roll succeeds, and one whose first roll fails.
    const run = (seed: number, change = (state: GameState) => state) => {
      const started = reduce({ ...base, seed }, { type: 'enhance', gearId: 'b', heroId: 'a', now })
      expect(started.notice).toBeNull()
      expect(started.roster[0]!.gear).toEqual([blade])
      expect(started.materials.iron).toBeLessThan(base.materials.iron)
      const loaded = migrate(JSON.parse(JSON.stringify(change(started))), now)
      return reduce(loaded, { type: 'catchUp', now: now + 5 * 60_000 + 1000 })
    }
    const seeds = Array.from({ length: 40 }, (_, index) => index + 1)
    const good = seeds.find((seed) => run(seed).roster[0]!.gear[0]!.enhance === 1)!
    const bad = seeds.find((seed) => run(seed).roster[0]!.gear[0]!.enhance === 0)!
    expect(good).toBeDefined()
    expect(bad).toBeDefined()
    const done = run(good)
    expect(done.smith).toBeNull()
    expect(done.stash).toEqual([])
    // Another hero's piece with the same id is left alone.
    expect(done.roster.find((entry) => entry.id === 'c')!.gear[0]!.enhance).toBe(0)
    // Taken off meanwhile: it cannot be melted, and it comes out enhanced in storage.
    const off = run(good, (state) => {
      const bare = reduce(state, { type: 'unequip', heroId: 'a', slot: 'weapon' })
      expect(reduce(bare, { type: 'salvage', gearId: 'b' }).notice).toBe('smithBusy')
      return bare
    })
    expect(off.stash.map((item) => item.enhance)).toEqual([1])
    // Gone meanwhile: the work just ends.
    const gone = run(good, (state) => ({ ...state, roster: state.roster.map((entry) => ({ ...entry, gear: [] })) }))
    expect(gone.smith).toBeNull()
    expect(gone.stash).toEqual([])
    // Away on a trip is fine; a piece the hero does not wear is not.
    const away = { ...base, expeditions: [{ id: 't', heroIds: ['a'] }] } as unknown as GameState
    expect(reduce(away, { type: 'enhance', gearId: 'b', heroId: 'a', now }).smith?.wornBy).toBe('a')
    expect(reduce(base, { type: 'enhance', gearId: 'x', heroId: 'a', now }).smith).toBeNull()
  })

  it('enhances early gear in minutes and late steps still take half an hour', () => {
    const blade = forgeGear(recipeById('iron.blade')!, 'b', 1, 'sword')
    const state = smithy([], { stash: [blade] })
    const job = reduce(state, { type: 'enhance', gearId: 'b', now })
    expect(job.smith!.finishAt - now).toBe(5 * 60_000)
    expect(smithRules.lateEnhance.ms).toBe(30 * 60_000)
  })
})
