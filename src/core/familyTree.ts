import type { Departed } from './departed'
import { dungeons } from './data'
import { ancestorsOf, isLegend, residents } from './family'
import type { GameState, Grave } from './game'
import { houseByName, houseStage, type House } from './houses'
import { isChild } from './hero'
import type { Hero } from './types'

// The family tree and the picture a player can share of it
// (Docs/generations.md, 2026-12-26).

export type TreeNode = {
  id: string
  name: string
  family?: string
  parents?: [string, string]
  spouseId?: string
  hero?: Hero
  grave?: Grave
  departed?: Departed
}

type Kin = { id: string; name: string; family?: string }
const named = (person: Kin, family: string) => (person.family ?? person.name) === family

// Everyone of a family on record, living or not, with whoever married in and
// the forebears of the living.
export function treeNodes(state: GameState, family: string): TreeNode[] {
  const nodes = new Map<string, TreeNode>()
  const add = (person: Kin & Pick<TreeNode, 'parents' | 'spouseId'>, more: Pick<TreeNode, 'hero' | 'grave' | 'departed'>) => {
    if (nodes.has(person.id)) return
    const { id, name, parents, spouseId } = person
    nodes.set(id, { id, name, family: person.family, parents, spouseId, ...more })
  }
  const living = residents(state)
  const own = living.filter((hero) => named(hero, family))
  const ids = new Set(own.map((hero) => hero.id))
  const wed = living.filter((hero) => hero.spouseId != null && ids.has(hero.spouseId) && !ids.has(hero.id))
  for (const hero of [...own, ...wed]) add(hero, { hero })
  for (const { id } of [...nodes.values()]) {
    for (const { hero, grave, departed } of ancestorsOf(state, id)) {
      if (hero) add(hero, { hero })
      else if (grave) add(grave, { grave })
      else if (departed) add(departed, { departed })
    }
  }
  for (const grave of state.graveyard) {
    if (named(grave, family) || (grave.spouseId && nodes.has(grave.spouseId))) add(grave, { grave })
  }
  // Whoever left town keeps their place, with or without children (2026-12-23).
  for (const departed of state.departed ?? []) {
    if (named(departed, family) || (departed.spouseId && nodes.has(departed.spouseId))) add(departed, { departed })
  }
  return [...nodes.values()]
}

// One row for each generation, eldest first. A child stands a row below both
// parents, and a couple shares a row: whoever married in stands beside their
// partner, not among the forebears.
export function generationRows(members: TreeNode[]): TreeNode[][] {
  const known = new Map(members.map((node) => [node.id, node]))
  const row = new Map(members.map((node) => [node.id, 0]))
  // Each pass settles at least one generation; a broken save cannot loop on.
  for (let pass = 0; pass < members.length; pass += 1) {
    let moved = false
    for (const node of members) {
      const parents = (node.parents ?? []).filter((id) => id !== node.id && known.has(id)).map((id) => row.get(id)! + 1)
      const spouse = node.spouseId ? row.get(node.spouseId) ?? 0 : 0
      const want = Math.min(members.length, Math.max(row.get(node.id)!, spouse, ...parents))
      if (want > row.get(node.id)!) {
        row.set(node.id, want)
        moved = true
      }
    }
    if (!moved) break
  }
  const rows: TreeNode[][] = []
  for (const node of members) (rows[row.get(node.id)!] ??= []).push(node)
  return rows.filter(Boolean)
}

export function pairCouples(row: TreeNode[]): TreeNode[][] {
  const placed = new Set<string>()
  const groups: TreeNode[][] = []
  for (const node of row) {
    if (placed.has(node.id)) continue
    const spouse = row.find((other) => !placed.has(other.id) && other.id !== node.id && (other.id === node.spouseId || other.spouseId === node.id))
    placed.add(node.id)
    if (spouse) placed.add(spouse.id)
    groups.push(spouse ? [node, spouse] : [node])
  }
  return groups
}

// ---------- the picture ----------

export const PICTURE_ROWS = 4
export const PICTURE_ROW = 6
export const PICTURE_FRONT = 5

export type FamilyPicture = {
  name: string
  house?: House
  stage: number
  // How many generations the name has been carried.
  generations: number
  people: number
  // Counted as for a house's fame: the retired and the dead, not those still fighting.
  legends: string[]
  // The hardest dungeon any of them has cleared.
  best?: string
  lead: string
  leads: Hero[]
  // Who stands in front of the house, the lead first.
  front: Hero[]
  // Couples by generation; `number` counts from the founder.
  rows: { number: number; groups: TreeNode[][]; more: number }[]
}

