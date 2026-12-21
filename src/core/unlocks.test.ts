import { describe, expect, it } from 'vitest'
import { classById } from './data'
import { freshState, migrate, reduce, SAVE_VERSION, type GameState } from './game'
import { createHero } from './hero'
import type { ClassId, DungeonReport, Hero } from './types'
import { buildingBlock, cardUnlock, isOpen, isTried, layoutUnlocks, legacyUnlocks, unlockStep, nextUnlock, openAll, openable, readUnlocks, unlockPatienceMs, unlockSpacingMs, unlockSteps, waitingUnlocks } from './unlocks'
import { villageRules } from './data'

// Town level fame thresholds come from the data (Docs/unlock.md U6 raised the early ones).
const fameFor = (level: number) => villageRules.levels.find((entry) => entry.level === level)!.fame

// Content opens one step at a time (Docs/unlock.md, 2026-12-05).

const now = 1_700_000_000_000
const minute = 60_000
const stats = { str: 16, agi: 14, vit: 16, int: 14, wil: 14, wis: 16 }

function hero(id: string, classId: ClassId, extra: Partial<Hero> = {}): Hero {
  const starter = classById(classId).skills[0]!.id
  return { ...createHero({ id, name: id, gender: 'female', classId, age: 25, potentials: stats, level: 1, training: 0, learned: [starter], personality: 'loner' }), skillPoints: 0, ...extra }
}

const tick = (state: GameState, at: number) => reduce(state, { type: 'catchUp', now: at })
const opened = (state: GameState) => unlockSteps.filter((step) => isOpen(state, step.id)).map((step) => step.id)

