import { describe, expect, it } from 'vitest'
import { barNotes, barPlan, PIECES, startMusic } from './music'

describe('music', () => {
  for (const piece of PIECES) {
    it(`${piece.id} fills every bar and stays in range`, () => {
      expect(piece.tune).toHaveLength(piece.chords.length)
      piece.tune.forEach((line, bar) => {
        expect(line.split(' ').reduce((sum, token) => sum + Number(token.split(':')[1]), 0)).toBe(piece.beats)
        for (const note of barNotes(piece, bar)) {
          expect(note.midi).toBeGreaterThanOrEqual(36)
          expect(note.midi).toBeLessThanOrEqual(84)
          expect(note.at).toBeLessThan(piece.beats)
        }
      })
      expect(barPlan(piece)).toHaveLength(piece.chords.length * 2)
    })
  }

  it('does nothing when the platform has no audio context', () => {
    expect(() => startMusic()).not.toThrow()
  })
})
