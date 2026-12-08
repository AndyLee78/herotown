// Run: npx tsx tools/ultimates.ts [level=34] [samples=6] [classes,comma,separated]
// Each class's three ultimates against none (Docs/ultimates.md): the class
// takes the last slot of a starter party, learns the branch in full plus
// three steps of the next, and fights dungeons around its level.
import { classById, classList, dungeons, progression } from '../src/core/data'
import { DEFAULT_TACTICS, runDungeon } from '../src/core/dungeon'
import { createHero, generateHero } from '../src/core/hero'
import { createRng } from '../src/core/rng'
import { ultimatesOf } from '../src/core/ultimates'
import type { ClassId, PartyMember } from '../src/core/types'
import { starterParties } from './curve'

const level = Number(process.argv[2] ?? 34)
const samples = Number(process.argv[3] ?? 6)
const battles = 3
const parties = starterParties(samples)
const picks = (classId: ClassId, branch: number) => {
  const skills = classById(classId).skills
  const step = (b: number, tier: number) => skills.find((s) => s.branch === b && s.tier === tier)!.id
  const next = (branch + 1) % 3
  return [step(branch, 1), step(branch, 2), step(branch, 3), step(next, 1), step(next, 2), step(next, 3)]
}
const lifted = (party: PartyMember[], classId: ClassId, branch: number, ultimate?: string, sample = 0): PartyMember[] => party.map(({ hero, row }, index) => {
  const base = index === party.length - 1 ? generateHero(createRng(500 + sample), `subject-${sample}`, 0, 0.5, classId) : hero
  const learned = index === party.length - 1 ? picks(classId, branch) : picks(base.classId, 0)
  return { row, hero: createHero({ ...base, level, training: (level - 1) * progression.trainingPerLevel, learned, ...(index === party.length - 1 && ultimate ? { ultimate } : {}) }) }
})
const targets = dungeons.filter((d) => !('special' in d) && d.recommendedLevel >= level - 2 && d.recommendedLevel <= level + 8).map((d) => d.id)
function score(build: (party: PartyMember[], sample: number) => PartyMember[]) {
  let wins = 0, runs = 0, hp = 0, fired = 0, floors = 0
  parties.forEach((party, sample) => {
    for (const id of targets) for (let b = 0; b < battles; b += 1) {
      const result = runDungeon(build(party, sample), id, DEFAULT_TACTICS, sample * 100 + b + 1)
      if (!result.ok) continue
      runs += 1
      if (result.report.victory) wins += 1
      const units = result.report.units ?? []
      floors += result.report.floorsCleared ?? 0
      fired += result.report.log.filter((entry) => entry.key === 'log.ultimate').length
      hp += units.length ? units.reduce((t, u) => t + Math.max(0, u.hp) / Math.max(1, u.maxHp), 0) / units.length : 0
    }
  })
  return { win: wins / runs, hp: hp / runs, fired: fired / runs }
}
console.log(`level ${level}, dungeons ${targets.join(', ')}`)
const rows: string[] = []
const only = process.argv[4]?.split(',')
for (const klass of classList.filter((entry) => !only || only.includes(entry.id))) {
  const line = [klass.id.padEnd(12)]
  for (const ult of ultimatesOf(klass.id)) {
    const none = score((party, sample) => lifted(party, klass.id, ult.branch, undefined, sample))
    const withUlt = score((party, sample) => lifted(party, klass.id, ult.branch, ult.id, sample))
    line.push(`${ult.id.split('.')[2]!.padEnd(12)} win ${((withUlt.win - none.win) * 100).toFixed(0).padStart(3)} hp ${((withUlt.hp - none.hp) * 100).toFixed(1).padStart(5)} x${withUlt.fired.toFixed(1)}`)
  }
  rows.push(line.join(' | '))
  console.log(line.join(' | '))
}