describe('unlock chain', () => {
  it('opens only the hiring step in a new village', () => {
    const state = tick(freshState(3, now), now + 1000)
    expect(opened(state)).toEqual(['hire'])
    expect(waitingUnlocks(state).map((step) => step.id)).toEqual(['hire'])
    expect(nextUnlock(state)?.id).toBe('expedition')
  })

  it('opens the next step once the waiting one is tried, one at a time', () => {
    let state = tick(freshState(3, now), now + 1000)
    state = { ...state, roster: [hero('a', 'warrior'), hero('b', 'cleric'), hero('c', 'mage')] }
    state = tick(state, now + 2000)
    expect(isTried(state, 'hire')).toBe(true)
    expect(opened(state)).toEqual(['hire', 'expedition'])
    // Still one waiting: nothing else opens on the next tick.
    state = tick(state, now + 3000)
    expect(opened(state)).toEqual(['hire', 'expedition'])
  })

  it('moves on after the patience time even when the waiting step is never tried', () => {
    let state = tick(freshState(3, now), now + 1000)
    state = { ...state, roster: [hero('a', 'warrior'), hero('b', 'cleric'), hero('c', 'mage')] }
    state = tick(state, now + 2000)
    // The expedition step waits; the wish step follows it, so it cannot open yet.
    expect(isOpen(tick(state, now + 2000 + minute), 'wish')).toBe(false)
    // Trying it opens the next step at once.
    const tried = tick({ ...state, history: [{ dungeonId: 'hill_cave' } as DungeonReport] }, now + 2000 + 2 * minute)
    expect(isOpen(tried, 'wish')).toBe(true)
    // Left untried, it lets the next step through after the patience time (U6).
    state = tick(state, now + 2000 + unlockPatienceMs + minute)
    expect(isOpen(state, 'wish')).toBe(true)
    expect(openable({ ...state, unlocks: { ...state.unlocks, wish: { openedAt: now + unlockPatienceMs } } }, now + unlockPatienceMs + 5 * minute)).toBeUndefined()
  })

  it('lets the steps after an untried one open once the patience time has passed (U6)', () => {
    const done = { openedAt: now, triedAt: now }
    const before = unlockSteps.slice(0, unlockSteps.findIndex((step) => step.id === 'achievements')).map((step) => step.id)
    const unlocks = { ...Object.fromEntries(before.map((id) => [id, done])), achievements: { openedAt: now } }
    const state = { ...freshState(3, now), unlocks }
    // The step listed next (arranging the town since L7) waits, then opens.
    expect(isOpen(tick(state, now + minute), 'arrange')).toBe(false)
    expect(isOpen(tick(state, now + unlockPatienceMs + minute), 'arrange')).toBe(true)
  })

  it('skips a step whose need is not met and opens a later one', () => {
    const done = { openedAt: now, triedAt: now }
    const unlocks = Object.fromEntries(['hire', 'expedition', 'wish', 'build', 'chapter'].map((id) => [id, done]))
    // Town 2 opens the guild and smith; nobody is hurt or level 3 yet.
    const state = { ...freshState(3, now), fame: fameFor(2), unlocks }
    const first = tick(state, now + 1000)
    expect(opened(first).slice(5)).toEqual(['guild'])
    // Not within the spacing after the guild opened (U6)...
    expect(isOpen(tick({ ...first, unlocks: { ...first.unlocks, guild: done } }, now + 2000), 'smith')).toBe(false)
    // ...but once it has passed.
    const second = tick({ ...first, unlocks: { ...first.unlocks, guild: done } }, now + 1000 + unlockSpacingMs)
    expect(isOpen(second, 'smith')).toBe(true)
    expect(isOpen(second, 'skills')).toBe(false)
    expect(isOpen(second, 'temple')).toBe(false)
  })

  it('opens the hall of fame only once the village has a legend (2026-12-11)', () => {
    const done = { openedAt: now, triedAt: now }
    const before = unlockSteps.slice(0, unlockSteps.findIndex((step) => step.id === 'legends'))
    const unlocks = Object.fromEntries(before.map((step) => [step.id, done]))
    const state: GameState = { ...freshState(3, now), fame: fameFor(10), unlocks, roster: [hero('a', 'warrior', { level: 29 })] }
    const at = now + unlockSpacingMs + 1000
    expect(isOpen(tick(state, at), 'legends')).toBe(false)
    expect(isOpen(tick({ ...state, roster: [hero('a', 'warrior', { level: 30 })] }, at), 'legends')).toBe(true)
  })

  it('tries the hall of fame with a legend in it, not an heirloom (2026-12-21)', () => {
    const open = { openedAt: now }
    const base = freshState(3, now)
    const legend = hero('a', 'warrior', { level: 30, age: 45 })
    const state: GameState = { ...base, unlocks: { ...base.unlocks, legends: open }, roster: [legend, hero('b', 'cleric')], buildings: { ...base.buildings, legends: 1, retreat: 1 } }
    expect(isTried(tick(state, now + 1000), 'legends')).toBe(false)
    const retired = reduce(state, { type: 'retire', id: 'a' })
    expect(isTried(retired, 'legends')).toBe(true)
    expect(retired.gold - state.gold).toBe(50)
    const grave = { id: 'g', name: 'G', classId: 'warrior' as const, level: 30, clears: [], legend: true }
    expect(isTried(tick({ ...state, graveyard: [grave] }, now + 1000), 'legends')).toBe(true)
    expect(isTried(tick({ ...state, graveyard: [grave], buildings: { ...state.buildings, legends: 0 } }, now + 1000), 'legends')).toBe(false)
  })

  it('introduces enhancing once a party hero wears a fine piece (2026-12-21)', () => {
    const base = openAll(freshState(3, now))
    const { enhance: _gone, ...unlocks } = base.unlocks!
    const piece = (grade: 'common' | 'fine', enhance = 0) => ({ id: 'g', recipeId: 'fine.mail', slot: 'armor' as const, grade, enhance })
    const at = now + unlockSpacingMs + 1000
    const town = (grade: 'common' | 'fine', enhance = 0): GameState => ({
      ...base, unlocks, gold: 500, materials: { ...base.materials, iron: 50 }, buildings: { ...base.buildings, smith: 1 }, fame: fameFor(5),
      roster: [hero('a', 'warrior', { gear: [piece(grade, enhance)] })],
      presets: base.presets.map((preset, index) => (index === 0 ? { ...preset, slots: [{ id: 'a', row: 'front' as const }] } : { ...preset, slots: [] })),
    })
    expect(isOpen(tick(town('common'), at), 'enhance')).toBe(false)
    const open = tick(town('fine'), at)
    expect(isOpen(open, 'enhance')).toBe(true)
    expect(cardUnlock(open)?.id).toBe('enhance')
    const off = reduce(open, { type: 'unequip', heroId: 'a', slot: 'armor', gearId: 'g' })
    expect(isTried(off, 'enhance')).toBe(false)
    const started = reduce(off, { type: 'enhance', gearId: 'g', now: at })
    expect(isTried(started, 'enhance')).toBe(true)
    expect(started.gold).toBe(off.gold - 20 + 40)
    // A player who already enhanced something is not shown it.
    const known = tick(town('fine', 1), at)
    expect(isTried(known, 'enhance')).toBe(true)
    expect(cardUnlock(known)).toBeUndefined()
  })

  it('counts a step tried before it opens, so it never waits', () => {
    const state = tick({ ...freshState(3, now), roster: [hero('a', 'warrior', { spouseId: 'b' }), hero('b', 'cleric', { gender: 'male', spouseId: 'a' })] }, now + 1000)
    expect(isTried(state, 'family')).toBe(true)
    expect(isOpen(state, 'family')).toBe(false)
  })

  it('counts the temple tried when it treats the wounded on its own (2026-12-10)', () => {
    const base = freshState(3, now)
    const state: GameState = {
      ...base,
      buildings: { ...base.buildings, temple: 1 },
      automation: { ...base.automation, care: true },
      roster: [hero('a', 'warrior', { condition: 'injured' })],
      unlocks: { temple: { openedAt: now } },
    }
    const after = tick(state, now + 1000)
    expect(after.roster[0]!.treatAt).toBeDefined()
    expect(isTried(after, 'temple')).toBe(true)
  })

  it('marks a view-only step tried when it is seen', () => {
    const state = reduce({ ...freshState(3, now), unlocks: { morale: { openedAt: now } } }, { type: 'seeUnlock', id: 'morale' })
    expect(isTried(state, 'morale')).toBe(true)
    // Seeing a step that is tried by doing does nothing.
    const other = reduce({ ...freshState(3, now), unlocks: { smith: { openedAt: now } } }, { type: 'seeUnlock', id: 'smith' })
    expect(isTried(other, 'smith')).toBe(false)
  })

  it('records a try only when the action went through', () => {
    const base = { ...freshState(3, now), unlocks: { wish: { openedAt: now } } }
    const state = reduce(base, { type: 'wish', now: now + 1000 })
    expect(isTried(state, 'wish')).toBe(state.notice == null)
  })
})

