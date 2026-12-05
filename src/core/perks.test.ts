import { describe, expect, it } from 'vitest'
import { createHeroUnit } from './combat'
import { drillXp } from './drill'
import { forecastChild } from './family'
import { freshState, reduce, withBonds, type GameState } from './game'
import { heirloomBonus } from './heirloom'
import { createHero } from './hero'
import { houseRules, houseStage, partyHouses, type House } from './houses'
import type { Gear, Hero, PartyMember } from './types'

// House perks and annexes (Docs/bloodline.md 5.1 and 7, stage G4).

const stats = { str: 12, agi: 12, vit: 12, int: 12, wil: 12, wis: 12 }
const person = (id: string, gender: 'male' | 'female', extra: Partial<Hero> = {}): Hero =>
  ({ ...createHero({ id, name: id, gender, classId: 'warrior', age: 25, potentials: stats, potential: 50 }), ...extra })
const house = (extra: Partial<House> = {}): House => ({ id: 'h1', name: 'arn', founderId: 'arn', crest: { color: 0, pattern: 'lion' }, bloodline: 'steel', plot: 0, estate: 1, foundedAt: 0, ...extra })
const village = (roster: Hero[], houses: House[] = [house()]): GameState => ({ ...freshState(1, 0), fame: 90, gold: 10_000, roster, houses, visitors: [] })
const unit = (member: PartyMember) => createHeroUnit(member, 0)
const plain = (hero: Hero): PartyMember => ({ hero, row: 'front' })

