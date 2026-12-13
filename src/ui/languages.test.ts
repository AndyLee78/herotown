import { describe, expect, it } from 'vitest'
import { pickLanguage } from './languages'

describe('language choice', () => {
  it('keeps what the player picked', () => {
    expect(pickLanguage('en', ['ja-JP'])).toBe('en')
    expect(pickLanguage('ja', ['ko-KR'])).toBe('ja')
  })

  it('follows the device, and falls back to English', () => {
    expect(pickLanguage(null, ['ja-JP', 'en-US'])).toBe('ja')
    expect(pickLanguage(null, ['fr-FR', 'ko'])).toBe('ko')
    expect(pickLanguage(null, ['fr-FR'])).toBe('en')
    expect(pickLanguage('xx', [])).toBe('en')
  })
})
