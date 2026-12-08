// Run: npx tsx tools/signatures.ts [level=24] [samples=6] [out.json] [base.json] [classes,comma,separated]
// Class skills by branch (Docs/skills.md "직업 고유 효과"): the class takes the
// last slot of a starter party, learns one branch in full plus the next, and
// fights dungeons around its level. With a base file, prints the change.
import { readFileSync, writeFileSync } from 'node:fs'
import { classById, classList, dungeons, progression } from '../src/core/data'
import { DEFAULT_TACTICS, runDungeon } from '../src/core/dungeon'
import { createHero, generateHero } from '../src/core/hero'
import { createRng } from '../src/core/rng'
import type { ClassId, PartyMember } from '../src/core/types'
import { starterParties } from './curve'

const level = Number(process.argv[2] ?? 24)
const samples = Number(process.argv[3] ?? 6)
const out = process.argv[4]
const base = process.argv[5] ? (JSON.parse(readFileSync(process.argv[5], 'utf8')) as Record<string, { win: number; hp: number }>) : undefined
const battles = 3
const parties = starterParties(samples)
const picks = (classId: ClassId, branch: number) => {
  const skills = classById(classId).skills
  const step = (b: number, tier: number) => skills.find((s) => s.branch === b && s.tier === tier)!.id
  const next = (branch + 1) % 3
  return [step(branch, 1), step(branch, 2), step(branch, 3), step(next, 1), step(next, 2), step(next, 3)]
}
const lifted = (party: PartyMember[], classId: ClassId, branch: number, sample: number): PartyMember[] => party.map(({ hero, row }, index) => {
  const last = index === party.length - 1
  const who = last ? generateHero(createRng(500 + sample), `subject-${sample}`, 0, 0.5, classId) : hero
  return { row, hero: createHero({ ...who, level, training: (level - 1) * progression.trainingPerLevel, learned: picks(who.classId, last ? branch : 0) }) }
})
const targets = dungeons.filter((d) => !('special' in d) && d.recommendedLevel >= level - 2 && d.recommendedLevel <= level + 6).map((d) => d.id)
function score(classId: ClassId, branch: number) {
  let wins = 0, runs = 0, hp = 0
  parties.forEach((party, sample) => {
    for (const id of targets) for (let b = 0; b < battles; b += 1) {
      const result = runDungeon(lifted(party, classId, branch, sample), id, DEFAULT_TACTICS, sample * 100 + b + 1)
      if (!result.ok) continue
      runs += 1
      if (result.report.victory) wins += 1
      const units = result.report.units ?? []
      hp += units.length ? units.reduce((t, u) => t + Math.max(0, u.hp) / Math.max(1, u.maxHp), 0) / units.length : 0
    }
  })
  return { win: wins / runs, hp: hp / runs }
}
console.log(`level ${level}, dungeons ${targets.join(', ')}`)
const all: Record<string, { win: number; hp: number }> = {}
const only = process.argv[6]?.split(',')
for (const klass of classList.filter((entry) => !only || only.includes(entry.id))) {
  const line = [klass.id.padEnd(12)]
  for (let branch = 0; branch < 3; branch += 1) {
    const key = `${klass.id}.${branch}`
    const now = score(klass.id, branch)
    all[key] = now
    const was = base?.[key]
    const delta = was ? ` (${((now.win - was.win) * 100).toFixed(0).padStart(3)})` : ''
    line.push(`${klass.branches[branch]!.id.split('.')[1]!.padEnd(10)} ${(now.win * 100).toFixed(0).padStart(3)}%${delta}`)
  }
  console.log(line.join(' | '))
}
if (out && out !== '-') writeFileSync(out, JSON.stringify(all, null, 1))
