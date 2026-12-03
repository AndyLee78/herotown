import { dungeonById } from './data'
import type { GameState } from './game'
import { raidVariant } from './raid'
import { abyssFloors } from './trials'
import type { DungeonFloor } from './types'

// The floors a party will meet when a special fight lays them out itself:
// this week's raid boss, the abyss below the checkpoint (Docs/combat-depth.md 5).
// Other dungeons keep their own floors.
export function plannedFloors(state: GameState, dungeonId: string, now: number): DungeonFloor[] | undefined {
  const dungeon = dungeonById(dungeonId)
  if (dungeon.special === 'endless') return abyssFloors(state.abyss.checkpoint)
  if (dungeon.special === 'raid') return raidVariant(state, now).floors
  return undefined
}
