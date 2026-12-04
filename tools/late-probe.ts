// Run: SIM_SPEND_EARLY=1 SIM_SAVE_PROMOTION=1 SIM_PARTIES=3 npx tsx tools/late-probe.ts [days=90] [seed=2]
// Why the late dungeons stay closed at the end of a run (Docs/bloodline.md, G7):
// the strongest heroes, whether the village can answer each trial dungeon's
// ordeals near its level, and who carries blood.
import { simulateVillage } from './village-balance'
import { dungeonById } from '../src/core/data'
import { dungeonUnlocked } from '../src/core/game'
import { canDeploy } from '../src/core/hero'
import type { Hero } from '../src/core/types'
import { perkOf } from '../src/core/houses'
import { floorsOrdeal, pickAnswerers, solvedOrdeals } from '../src/core/ordeals'
import type { GameState } from '../src/core/game'

const days = Number(process.argv[2] ?? 90)
const seed = Number(process.argv[3] ?? 2)
const { state, deaths } = simulateVillage(seed, days, undefined, true, true)
const blood = (hero: Hero) => `${hero.blood?.main ? ':' + hero.blood.main.id + hero.blood.main.level : ''}${hero.blood?.side ? '/' + hero.blood.side.id + hero.blood.side.level : ''}`
const answerer = (current: GameState, hero: Hero) => {
  const perk = perkOf(current, hero)
  return { hero, ...(perk ? { house: { bloodline: perk.bloodline, stage: perk.stage } } : {}) }
}
const able = state.roster.filter(canDeploy).sort((a, b) => b.level - a.level)
console.log('top levels', able.slice(0, 12).map((hero) => `${hero.classId}${hero.level}${blood(hero)}`).join(' '))
for (const id of ['sunken_capital', 'coral_prison', 'starfall_forest', 'mirror_maze', 'world_root', 'time_tomb']) {
  const dungeon = dungeonById(id)
  const ordeal = floorsOrdeal(dungeon.floors)!
  const near = able.filter((hero) => hero.level >= dungeon.recommendedLevel - 4).map((hero) => answerer(state, hero))
  const all = able.map((hero) => answerer(state, hero))
  console.log(id, 'unlocked', dungeonUnlocked(state, id), 'cleared', state.cleared.includes(id), 'answered near level', solvedOrdeals(pickAnswerers(near, ordeal, 5), ordeal).length, '/', ordeal.ids.length, 'any level', solvedOrdeals(pickAnswerers(all, ordeal, 5), ordeal).length, 'pool', near.length)
}
const lined = state.roster.filter((hero) => hero.condition !== 'dead' && (hero.blood?.main?.level ?? 0) + (hero.blood?.side?.level ?? 0) >= 2)
console.log('lined', lined.sort((a, b) => b.potential - a.potential).map((hero) => `${hero.classId}${hero.level}/p${Math.round(hero.potential)}/a${Math.floor(hero.age)}${blood(hero)}`).join(' '))
console.log('deaths by dungeon', JSON.stringify(deaths))