describe('house perks', () => {
  it('reach the party from the house its members live in, with a bond for kin together', () => {
    const roster = [person('arn', 'male', { family: 'arn', spouseId: 'bea' }), person('bea', 'female', { spouseId: 'arn' }), person('cal', 'male')]
    const state = village(roster)
    const pair = withBonds(state, [plain(roster[0]!), plain(roster[1]!), plain(roster[2]!)])
    expect(pair[0]!.house).toEqual({ bloodline: 'steel', stage: 1, bond: true })
    expect(pair[1]!.house).toEqual({ bloodline: 'steel', stage: 1, bond: true })
    expect(pair[2]!.house).toBeUndefined()
    expect(withBonds(state, [plain(roster[0]!)])[0]!.house?.bond).toBe(false)
    // No estate, no crest stage, no perks.
    expect(withBonds(village(roster, [house({ estate: 0 })]), [plain(roster[0]!)])[0]!.house).toBeUndefined()
  })

  it('add the passive, the bond, the house skill and the secret art by stage', () => {
    const hero = person('arn', 'male', { level: 12 })
    const base = unit(plain(hero))
    const one = unit({ ...plain(hero), house: { bloodline: 'steel', stage: 1, bond: true } })
    expect(one.defense).toBeCloseTo(base.defense * (1 + houseRules.perks.passive.steel!.defense!))
    expect(one.guard).toBe(base.guard)
    const two = unit({ ...plain(hero), house: { bloodline: 'steel', stage: 2, bond: true } })
    expect(two.guard).toBeCloseTo(1 - (1 - base.guard) * (1 - houseRules.perks.bond.steel!.guard!))
    expect(unit({ ...plain(hero), house: { bloodline: 'steel', stage: 2, bond: false } }).guard).toBe(base.guard)
    const three = unit({ ...plain(hero), house: { bloodline: 'steel', stage: 3, bond: false } })
    expect(three.partyGuard).toBeCloseTo(base.partyGuard + houseRules.perks.skill.steel!.partyGuard!)
    const hall = unit({ ...plain(hero), house: { bloodline: 'steel', stage: 3, bond: false, annex: 'hall' } })
    expect(hall.partyGuard).toBeCloseTo(base.partyGuard + houseRules.perks.skill.steel!.partyGuard! * houseRules.annexes.hall.skill)
    // The house skill needs Lv10.
    expect(unit({ ...plain(person('kid', 'male', { level: 5 })), house: { bloodline: 'steel', stage: 3, bond: false } }).partyGuard).toBe(0)
    const five = unit({ ...plain(hero), house: { bloodline: 'steel', stage: 5, bond: false } })
    expect(five.seasoned.shell).toBe(houseRules.perks.secret.share)
    const dragon = unit({ ...plain(hero), house: { bloodline: 'dragon', stage: 1, bond: false } })
    expect(dragon.fireWard).toBeCloseTo(1 - houseRules.perks.passive.dragon!.fire!)
  })

  it('let a house pick one annex at estate Lv3', () => {
    const roster = [person('arn', 'male', { family: 'arn' })]
    expect(reduce(village(roster, [house({ estate: 2 })]), { type: 'chooseAnnex', houseId: 'h1', annex: 'library' }).notice).toBe('locked')
    const chosen = reduce(village(roster, [house({ estate: 3 })]), { type: 'chooseAnnex', houseId: 'h1', annex: 'library' })
    expect(chosen.houses[0]!.annex).toBe('library')
    expect(reduce(chosen, { type: 'chooseAnnex', houseId: 'h1', annex: 'hall' }).notice).toBe('missing')
  })

  it('make the annexes count: library raises lines, hall trains harder', () => {
    const father = person('arn', 'male', { family: 'arn', spouseId: 'bea', blood: { main: { id: 'steel', level: 1 } } })
    const mother = person('bea', 'female', { spouseId: 'arn', potential: 95 })
    const plainOdds = forecastChild(village([father, mother], [house({ estate: 3 })]), mother, father).blood.raise
    const library = forecastChild(village([father, mother], [house({ estate: 3, annex: 'library' })]), mother, father).blood.raise
    expect(library).toBeCloseTo(plainOdds + houseRules.annexes.library)
    const trainee = person('arn', 'male', { family: 'arn', level: 1 })
    const roster = [trainee, person('top', 'male', { level: 20 })]
    const before = drillXp(village(roster, [house({ estate: 3 })]), trainee)
    const after = drillXp(village(roster, [house({ estate: 3, annex: 'hall' })]), trainee)
    expect(after).toBe(Math.round(before * (1 + houseRules.annexes.hall.drillXp)))
  })

  it('keep a house heirloom for every member from stage 4', () => {
    const born = Array.from({ length: 24 }, (_, index) => person(`k${index}`, 'male', { family: 'arn', parents: ['x', 'y'], age: 20 }))
    const cousin = person('cal', 'male', { family: 'arn' })
    const item = { ...cousin.gear[0]!, heirloom: { ownerId: 'far', ownerName: 'Far', family: 'arn', generations: 1 } } as Gear
    const state = village([...born, cousin], [house({ estate: 4 })])
    expect(houseStage(state, state.houses[0]!)).toBe(4)
    expect(heirloomBonus(state, cousin, item)).toBeGreaterThan(0)
    expect(heirloomBonus(village([...born, cousin], [house({ estate: 3 })]), cousin, item)).toBe(0)
  })

  it('tell the party screen which perks its houses give (2026-12-05)', () => {
    const roster = [person('arn', 'male', { family: 'arn', spouseId: 'bea' }), person('bea', 'female', { spouseId: 'arn' }), person('cal', 'male')]
    const state = village(roster)
    expect(partyHouses(state, [roster[2]!])).toEqual([])
    const alone = partyHouses(state, [roster[0]!, roster[2]!])
    expect(alone).toEqual([{ houseId: 'h1', name: 'arn', bloodline: 'steel', stage: 1, members: 1, bond: false, skill: false, secret: false }])
    // Stage 1 has no bond yet even with two of the house: the same as the battle.
    const pair = partyHouses(state, roster)
    expect(pair[0]!.members).toBe(2)
    expect(pair[0]!.bond).toBe(withBonds(state, roster.map(plain))[0]!.house!.bond && pair[0]!.stage >= 2)
  })
})
