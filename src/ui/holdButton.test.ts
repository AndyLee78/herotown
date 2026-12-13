import { describe, expect, it } from 'vitest'
import { holdGap } from './game/HoldButton'

describe('a held button', () => {
  it('quickens as it is held, down to a floor', () => {
    expect(holdGap(0)).toBe(160)
    expect(holdGap(10)).toBeLessThan(holdGap(5))
    expect(holdGap(500)).toBe(60)
  })
})
