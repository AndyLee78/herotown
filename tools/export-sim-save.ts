// Run: npx tsx tools/export-sim-save.ts [seed=2] [days=3] [out]
// Writes a simulated mid-game save for screen checks (exportSave format).
import { writeFileSync } from 'node:fs'
import { exportSave } from '../src/core/game'
import { simulateVillage } from './village-balance'
const seed = Number(process.argv[2] ?? 2)
const days = Number(process.argv[3] ?? 3)
const out = process.argv[4] ?? 'sim-save.json'
const { state } = simulateVillage(seed, days, undefined, true, true)
writeFileSync(out, exportSave(state))
console.log(out, state.roster.length, state.gold)
