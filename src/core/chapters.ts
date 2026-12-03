import data from '../data/chapters.json'
import type { GameState } from './game'
import { townLevelOf } from './game'
import { applyIncidentEffects, type IncidentChange, type IncidentEffect } from './incidents'
import { createRng } from './rng'

// The village's story in chapters (Docs/chapters.md, 2026-12-03): the scenes
// after each first clear (Docs/lore.md) are grouped into ten chapters, each
// with a goal (dungeons to clear and a town level to reach). When a chapter's
// goal is met the player closes it by picking one of two rewards.

export type ChapterChoice = { id: string; effects: IncidentEffect[] }
export type Chapter = { id: string; dungeons: string[]; townLevel: number; choices: ChapterChoice[] }
export const chapterRules = data as { chapters: Chapter[] }
export const chapters = chapterRules.chapters

// The chapter now under way; past the last one the story is done.
export function currentChapter(state: Pick<GameState, 'chapter'>): Chapter | null {
  return chapters[state.chapter ?? 0] ?? null
}

export function chapterGoals(state: GameState, chapter: Chapter) {
  return {
    dungeons: chapter.dungeons.map((id) => ({ id, done: state.cleared.includes(id) })),
    town: { level: chapter.townLevel, done: townLevelOf(state).level >= chapter.townLevel },
  }
}

export function chapterMet(state: GameState, chapter: Chapter): boolean {
  const goals = chapterGoals(state, chapter)
  return goals.town.done && goals.dungeons.every((entry) => entry.done)
}

// Waiting for the player to pick a reward.
export function chapterReady(state: GameState): Chapter | null {
  const chapter = currentChapter(state)
  return chapter && chapterMet(state, chapter) ? chapter : null
}

// A save from before the chapters starts at the first chapter it has not yet
// met, so it is not handed rewards for the past.
export function firstOpenChapter(state: GameState): number {
  const index = chapters.findIndex((chapter) => !chapterMet(state, chapter))
  return index < 0 ? chapters.length : index
}

export function readChapter(value: unknown, state: GameState): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= chapters.length ? value : firstOpenChapter(state)
}

export type ChapterLog = { id: string; choice: string; at: number; changes: IncidentChange[] }

export function closeChapter(state: GameState, choiceId: string, now: number): GameState {
  const chapter = chapterReady(state)
  const choice = chapter?.choices.find((entry) => entry.id === choiceId)
  if (!chapter || !choice) return { ...state, notice: 'missing' }
  const rng = createRng(state.seed + (state.chapter ?? 0) * 7717 + 29)
  const { state: next, changes } = applyIncidentEffects(state, [], choice.effects, rng, now)
  return {
    ...next,
    notice: null,
    chapter: (state.chapter ?? 0) + 1,
    chapterLog: [...(state.chapterLog ?? []), { id: chapter.id, choice: choice.id, at: now, changes }].slice(-chapters.length),
  }
}
