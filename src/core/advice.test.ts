import { describe, expect, it } from 'vitest'
import { allSuggestions, growthAdvice, missedChance, skillNewsShown, suggestions } from './advice'
import { canPromote } from './growth'
import { achievementProgress, sumRewards } from './codex'
import { classById, smithRules, villageRules } from './data'
import { untriedFeatures } from './firstTry'
import { enhanceChance, freshState, migrate, reduce, type GameState } from './game'
import { createHero } from './hero'
import { houseRules } from './houses'
import { enhanceNeeds, fitNeeds } from './smithFit'
import type { ClassId, DungeonReport, Gear, Hero } from './types'
import { openAll } from './unlocks'

// Feature tests start with the whole unlock chain open (Docs/unlock.md).
const openFresh = (seed: number, at: number) => openAll(freshState(seed, at))

// What to do next, first tries and growth advice (Docs/onboarding.md, 2026-12-02).

const now = 1_700_000_000_000
const stats = { str: 16, agi: 14, vit: 16, int: 14, wil: 14, wis: 16 }

function hero(id: string, classId: ClassId, level = 5, extra: Partial<Hero> = {}): Hero {
  const starter = classById(classId).skills[0]!.id
  return { ...createHero({ id, name: id, gender: 'female', classId, age: 25, potentials: stats, level, training: level - 1, learned: [starter], personality: 'loner' }), skillPoints: 0, ...extra }
}

function village(extra: Partial<GameState> = {}): GameState {
  const base = openFresh(5, now)
  const roster = [hero('w', 'warrior'), hero('c', 'cleric'), hero('m', 'mage')]
  const presets = base.presets.map((preset, index) => (index === 0 ? { ...preset, slots: roster.map((entry, at) => ({ id: entry.id, row: at === 0 ? 'front' as const : 'back' as const })) } : preset))
  return { ...base, roster, presets, cleared: ['hill_cave'], guideStep: 6, ...extra }
}

const ids = (state: GameState) => allSuggestions(state, now).map((entry) => entry.id)

