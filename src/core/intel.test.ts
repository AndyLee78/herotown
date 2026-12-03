import { describe, expect, it } from 'vitest'
import en from '../locales/en.json'
import ko from '../locales/ko.json'
import { classById, dungeonById } from './data'
import { DEFAULT_TACTICS, runDungeon } from './dungeon'
import { freshState, migrate, reduce, type GameState } from './game'
import { createHero } from './hero'
import { dungeonThreats, intelCost, intelRules, monsterStage, readBestiary, scoutReport, studyReport, type ThreatId } from './intel'
import type { ClassId, PartyMember, Row } from './types'

// Monster research stages and the scouting report (Docs/combat-depth.md 2, 8-1).

const now = 1_800_000_000_000
const stats = { str: 18, agi: 16, vit: 18, int: 16, wil: 16, wis: 18 }
const lineup: [ClassId, Row][] = [['warrior', 'front'], ['rogue', 'front'], ['archer', 'back'], ['mage', 'back'], ['cleric', 'back']]

function party(level: number, learned: string[] = []): PartyMember[] {
  return lineup.map(([classId, row], index) => ({
    row,
    hero: createHero({ id: `h${index}`, name: `h${index}`, gender: 'female', classId, age: 25, potentials: stats, potential: 60, level, training: level - 1, learned: [classById(classId).skills[0]!.id, ...learned.filter((id) => id.startsWith(`${classId}.`))], personality: 'gentle' }),
  }))
}

describe('monster research', () => {
  it('learns a monster by fighting it: met, known, studied', () => {
    let state: GameState = freshState(3, now)
    expect(monsterStage(state, 'wolf')).toBe(0)
    const win = runDungeon(party(6), 'hill_cave', DEFAULT_TACTICS, 1)
    if (!win.ok) throw new Error(win.error)
    let bestiary = studyReport({}, win.report)
    state = { ...state, bestiary }
    expect(bestiary.wolf!.fights).toBe(1)
    expect(bestiary.wolf!.kills).toBeGreaterThan(0)
    expect(monsterStage(state, 'cave_boss')).toBe(3)
    for (let i = 0; i < 6; i += 1) bestiary = studyReport(bestiary, win.report)
    expect(monsterStage({ ...state, bestiary }, 'wolf')).toBe(3)
  })

  it('studies a boss by losing to it twice', () => {
    const lose = runDungeon(party(1), 'sunken_crypt', DEFAULT_TACTICS, 1)
    if (!lose.ok || lose.report.victory) throw new Error('expected a loss')
    const boss = dungeonById('sunken_crypt').floors.at(-1)!.monsters[0]!
    const reached = lose.report.floors?.some((floor) => floor.some((unit) => unit.refId === boss))
    if (!reached) return
    const state = freshState(3, now)
    const once = studyReport({}, lose.report)
    expect(monsterStage({ ...state, bestiary: once }, boss)).toBe(2)
    expect(monsterStage({ ...state, bestiary: studyReport(once, lose.report) }, boss)).toBe(3)
  })

  it('starts an older save from its codex and cleared dungeons', () => {
    const bestiary = readBestiary(undefined, ['wolf', 'cave_boss'], ['hill_cave'])
    const state = { ...freshState(3, now), bestiary }
    expect(monsterStage(state, 'wolf')).toBe(2)
    expect(monsterStage(state, 'cave_boss')).toBe(3)
    const { bestiary: _b, ...older } = { ...freshState(3, now), codex: { ...freshState(3, now).codex, monsters: ['wolf'] } }
    expect(migrate(older, now).bestiary?.wolf).toBeDefined()
  })

  it('sells a dungeon\'s intel at the guild', () => {
    const base: GameState = { ...freshState(3, now), gold: 10_000 }
    expect(reduce(base, { type: 'dungeonIntel', dungeonId: 'venom_marsh' }).notice).toBe('noGuild')
    const guild = { ...base, buildings: { ...base.buildings, guild: intelRules.intelGuild } }
    const bought = reduce(guild, { type: 'dungeonIntel', dungeonId: 'venom_marsh' })
    expect(bought.gold).toBe(guild.gold - intelCost('venom_marsh'))
    expect(scoutReport(bought, 'venom_marsh').every((threat) => threat.known)).toBe(true)
    expect(reduce({ ...guild, gold: 0 }, { type: 'dungeonIntel', dungeonId: 'venom_marsh' }).notice).toBe('resources')
  })
})

describe('scouting report', () => {
  it('hides threats until the village knows them, then checks the party', () => {
    const base = freshState(3, now)
    const report = scoutReport(base, 'venom_marsh')
    expect(report.find((threat) => threat.id === 'poison')?.known).toBe(false)
    const known: GameState = { ...base, intel: ['venom_marsh'], potions: { antidote: 3 } }
    const heroes = party(12, ['cleric.purify']).map(({ hero }) => hero)
    const preset = { ...known.presets[0]!, supplies: { antidote: 2 } }
    const poison = scoutReport(known, 'venom_marsh', heroes, preset).find((threat) => threat.id === 'poison')!
    expect(poison.known).toBe(true)
    expect(poison.readiness).toBe('good')
    const bare = scoutReport(known, 'venom_marsh', party(12).map(({ hero }) => hero), { ...preset, supplies: {} }).find((threat) => threat.id === 'poison')!
    expect(bare.readiness).toBe('bad')
  })

  it('finds traps and ambushes in the fortress', () => {
    const ids = dungeonThreats('bandit_fort').map((threat) => threat.id)
    expect(ids).toContain('trap')
    expect(ids).toContain('ambush')
  })

  it('has words for every threat', () => {
    const all: ThreatId[] = ['poison', 'stun', 'silence', 'ambush', 'trap', 'blast', 'sweep', 'thorns', 'summon', 'armor', 'enrage', 'evasive', 'healer', 'purge', 'nodot', 'fireproof', 'resist', 'weakHoly', 'weakSilver', 'weakFlame']
    for (const locale of [ko, en]) {
      const threats = (locale.intel as unknown as { threat: Record<string, { name: string; hint: string }> }).threat
      for (const id of all) expect(threats[id]?.name && threats[id]?.hint, id).toBeTruthy()
    }
  })
})
