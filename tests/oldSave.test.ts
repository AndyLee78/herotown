import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { exportSave, importSave, migrate, reduce, type GameState } from '../src/core/game'

// A town made by the simulator with the code of store version 1.0 (2026-12-13).
// Players who have that version must find everything they had (Docs/android.md).
const old = JSON.parse(readFileSync(new URL('./fixtures/save-1.0.json', import.meta.url), 'utf8')) as GameState
const heroes = (state: GameState) => state.roster.map(({ id, name, classId, level, age, equipment }) => ({ id, name, classId, level, age, equipment }))

it('opens a town from store version 1.0 with nothing lost, and plays on', () => {
  const town = migrate(structuredClone(old), old.lastTickAt)
  expect(heroes(town)).toEqual(heroes(old))
  expect(town.retirees.map(({ hero }) => hero.id)).toEqual(old.retirees.map(({ hero }) => hero.id))
  expect(town.houses.map(({ id, name, estate }) => ({ id, name, estate }))).toEqual(old.houses.map(({ id, name, estate }) => ({ id, name, estate })))
  expect(town.buildings).toMatchObject(old.buildings)
  expect([town.gold, town.materials, town.vault, town.stash.length, town.graveyard.length]).toEqual([old.gold, old.materials, old.vault, old.stash.length, old.graveyard.length])

  let later = town
  for (let hour = 1; hour <= 24; hour++) later = reduce(later, { type: 'catchUp', now: old.lastTickAt + hour * 3_600_000 })
  expect(heroes(importSave(exportSave(later), later.lastTickAt))).toEqual(heroes(later))
})
