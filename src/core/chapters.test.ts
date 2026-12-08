import { describe, expect, it } from 'vitest'
import en from '../locales/en.json'
import ko from '../locales/ko.json'
import { chapterReady, chapters, firstOpenChapter } from './chapters'
import { dungeonById } from './data'
import { freshState, migrate, reduce, type GameState } from './game'

// The story in chapters (Docs/chapters.md, 2026-12-03).

const now = 1_800_000_000_000

describe('story chapters', () => {
  it('has eighteen chapters over the main dungeons, with text in both languages', () => {
    // Chapters 11 and 12 follow the late dungeons (Docs/combat-depth.md 4), 13-18 tiers 15-20 (Docs/tiers-20.md).
    expect(chapters).toHaveLength(18)
    for (const chapter of chapters) {
      for (const id of chapter.dungeons) expect(dungeonById(id).side).toBeFalsy()
      expect(chapter.choices.map((choice) => choice.id)).toEqual(['feast', 'store'])
      for (const locale of [ko, en]) {
        const text = (locale.chapters.list as Record<string, { title: string; summary: string; ending: string }>)[chapter.id]
        expect(text?.title && text.summary && text.ending, chapter.id).toBeTruthy()
      }
    }
  })

  it('waits for the goal, then closes with the reward picked', () => {
    const base = freshState(2, now)
    expect(base.chapter).toBe(0)
    expect(chapterReady(base)).toBeNull()
    const met: GameState = { ...base, cleared: ['hill_cave'] }
    expect(chapterReady(met)?.id).toBe('ch1')
    const closed = reduce(met, { type: 'closeChapter', choice: 'feast', now })
    expect(closed.chapter).toBe(1)
    expect(closed.gold).toBe(met.gold + 60)
    expect(closed.chapterLog?.at(-1)).toMatchObject({ id: 'ch1', choice: 'feast' })
    expect(reduce(closed, { type: 'closeChapter', choice: 'feast', now }).notice).toBe('missing')
  })

  it('starts an older save at its first unmet chapter without past rewards', () => {
    const base = freshState(2, now)
    const played: GameState = { ...base, cleared: ['hill_cave', 'moss_path', 'abandoned_mine'], fame: 0 }
    expect(firstOpenChapter(played)).toBe(1)
    const { chapter: _chapter, ...older } = played
    expect(migrate(older, now).chapter).toBe(1)
    expect(migrate({ ...played, chapter: 0 }, now).chapter).toBe(0)
  })
})