describe('suggestions', () => {
  it('sends a hurt hero to the temple first', () => {
    const state = village({ roster: [hero('w', 'warrior', 5, { condition: 'injured' }), hero('c', 'cleric'), hero('m', 'mage')] })
    expect(suggestions(state, now)[0]).toMatchObject({ id: 'treat', screen: 'temple', heroId: 'w' })
  })

  it('names a hero with a skill to learn', () => {
    const state = village({ roster: [hero('w', 'warrior', 5, { skillPoints: 1 }), hero('c', 'cleric'), hero('m', 'mage')] })
    expect(ids(state)).toContain('skill')
  })

  it('tells of a skill in one place only (2026-12-13)', () => {
    const roster = [hero('w', 'warrior', 5, { skillPoints: 1 }), hero('c', 'cleric'), hero('m', 'mage')]
    const early = village({ roster, unlocks: {} })
    expect(skillNewsShown(early, 'w')).toBe(true)
    expect(skillNewsShown(early, 'c')).toBe(false)
    expect(skillNewsShown(openAll(early), 'w')).toBe(false)
  })

  it('agrees with the smith about who needs gear', () => {
    const base = village()
    const plenty = { ...base.materials, wood: 999, stone: 999, iron: 999, bone: 999, herb: 999, crystal: 999 }
    const dress = (gear: Partial<Gear>) => (entry: Hero): Hero => ({ ...entry, gear: (['weapon', 'armor'] as const).map((slot) => ({ id: `${entry.id}-${slot}`, recipeId: slot === 'weapon' ? 'fine.blade' : 'fine.mail', slot, grade: 'fine', enhance: 0, ...gear }) as Gear) })
    const at = (smith: number, gear: Partial<Gear>) => ({ ...base, gold: 99_999, materials: plenty, buildings: { ...base.buildings, smith }, roster: base.roster.map(dress(gear)) })
    // Options and enhancing count: the rare blade's 20 is no gain over 18 with +4 power.
    const rolled = at(3, { options: [{ id: 'power', value: 4 }] as Gear['options'] })
    expect(fitNeeds(rolled).filter((need) => need.slot === 'weapon')).toEqual([])
    expect(ids(rolled)).not.toContain('smith')
    // Pieces made with raid spoils show on both sides once the spoils are there, and on neither before.
    const before = { ...at(4, {}), roster: rolled.roster }
    expect(fitNeeds(before)).toEqual([])
    expect(ids(before)).not.toContain('smith')
    const rich = { ...before, vault: { ...before.vault, flame: 16, frost: 16 } }
    expect(fitNeeds(rich).length).toBeGreaterThan(0)
    expect(ids(rich)).toContain('smith')
  })

  it('points at enhancing worn gear when nothing better can be made (2026-12-21)', () => {
    const base = village()
    const piece = (id: string, slot: 'weapon' | 'armor', enhance: number): Gear => ({ id, recipeId: slot === 'weapon' ? 'fine.blade' : 'fine.mail', slot, grade: 'fine', enhance })
    const recipes = smithRules.recipes.filter((recipe) => recipe.grade === 'fine')
    const weapon = recipes.find((recipe) => recipe.slot === 'weapon')!
    const armor = recipes.find((recipe) => recipe.slot === 'armor')!
    const at = (enhance: number, extra: Partial<GameState> = {}) => {
      const roster = [hero('w', 'warrior', 5, { gear: [{ ...piece('a', 'weapon', enhance), recipeId: weapon.id }, { ...piece('b', 'armor', 3), recipeId: armor.id }] })]
      return { ...base, gold: 9999, materials: { ...base.materials, iron: 999 }, buildings: { ...base.buildings, smith: 2 }, roster, ...extra }
    }
    expect(enhanceNeeds(at(1)).map((need) => need.item.id)).toEqual(['a'])
    expect(allSuggestions(at(1), now).find((entry) => entry.id === 'enhance')).toMatchObject({ screen: 'smith', heroId: 'w', params: { level: 2 } })
    // At the cheap limit, short of iron, or with the workbench taken: nothing to say.
    expect(ids(at(3))).not.toContain('enhance')
    expect(ids(at(1, { materials: { ...base.materials, iron: 0 } }))).not.toContain('enhance')
    // Nor while the new-content card introduces it.
    expect(ids(at(1, { unlocks: { ...base.unlocks, enhance: { openedAt: now } } }))).not.toContain('enhance')
    // The way it points at works: off, onto the bench, and stronger or unharmed after.
    const off = reduce(at(1), { type: 'unequip', heroId: 'w', slot: 'weapon', gearId: 'a' })
    const started = reduce(off, { type: 'enhance', gearId: 'a', now })
    expect(started.smith?.kind).toBe('enhance')
    expect(ids(started)).not.toContain('enhance')
    expect(enhanceChance(off, off.stash.find((item) => item.id === 'a')!)).toBe(smithRules.successByLevel[2])
  })

  it('suggests the smith when it can make something better than what a party hero wears', () => {
    const base = village()
    const rich = { ...base, gold: 500, materials: { ...base.materials, wood: 99, stone: 99, iron: 99 }, buildings: { ...base.buildings, smith: 1 } }
    expect(ids(rich)).toContain('smith')
    expect(ids({ ...rich, gold: 0, materials: { ...rich.materials, iron: 0 } })).not.toContain('smith')
  })

  it('suggests a building that has never been built before raising one', () => {
    const base = village()
    const rich = { ...base, fame: 999999, gold: 99999, materials: { wood: 9999, stone: 9999, iron: 9999, bone: 9999, herb: 9999, crystal: 9999 } }
    const first = allSuggestions(rich, now).find((entry) => entry.screen === 'town')
    expect(first?.id).toBe('newBuilding')
  })

  it('suggests potions when the workshop is idle and the shelf is bare', () => {
    const base = village()
    const state = { ...base, gold: 200, materials: { ...base.materials, herb: 20 }, buildings: { ...base.buildings, alchemy: 1 } }
    expect(ids(state)).toContain('alchemy')
    expect(ids({ ...state, potions: { heal: 6 } })).not.toContain('alchemy')
  })

  it('points at the next dungeon the party can take', () => {
    const state = village({ roster: [hero('w', 'warrior', 9), hero('c', 'cleric', 9), hero('m', 'mage', 9)] })
    expect(allSuggestions(state, now).find((entry) => entry.id === 'dungeon')?.params?.dungeon).toBeTruthy()
  })

  it('shows at most three, and a missed chance only for something to spend', () => {
    const base = village()
    const state = { ...base, gold: 500, materials: { ...base.materials, wood: 99, stone: 99, iron: 99, herb: 20 }, buildings: { ...base.buildings, smith: 1, alchemy: 1 }, roster: [hero('w', 'warrior', 5, { condition: 'injured', skillPoints: 1 }), hero('c', 'cleric'), hero('m', 'mage')] }
    expect(suggestions(state, now)).toHaveLength(3)
    expect(['smith', 'alchemy', 'newBuilding', 'build', 'deliver', 'training']).toContain(missedChance(state, now)?.id)
  })
})

