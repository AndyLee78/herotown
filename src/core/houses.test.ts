import { describe, expect, it } from 'vitest'
import { familyRules } from './data'
import { freshState, reduce, type GameState } from './game'
import { createHero } from './hero'
import { dissolveTerms, estateCost, hasBed, houseFame, houseRules, housing, houseStage, plotCount } from './houses'
import type { Hero } from './types'
import { openAll } from './unlocks'
import { villageRules } from './data'

// Town level fame thresholds come from the data (Docs/unlock.md U6 raised the early ones).
const fameFor = (level: number) => villageRules.levels.find((entry) => entry.level === level)!.fame

// Feature tests start with the whole unlock chain open (Docs/unlock.md).
const openFresh = (seed: number, at: number) => openAll(freshState(seed, at))

// Houses, estates and the family district (Docs/bloodline.md 5, stage G2).

const stats = { str: 12, agi: 12, vit: 12, int: 12, wil: 12, wis: 12 }
const person = (id: string, gender: 'male' | 'female', extra: Partial<Hero> = {}): Hero =>
  ({ ...createHero({ id, name: id, gender, classId: 'warrior', age: 25, potentials: stats, potential: 50 }), ...extra })

function village(fame: number, roster: Hero[]): GameState {
  const base = openFresh(1, 0)
  return { ...base, fame, gold: 100_000, roster, materials: { wood: 99_999, stone: 99_999, iron: 99_999, bone: 99_999, herb: 99_999, crystal: 99_999 }, visitors: [] }
}

const couple = () => [person('arn', 'male', { spouseId: 'bea' }), person('bea', 'female', { spouseId: 'arn' })]

