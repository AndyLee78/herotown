// Run: npx tsx tools/replay-timing.ts
// Compares the fight time on the clock with the length of its replay (2026-11-30).
import { canDeploy } from '../src/core/hero'
// Compares the fight time on the clock (ticks × msPerTick) with the replay's own length.
import { runDungeon, DEFAULT_TACTICS } from '../src/core/dungeon'
import { expeditionRules } from '../src/core/data'
import { simulateVillage } from './village-balance'
import { buildSteps } from '../src/ui/voxel/replay'
import { replayLength } from '../src/ui/voxel/BattleScene'
const { state } = simulateVillage(2, 3, undefined, true, true)
const party = state.roster.filter((hero) => canDeploy({ ...hero, condition: 'healthy' }) && hero.age >= 16).map((hero) => ({ ...hero, condition: 'healthy' as const, fatigue: 0 })).slice(0, 5).map((hero, index) => ({ hero, row: index < 2 ? 'front' as const : 'back' as const }))
for (const id of ['hill_cave', 'moss_path', 'barrow', 'sunken_crypt', 'venom_marsh', 'bandit_fort', 'haunted_citadel', 'dragon_nest']) {
  for (let seed = 1; seed <= 3; seed += 1) {
    const result = runDungeon(party, id, DEFAULT_TACTICS, seed * 101, {})
    if (!result.ok) { console.log(id, 'not ok', result.error); continue }
    const r = result.report
    const clock = r.ticks * expeditionRules.msPerTick / 1000
    const replay = replayLength(buildSteps(r))
    console.log(id, seed, 'clock', clock.toFixed(1), 'replay', replay.toFixed(1), 'speed', (replay / clock).toFixed(2), 'steps', buildSteps(r).length, 'last', buildSteps(r).slice(-1)[0]?.type)
  }
}