describe('new-content card and first-try gold (U4)', () => {
  it('shows the first waiting step past the first act, unless put off', () => {
    const state = { ...freshState(3, now), unlocks: { hire: { openedAt: now }, smith: { openedAt: now }, market: { openedAt: now } } }
    expect(cardUnlock(state)?.id).toBe('smith')
    expect(cardUnlock(state, ['smith'])?.id).toBe('market')
    // The first act is the guide's: no card for hiring.
    expect(cardUnlock({ ...state, unlocks: { hire: { openedAt: now } } })).toBeUndefined()
  })

  it('pays the gold once when an opened step is first tried', () => {
    const base = { ...freshState(3, now), unlocks: { morale: { openedAt: now } } }
    const seen = reduce(base, { type: 'seeUnlock', id: 'morale' })
    expect(seen.gold).toBe(base.gold + unlockStep('morale')!.gold)
    const again = reduce(seen, { type: 'seeUnlock', id: 'morale' })
    expect(again.gold).toBe(seen.gold)
  })

  it('pays nothing for a step done before it opened', () => {
    const base = { ...freshState(3, now), roster: [hero('a', 'warrior', { spouseId: 'b' }), hero('b', 'cleric', { gender: 'male', spouseId: 'a' })] }
    const state = tick(base, now + 1000)
    expect(isTried(state, 'family')).toBe(true)
    expect(state.gold).toBe(base.gold)
  })
})

