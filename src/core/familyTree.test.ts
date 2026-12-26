import { describe, expect, it } from 'vitest'
import { dungeons } from './data'
import { graveFor } from './family'
import { PICTURE_ROW, PICTURE_ROWS, familyPicture, generationRows, pairCouples, treeNodes } from './familyTree'
import { freshState, type GameState } from './game'
import { createHero } from './hero'
import type { Hero } from './types'

const now = 1_700_000_000_000
const stats = { str: 10, dex: 10, vit: 10, int: 10, wis: 10, wil: 10 }

function person(id: string, gender: 'male' | 'female', more: Partial<Hero> = {}): Hero {
  const hero = createHero({ id, name: id, gender, classId: 'warrior', age: 25, training: 10, potentials: { ...stats }, potential: 60, level: 1, gear: [], personality: 'ambitious', ...more } as unknown as Parameters<typeof createHero>[0])
  return { ...hero, ...more }
}
const town = (roster: Hero[], more: Partial<GameState> = {}): GameState => ({ ...freshState(3, now), roster, visitors: [], ...more })
const names = (rows: { id: string }[][]) => rows.map((row) => row.map((node) => node.id))

// Ivo and Ada, their son Bo with Cia (hired), and Bo's daughter Dee.
const ivo = person('Ivo', 'male', { spouseId: 'Ada', age: 58 })
const ada = person('Ada', 'female', { spouseId: 'Ivo', age: 55 })
const bo = person('Bo', 'male', { family: 'Ivo', parents: ['Ada', 'Ivo'], spouseId: 'Cia', level: 9, age: 33 })
const cia = person('Cia', 'female', { spouseId: 'Bo', age: 30 })
const dee = person('Dee', 'female', { family: 'Ivo', parents: ['Cia', 'Bo'], age: 9 })
const all = [cia, dee, bo, ada, ivo]

describe('family tree rows', () => {
  it('puts whoever married in beside their partner, whatever the order of the roster', () => {
    const rows = generationRows(treeNodes(town(all), 'Ivo'))
    expect(names(rows).map((row) => row.sort())).toEqual([['Ada', 'Ivo'], ['Bo', 'Cia'], ['Dee']])
    expect(pairCouples(rows[1]!)).toHaveLength(1)
  })

  it('ends on a broken save whose people are each other\'s parents', () => {
    const loop = [person('A', 'male', { family: 'X', parents: ['B', 'B'] }), person('B', 'female', { family: 'X', parents: ['A', 'A'] })]
    expect(generationRows(treeNodes(town(loop), 'X')).flat()).toHaveLength(2)
  })
})

describe('the picture of a family', () => {
  it('counts generations and people, and puts the strongest grown member first', () => {
    const picture = familyPicture(town(all), 'Ivo')!
    expect(picture.generations).toBe(3)
    expect(picture.people).toBe(5)
    expect(picture.lead).toBe('Bo')
    expect(picture.front.map((hero) => hero.id)).toEqual(['Bo', 'Cia', 'Ada', 'Ivo', 'Dee'])
    expect(picture.house).toBeUndefined()
  })

  it('lets the player pick who stands in the middle', () => {
    expect(familyPicture(town(all), 'Ivo', 'Dee')!.front[0]!.id).toBe('Dee')
    // A partner from outside the line, or someone unknown, is no lead.
    expect(familyPicture(town(all), 'Ivo', 'Cia')!.lead).toBe('Bo')
  })

  it('keeps the dead in the tree but not in front of the house', () => {
    const top = dungeons.reduce((a, b) => (b.tier > a.tier ? b : a))
    const grave = graveFor({ ...ivo, clears: [top.id] }, 'oldAge', 3)
    const picture = familyPicture(town([cia, dee, bo, ada], { graveyard: [grave] }), 'Ivo')!
    expect(picture.generations).toBe(3)
    expect(picture.legends).toEqual(['Ivo'])
    expect(picture.best).toBe(top.id)
    expect(picture.front.map((hero) => hero.id)).not.toContain('Ivo')
    expect(picture.rows[0]!.groups.flat().map((node) => node.id).sort()).toEqual(['Ada', 'Ivo'])
  })

  it('counts a legend once they retire, as the house does', () => {
    const old = { ...ivo, level: 60 }
    expect(familyPicture(town([cia, dee, bo, ada, old]), 'Ivo')!.legends).toEqual([])
    const base = town([cia, dee, bo, ada])
    const state = { ...base, buildings: { ...base.buildings, legends: 1 }, retirees: [{ hero: old }] as unknown as GameState['retirees'] }
    expect(familyPicture(state, 'Ivo')!.legends).toEqual(['Ivo'])
  })

  it('leaves out the forebears of whoever married in', () => {
    const gran = person('Gran', 'female')
    const bride = { ...cia, family: 'Other', parents: ['Gran', 'Gone'] as [string, string] }
    const picture = familyPicture(town([gran, bride, dee, bo, ada, ivo]), 'Ivo')!
    expect(picture.people).toBe(5)
    expect(picture.generations).toBe(3)
  })

  it('keeps founders, the latest generations and the way back from the lead when the line is long and wide', () => {
    const line: Hero[] = [person('G1', 'male', { family: 'L' })]
    for (let index = 2; index <= 7; index += 1) line.push(person(`G${index}`, 'male', { family: 'L', parents: ['none', `G${index - 1}`] }))
    const kids = Array.from({ length: 9 }, (_, index) => person(`K${index}`, 'male', { family: 'L', parents: ['none', 'G5'], level: 20 }))
    const picture = familyPicture(town([...line, ...kids]), 'L', 'G7')!
    expect(picture.generations).toBe(7)
    expect(picture.rows.map((row) => row.number)).toEqual([1, 5, 6, 7])
    expect(picture.rows).toHaveLength(PICTURE_ROWS)
    const sixth = picture.rows[2]!
    expect(sixth.groups.flat()).toHaveLength(PICTURE_ROW)
    expect(sixth.groups.flat().map((node) => node.id)).toContain('G6')
    expect(sixth.more).toBe(4)
  })

  it('has nothing to draw once nobody of the name lives in town', () => {
    expect(familyPicture(town([cia]), 'Ivo')).toBeUndefined()
  })
})
