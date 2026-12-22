import { describe, expect, it } from 'vitest'
import { familyRules, lifeRules, retirementRules, smithRules, timeRules, villageRules } from './data'
import { bestPost, betterKeeper, compareKeepers, comparePosts, postBonus, shownBonus } from './retiree'
import { freshState, migrate, reduce, retireeBonus, retirementAdvised, retreatRoom, type GameState } from './game'
import { withAge } from './hero'
import { sendOffNotes } from './sendOff'

const now = 1_700_000_000_000

// One hired hero, aged as asked, sitting in the first preset.
function withHero(age: number): { state: GameState; id: string } {
  const start = freshState(4, now)
  const hired = reduce(start, { type: 'hire', id: start.visitors[0]?.id ?? '', now })
  const hero = hired.roster[0]
  if (!hero) throw new Error('expected a hero')
  const aged = { ...hired, roster: [withAge(hero, age)], buildings: { ...hired.buildings, retreat: 1 } }
  return { state: reduce(aged, { type: 'add', id: hero.id }), id: hero.id }
}

describe('retirement', () => {
  it('needs a free room at the retreat (2026-12-21)', () => {
    const { state, id } = withHero(52)
    expect(reduce({ ...state, buildings: { ...state.buildings, retreat: 0 } }, { type: 'retire', id }).notice).toBe('noRetreat')
    expect(retreatRoom(state)).toEqual({ used: 0, total: retirementRules.room[0] })
    expect(retreatRoom({ ...state, buildings: { ...state.buildings, retreat: 5 } }).total).toBe(20)
    const old = state.retirees.length === 0 ? Array.from({ length: retirementRules.room[0]! }, (_, index) => ({ hero: { ...state.roster[0]!, id: `old${index}` }, retiredYear: 1, building: null })) : []
    const full = { ...state, retirees: old }
    expect(reduce(full, { type: 'retire', id }).notice).toBe('retreatFull')
    // Those who retired before the retreat stay, even past its rooms.
    expect(reduce({ ...full, buildings: { ...full.buildings, retreat: 0 } }, { type: 'catchUp', now: full.lastTickAt + 1000, live: true }).retirees).toHaveLength(old.length)
  })

  it('sends a retiree away for good: room, gear, coach and marriage (2026-12-21)', () => {
    const { state, id } = withHero(52)
    const partner = { ...state.roster[0]!, id: 'partner', name: 'Partner', spouseId: id, gear: [] }
    const gear = { ...state.roster[0]!.gear[0]!, id: 'kept', recipeId: 'ironSword' }
    const old = { ...state.roster[0]!, spouseId: 'partner', level: 60, gear: [...state.roster[0]!.gear, gear] }
    const home: GameState = { ...state, roster: [partner], retirees: [{ hero: old, retiredYear: 1, building: 'inn' }], posts: { coach: id } }
    expect(sendOffNotes(home, id)).toEqual({ notes: ['legend', 'spouse', 'post', 'coach'], gear: 1 })
    const after = reduce(home, { type: 'sendOff', id })
    expect(after.retirees).toEqual([])
    expect(retreatRoom(after).used).toBe(0)
    expect(after.graveyard).toEqual(home.graveyard)
    expect(after.posts?.coach).toBeUndefined()
    expect(after.stash.length).toBe(home.stash.length + 1)
    expect(after.stash.at(-1)?.heirloom?.ownerId).toBe(id)
    expect(after.roster[0]?.spouseId).toBeUndefined()
    // Only retirees, and only once.
    expect(reduce(after, { type: 'sendOff', id }).notice).toBe('missing')
    expect(reduce(home, { type: 'sendOff', id: 'partner' }).notice).toBe('missing')
  })

  it('advises retirement from the advise age', () => {
    const { state } = withHero(retirementRules.adviseAge)
    const hero = state.roster[0]
    if (!hero) throw new Error('expected a hero')
    expect(retirementAdvised(hero)).toBe(true)
    expect(retirementAdvised(withAge(hero, retirementRules.adviseAge - 1))).toBe(false)
  })

  it('refuses heroes younger than the minimum age', () => {
    const { state, id } = withHero(retirementRules.minAge - 1)
    expect(reduce(state, { type: 'retire', id }).notice).toBe('tooYoung')
  })

  it('moves a hero out of the roster and presets, stops wages and keeps ageing', () => {
    const { state, id } = withHero(52)
    const retired = reduce(state, { type: 'retire', id })
    expect(retired.roster).toHaveLength(0)
    expect(retired.presets[0]?.slots).toEqual([])
    expect(retired.retirees.map((retiree) => retiree.hero.id)).toEqual([id])
    expect(retired.retirees[0]?.retiredYear).toBe(retired.calendar.year)
    const nearSpring = { ...retired, calendar: { year: 1, season: 'winter' as const, intoSeasonMs: timeRules.seasonMs - 1000 } }
    const nextYear = reduce({ ...nearSpring, aging: { ms: familyRules.ageEveryMs - 1000, turns: 0 } }, { type: 'catchUp', now: nearSpring.lastTickAt + 2000, live: true })
    expect(nextYear.gold).toBe(nearSpring.gold)
    expect(nextYear.retirees[0]?.hero.age).toBe(53)
  })

  it('will not retire a hero who is away on an expedition', () => {
    const { state, id } = withHero(52)
    const out = reduce(state, { type: 'depart', now, confirm: true })
    expect(out.expeditions).toHaveLength(1)
    expect(reduce(out, { type: 'retire', id }).notice).toBe('busyHero')
  })

  it('puts one retiree on each building post', () => {
    const { state, id } = withHero(52)
    let retired = reduce(state, { type: 'retire', id })
    retired = reduce(retired, { type: 'assignRetiree', id, building: 'smith' })
    expect(retireeBonus(retired, 'smith')).toBe(postBonus(retired.retirees[0]!.hero, 'smith'))
    expect(retireeBonus(retired, 'temple')).toBe(0)
    const second = { ...retired, retirees: [...retired.retirees, { ...retired.retirees[0]!, hero: { ...retired.retirees[0]!.hero, id: 'other' }, building: null }] }
    expect(reduce(second, { type: 'assignRetiree', id: 'other', building: 'smith' }).notice).toBe('postTaken')
    // Asked to swap, the keeper steps down and the other takes over (2026-12-22).
    const swapped = reduce(second, { type: 'assignRetiree', id: 'other', building: 'smith', swap: true })
    expect(swapped.notice).toBeNull()
    expect(swapped.retirees.map((retiree) => retiree.building)).toEqual([null, 'smith'])
    const moved = reduce(retired, { type: 'assignRetiree', id, building: null })
    expect(retireeBonus(moved, 'smith')).toBe(0)
  })

  it('compares retirees with the keepers of today (2026-12-22)', () => {
    const { state } = withHero(52)
    const person = (id: string, value: number) => ({ ...state.roster[0]!, id, stats: { str: value, agi: value, vit: value, int: value, wil: value, wis: value } })
    const town: GameState = { ...state, buildings: { ...state.buildings, smith: 1, temple: 1, magic: 0 }, retirees: [
      { hero: person('low', 20), retiredYear: 1, building: 'smith' },
      { hero: person('high', 75), retiredYear: 1, building: 'temple' },
      { hero: person('free', 45), retiredYear: 1, building: null },
    ] }
    const smith = compareKeepers(town, 'smith')
    expect(smith.map((entry) => entry.hero.id)).toEqual(['high', 'free', 'low'])
    expect(smith[2]).toMatchObject({ own: true, gain: 0 })
    expect(smith[1]!.gain).toBeCloseTo(shownBonus(town.retirees[2]!.hero, 'smith') - shownBonus(town.retirees[0]!.hero, 'smith'), 5)
    // Only someone without a post is suggested, and only when it helps.
    expect(betterKeeper(town, 'smith')?.hero.id).toBe('free')
    expect(betterKeeper(town, 'temple')).toBeNull()
    const posts = comparePosts(town, town.retirees[2]!.hero)
    expect(posts.some((entry) => entry.building === 'magic')).toBe(false)
    const at = (building: string) => posts.find((entry) => entry.building === building)!
    expect(at('temple').gain).toBeLessThan(0)
    expect(at('smith').gain).toBeGreaterThan(0)
    expect(posts.indexOf(at('smith'))).toBeLessThan(posts.indexOf(at('temple')))
    expect(comparePosts(town, town.retirees[0]!.hero)[0]).toMatchObject({ building: 'smith', own: true })
  })

  it('gives a bigger bonus the better the keeper is at the job (2026-12-21)', () => {
    const { state, id } = withHero(52)
    const retired = reduce(reduce(state, { type: 'retire', id }), { type: 'assignRetiree', id, building: 'temple' })
    const { from, to, min, max } = retirementRules.ability
    const withStats = (value: number, others = 1): GameState => ({ ...retired, retirees: retired.retirees.map((entry) => ({ ...entry, hero: { ...entry.hero, stats: { str: others, agi: others, vit: others, int: others, wis: value, wil: value } } })) })
    const base = retirementRules.bonus.temple
    // Between the two limits; only the job's stats count.
    expect(retireeBonus(withStats(1, 100), 'temple')).toBeCloseTo(base * min)
    expect(retireeBonus(withStats(35), 'temple')).toBeCloseTo(base)
    expect(retireeBonus(withStats((from + to) / 2), 'temple')).toBeCloseTo(base * (min + max) / 2)
    expect(retireeBonus(withStats(100), 'temple')).toBeCloseTo(base * max)
    // It reaches what the building does: a wound heals sooner under a better keeper.
    const healed = (s: GameState) => reduce({ ...s, gold: 9999, buildings: { ...s.buildings, temple: 1 }, roster: [{ ...s.retirees[0]!.hero, id: 'worker', condition: 'injured' as const }] }, { type: 'treat', id: 'worker', now }).roster[0]!.treatAt!
    expect(healed(withStats(100))).toBeLessThan(healed(withStats(1)))
    // The inn's visitor potential stays whole, and the free job that suits them best is found.
    expect(Number.isInteger(postBonus(withStats(40).retirees[0]!.hero, 'inn'))).toBe(true)
    const free = { ...withStats(60), buildings: { ...retired.buildings, temple: 1, smith: 1, inn: 0 } }
    expect(bestPost(free, free.retirees[0]!.hero)).toBe('temple')
  })

  it('speeds building, treatment and rest, and raises enhance odds', () => {
    const { state, id } = withHero(52)
    const retired = reduce(state, { type: 'retire', id })
    const post = (building: 'hall' | 'temple' | 'house' | 'smith') => reduce(retired, { type: 'assignRetiree', id, building })

    const plain = reduce(retired, { type: 'build', id: 'house', now })
    const fast = reduce(post('hall'), { type: 'build', id: 'house', now })
    expect((fast.construction?.finishAt ?? 0) - now).toBeLessThan((plain.construction?.finishAt ?? 0) - now)

    const tired = (s: GameState) => ({ ...s, roster: [{ ...s.retirees[0]!.hero, id: 'worker', fatigue: 80 }] })
    const rested = reduce(tired(retired), { type: 'catchUp', now: retired.lastTickAt + 1_800_000 })
    const restedWell = reduce(tired(post('house')), { type: 'catchUp', now: retired.lastTickAt + 1_800_000 })
    expect(restedWell.roster[0]!.fatigue).toBeLessThan(rested.roster[0]!.fatigue)

    expect(villageRules.buildings.some((b) => b.id === 'temple')).toBe(true)
    expect(lifeRules.treatMs * (1 - retirementRules.bonus.temple)).toBeLessThan(lifeRules.treatMs)
    expect(retireeBonus(post('smith'), 'smith') + (smithRules.successByLevel[1] ?? 0)).toBeGreaterThan(smithRules.successByLevel[1] ?? 0)
  })

  it('starts older saves with no retirees', () => {
    const old = { ...freshState(1, now), version: 6 } as Record<string, unknown>
    delete old.retirees
    expect(migrate(old, now).retirees).toEqual([])
  })
})
