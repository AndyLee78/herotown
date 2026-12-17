import { squadRules } from './squad'
import { classById, endgameRules } from './data'
import { DEFAULT_TACTICS, runDungeon } from './dungeon'
import type { GameState } from './game'
import { busyHeroIds, presetById, withBonds } from './game'
import { canDeploy } from './hero'
import { feel } from './personality'
import { freshVault } from './trials'
import { wallsCut } from './monuments'
import type { BossTests, DungeonFloor, PartyMember } from './types'

// Town invasions (Docs/endgame.md 4c): from town level 9 a raiding band comes
// every three days, announced six hours ahead. Up to three chosen parties
// hold the line wave by wave; with none chosen, whoever is home steps up.
// Holding earns valour; failing costs supplies and spirits.

export type InvasionResult = { at: number; won: boolean; waves: number; lost?: { gold: number; materials?: GameState['materials'] }; fronts?: [boolean, boolean] }
// `news`: the last result is not read yet; it shows on a card or in the
// absence report until the player has seen it (2026-12-18).
export type Invasion = { nextAt: number; defenders: string[]; count: number; wins: number; last?: InvasionResult; defendersB?: string[]; news?: boolean }

export function warned(state: GameState, now: number): boolean {
  return state.invasion != null && now >= state.invasion.nextAt - endgameRules.invasion.warnMs
}

export function setDefenders(state: GameState, presetIds: string[], front: 'a' | 'b' = 'a'): GameState {
  if (!state.invasion) {
    return { ...state, notice: 'noInvasion' }
  }
  const ids = [...new Set(presetIds)].filter((id) => presetById(state, id)).slice(0, endgameRules.invasion.maxDefenders)
  // A preset guards one gate only (Docs/squad.md).
  if (front === 'b') {
    return { ...state, notice: null, invasion: { ...state.invasion, defendersB: ids, defenders: state.invasion.defenders.filter((id) => !ids.includes(id)) } }
  }
  return { ...state, notice: null, invasion: { ...state.invasion, defenders: ids, defendersB: (state.invasion.defendersB ?? []).filter((id) => !ids.includes(id)) } }
}

// From the second band on, the raiders come at two gates (Docs/squad.md).
export function twoFronts(invasion: Pick<Invasion, 'count'>): boolean {
  return invasion.count >= squadRules.invasion.frontsFrom
}

function waves(count: number, cut = 0, share = 1): DungeonFloor[] {
  const rules = endgameRules.invasion
  // Walls and towers weaken the raiders (Docs/endgame.md 4d).
  const scale = rules.scale * (1 + rules.scalePerInvasion * count) * (1 - cut) * share
  // The raiders' leader in the last wave puts the test told in the warning (Docs/combat-depth.md 5).
  return rules.waves.map((monsters, index, all) => ({ monsters: [...monsters], scale, ...(index === all.length - 1 ? { bossTests: invasionTest(count) } : {}) }))
}

export function invasionTest(count: number): BossTests {
  const tests = endgameRules.invasion.tests as BossTests[]
  return tests[count % tests.length]!
}

// The parties that hold the line, chosen as each one's turn comes: the chosen
// presets in order, each hero only once and only if still able after the
// fights before (review 1650b75); with none chosen, the strongest five at home.
function nextDefenders(state: GameState, used: Set<string>, turn: number, chosenList?: string[]): PartyMember[] | null {
  const away = busyHeroIds(state)
  const able = (id: string) => {
    const hero = state.roster.find((entry) => entry.id === id)
    return hero && !used.has(id) && canDeploy(hero) && !away.has(id) && hero.condition !== 'critical' ? hero : null
  }
  const chosen = chosenList ?? state.invasion?.defenders ?? []
  if (chosen.length) {
    const preset = presetById(state, chosen[turn] ?? '')
    if (!preset) {
      return turn < chosen.length ? [] : null
    }
    return preset.slots.flatMap((slot) => {
      const hero = able(slot.id)
      return hero ? [{ hero, row: slot.row }] : []
    })
  }
  if (turn > 0) {
    return null
  }
  const home = state.roster
    .map((hero) => able(hero.id))
    .filter((hero): hero is NonNullable<typeof hero> => hero != null)
    .sort((a, b) => b.level - a.level)
    .slice(0, 5)
  return home.map((hero) => ({ hero, row: classById(hero.classId).reach === 'melee' ? 'front' as const : 'back' as const }))
}

