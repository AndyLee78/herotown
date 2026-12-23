import { describe, expect, it } from 'vitest'
import { play, soundAllowed, soundBlocked, SOUND_NAMES } from './sound'

describe('sound', () => {
  it('names seventeen effects and blocks a second hit inside the gap', () => {
    expect(SOUND_NAMES).toHaveLength(17)
    expect(soundBlocked('hit', 100, 20)).toBe(true)
    expect(soundBlocked('hit', 120, 20)).toBe(false)
    expect(soundBlocked('tap', 30, 20)).toBe(true)
    expect(soundBlocked('tap', 40, 20)).toBe(false)
    expect(soundBlocked('coin', 10, undefined)).toBe(false)
  })

  it('does nothing when the platform has no audio context', () => {
    expect(() => play('tap')).not.toThrow()
  })

  it('stays quiet in the background unless allowed there', () => {
    const prefs = { volume: 60, muted: false, background: false }
    expect(soundAllowed(prefs, false)).toBe(true)
    expect(soundAllowed(prefs, true)).toBe(false)
    expect(soundAllowed({ ...prefs, background: true }, true)).toBe(true)
    expect(soundAllowed({ ...prefs, muted: true }, false)).toBe(false)
    expect(soundAllowed({ ...prefs, volume: 0 }, false)).toBe(false)
  })
})
