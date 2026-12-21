import { describe, expect, it } from 'vitest'
import { classById } from './data'
import { gainXp } from './dungeon'
import { freshState, migrate, reduce, type GameState } from './game'
import { createHeroUnit } from './combat'
import { drillTime, drillXp } from './drill'
import { arrivalLevel, awaken, awakenTop, trimAwakening, postRules, growthRules, hireCost, levelLimit, mainStats, promotionEffect, promotionGift, realizedShare, refreshPrice, rollPotential } from './growth'
import { createHero, generateHero, xpToNext } from './hero'
import { createRng } from './rng'
import { heroSkillEffects } from './skills'
import { progression } from './data'
import type { ClassId, Hero } from './types'

// Docs/growth.md: heroes who grow with the village, visitors by age.

const now = 1_700_000_000_000
const stats = { str: 14, agi: 12, vit: 14, int: 10, wil: 10, wis: 10 }

function hero(id: string, classId: ClassId = 'warrior', level = 1, extra: Partial<Hero> = {}): Hero {
  const starter = classById(classId).skills[0]!.id
  return { ...createHero({ id, name: id, gender: 'female', classId, age: 22, potentials: stats, level, training: level - 1, learned: [starter], personality: 'loner' }), ...extra }
}

describe('visitor potential and level', () => {
  it('makes high potential rare, a few gifted far beyond, never past the cap', () => {
    const rng = createRng(5)
    const rolls = Array.from({ length: 4000 }, () => rollPotential(rng))
    const high = rolls.filter((value) => value >= 80).length / rolls.length
    expect(high).toBeLessThan(0.25)
    expect(rolls.some((value) => value > 90)).toBe(true)
    expect(Math.max(...rolls)).toBeLessThanOrEqual(growthRules.potential.base + growthRules.potential.spread + growthRules.potential.talentMax)
  })

  it('brings older visitors at a higher level, always below what their potential can reach', () => {
    expect(realizedShare(16)).toBeLessThan(realizedShare(25))
    expect(realizedShare(25)).toBeLessThan(realizedShare(34))
    const rng = createRng(9)
    for (const potential of [30, 60, 90, 129]) {
      for (const age of [15, 18, 24, 30, 36]) {
        const level = arrivalLevel(potential, age, rng)
        expect(level).toBeGreaterThanOrEqual(1)
        expect(level).toBeLessThan(levelLimit(potential))
      }
    }
    const young = arrivalLevel(110, 17, createRng(1))
    const old = arrivalLevel(50, 34, createRng(1))
    expect(old).toBeGreaterThan(young)
  })

  it('prices veterans by the square of their level', () => {
    expect(hireCost({ level: 1 })).toBe(35)
    expect(hireCost({ level: 5 })).toBe(95)
    expect(hireCost({ level: 10 })).toBe(283)
  })

  it('starts a village with Lv1 newcomers and gives later visitors their level', () => {
    const start = freshState(3, now)
    expect(start.visitors.every((visitor) => visitor.level === 1)).toBe(true)
    const visitor = generateHero(createRng(4), 'v', 0, 0.5, 'warrior')
    expect(visitor.training).toBe(visitor.level - 1)
  })

  it('a small town draws no veterans it could not pay for', () => {
    let state = freshState(5, now)
    for (let day = 0; day < 30; day += 1) {
      state = reduce({ ...state, innDay: undefined }, { type: 'catchUp', now: state.lastTickAt + 1000 })
      // Town Lv1: up to Lv3, so every visitor costs no more than the starting gold.
      expect(state.visitors.every((visitor) => visitor.level <= 3)).toBe(true)
      expect(state.visitors.every((visitor) => hireCost(visitor) <= progression.startGold)).toBe(true)
    }
    const veteran = generateHero(createRng(4), 'v', 0, 0.5, 'warrior', 0, false, false, 1, undefined, 5)
    expect(veteran.level).toBeLessThanOrEqual(5)
    expect(veteran.training).toBe(veteran.level - 1)
  })

  it('lets a full village call new visitors by ad five times a day', () => {
    const day = new Date(2026, 11, 7, 15).getTime()
    let state = { ...freshState(5, day), lastTickAt: day }
    for (let index = 0; index < 5; index += 1) {
      const before = state.visitorNonce
      state = reduce(state, { type: 'adReward', placement: 'inn', now: day })
      expect(state.notice).toBeNull()
      expect(state.visitorNonce).toBe(before + 1)
    }
    expect(reduce(state, { type: 'adReward', placement: 'inn', now: day }).notice).toBe('adLimit')
  })

  it('sometimes brings a young prospect in the day\'s batch', () => {
    let prospects = 0
    let state = freshState(11, now)
    for (let day = 0; day < 200; day += 1) {
      state = reduce({ ...state, innDay: undefined }, { type: 'catchUp', now: state.lastTickAt + 1000 })
      const young = state.visitors.filter((visitor) => visitor.prospect)
      if (young.length) {
        prospects += 1
        expect(young[0]!.age).toBeLessThanOrEqual(growthRules.prospect.ageMax)
      }
    }
    expect(prospects / 200).toBeGreaterThan(0.1)
    expect(prospects / 200).toBeLessThan(0.3)
  })
})