// Battles the band when it arrives. `settle` applies a party's report the way
// an expedition home does (fatigue, wounds, no deaths in defence).
export function resolveInvasion(state: GameState, settle: (state: GameState, report: import('./types').DungeonReport, heroIds: string[]) => GameState): GameState {
  const invasion = state.invasion!
  const rules = endgameRules.invasion
  const split = twoFronts(invasion)
  const share = split ? squadRules.invasion.frontScale : 1
  let next = state
  let held = 0
  const used = new Set<string>()
  const fought = new Set<string>()
  // Each gate is held by its own parties in turn; a hero stands at one gate only.
  const hold = (chosen: string[] | undefined, salt: number): boolean => {
    let floors = waves(invasion.count, wallsCut(state), share)
    for (let turn = 0; floors.length > 0; turn += 1) {
      const party = nextDefenders(next, used, turn, chosen)
      if (party == null) {
        break
      }
      party.forEach((member) => used.add(member.hero.id))
      if (!party.length) {
        continue
      }
      // Bonds, heirlooms and blessings count in defence too (review 318455b).
      const result = runDungeon(withBonds(next, party), 'invasion', DEFAULT_TACTICS, state.seed + 5_000_011 + invasion.count * 977 + turn + salt, {}, { floors })
      if (!result.ok) {
        continue
      }
      party.forEach((member) => fought.add(member.hero.id))
      next = settle(next, result.report, party.map((member) => member.hero.id))
      held += result.report.floorsCleared
      floors = floors.slice(result.report.floorsCleared)
    }
    return floors.length === 0
  }
  const east = hold(invasion.defenders.length ? invasion.defenders : undefined, 0)
  // The south gate: its own parties, or the strongest left at home.
  const south = split ? hold(invasion.defendersB?.length ? invasion.defendersB : [], 50_000) : true
  const fronts: [boolean, boolean] | undefined = split ? [east, south] : undefined
  const won = east && south
  // One gate held: half the reward, half the loss (Docs/squad.md).
  const half = split && east !== south
  const base = { ...next.invasion!, nextAt: invasion.nextAt + rules.everyMs, count: invasion.count + 1, defenders: invasion.defenders, ...(invasion.defendersB ? { defendersB: invasion.defendersB } : {}) }
  if (won) {
    const vault = { ...(next.vault ?? freshVault()) }
    vault.valor += rules.valor + rules.valorPer * invasion.count
    const proud = fought
    return {
      ...next,
      vault,
      roster: next.roster.map((hero) => (proud.has(hero.id) ? feel(hero, 'pride', rules.pride) : hero)),
      invasion: { ...base, wins: invasion.wins + 1, news: true, last: { at: invasion.nextAt, won: true, waves: held, ...(fronts ? { fronts } : {}) } },
    }
  }
  // The raiders carry off a share of the gold and materials and leave the town shaken.
  // The walls also keep more of the town's goods safe.
  const loss = Math.max(0, rules.loss * (1 - 2 * wallsCut(state))) * (half ? 0.5 : 1)
  const gold = Math.floor(next.gold * loss)
  const taken = Object.fromEntries(Object.entries(next.materials).map(([key, amount]) => [key, Math.floor(amount * loss)])) as GameState['materials']
  const materials = Object.fromEntries(Object.entries(next.materials).map(([key, amount]) => [key, amount - taken[key as keyof typeof taken]])) as GameState['materials']
  return {
    ...next,
    gold: next.gold - gold,
    materials,
    roster: next.roster.map((hero) => feel(hero, 'anxiety', -rules.dread)),
    vault: half ? { ...(next.vault ?? freshVault()), valor: (next.vault?.valor ?? 0) + Math.floor((rules.valor + rules.valorPer * invasion.count) / 2) } : next.vault,
    invasion: { ...base, news: true, last: { at: invasion.nextAt, won: false, waves: held, lost: { gold, materials: taken }, ...(fronts ? { fronts } : {}) } },
  }
}
