import { POTENTIAL_MAX } from './growth'
import { describe, expect, it } from 'vitest'
import { FEATURES } from './firstTry'
import { familyRules, schoolRules } from './data'
import { freshState, migrate, reduce, type GameState } from './game'
import { createHero } from './hero'
import { graduate, specialLesson, teachSeason, timeForSpecial, tuition } from './school'
import type { Hero } from './types'

// Docs/school.md: enrolment, lessons each season, careers at coming of age.

const now = 1_700_000_000_000
const stats = { str: 12, agi: 12, vit: 12, int: 12, wil: 12, wis: 12 }

function child(id: string, age: number, gender: 'male' | 'female' = 'male'): Hero {
  return createHero({ id, name: id, gender, classId: 'warrior', age, potentials: stats, potential: 50, parents: ['m', 'f'] })
}

function town(roster: Hero[], school = 1): GameState {
  const base = freshState(5, now)
  // An elder child grew up and left, so nobody here is the fast-growing first (firstborn.test.ts).
  const elder = { ...child('elder', 30), year: 1 }
  return { ...base, departed: [elder], tried: [...FEATURES], gold: 1000, roster, buildings: { ...base.buildings, school } }
}

describe('enrolment', () => {
  it('takes every child from age 5, with no limit on seats', () => {
    const state = town([child('a', 6), child('b', 7), child('c', 8), child('baby', 2)])
    expect(reduce({ ...state, buildings: { ...state.buildings, school: 0 } }, { type: 'enroll', heroId: 'a', career: null }).notice).toBe('noSchool')
    expect(reduce(state, { type: 'enroll', heroId: 'baby', career: null }).notice).toBe('tooYoung')
    let next = reduce(state, { type: 'enroll', heroId: 'a', career: 'rogue' })
    next = reduce(next, { type: 'enrollAll' })
    expect(next.notice).toBeNull()
    expect(next.roster.map((hero) => hero.school)).toEqual([{ career: 'rogue', seasons: 0 }, { seasons: 0 }, { seasons: 0 }, undefined])
    expect(reduce(next, { type: 'enrollAll' }).notice).toBe('missing')
    expect(reduce(next, { type: 'enroll', heroId: 'a', career: null }).roster[0]?.school).toEqual({ seasons: 0 })
    expect(reduce(next, { type: 'unenroll', heroId: 'a' }).roster[0]?.school).toBeUndefined()
  })

  it('lets only girls choose the dancer career', () => {
    const state = town([child('boy', 6), child('girl', 6, 'female')])
    expect(reduce(state, { type: 'enroll', heroId: 'boy', career: 'dancer' }).notice).toBe('career')
    expect(reduce(state, { type: 'enroll', heroId: 'girl', career: 'dancer' }).notice).toBeNull()
  })
})

describe('lessons', () => {
  it('charge tuition each season and grow potential', () => {
    let state = reduce(town([child('a', 6)]), { type: 'enroll', heroId: 'a', career: null })
    state = teachSeason(teachSeason(state))
    const pupil = state.roster[0]!
    expect(state.gold).toBe(1000 - 2 * tuition(state))
    expect(pupil.potential).toBe(50 + 2 * schoolRules.potentialPerSeason[0]!)
    expect(pupil.potentials).toEqual(stats)
    expect(pupil.school?.seasons).toBe(2)
  })

  it('skips a season it cannot pay for', () => {
    const state = { ...reduce(town([child('a', 6)]), { type: 'enroll', heroId: 'a', career: null }), gold: 0 }
    const after = teachSeason(state)
    expect(after.roster[0]?.potential).toBe(50)
    expect(after.roster[0]?.school?.seasons).toBe(0)
  })

  it('teaches with each round of birthdays, only while the game is played', () => {
    const base = reduce(town([child('a', 6)]), { type: 'enroll', heroId: 'a', career: null })
    const late = { ...base, aging: { ms: familyRules.ageEveryMs - 1000, turns: 0 } }
    expect(reduce(late, { type: 'catchUp', now: now + 2000 }).roster[0]?.school?.seasons).toBe(0)
    expect(reduce(late, { type: 'catchUp', now: now + 2000, live: true }).roster[0]?.school?.seasons).toBe(1)
  })
})

describe('coming of age', () => {
  it('takes the chosen career after enough seasons, and leaves school either way', () => {
    const studied = { ...child('a', familyRules.adultAge), school: { career: 'rogue' as const, seasons: schoolRules.careerSeasons } }
    const graduated = graduate(studied)
    expect(graduated.classId).toBe('rogue')
    expect(graduated.school).toBeUndefined()
    const brief = graduate({ ...studied, school: { career: 'rogue' as const, seasons: 1 } })
    expect(brief.classId).toBe('warrior')
  })

  it('graduates a pupil who comes of age on that birthday', () => {
    const pupil = { ...child('a', familyRules.adultAge - 1), school: { career: 'archer' as const, seasons: 5 } }
    const base = town([pupil])
    const late = { ...base, aging: { ms: familyRules.ageEveryMs - 1000, turns: familyRules.childAgeTurns - 1 } }
    const grown = reduce(late, { type: 'catchUp', now: now + 2000, live: true }).roster[0]!
    expect(grown.classId).toBe('archer')
    expect(grown.school).toBeUndefined()
  })

  it('opens a version 18 save with nobody at school', () => {
    const old = { ...town([child('a', 6)]), version: 18 } as Record<string, unknown>
    expect(migrate(JSON.parse(JSON.stringify(old)), now).roster[0]?.school).toBeUndefined()
  })
})