describe('awakening and promotion', () => {
  it('raises the main stats from Lv5 as a hero levels with the village', () => {
    const start = hero('a', 'warrior', 4)
    const [first, second] = mainStats('warrior')
    const grown = gainXp(start, xpToNext(4) + xpToNext(5))
    expect(grown.level).toBe(6)
    expect(grown.potentials[first!]).toBe(start.potentials[first!] + 2)
    expect(grown.potentials[second!]).toBe(start.potentials[second!] + 2)
    expect(grown.awakened).toBeGreaterThan(0)
    expect(grown.stats[first!]).toBeGreaterThan(start.stats[first!])
  })

  it('awakens a prospect sooner and faster, an older hero slower', () => {
    const xp = 2 * progression.xpPerLevel + 3 * progression.xpPerLevel + 4 * progression.xpPerLevel
    const young = gainXp(hero('p', 'mage', 2, { prospect: true }), xp)
    const plain = gainXp(hero('q', 'mage', 2), xp)
    expect(young.awakened ?? 0).toBeGreaterThan(plain.awakened ?? 0)
    const many = 30 * 31 * progression.xpPerLevel
    const old = gainXp(hero('o', 'mage', 1, { age: 33 }), many)
    const mid = gainXp(hero('m', 'mage', 1), many)
    expect(old.awakened ?? 0).toBeLessThan(mid.awakened ?? 0)
  })

  it('stops awakening at the level the potential reaches', () => {
    const start = hero('c', 'warrior', 1, { potential: 50 })
    const top = awakenTop(start)
    expect(top).toBe(levelLimit(50))
    const atTop = awaken(start, 1, top)
    expect(awaken(start, 1, 150).potentials).toEqual(atTop.potentials)
    expect(awaken(atTop, top, top + 40)).toBe(atTop)
  })

  it('takes back awakening a save-33 hero got past the limit', () => {
    const start = hero('t', 'warrior', 1, { potential: 50 })
    const [first] = mainStats('warrior')
    const top = awakenTop(start)
    let over = { ...start, level: 80, awakened: 0, potentials: { ...start.potentials } }
    for (let level = 6; level <= 80; level += 1) { over.potentials[first!] += 1; over.awakened += 1 }
    const trimmed = trimAwakening(over)
    expect(trimmed.potentials[first!]).toBeLessThan(over.potentials[first!])
    expect(trimmed.potentials[first!]).toBeGreaterThanOrEqual(start.potentials[first!])
    expect(trimAwakening(hero('u', 'warrior', top, { potential: 50, awakened: 5 })).awakened).toBe(5)
    const saved = JSON.parse(JSON.stringify({ ...freshState(2, now), roster: [over], version: 33 }))
    const loaded = migrate(saved, now)
    expect(loaded.roster[0]!.potentials[first!]).toBe(trimmed.potentials[first!])
    expect(migrate(JSON.parse(JSON.stringify(loaded)), now).roster[0]!.potentials).toEqual(loaded.roster[0]!.potentials)
  })

  it('names each class gift apart from the potential every class gains, in every language (2026-12-21)', async () => {
    for (const lang of ['ko', 'en', 'ja']) {
      const { growth } = (await import(`../locales/${lang}.json`)).default as { growth: { effect: Record<string, string> } }
      for (const id of Object.keys(growthRules.promotion.effects)) {
        const line = growth.effect[id]!
        expect(promotionGift(line), `${lang} ${id}`).not.toBe(line)
        expect(promotionGift(line).length, `${lang} ${id}`).toBeGreaterThan(3)
      }
    }
  })

  it('promotes a seasoned hero for valour and gold, once', () => {
    const veteran = hero('v', 'cleric', 20, { deeds: { bossKills: 10 } })
    const base = freshState(2, now)
    const state: GameState = { ...base, gold: 1000, vault: { ...base.vault, valor: 50 }, roster: [veteran] }
    const done = reduce(state, { type: 'promoteHero', heroId: 'v' })
    const after = done.roster[0]!
    expect(after.promoted).toBe(true)
    expect(after.potentials.wis).toBe(veteran.potentials.wis + growthRules.promotion.potentials)
    expect(done.gold).toBe(1000 - growthRules.promotion.cost.gold)
    expect(heroSkillEffects(after).heal - heroSkillEffects(veteran).heal).toBeCloseTo((promotionEffect(after) as { heal: number }).heal)
    expect(reduce(done, { type: 'promoteHero', heroId: 'v' }).notice).toBe('locked')
    expect(reduce({ ...state, roster: [hero('n', 'cleric', 19, { deeds: { bossKills: 10 } })] }, { type: 'promoteHero', heroId: 'n' }).notice).toBe('locked')
    expect(reduce({ ...state, gold: 10 }, { type: 'promoteHero', heroId: 'v' }).notice).toBe('resources')
  })

  it('gives heroes from an older save the awakening their levels earned, once', () => {
    const old = hero('h', 'warrior', 12)
    const state = { ...freshState(2, now), roster: [old] }
    const saved = JSON.parse(JSON.stringify({ ...state, version: 32 }))
    const loaded = migrate(saved, now)
    const [first] = mainStats('warrior')
    expect(loaded.roster[0]!.potentials[first!]).toBeGreaterThan(old.potentials[first!])
    const again = migrate(JSON.parse(JSON.stringify(loaded)), now)
    expect(again.roster[0]!.potentials).toEqual(loaded.roster[0]!.potentials)
  })
})