describe('first tries', () => {
  // The gold for a first try comes with the unlock chain now (Docs/unlock.md U4).
  it('lists a built feature until it is used once', () => {
    const base = village()
    const state = { ...base, gold: 200, materials: { ...base.materials, herb: 20 }, buildings: { ...base.buildings, alchemy: 1 } }
    expect(untriedFeatures(state)).toContain('alchemy')
    const brewed = reduce(state, { type: 'brew', potionId: 'heal', now })
    expect(untriedFeatures(brewed)).not.toContain('alchemy')
    expect(brewed.gold).toBe(state.gold - 8)
    const again = reduce({ ...brewed, alchemy: null }, { type: 'brew', potionId: 'heal', now })
    expect(again.gold).toBe(brewed.gold - 8)
  })

  it('pays nothing for a refused action', () => {
    const base = village()
    const state = { ...base, gold: 0, buildings: { ...base.buildings, alchemy: 1 } }
    const refused = reduce(state, { type: 'brew', potionId: 'heal', now })
    expect(refused.tried ?? []).not.toContain('alchemy')
  })

  it('counts what an older save already built as tried', () => {
    const base = village()
    const old = { ...base, version: 36, buildings: { ...base.buildings, smith: 1, alchemy: 1 } }
    const state = migrate(JSON.parse(JSON.stringify(old)), now)
    expect(untriedFeatures(state)).toEqual([])
  })
})

describe('unclaimed achievements', () => {
  it('are suggested with their count until every reward is taken', () => {
    const state = village()
    const ready = achievementProgress(state, 1).filter((entry) => entry.ready)
    expect(ready.length).toBeGreaterThan(0)
    expect(allSuggestions(state, now).find((entry) => entry.id === 'achievements')).toMatchObject({ screen: 'achievements', params: { count: ready.length } })
    const total = sumRewards(ready)
    const claimed = ready.reduce((next, entry) => reduce(next, { type: 'claimAchievement', id: entry.id }), state)
    expect(claimed.gold - state.gold).toBe(total.gold ?? 0)
    expect(claimed.fame - state.fame).toBe(total.fame ?? 0)
    expect(ids(claimed)).not.toContain('achievements')
  })
})

describe('the first house', () => {
  const fame = villageRules.levels.find((entry) => entry.level === houseRules.unlockTown)!.fame
  const couple = [hero('a', 'warrior', 5, { gender: 'male', spouseId: 'b' }), hero('b', 'cleric', 5, { spouseId: 'a' })]
  const ready = village({ roster: couple, fame, gold: 100_000 })

  it('is suggested once a couple can found it, and not after', () => {
    expect(ids(ready)).toContain('house')
    expect(ids({ ...ready, fame: 0 })).not.toContain('house')
    expect(ids({ ...ready, gold: 0 })).not.toContain('house')
    expect(ids({ ...ready, roster: [hero('a', 'warrior', 5, { gender: 'male' })] })).not.toContain('house')
    const founded = reduce(ready, { type: 'foundHouse', heroId: 'a', crest: { color: 0, pattern: houseRules.crest.patterns[0]! }, bloodline: 'steel', now })
    expect(founded.houses).toHaveLength(1)
    expect(ids(founded)).not.toContain('house')
    // Then its estate, until it stands or is going up.
    expect(ids(founded)).not.toContain('estate')
    const stocked = { ...founded, materials: { ...founded.materials, wood: 999, stone: 999 } }
    expect(ids(stocked)).toContain('estate')
    expect(ids({ ...stocked, estateWork: { houseId: founded.houses[0]!.id, finishAt: now + 1 } })).not.toContain('estate')
  })
})

