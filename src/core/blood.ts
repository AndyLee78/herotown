import bloodData from '../data/blood.json'
import houseData from '../data/houses.json'
import { hashString } from './genes'
import { createRng } from './rng'
import type { BloodlineId, Hero } from './types'

// Bloodlines on heroes (Docs/bloodline.md 6.2, stage G3): a main line from the
// father's house and a side line from the mother, each at level 1-3. Level 3
// awakens the line's ability; two strong lines may join into a combined one.

export type Strand = { id: BloodlineId; level: number }
export type ComboId = 'guardOath' | 'dragonBreath' | 'huntersMark' | 'forestSong'
export type Blood = { main?: Strand; side?: Strand; combo?: ComboId }

export const bloodRules = bloodData
export const BLOODLINES = houseData.bloodlines as BloodlineId[]
const MAX = bloodData.maxLevel

export function isBloodline(value: unknown): value is BloodlineId {
  return typeof value === 'string' && (BLOODLINES as string[]).includes(value)
}

function readStrand(value: unknown): Strand | undefined {
  if (!value || typeof value !== 'object') return undefined
  const { id, level } = value as Record<string, unknown>
  if (!isBloodline(id) || typeof level !== 'number') return undefined
  return { id, level: Math.max(1, Math.min(MAX, Math.round(level))) }
}

export function readBlood(value: unknown): Blood | undefined {
  if (!value || typeof value !== 'object') return undefined
  const record = value as Record<string, unknown>
  const main = readStrand(record.main)
  const side = readStrand(record.side)
  const combo = bloodData.combo.pairs.some((pair) => pair.id === record.combo) ? (record.combo as ComboId) : undefined
  if (!main && !side) return undefined
  return { ...(main ? { main } : {}), ...(side && side.id !== main?.id ? { side } : {}), ...(combo ? { combo } : {}) }
}

export function hasLine(hero: Pick<Hero, 'blood'>, id: BloodlineId): boolean {
  return hero.blood?.main?.id === id || hero.blood?.side?.id === id
}

// Lines at level 3 have awakened their ability.
export function awakened(hero: Pick<Hero, 'blood'>): BloodlineId[] {
  return [hero.blood?.main, hero.blood?.side].filter((strand): strand is Strand => strand != null && strand.level >= MAX).map((strand) => strand.id)
}

export function comboFor(a: BloodlineId, b: BloodlineId): ComboId | undefined {
  return bloodData.combo.pairs.find((pair) => pair.lines.includes(a) && pair.lines.includes(b) && a !== b)?.id as ComboId | undefined
}

// The chance the main line rises a level (Docs/bloodline.md 6.2): sure when
// the mother carries the same line, else a chance from a legend or a gifted mother.
export function raiseChance(mother: Hero, father: Hero, motherLegend: boolean, extra = 0): number {
  const main = father.blood?.main
  if (!main || main.level >= MAX) return 0
  if (hasLine(mother, main.id)) return 1
  const strong = motherLegend || mother.potential >= bloodData.raise.potentialAt
  return strong ? Math.min(1, bloodData.raise.legendOrPotential + extra) : 0
}

// The mother's line that comes in as the child's side line, at one level lower.
function sideFrom(mother: Hero, main: BloodlineId | undefined): Strand | undefined {
  const pick = [mother.blood?.main, mother.blood?.side].find((strand): strand is Strand => strand != null && strand.id !== main)
  if (!pick) return undefined
  return { id: pick.id, level: pick.level - 1 }
}

export type BloodForecast = { main?: Strand; raise: number; side?: Strand; sideChance: number; combo?: ComboId; comboChance: number }

export function forecastBlood(mother: Hero, father: Hero, motherLegend: boolean, extra = 0): BloodForecast {
  const main = father.blood?.main
  const raise = raiseChance(mother, father, motherLegend, extra)
  const raw = sideFrom(mother, main?.id)
  const side = raw ? { id: raw.id, level: Math.max(1, raw.level) } : undefined
  const sideChance = raw ? (raw.level >= 1 ? 1 : bloodData.sideFromWeak) : 0
  const combo = main && side ? comboFor(main.id, side.id) : undefined
  // Both lines must reach level 2; the main may get there by rising.
  const mainTwo = main ? (main.level >= bloodData.combo.minLevel ? 1 : main.level + 1 >= bloodData.combo.minLevel ? raise : 0) : 0
  const comboChance = combo && side && side.level >= bloodData.combo.minLevel ? mainTwo * sideChance * bloodData.combo.chance : 0
  return { ...(main ? { main } : {}), raise, ...(side ? { side } : {}), sideChance, ...(combo ? { combo } : {}), comboChance }
}

// The child's blood, on its own random stream so no other birth roll moves.
export function inheritBlood(childId: string, mother: Hero, father: Hero, motherLegend: boolean, extra = 0): Blood | undefined {
  const rng = createRng(hashString(`blood:${childId}`))
  const forecast = forecastBlood(mother, father, motherLegend, extra)
  const main = forecast.main ? { id: forecast.main.id, level: Math.min(MAX, forecast.main.level + (rng.next() < forecast.raise ? 1 : 0)) } : undefined
  const side = forecast.side && rng.next() < forecast.sideChance ? forecast.side : undefined
  const combo = main && side && main.level >= bloodData.combo.minLevel && side.level >= bloodData.combo.minLevel && rng.next() < bloodData.combo.chance ? comboFor(main.id, side.id) : undefined
  return readBlood({ main, side, combo })
}

// About one visitor in twenty carries a bloodline (Docs/bloodline.md 4).
// Dragon blood comes only this way. Own stream per visitor.
export function nobleBlood(heroId: string, townLevel: number): Blood | undefined {
  const rng = createRng(hashString(`noble:${heroId}`))
  if (rng.next() >= bloodData.noble.chance) return undefined
  const id = rng.pick(BLOODLINES)
  const level = townLevel >= bloodData.noble.strongTown && rng.next() < bloodData.noble.strongChance ? 2 : 1
  return { main: { id, level } }
}