describe('calling new visitors', () => {
  it('is free for a small village, gold as it fills, an ad once full', () => {
    expect(refreshPrice(0)).toMatchObject({ gold: 0, ad: false })
    expect(refreshPrice(3).gold).toBe(20)
    expect(refreshPrice(5).gold).toBe(80)
    expect(refreshPrice(7).gold).toBe(160)
    expect(refreshPrice(8)).toMatchObject({ ad: true, daily: 5 })
  })
})

describe('an older save at the inn', () => {
  it('gets a fresh batch of visitors right away', () => {
    const state = freshState(4, now)
    const saved = JSON.parse(JSON.stringify({ ...state, version: 32 }))
    delete saved.innDay
    const loaded = reduce(migrate(saved, now), { type: 'catchUp', now: now + 1000 })
    expect(loaded.innDay).toBeDefined()
    expect(loaded.visitors.some((visitor) => !state.visitors.some(({ id }) => id === visitor.id))).toBe(true)
  })
})

describe('village posts', () => {
  const vet = (id: string, classId: ClassId, level: number) => hero(id, classId, level)

  it('lets a captain in the party lift everyone a little', () => {
    const base = freshState(5, now)
    const captain = vet('c', 'warrior', 12)
    const mate = vet('m', 'cleric', 12)
    const state: GameState = { ...base, roster: [captain, mate], presets: base.presets.map((preset, index) => (index === 0 ? { ...preset, slots: [{ id: 'c', row: 'front' as const }, { id: 'm', row: 'back' as const }] } : preset)) }
    const preset = state.presets[0]!.id
    const named = reduce(state, { type: 'setCaptain', presetId: preset, heroId: 'c' })
    expect(named.presets[0]!.captainId).toBe('c')
    expect(reduce(state, { type: 'setCaptain', presetId: preset, heroId: 'nobody' }).notice).toBe('missing')
    const young = { ...state, roster: [vet('c', 'warrior', 5), mate] }
    expect(reduce(young, { type: 'setCaptain', presetId: preset, heroId: 'c' }).notice).toBe('locked')
    const unit = createHeroUnit({ hero: captain, row: 'front', captain: true }, 0)
    const plain = createHeroUnit({ hero: captain, row: 'front' }, 0)
    expect(unit.partyAttack - plain.partyAttack).toBeCloseTo(postRules.captain.partyAttack)
  })

  // Only a retired hero coaches (2026-12-01).
  it('lets a retired coach speed training for the others', () => {
    const base = freshState(5, now)
    const coach = vet('k', 'warrior', 16)
    const serving = vet('s', 'warrior', 16)
    const pupil = vet('p', 'mage', 2)
    const state: GameState = { ...base, buildings: { ...base.buildings, training: 1 }, roster: [serving, pupil, vet('x', 'cleric', 9)], retirees: [{ hero: coach, retiredYear: 1, building: null }] }
    const plainXp = drillXp(state, pupil)
    const plainTime = drillTime(state)
    expect(reduce(state, { type: 'setPost', post: 'coach', heroId: 's' }).notice).toBe('missing')
    const coached = reduce(state, { type: 'setPost', post: 'coach', heroId: 'k' })
    expect(coached.posts?.coach).toBe('k')
    expect(drillXp(coached, pupil)).toBeGreaterThan(plainXp)
    expect(drillTime(coached)).toBeLessThan(plainTime)
    // A serving coach from an older save steps down when it opens.
    const old = migrate(JSON.parse(JSON.stringify({ ...state, posts: { coach: 's' } })), now)
    expect(old.posts?.coach).toBeUndefined()
  })

  it('lets a talent manager bring one more visitor a day', () => {
    const base = freshState(5, now)
    const scout = vet('s', 'bard', 16)
    const state: GameState = { ...base, roster: [scout], innDay: undefined }
    const plain = reduce(state, { type: 'catchUp', now: now + 1000 })
    const managed = reduce(reduce(state, { type: 'setPost', post: 'talent', heroId: 's' }), { type: 'catchUp', now: now + 1000 })
    expect(managed.visitors.length).toBe(plain.visitors.length + postRules.talent.extraVisitors)
  })
})

