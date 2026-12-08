import { describe, expect, it } from 'vitest'
import { classById, dungeonById } from './data'
import { forgeGear, recipeById } from './gear'
import { essenceUses, gearNeed, recommendedGrade, smithLevelFor, smithStepAt, vaultSource } from './gearAdvice'
import { freshState } from './game'
import { createHero } from './hero'
import type { Hero } from './types'

// Linking gear to the special dungeons (Docs/smith.md, 2026-12-08).

const now = 1_700_000_000_000
const stats = { str: 16, agi: 14, vit: 16, int: 14, wil: 14, wis: 16 }

function hero(id: string, weapon: string, armor: string): Hero {
  const base = createHero({ id, name: id, gender: 'female', classId: 'warrior', age: 25, potentials: stats, level: 24, training: 23, learned: [classById('warrior').skills[0]!.id] })
  return { ...base, gear: [forgeGear(recipeById(weapon)!, `${id}-w`), forgeGear(recipeById(armor)!, `${id}-a`), ...base.gear.filter((item) => item.slot === 'trinket')] }
}

describe('gear advice', () => {
  it('asks for fine gear from tier 4 and epic gear from tier 8', () => {
    expect(recommendedGrade(dungeonById('barrow'))).toBeNull()
    expect(recommendedGrade(dungeonById('venom_marsh'))).toBe('fine')
    expect(recommendedGrade(dungeonById('frost_pass'))).toBe('epic')
    expect(recommendedGrade(dungeonById('trial_flame_3'))).toBeNull()
    expect(smithLevelFor('epic')).toBe(4)
  })

  it('counts heroes below the grade', () => {
    const party = [hero('a', 'epic.blade', 'epic.mail'), hero('b', 'fine.blade', 'epic.mail')]
    expect(gearNeed(dungeonById('frost_pass'), party)).toMatchObject({ grade: 'epic', ready: 1, total: 2 })
    expect(gearNeed(dungeonById('frost_pass'), party)!.short.map((entry) => entry.id)).toEqual(['b'])
  })

  it('names where each special resource comes from', () => {
    expect(vaultSource('flame')).toEqual({ place: 'weekday', days: [0, 1, 4] })
    expect(vaultSource('abyss')).toEqual({ place: 'abyss' })
    expect(vaultSource('core')).toEqual({ place: 'raid' })
    expect(vaultSource('gold')).toBeNull()
  })

  it('tells what an essence makes, with what the village has now', () => {
    const state = { ...freshState(5, now), roster: [hero('a', 'fine.blade', 'fine.mail')] }
    const uses = essenceUses(state, 'flame')
    expect(uses[0]).toMatchObject({ kind: 'recipe', id: 'epic.blade', need: 16, value: 26, best: 18, ready: false })
    // Light makes no gear before the legends: the buildings of town Lv8 come first.
    const built = { ...state, buildings: { ...state.buildings, alchemy: 3, tavern: 3 } }
    expect(essenceUses(built, 'light').map((use) => use.id)).toEqual(['alchemy', 'tavern'])
  })
})

describe('smith step news', () => {
  it('names the epic smith at town Lv8', () => {
    expect(smithStepAt(8)).toEqual({ level: 4, grade: 'epic' })
    expect(smithStepAt(7)).toBeNull()
  })
})
