import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import en from './en.json'
import ja from './ja.json'
import ko from './ko.json'

function flat(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]]
  return Object.entries(value as Record<string, unknown>).flatMap(([key, entry]) => flat(entry, path ? `${path}.${key}` : key))
}

const blanks = (text: string) => [...new Set(text.match(/\{\{.*?\}\}/g) ?? [])].sort()

describe('locale files', () => {
  const korean = new Map(flat(ko))
  for (const [name, file] of [['en', en], ['ja', ja]] as const) {
    it(`${name} has the same texts as ko`, () => {
      expect(flat(file).map(([key]) => key).sort()).toEqual([...korean.keys()].sort())
    })
  }

  it('ja keeps every blank the game fills in, and no Korean', () => {
    const wrong = flat(ja).filter(([key, text]) => blanks(text).join() !== blanks(korean.get(key) ?? '').join() || /[가-힣]/.test(text))
    expect(wrong).toEqual([])
  })

  // Run tools/subset-ja-font.py again when this fails (Docs/languages.md).
  it('the Japanese font holds every character ja uses', () => {
    const have = new Set(readFileSync(new URL('../../tools/ja-font-chars.txt', import.meta.url), 'utf8'))
    const missing = new Set(flat(ja).flatMap(([, text]) => [...text]).filter((char) => char >= '　' && !have.has(char)))
    expect([...missing].join('')).toBe('')
  })
})
