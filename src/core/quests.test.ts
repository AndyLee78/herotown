import { describe, expect, it } from 'vitest'
import en from '../locales/en.json'
import ko from '../locales/ko.json'
import { classById } from './data'
import { freshState, reduce, type GameState } from './game'
import { createHero } from './hero'
import { advanceQuests, questRules, startQuests } from './quests'
import type { ClassId, Hero } from './types'

// Hero quests (Docs/quests.md, 2026-12-03).

const now = 1_800_000_000_000
const stats = { str: 18, agi: 16, vit: 18, int: 16, wil: 16, wis: 18 }

function hero(id: string, level: number, classId: ClassId = 'warrior'): Hero {
  const starter = classById(classId).skills[0]!.id
  return createHero({ id, name: id, gender: 'female', classId, age: 25, potentials: stats, potential: 60, level, training: level - 1, learned: [starter], personality: 'gentle' })
}

function village(roster: Hero[]): GameState {
  return { ...freshState(5, now), roster, gold: 1000, lastTickAt: now }
}

describe('hero quests', () => {
  it('has text for every quest and step in both languages', () => {
    for (const locale of [ko, en]) {
      const list = locale.quests.list as Record<string, { title: string; intro: string; steps: string[]; done: string }>
      for (const quest of questRules.quests) {
        expect(list[quest.id]?.title, quest.id).toBeTruthy()
        expect(list[quest.id]?.steps).toHaveLength(quest.steps.length)
        expect(list[quest.id]?.done).toBeTruthy()
      }
    }
  })

  it('begins at the start level, with different stories for different heroes', () => {
    const state = startQuests(village([hero('a', questRules.startLevel - 1), hero('b', questRules.startLevel), hero('c', 9)]), now)
    expect(state.roster[0]!.quest).toBeUndefined()
    const [b, c] = [state.roster[1]!.quest!, state.roster[2]!.quest!]
    expect(b.step).toBe(0)
    expect(b.id).not.toBe(c.id)
  })

  it('counts wins, finishes the story and lifts every potential', () => {
    let state = village([hero('h', 10)])
    state = { ...state, roster: [{ ...state.roster[0]!, quest: { id: 'masterTeaching', step: 1, progress: 4, startedAt: now } }] }
    const before = state
    // One more win finishes step two; the hard win needs a dungeon near the hero's level.
    state = advanceQuests(state, ['h'], 'hill_cave', true, before, now).state
    expect(state.roster[0]!.quest).toMatchObject({ step: 2, progress: 0 })
    state = advanceQuests(state, ['h'], 'hill_cave', true, state, now).state
    expect(state.roster[0]!.quest!.progress).toBe(0)
    const { state: done, events } = advanceQuests(state, ['h'], 'sunken_crypt', true, state, now)
    const finished = done.roster[0]!
    expect(finished.quest!.doneAt).toBe(now)
    expect(events.at(-1)).toMatchObject({ kind: 'done', quest: 'masterTeaching' })
    expect(finished.potentials.str).toBe(stats.str + questRules.reward.potentials)
    expect(finished.chronicle?.at(-1)?.kind).toBe('quest')
  })

  it('does not count losses', () => {
    const state = village([{ ...hero('h', 10), quest: { id: 'lostSibling', step: 0, progress: 0, startedAt: now } }])
    expect(advanceQuests(state, ['h'], 'hill_cave', false, state, now).state.roster[0]!.quest!.progress).toBe(0)
  })

  it('takes a hand-over only when the village has it', () => {
    const state = village([{ ...hero('h', 10), quest: { id: 'lostSibling', step: 2, progress: 0, startedAt: now } }])
    expect(reduce({ ...state, gold: 10 }, { type: 'questDeliver', heroId: 'h' }).notice).toBe('poor')
    const paid = reduce(state, { type: 'questDeliver', heroId: 'h' })
    expect(paid.gold).toBe(state.gold - 80)
    expect(paid.roster[0]!.quest!.doneAt).toBeDefined()
    expect(reduce(paid, { type: 'questDeliver', heroId: 'h' }).notice).toBe('missing')
  })

  it('moves a level step once the level is reached', () => {
    const base = village([{ ...hero('h', 10), quest: { id: 'oldRival', step: 0, progress: 0, target: 12, startedAt: now } }])
    const grown = { ...base, roster: [createHero({ ...base.roster[0]!, level: 12 })] }
    expect(advanceQuests(grown, [], 'hill_cave', true, grown, now).state.roster[0]!.quest!.step).toBe(1)
  })

  it('keeps the quest through a save round trip', () => {
    const state = village([{ ...hero('h', 10), quest: { id: 'promise', step: 1, progress: 0, startedAt: now } }])
    expect(createHero(state.roster[0]!).quest).toEqual({ id: 'promise', step: 1, progress: 0, startedAt: now })
    expect(createHero({ ...state.roster[0]!, quest: { id: 'nope', step: 0, progress: 0, startedAt: now } }).quest).toBeUndefined()
  })
})
