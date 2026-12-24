import { describe, expect, it } from 'vitest'
import { FramePace } from './framePace'

function drawnIn(hz: number, seconds: number, options: { lively?: boolean; stirAt?: number } = {}): number {
  const pace = new FramePace()
  let drawn = 0
  for (let i = 0; i < hz * seconds; i += 1) {
    if (i === options.stirAt) pace.stir()
    if (pace.due((i * 1000) / hz, options.lively)) drawn += 1
  }
  return drawn / seconds
}

describe('village frame pace', () => {
  it('draws about 30 times a second on any screen while nothing is touched', () => {
    for (const hz of [60, 75, 120, 144, 165, 240]) {
      expect(drawnIn(hz, 4), `${hz} Hz`).toBeGreaterThanOrEqual(24)
      expect(drawnIn(hz, 4), `${hz} Hz`).toBeLessThanOrEqual(34)
    }
  })

  it('draws about twice as often while the view moves', () => {
    for (const hz of [60, 75, 120, 144, 165, 240]) {
      expect(drawnIn(hz, 4, { lively: true }), `${hz} Hz`).toBeGreaterThanOrEqual(48)
      expect(drawnIn(hz, 4, { lively: true }), `${hz} Hz`).toBeLessThanOrEqual(76)
    }
  })

  it('goes back to the calm pace soon after the view stops', () => {
    const calm = drawnIn(120, 4) * 4
    const stirred = drawnIn(120, 4, { stirAt: 100 }) * 4
    expect(stirred - calm).toBeGreaterThan(10)
    expect(stirred - calm).toBeLessThan(20)
  })
})