describe('growth advice after a bad trip', () => {
  const report = (extra: Partial<DungeonReport>): DungeonReport => ({ victory: false, defeatReason: null, ticks: 0, floorsCleared: 0, gold: 0, xp: 0, units: [], log: [], conditions: [], ...extra })

  it('reads a party under the dungeon level with no healer and no potions', () => {
    const state = village({ roster: [hero('w', 'warrior', 3), hero('m', 'mage', 3)] })
    const units = state.roster.map((entry) => ({ id: entry.id, name: entry.name, nameKey: '', side: 'hero' as const, hp: 0, maxHp: 10, dealt: 0, taken: 0, healed: 0 }))
    const advice = growthAdvice(state, report({ dungeonId: 'abandoned_mine', units, defeatReason: 'wiped' })).map((entry) => entry.id)
    expect(advice).not.toContain('defeat.wiped')
    expect(advice).toContain('noHealer')
    expect(advice).toContain('underLevel')
    const poisoned = growthAdvice(state, report({ dungeonId: 'abandoned_mine', units, defeatReason: 'poisoned' })).map((entry) => entry.id)
    expect(poisoned[0]).toBe('defeat.poisoned')
    expect(advice.length).toBeLessThanOrEqual(3)
  })

  it('names only the answering lines after a bloodline trial', () => {
    const lost = report({ dungeonId: 'sunken_capital', defeatReason: 'ordeal', openOrdeals: { ids: ['undying', 'deepCurse'], grade: 2 } })
    expect(growthAdvice(village(), lost)).toEqual([
      { id: 'ordeal', screen: 'houses', params: { ordeal: 'undying', lines: 'hawk,grove', grade: 2 } },
      { id: 'ordeal', screen: 'houses', params: { ordeal: 'deepCurse', lines: 'radiance,grove', grade: 2 } },
    ])
  })
})

describe('promotion and retirement news (2026-12-21)', () => {
  it('says a hero can be promoted, or that medals are short', () => {
    const ready = hero('w', 'warrior', 20, { deeds: { ...hero('w', 'warrior').deeds, bossKills: 10 } as Hero['deeds'] })
    const state = village({ roster: [ready, hero('c', 'cleric'), hero('m', 'mage')], gold: 5000, vault: { ...village().vault, valor: 100 } })
    expect(allSuggestions(state, now).find((entry) => entry.id === 'promote')).toMatchObject({ heroId: 'w', params: { rank: 'warrior' } })
    const poor = { ...state, vault: { ...state.vault, valor: 0 } }
    expect(allSuggestions(poor, now).find((entry) => entry.id === 'promoteShort')).toMatchObject({ heroId: 'w', params: { valor: 30 } })
    expect(ids(village())).not.toContain('promote')
  })

  it('stops pointing at a promotion after the mature years, and looks to the next hero', () => {
    const deeds = { ...hero('w', 'warrior').deeds, bossKills: 10 } as Hero['deeds']
    const aged = (id: string, age: number) => hero(id, 'warrior', 20, { age, deeds })
    const told = (...roster: Hero[]) => allSuggestions(village({ roster, gold: 5000, vault: { ...village().vault, valor: 100 } }), now).find((entry) => entry.id === 'promote')?.heroId
    expect(told(aged('a', 39))).toBe('a')
    expect(told(aged('a', 40))).toBeUndefined()
    expect(told(aged('a', 60), aged('b', 28))).toBe('b')
    // Still allowed, just not urged.
    expect(canPromote(aged('a', 60))).toBe(true)
  })

  it('points an old hero at the retreat, or at building it', () => {
    const old = hero('w', 'warrior', 5, { age: 52 })
    const state = village({ roster: [old, hero('c', 'cleric'), hero('m', 'mage')] })
    expect(ids({ ...state, buildings: { ...state.buildings, retreat: 1 } })).toContain('retire')
    expect(ids({ ...state, buildings: { ...state.buildings, retreat: 0 } })).toContain('retireBuild')
    const full = { ...state, buildings: { ...state.buildings, retreat: 1 }, retirees: Array.from({ length: 4 }, (_, index) => ({ hero: hero(`r${index}`, 'mage', 5, { age: 60 }), retiredYear: 1, building: null })) }
    expect(ids(full)).toContain('retireFull')
    expect(ids(village())).not.toContain('retire')
  })
})