describe('older saves (save 39)', () => {
  it('keeps everything the town had already reached open and tried', () => {
    const old = { ...freshState(3, now), fame: fameFor(6), cleared: ['hill_cave'], version: 38 } as unknown as Record<string, unknown>
    delete old.unlocks
    const state = migrate(old, now)
    expect(state.version).toBe(SAVE_VERSION)
    for (const id of ['hire', 'expedition', 'wish', 'build', 'chapter', 'guild', 'smith', 'market', 'alchemy', 'tavern', 'trials']) {
      expect(isOpen(state, id) && isTried(state, id), id).toBe(true)
    }
    // Late content the town has not reached stays shut.
    expect(isOpen(state, 'abyss')).toBe(false)
    expect(isOpen(state, 'raid')).toBe(false)
  })

  it('does not touch a save that already has the chain', () => {
    const state = { ...freshState(3, now), unlocks: { hire: { openedAt: now } } }
    expect(legacyUnlocks(state).unlocks?.hire?.triedAt).toBe(now)
    const kept = migrate({ ...state, version: SAVE_VERSION }, now)
    expect(kept.unlocks?.hire?.triedAt).toBeUndefined()
  })

  it('reads only known steps and numeric times', () => {
    expect(readUnlocks({ hire: { openedAt: 5, triedAt: 'x' }, bogus: { openedAt: 1 }, smith: 3 })).toEqual({ hire: { openedAt: 5 } })
    expect(readUnlocks(null)).toEqual({})
  })
})

describe('placement steps (Docs/layout.md L7)', () => {
  it('come after the market, decor after arranging, land at town 4', () => {
    const step = (id: string) => unlockSteps.find((entry) => entry.id === id)!
    expect(step('arrange').after).toEqual(['market'])
    expect(step('decor').after).toEqual(['arrange'])
    expect(step('land').after).toEqual(['decor'])
    expect(step('land').needs.town).toBe(4)
  })

  it('stay open for a town already laid out by hand', () => {
    const base = freshState(3, now)
    expect(layoutUnlocks(base).unlocks).toEqual(base.unlocks)
    const moved = { ...base, layout: { ...base.layout, buildings: { ...base.layout.buildings, smith: { x: 4, z: 9, rot: 1 as const } } } }
    const kept = layoutUnlocks(moved)
    expect(isTried(kept, 'arrange')).toBe(true)
    expect(isOpen(kept, 'decor')).toBe(false)
    const decorated = layoutUnlocks({ ...base, layout: { ...base.layout, decor: [{ id: 'decor-1', kind: 'lamp' as const, x: 8, z: -12 }], land: { west: 1, north: 0, east: 0 } } })
    expect(['arrange', 'decor', 'land'].every((id) => isTried(decorated, id))).toBe(true)
  })
})

// A locked building says what holds it back (2026-12-18).
describe('buildingBlock', () => {
  // Every step before the school tried long ago, the town high enough.
  const ready = () => {
    const base = freshState(3, now)
    const unlocks = Object.fromEntries(unlockSteps.filter((step) => step.id !== 'school').map((step) => [step.id, { openedAt: now - 120 * minute, triedAt: now - 100 * minute }]))
    return { ...base, fame: fameFor(10), promoted: 10, unlocks }
  }

  it('names a missing pupil and the oldest child', () => {
    const state = ready()
    expect(buildingBlock(state, 'school', now)).toMatchObject({ kind: 'need', need: 'pupil', step: 'school', value: 5 })
    const child = hero('kid', 'warrior', { age: 3, name: 'Ingolf' })
    expect(buildingBlock({ ...state, roster: [...state.roster, child] }, 'school', now)).toMatchObject({ need: 'pupil', child: { name: 'Ingolf', age: 3 } })
    expect(buildingBlock({ ...state, roster: [...state.roster, { ...child, age: 6 }] }, 'school', now)).toMatchObject({ kind: 'soon' })
  })

  it('points at a step opened but not tried yet, and follows the chain back', () => {
    const state = ready()
    const fresh = { ...state, unlocks: { ...state.unlocks, morale: { openedAt: now - minute } } }
    expect(buildingBlock(fresh, 'school', now)).toEqual({ kind: 'try', step: 'morale' })
    const { morale: _m, achievements: _a, ...rest } = state.unlocks
    expect(buildingBlock({ ...state, unlocks: { ...rest, achievements: { openedAt: now - minute } } }, 'school', now)).toEqual({ kind: 'try', step: 'achievements' })
  })

  it('says nothing for a building already open or standing', () => {
    const state = ready()
    expect(buildingBlock(state, 'tavern', now)).toBeNull()
    expect(buildingBlock({ ...state, buildings: { ...state.buildings, school: 1 } }, 'school', now)).toBeNull()
  })
})
