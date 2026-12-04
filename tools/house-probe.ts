// Run: SIM_SAVE_PROMOTION=1 SIM_PARTIES=3 npx tsx tools/house-probe.ts [days=60] [seed=1]
// Who lives in each house at the end of a run, and their blood (Docs/bloodline.md, G7).
import { simulateVillage } from './village-balance'
import { houseMembers } from '../src/core/houses'
import { isChild } from '../src/core/hero'
const days = Number(process.argv[2] ?? 60)
const seed = Number(process.argv[3] ?? 1)
const { state, deaths } = simulateVillage(seed, days, undefined, true, true)
const tag = (hero: { name: string; gender: string; age: number; classId: string; potential: number; blood?: { main?: { id: string; level: number }; side?: { id: string; level: number } }; spouseId?: string | null }) =>
  `${hero.name}(${hero.gender[0]}${Math.floor(hero.age)} L${(hero as { level?: number }).level} ${hero.classId} p${hero.potential} ${hero.blood?.main ? hero.blood.main.id + hero.blood.main.level : '-'}${hero.blood?.side ? '/' + hero.blood.side.id + hero.blood.side.level : ''}${hero.spouseId ? ' ♥' : ''})`
for (const house of state.houses ?? []) {
  const { living, retired, graves } = houseMembers(state, house)
  console.log(`${house.name} ${house.bloodline} estate${house.estate} | living ${living.length} (children ${living.filter(isChild).length}) retired ${retired.length} graves ${graves.length}`)
  console.log('   ', living.map(tag).join(' '))
}
const outside = state.roster.filter((hero) => !(state.houses ?? []).some((house) => houseMembers(state, house).living.includes(hero)))
console.log(`no house: ${outside.length}, single adult women ${outside.filter((hero) => hero.gender === 'female' && !isChild(hero) && !hero.spouseId).length}`)
console.log('graveyard', state.graveyard.length, 'retirees', state.retirees.length, 'roster', state.roster.length)
const causes: Record<string, number> = {}
for (const grave of state.graveyard) {
  const key = `${grave.cause ?? '?'} age${Math.floor((grave.age ?? 0) / 10) * 10}s L${Math.floor(grave.level / 10) * 10}s`
  causes[key] = (causes[key] ?? 0) + 1
}
console.log(JSON.stringify(causes))
console.log(JSON.stringify(Object.entries(deaths).sort((a, b) => b[1] - a[1]).slice(0, 25)))
