import { describe, expect, it } from 'vitest'
import names from '../data/names.json'
import ja from '../locales/names.ja.json'
import ko from '../locales/names.ko.json'
import { nameTable, withLocalNames } from './names'

const all = [...names.male, ...names.female]

describe('hero names in the player\'s script', () => {
  // Houses are told apart by name, so no two may be written alike.
  for (const [language, table, script] of [['ko', ko, /^[가-힣]+$/], ['ja', ja, /^[ァ-ヶー]+$/]] as const) {
    it(`${language} writes every name, each its own way`, () => {
      expect(Object.keys(table).sort()).toEqual([...all].sort())
      expect(Object.values(table).filter((name) => !script.test(name))).toEqual([])
      expect(new Set(Object.values(table)).size).toBe(all.length)
    })
  }

  it('leaves the state alone and keeps what has no names in it', () => {
    const state = { gold: 5, stock: { iron: 1 }, roster: [{ id: 'h1', name: 'Oliver', family: 'Hugo', nickname: 'Oliver' }], log: [{ params: { spouse: 'Iris', note: 'Iris wins' } }] }
    const before = JSON.stringify(state)
    const shown = withLocalNames(state, nameTable('ko'))
    expect(JSON.stringify(state)).toBe(before)
    expect(shown.roster[0]).toEqual({ id: 'h1', name: '올리버', family: '휴고', nickname: 'Oliver' })
    expect(shown.log[0]!.params).toEqual({ spouse: '아이리스', note: 'Iris wins' })
    expect(shown.stock).toBe(state.stock)
    expect(withLocalNames(state, nameTable('ko'))).toBe(shown)
  })

  it('shows English as it is', () => {
    const state = { name: 'Oliver' }
    expect(withLocalNames(state, nameTable('en'))).toBe(state)
  })
})