describe('houses', () => {
  it('open the district at town Lv4 with more plots as the town grows', () => {
    expect(plotCount(village(0, []))).toBe(0)
    expect(plotCount(village(fameFor(4), []))).toBe(2)
    expect(plotCount({ ...village(1250, []), promoted: 10 })).toBe(7)
    const shut = reduce(village(fameFor(3), couple()), { type: 'foundHouse', heroId: 'arn', crest: { color: 0, pattern: 'lion' }, bloodline: 'steel', now: 0 })
    expect(shut.notice).toBe('locked')
  })

  it('let a married man found a house with a crest and a bloodline', () => {
    const state = reduce(village(fameFor(4), couple()), { type: 'foundHouse', heroId: 'arn', crest: { color: 2, pattern: 'tree' }, bloodline: 'grove', now: 5 })
    expect(state.notice).toBeNull()
    expect(state.houses).toHaveLength(1)
    expect(state.houses[0]).toMatchObject({ name: 'arn', bloodline: 'grove', plot: 0, estate: 0 })
    expect(state.roster.find((hero) => hero.id === 'arn')?.family).toBe('arn')
    expect(state.gold).toBe(100_000 - houseRules.found.gold)
    // Not twice, not a wife, not dragon blood at founding.
    expect(reduce(state, { type: 'foundHouse', heroId: 'arn', crest: { color: 0, pattern: 'lion' }, bloodline: 'steel', now: 6 }).notice).toBe('missing')
    expect(reduce(village(fameFor(4), couple()), { type: 'foundHouse', heroId: 'bea', crest: { color: 0, pattern: 'lion' }, bloodline: 'steel', now: 6 }).notice).toBe('missing')
    expect(reduce(village(fameFor(4), couple()), { type: 'foundHouse', heroId: 'arn', crest: { color: 0, pattern: 'lion' }, bloodline: 'dragon', now: 6 }).notice).toBe('missing')
    const single = village(fameFor(4), [person('cal', 'male')])
    expect(reduce(single, { type: 'foundHouse', heroId: 'cal', crest: { color: 0, pattern: 'lion' }, bloodline: 'steel', now: 6 }).notice).toBe('missing')
  })

  it('build the estate on its own work slot and give the house its beds', () => {
    let state = reduce(village(fameFor(4), couple()), { type: 'foundHouse', heroId: 'arn', crest: { color: 1, pattern: 'sun' }, bloodline: 'steel', now: 0 })
    const id = state.houses[0]!.id
    state = reduce(state, { type: 'buildEstate', houseId: id, now: 0 })
    expect(state.estateWork).toMatchObject({ houseId: id })
    expect(reduce(state, { type: 'buildEstate', houseId: id, now: 1 }).notice).toBe('building')
    // A village building can still go up at the same time.
    expect(reduce(state, { type: 'build', id: 'tavern', now: 1 }).construction).not.toBeNull()
    state = reduce(state, { type: 'catchUp', now: estateCost(1)!.ms + 1 })
    expect(state.estateWork).toBeNull()
    expect(state.houses[0]!.estate).toBe(1)
    const beds = housing(state)
    expect(beds.estates[id]).toEqual({ used: 2, total: estateCost(1)!.beds })
    expect(beds.common.used).toBe(0)
  })

  it('send a full estate overflow to the village houses and keep visitors there', () => {
    let state = reduce(village(fameFor(4), couple()), { type: 'foundHouse', heroId: 'arn', crest: { color: 1, pattern: 'sun' }, bloodline: 'steel', now: 0 })
    state = { ...state, houses: state.houses.map((house) => ({ ...house, estate: 1 })) }
    const kids = Array.from({ length: 4 }, (_, index) => person(`k${index}`, 'male', { family: 'arn', parents: ['bea', 'arn'], age: 3 }))
    state = { ...state, roster: [...state.roster, ...kids] }
    const beds = housing(state)
    expect(beds.estates[state.houses[0]!.id]!.used).toBe(estateCost(1)!.beds)
    expect(beds.common.used).toBe(6 - estateCost(1)!.beds)
    const crowded = { ...state, roster: [...state.roster, ...Array.from({ length: 10 }, (_, index) => person(`v${index}`, 'male'))] }
    expect(hasBed(crowded)).toBe(beds.common.used + 10 < beds.common.total)
  })

  it('dissolve to free the plot, keep people and line, and pay half the estate back', () => {
    let state = reduce(village(fameFor(4), couple()), { type: 'foundHouse', heroId: 'arn', crest: { color: 1, pattern: 'sun' }, bloodline: 'steel', now: 0 })
    const id = state.houses[0]!.id
    const working = reduce(state, { type: 'buildEstate', houseId: id, now: 0 })
    expect(reduce(working, { type: 'dissolveHouse', houseId: id })).toMatchObject({ notice: 'building', houses: working.houses })
    state = { ...state, houses: state.houses.map((house) => ({ ...house, estate: 2 })) }
    const gone = reduce(state, { type: 'dissolveHouse', houseId: id })
    expect(gone.notice).toBeNull()
    expect(gone.houses).toEqual([])
    expect(gone.layout.estates).toEqual([])
    expect(gone.gold - state.gold).toBe(Math.floor((estateCost(1)!.gold + estateCost(2)!.gold) / 2))
    expect(gone.materials.wood - state.materials.wood).toBe(Math.floor((estateCost(1)!.wood + estateCost(2)!.wood) / 2))
    expect(gone.roster.find((hero) => hero.id === 'arn')).toMatchObject({ family: 'arn', spouseId: 'bea', blood: { main: { id: 'steel' } } })
    const found = (bloodline: 'steel' | 'grove') => reduce(gone, { type: 'foundHouse', heroId: 'arn', crest: { color: 1, pattern: 'sun' }, bloodline, now: 9 })
    expect(found('grove').notice).toBe('missing')
    expect(found('steel').houses).toHaveLength(1)
    expect(found('steel').houses[0]!.estate).toBe(0)
  })

  it('cannot dissolve while its people would have no bed', () => {
    let state = reduce(village(fameFor(4), couple()), { type: 'foundHouse', heroId: 'arn', crest: { color: 1, pattern: 'sun' }, bloodline: 'steel', now: 0 })
    state = { ...state, houses: state.houses.map((house) => ({ ...house, estate: 1 })) }
    const { total } = housing(state).common
    state = { ...state, roster: [...state.roster, ...Array.from({ length: total - 1 }, (_, index) => person(`v${index}`, 'male'))] }
    expect(dissolveTerms(state, state.houses[0]!).short).toBe(1)
    expect(reduce(state, { type: 'dissolveHouse', houseId: state.houses[0]!.id })).toMatchObject({ notice: 'beds', houses: state.houses })
  })

  it('grow the crest stage from fame, capped by the estate', () => {
    let state = reduce(village(fameFor(4), couple()), { type: 'foundHouse', heroId: 'arn', crest: { color: 1, pattern: 'sun' }, bloodline: 'steel', now: 0 })
    const house = () => state.houses[0]!
    expect(houseStage(state, house())).toBe(0)
    state = { ...state, houses: state.houses.map((entry) => ({ ...entry, estate: 5 })) }
    expect(houseStage(state, house())).toBe(1)
    const grown = Array.from({ length: 4 }, (_, index) => person(`g${index}`, 'male', { family: 'arn', parents: ['bea', 'arn'], age: familyRules.adultAge + 1, clears: ['hill_cave', 'dragon_nest'] }))
    state = { ...state, roster: [...state.roster, ...grown] }
    const fame = houseFame(state, house())
    expect(fame).toMatchObject({ births: 4, adults: 4 })
    expect(fame.feats).toBe(1 + 7)
    expect(fame.total).toBe(4 * houseRules.fame.birth + 4 * houseRules.fame.adult + 8 * houseRules.fame.perTier)
    expect(houseStage(state, house())).toBe(houseRules.stages.filter((need) => fame.total >= need).length)
    state = { ...state, houses: state.houses.map((entry) => ({ ...entry, estate: 1 })) }
    expect(houseStage(state, house())).toBe(1)
  })
})