describe('review 62e7837 fixes', () => {
  it('keeps the gear of a pupil who takes a new career', () => {
    const charm = { id: 'charm', recipeId: 'trinket.alert', slot: 'trinket' as const, grade: 'common' as const, enhance: 0 }
    const pupil = { ...child('a', familyRules.adultAge), gear: [...child('a', 6).gear, charm], school: { career: 'rogue' as const, seasons: 3 } }
    const graduated = graduate(pupil)
    expect(graduated.classId).toBe('rogue')
    expect(graduated.gear.some((item) => item.id === 'charm')).toBe(true)
  })

  it('gives a pupil the last lesson before graduating', () => {
    const pupil = { ...child('a', familyRules.adultAge - 1), school: { career: 'rogue' as const, seasons: 2 } }
    const base = town([pupil])
    const late = { ...base, aging: { ms: familyRules.ageEveryMs - 1000, turns: familyRules.childAgeTurns - 1 } }
    const after = reduce(late, { type: 'catchUp', now: now + 2000, live: true })
    expect(after.roster[0]?.classId).toBe('rogue')
    expect(after.gold).toBeLessThan(base.gold)
  })

  it('teaches past 100 up to the bloodline cap, never above it', () => {
    const genius = { ...child('g', 6), potential: 105 }
    const state = reduce(town([genius]), { type: 'enroll', heroId: 'g', career: null })
    expect(teachSeason(state).roster[0]?.potential).toBeGreaterThan(105)
    const top = { ...child('t', 6), potential: POTENTIAL_MAX }
    const full = reduce(town([top]), { type: 'enroll', heroId: 't', career: null })
    expect(teachSeason(full).roster[0]?.potential).toBe(POTENTIAL_MAX)
  })
})

describe('special lessons (2026-12-20)', () => {
  const { durationMs } = schoolRules.special
  const enrolled = (age = 6, school = 1) => reduce(town([child('a', age)], school), { type: 'enroll', heroId: 'a', career: 'rogue' })
  const play = (state: GameState, ms: number, open = true) => {
    let next = state
    for (let left = ms; left > 0; left -= 60_000) next = reduce(next, { type: 'catchUp', now: next.lastTickAt + 60_000, open })
    return next
  }

  it('cost gold by school level and raise the chosen stat once the time is played', () => {
    for (const level of [1, 4]) {
      const state = { ...enrolled(6, level), gold: 5000 }
      const { gold, gain } = specialLesson(state)
      expect([gold, gain]).toEqual([schoolRules.special.gold[level - 1], schoolRules.special.gain[level - 1]])
      const started = reduce(state, { type: 'specialLesson', heroId: 'a', stat: 'wis' })
      expect(started.gold).toBe(5000 - gold)
      expect(reduce(started, { type: 'specialLesson', heroId: 'a', stat: 'str' }).notice).toBe('specialBusy')
      const nearly = play(started, durationMs - 60_000)
      expect(nearly.roster.find(({ id }) => id === 'a')).toMatchObject({ potentials: { wis: 12 }, school: { special: { left: 60_000 } } })
      const done = play(nearly, 60_000).roster.find(({ id }) => id === 'a')!
      expect(done.potentials).toEqual({ ...stats, wis: 12 + gain })
      expect(done.school?.special).toBeUndefined()
      expect(done.school?.career).toBe('rogue')
    }
  })

  it('stand still while the game is closed and survive a reload', () => {
    const started = reduce(enrolled(), { type: 'specialLesson', heroId: 'a', stat: 'str' })
    const away = reduce(started, { type: 'catchUp', now: started.lastTickAt + 6 * 3_600_000 })
    expect(away.roster.find(({ id }) => id === 'a')?.school?.special?.left).toBe(durationMs)
    const loaded = migrate(JSON.parse(JSON.stringify(started)), now)
    expect(loaded.roster[0]?.school).toEqual(started.roster[0]?.school)
  })

  it('need a pupil, the gold and enough time before the coming of age', () => {
    expect(reduce(town([child('a', 6)]), { type: 'specialLesson', heroId: 'a', stat: 'str' }).notice).toBe('missing')
    expect(reduce({ ...enrolled(), gold: 10 }, { type: 'specialLesson', heroId: 'a', stat: 'str' }).notice).toBe('poor')
    const old = enrolled(12)
    expect(timeForSpecial(old, old.roster[0]!)).toBe(true)
    const late = { ...old, aging: { ms: 1, turns: familyRules.childAgeTurns - 2 } }
    expect(reduce(late, { type: 'specialLesson', heroId: 'a', stat: 'str' }).notice).toBe('specialLate')
    // The last one that fits ends in time, on the birthday itself.
    const fits = { ...old, aging: { ms: 0, turns: familyRules.childAgeTurns - 2 } }
    const grown = play(reduce(fits, { type: 'specialLesson', heroId: 'a', stat: 'str' }), durationMs).roster.find(({ id }) => id === 'a')!
    expect([grown.age, grown.potentials.str]).toEqual([familyRules.adultAge, 13])
  })

  it('give the gold back when the child leaves', () => {
    const state = enrolled()
    const started = reduce(state, { type: 'specialLesson', heroId: 'a', stat: 'str' })
    const left = reduce(started, { type: 'unenroll', heroId: 'a' })
    expect(left.gold).toBe(state.gold)
    expect(left.roster[0]?.potentials).toEqual(stats)
  })
})
