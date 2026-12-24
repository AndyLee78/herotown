import { describe, expect, it } from 'vitest'
import { familyRules, maxAge } from './data'
import { freshState, migrate, reduce, type GameState } from './game'
import { createHero } from './hero'
import { passingNews } from './passing'
import type { Gear, Hero } from './types'

// Docs/generations.md: a hero who dies for good is told of in a window.

const now = 1_700_000_000_000
const potentials = { str: 12, agi: 12, vit: 12, int: 12, wil: 12, wis: 12 }

function hero(id: string, extra: Partial<Hero> = {}): Hero {
  return { ...createHero({ id, name: id, gender: 'male', classId: 'warrior', age: 30, potentials, personality: 'timid' }), ...extra }
}

// One second of play before the next birthdays.
function town(): GameState {
  const base = freshState(5, now)
  const old = hero('old', { age: maxAge - 1, spouseId: 'wife', level: familyRules.legendLevel })
  const sword = { ...old.gear[0]!, id: 'sword', recipeId: 'iron_sword' } as Gear
  return {
    ...base,
    roster: [hero('wife', { spouseId: 'old' }), hero('kid', { parents: ['old', 'wife'] }), hero('pal')],
    retirees: [{ hero: { ...old, gear: [sword] }, retiredYear: 1, building: 'inn' }],
    posts: { ...base.posts, coach: 'old' },
    aging: { ms: familyRules.ageEveryMs - 1000, turns: 0 },
  }
}
const later = (state: GameState, ms = 1000) => reduce(state, { type: 'catchUp', now: now + ms, live: true, open: true })

describe('news of a hero who passed away', () => {
  it('says who died, what they left, who is left and which post is empty', () => {
    const after = later(town())
    const [news, ...rest] = passingNews(after)
    expect(rest).toEqual([])
    expect(news).toMatchObject({ id: 'old', retired: true, post: 'inn', coach: true, legend: true, vacant: true })
    expect(news?.grave).toMatchObject({ cause: 'oldAge', age: maxAge })
    expect(news?.gear.map(({ id }) => id)).toEqual(['sword'])
    expect(news?.family.map(({ id }) => id)).toEqual(['wife', 'kid'])
  })

  it('waits through a save and time away until it is read', () => {
    const saved = migrate(JSON.parse(JSON.stringify(later(town()))), now + 2000)
    const back = reduce(saved, { type: 'catchUp', now: now + 6 * 3_600_000 })
    expect(back.absence).not.toBeNull()
    const closed = reduce(back, { type: 'dismissAbsence' })
    expect(passingNews(closed)).toHaveLength(1)
    const read = reduce(closed, { type: 'dismissPassings' })
    expect(passingNews(read)).toEqual([])
    expect(read.graveyard).toHaveLength(1)
  })

  it('tells of a hero lost for good on a trip once, not again as a casualty', () => {
    const base = town()
    const report = { victory: false, defeatReason: 'wiped' as const, ticks: 1, floorsCleared: 0, gold: 0, xp: 0, units: [], log: [], conditions: [{ id: 'pal', condition: 'dead' as const, fatigue: 0 }] }
    const trip = { id: 'e1', presetId: 'p1', dungeonId: 'abandoned_mine', heroIds: ['pal'], seed: 1, report, departAt: now - 9000, battleAt: now - 5000, battleEndAt: now - 3000, returnAt: now + 100 }
    const after = later({ ...base, retirees: [], roster: base.roster.map((entry) => (entry.id === 'pal' ? { ...entry, deaths: 1 } : entry)), expeditions: [trip] }, 500)
    expect(passingNews(after)).toEqual([expect.objectContaining({ id: 'pal', dungeonId: 'abandoned_mine' })])
    expect(after.casualties).toEqual([expect.objectContaining({ heroId: 'pal', kind: 'lost' })])
    expect(reduce(after, { type: 'dismissPassings' }).casualties).toEqual([])
  })

  it('keeps their story, personality and nickname on the stone, through a save', () => {
    const base = town()
    const story = [{ at: now - 9000, kind: 'joined' as const, params: { age: 20, level: 1 } }]
    const after = later({ ...base, retirees: base.retirees.map((entry) => ({ ...entry, hero: { ...entry.hero, nickname: 'Gramps', chronicle: story } })) })
    const kept = { nickname: 'Gramps', personality: 'timid', chronicle: story }
    expect(after.graveyard[0]).toMatchObject(kept)
    expect(migrate(JSON.parse(JSON.stringify(after)), now + 2000).graveyard[0]).toMatchObject(kept)
    const broken = { ...after, graveyard: [{ ...after.graveyard[0], nickname: 3, personality: 'nobody', chronicle: 'x' }] }
    const read = migrate(JSON.parse(JSON.stringify(broken)), now + 2000).graveyard[0]
    expect([read?.nickname, read?.personality, read?.chronicle]).toEqual([undefined, undefined, undefined])
  })

  it('reads older saves and drops broken entries', () => {
    const base = town()
    expect(migrate(JSON.parse(JSON.stringify(base)), now).passings).toBeUndefined()
    expect(migrate({ ...JSON.parse(JSON.stringify(base)), passings: [null, { id: 3 }, { id: 'x', at: now }] }, now).passings).toHaveLength(1)
  })
})