describe('visitors with a story', () => {
  it('now and then brings someone who came for one of the heroes', () => {
    const base = freshState(6, now)
    const roster = [hero('a', 'warrior', 8), hero('b', 'cleric', 8), hero('c', 'mage', 8)]
    let state: GameState = { ...base, roster }
    let stories = 0
    for (let day = 0; day < 200; day += 1) {
      state = reduce({ ...state, innDay: undefined }, { type: 'catchUp', now: state.lastTickAt + 1000 })
      const linked = state.visitors.filter((visitor) => visitor.story)
      if (linked.length) {
        stories += 1
        expect(roster.some((entry) => entry.id === linked[0]!.story!.heroId)).toBe(true)
      }
    }
    expect(stories / 200).toBeGreaterThan(0.05)
    expect(stories / 200).toBeLessThan(0.2)
  })

  it('brings them together when hired: a bond, joy and a line in both chronicles', () => {
    const base = freshState(6, now)
    const host = hero('h', 'warrior', 8)
    const visitor = { ...hero('v', 'cleric', 3), story: { heroId: 'h', kind: 'sibling' as const } }
    const state: GameState = { ...base, gold: 1000, roster: [host], visitors: [visitor] }
    const hired = reduce(state, { type: 'hire', id: 'v', now })
    const bond = hired.bonds.find((entry) => [entry.a, entry.b].includes('h') && [entry.a, entry.b].includes('v'))
    expect(bond?.affinity).toBe(growthRules.story.affinity.sibling)
    expect(hired.roster.find((entry) => entry.id === 'h')!.chronicle?.at(-1)).toMatchObject({ kind: 'reunion' })
    expect(hired.roster.find((entry) => entry.id === 'v')!.chronicle?.at(-1)).toMatchObject({ kind: 'reunion' })
  })
})

describe('a tank and a healer at the inn (2026-11-30)', () => {
  const day = (state: GameState) => reduce({ ...state, innDay: undefined }, { type: 'catchUp', now: state.lastTickAt + 1000 })
  const classes = (state: GameState) => state.visitors.map((visitor) => visitor.classId)

  it('come with every day while the village has fewer than three of each', () => {
    let state: GameState = { ...freshState(11, now), roster: [hero('w', 'warrior', 3), hero('w2', 'warrior', 3), hero('c', 'cleric', 3), hero('c2', 'cleric', 3), hero('m', 'mage', 3)] }
    for (let index = 0; index < 5; index += 1) {
      state = day(state)
      expect(classes(state)).toEqual(expect.arrayContaining(['warrior', 'cleric']))
    }
    // A call for new visitors brings them too.
    const called = reduce(state, { type: 'innRefresh' })
    expect(called.notice).toBeNull()
    expect(classes(called)).toEqual(expect.arrayContaining(['warrior', 'cleric']))
  })

  it('leave the day to chance once there are three of each', () => {
    const roster = [hero('w1', 'warrior', 3), hero('w2', 'warrior', 3), hero('w3', 'warrior', 3), hero('c1', 'cleric', 3), hero('c2', 'cleric', 3), hero('c3', 'cleric', 3)]
    let state: GameState = { ...freshState(11, now), roster }
    let without = 0
    for (let index = 0; index < 12; index += 1) {
      state = day(state)
      if (!classes(state).includes('warrior') || !classes(state).includes('cleric')) without += 1
    }
    expect(without).toBeGreaterThan(0)
  })
})