const heroOf = (node: TreeNode) => node.hero ?? node.grave
const levelOf = (node: TreeNode) => (node.hero ?? node.grave ?? node.departed)?.level ?? 0

// Undefined when nobody of the name still lives in town: there is no one to picture.
export function familyPicture(state: GameState, family: string, leadId?: string): FamilyPicture | undefined {
  // Only the line itself and those who married into it, not the in-laws' forebears.
  const all = treeNodes(state, family)
  const line = all.filter((node) => named(node, family))
  const ids = new Set(line.map((node) => node.id))
  const mates = new Set(line.map((node) => node.spouseId))
  const members = all.filter((node) => ids.has(node.id) || mates.has(node.id) || (node.spouseId != null && ids.has(node.spouseId)))
  const awake = (hero: Hero | undefined): hero is Hero => hero != null && hero.condition !== 'dead'
  const leads = line.map((node) => node.hero).filter(awake).sort((a, b) => Number(isChild(a)) - Number(isChild(b)) || b.level - a.level || b.age - a.age)
  const lead = leads.find((hero) => hero.id === leadId) ?? leads[0]
  if (!lead) return undefined

  const node = new Map(members.map((entry) => [entry.id, entry]))
  // The lead, their partner, parents and children, then the rest of the line.
  const near = [lead.spouseId, ...(lead.parents ?? []), ...members.filter((entry) => entry.parents?.includes(lead.id)).map((entry) => entry.id), ...leads.map((hero) => hero.id)]
  const front = [...new Set([lead.id, ...near])].map((id) => (id ? node.get(id)?.hero : undefined)).filter(awake).slice(0, PICTURE_FRONT)

  const retired = new Set(state.buildings.legends > 0 ? state.retirees.filter(({ hero }) => isLegend(hero)).map(({ hero }) => hero.id) : [])
  const legends = members.filter((entry) => entry.grave?.legend || retired.has(entry.id)).map((entry) => entry.id)
  const generations = generationRows(members)
  // The way back from the lead to the founder always shows.
  const direct = new Set<string>()
  const climb = (id: string) => {
    const entry = node.get(id)
    if (!entry || direct.has(id)) return
    direct.add(id)
    entry.parents?.forEach(climb)
  }
  climb(lead.id)
  const weight = (group: TreeNode[]) => (group.some((entry) => direct.has(entry.id)) ? 1000 : 0) + (group.some((entry) => legends.includes(entry.id)) ? 100 : 0) + Math.max(...group.map(levelOf))
  const rows = generations.map((row, index) => {
    const groups = pairCouples(row)
    const kept = new Set<TreeNode[]>()
    let room = PICTURE_ROW
    for (const group of [...groups].sort((a, b) => weight(b) - weight(a))) {
      if (group.length > room) continue
      kept.add(group)
      room -= group.length
    }
    const shown = groups.filter((group) => kept.has(group))
    return { number: index + 1, groups: shown, more: row.length - shown.flat().length }
  })
  // A long line keeps its founders and the latest generations.
  const cut = rows.length <= PICTURE_ROWS ? rows : [rows[0]!, ...rows.slice(1 - PICTURE_ROWS)]
  // Children follow the order of their parents above, so the lines do not cross.
  cut.forEach((row, index) => {
    const above = index > 0 ? cut[index - 1]!.groups.flat().map((entry) => entry.id) : []
    const place = (group: TreeNode[]) => Math.min(...group.flatMap((entry) => (entry.parents ?? []).map((id) => above.indexOf(id)).filter((at) => at >= 0)), 99)
    if (above.length) row.groups.sort((a, b) => place(a) - place(b))
  })

  const house = houseByName(state, family)
  const cleared = new Set(members.flatMap((entry) => heroOf(entry)?.clears ?? []))
  const best = dungeons.filter((dungeon) => cleared.has(dungeon.id)).sort((a, b) => b.tier - a.tier)[0]
  return {
    name: family, house, stage: house ? houseStage(state, house) : 0, generations: generations.length, people: members.length,
    legends, best: best?.id, lead: lead.id, leads, front, rows: cut,
  }
}
