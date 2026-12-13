import { classById, combatRules, dungeonById, monsterById, testsOf } from './data'
import type { ClassId, DungeonReport, LogEntry, PotionId, TrinketId } from './types'

// Why a trip failed, read from its report alone (Docs/combat-depth.md 3,
// 2026-12-03): where the party broke, who fell first and to what, what kind
// of damage hurt most, how much of the boss was left, and the causes ranked
// by how much each one cost, each with its answers (skills, potions, gear,
// tactics, party). Older reports without replay data give what they can.

export type DamageKind = 'attack' | 'sweep' | 'blast' | 'ambush' | 'poison' | 'burn' | 'trap' | 'thorns' | 'mark' | 'charm'
export const DAMAGE_KINDS: DamageKind[] = ['attack', 'sweep', 'blast', 'ambush', 'poison', 'burn', 'trap', 'thorns', 'mark', 'charm']

export type CauseId =
  | 'noTank' | 'noHealer' | 'underLevel' | 'poison' | 'burn' | 'stun' | 'silence' | 'trap' | 'ambush'
  | 'blast' | 'sweep' | 'thorns' | 'bossLeft' | 'stalled' | 'focused' | 'healing' | 'timeout' | 'retreat'
  // Boss tests (Docs/combat-depth.md 1)
  | 'mark' | 'charm' | 'curse' | 'regen' | 'shell' | 'enrage' | 'grave'

export type Answer =
  | { kind: 'potion'; id: PotionId }
  | { kind: 'trinket'; id: TrinketId }
  | { kind: 'skill'; id: string }
  | { kind: 'class'; id: ClassId }
  | { kind: 'tactic'; id: 'interrupt' | 'brace' | 'potionBelow' | 'retreatBelow' | 'targetBoss' }
  | { kind: 'place'; id: 'training' | 'smith' | 'temple' }

// What answers each cause; kept here with the rules they come from.
export const ANSWERS: Record<CauseId, Answer[]> = {
  noTank: [{ kind: 'class', id: 'warrior' }],
  noHealer: [{ kind: 'class', id: 'cleric' }, { kind: 'potion', id: 'heal' }, { kind: 'class', id: 'paladin' }],
  underLevel: [{ kind: 'place', id: 'training' }],
  poison: [{ kind: 'potion', id: 'antidote' }, { kind: 'trinket', id: 'poisonWard' }, { kind: 'skill', id: 'cleric.purify' }],
  burn: [{ kind: 'trinket', id: 'poisonWard' }, { kind: 'skill', id: 'cleric.renew' }, { kind: 'potion', id: 'heal' }],
  stun: [{ kind: 'potion', id: 'tonic' }, { kind: 'trinket', id: 'steady' }],
  silence: [{ kind: 'potion', id: 'clarity' }, { kind: 'trinket', id: 'calm' }, { kind: 'potion', id: 'heal' }],
  trap: [{ kind: 'class', id: 'rogue' }, { kind: 'trinket', id: 'trapSense' }],
  ambush: [{ kind: 'trinket', id: 'alert' }],
  blast: [{ kind: 'tactic', id: 'interrupt' }, { kind: 'tactic', id: 'brace' }, { kind: 'skill', id: 'mage.ward' }],
  sweep: [{ kind: 'skill', id: 'dancer.veil' }, { kind: 'skill', id: 'cleric.consecrate' }, { kind: 'skill', id: 'bard.hymn' }],
  thorns: [{ kind: 'class', id: 'archer' }, { kind: 'class', id: 'mage' }, { kind: 'skill', id: 'warrior.thirst' }],
  bossLeft: [{ kind: 'skill', id: 'archer.beast' }, { kind: 'skill', id: 'rogue.vital' }, { kind: 'place', id: 'smith' }],
  stalled: [{ kind: 'place', id: 'training' }, { kind: 'place', id: 'smith' }],
  focused: [{ kind: 'skill', id: 'warrior.taunt' }, { kind: 'skill', id: 'warrior.guard' }, { kind: 'place', id: 'smith' }],
  healing: [{ kind: 'skill', id: 'cleric.heal' }, { kind: 'potion', id: 'heal' }, { kind: 'tactic', id: 'potionBelow' }, { kind: 'skill', id: 'paladin.mend' }],
  timeout: [{ kind: 'skill', id: 'archer.beast' }, { kind: 'place', id: 'smith' }],
  retreat: [{ kind: 'tactic', id: 'retreatBelow' }],
  mark: [{ kind: 'potion', id: 'ward' }, { kind: 'trinket', id: 'markWard' }, { kind: 'skill', id: 'warrior.wall' }, { kind: 'skill', id: 'paladin.shelter' }],
  charm: [{ kind: 'potion', id: 'clarity' }, { kind: 'trinket', id: 'calm' }, { kind: 'skill', id: 'dancer.charm' }],
  curse: [{ kind: 'potion', id: 'holy' }, { kind: 'trinket', id: 'curseWard' }, { kind: 'skill', id: 'cleric.purify' }, { kind: 'skill', id: 'bard.solace' }, { kind: 'skill', id: 'paladin.sanctity' }],
  regen: [{ kind: 'potion', id: 'corrosive' }, { kind: 'skill', id: 'rogue.toxin' }, { kind: 'skill', id: 'archer.beast' }, { kind: 'skill', id: 'alchemist.bomb' }],
  shell: [{ kind: 'potion', id: 'acid' }, { kind: 'class', id: 'mage' }, { kind: 'skill', id: 'archer.pierce' }, { kind: 'skill', id: 'alchemist.bomb' }],
  grave: [{ kind: 'potion', id: 'holy' }, { kind: 'skill', id: 'paladin.smite' }, { kind: 'skill', id: 'cleric.exorcise' }],
  enrage: [{ kind: 'potion', id: 'might' }, { kind: 'skill', id: 'archer.beast' }, { kind: 'skill', id: 'rogue.execute' }],
}

// A class or skill answer counts only once its class comes to the inn
// (Docs/combat-depth.md 7); potions, trinkets and the rest always do.
export function answerOpen(answer: Answer, open: readonly ClassId[]): boolean {
  if (answer.kind !== 'class' && answer.kind !== 'skill') return true
  return open.includes(answer.id.split('.')[0] as ClassId)
}

export type UnitRef = { key?: string; name?: string; index?: number; id: string }
export type Cause = { id: CauseId; score: number; params: Record<string, number | string> }

export type DefeatAnalysis = {
  outcome: 'wipe' | 'retreat' | 'timeout'
  // The floor it ended on, of how many, and whether that floor had a boss.
  floor: number
  floors: number
  bossFloor: boolean
  // The first hero to fall: who, to what and how hard, and where in the log.
  firstDown?: { hero: UnitRef; by?: UnitRef; kind: DamageKind; amount: number; log: number; floor: number }
  damage: Record<DamageKind, number>
  taken: number
  healed: number
  dealt: number
  // The boss as it stood at the end, if the party reached it.
  boss?: { ref: UnitRef; left: number }
  // Enemies still standing on the last floor, as a share of their total health.
  enemiesLeft: number
  lostTurns: number
  // Boss tests: health the boss won back, curses and charms cast, and whether it enraged.
  bossRegen: number
  curses: number
  charms: number
  enraged: boolean
  actions: number
  silenced: number
  causes: Cause[]
}

const MARKS: Record<string, DamageKind> = { 'log.blast': 'blast', 'log.sweep': 'sweep', 'log.ambush': 'ambush', 'log.markHit': 'mark', 'log.charmed': 'charm' }

function text(entry: LogEntry, key: string): string | undefined {
  const value = entry.params[key]
  return typeof value === 'string' ? value : undefined
}

function num(entry: LogEntry, key: string): number {
  const value = entry.params[key]
  return typeof value === 'number' ? value : 0
}

function ref(entry: LogEntry, prefix: 'actor' | 'target'): UnitRef | undefined {
  const id = text(entry, `${prefix}Id`)
  if (!id) return undefined
  const key = text(entry, `${prefix}Key`)
  const name = text(entry, `${prefix}Name`)
  const index = num(entry, `${prefix}Index`) || undefined
  return { id, ...(key ? { key } : {}), ...(name ? { name } : {}), ...(index ? { index } : {}) }
}

export function analyzeDefeat(report: DungeonReport): DefeatAnalysis | null {
  if (report.victory) return null
  const dungeon = report.dungeonId ? safeDungeon(report.dungeonId) : null
  const heroIds = new Set((report.party ?? []).map((hero) => hero.id).concat(report.units.filter((unit) => unit.side === 'hero').map((unit) => unit.id)))
  const roleOf = new Map((report.party ?? []).map((hero) => [hero.id, classById(hero.classId).role]))
  const damage = Object.fromEntries(DAMAGE_KINDS.map((kind) => [kind, 0])) as Record<DamageKind, number>
  let floor = 0
  let healed = 0
  let dealt = 0
  let lostTurns = 0
  let silenced = 0
  let bossRegen = 0
  let curses = 0
  let warded = false
  let rises = 0
  let hallowed = 0
  let charms = 0
  let enraged = false
  const acted = new Set<string>()
  let firstDown: DefeatAnalysis['firstDown']
  // Enemy health on the floor now under way, to read what was left of it.
  let enemyHp = new Map<string, { hp: number; max: number; boss: boolean }>()
  const names = new Map<string, UnitRef>()
  // The marker (blast, sweep, ambush) whose blows follow on the same tick.
  let mark: { actor: string; tick: number; kind: DamageKind } | null = null
  let lastKind: { kind: DamageKind; by?: UnitRef; amount: number } | null = null
  let outcome = 'wipe' as DefeatAnalysis['outcome']

  report.log.forEach((entry, index) => {
    const actor = ref(entry, 'actor')
    const target = ref(entry, 'target')
    if (actor) names.set(actor.id, actor)
    if (target) names.set(target.id, target)
    if (actor && heroIds.has(actor.id) && entry.key !== 'log.down' && entry.key !== 'log.dot' && entry.key !== 'log.burn') acted.add(`${floor}:${entry.tick}:${actor.id}`)
    switch (entry.key) {
      case 'log.floor': {
        floor = num(entry, 'floor')
        enemyHp = new Map((report.floors?.[floor - 1] ?? []).filter((unit) => unit.side === 'enemy').map((unit) => [unit.id, { hp: unit.hp, max: unit.maxHp, boss: unit.boss }]))
        mark = null
        break
      }
      case 'log.blast':
      case 'log.sweep':
      case 'log.ambush':
      case 'log.markHit':
      case 'log.charmed':
        if (actor) mark = { actor: actor.id, tick: entry.tick, kind: MARKS[entry.key]! }
        break
      case 'log.attack': {
        const amount = num(entry, 'amount')
        if (!target || !actor) break
        if (heroIds.has(target.id)) {
          const kind: DamageKind = mark && mark.actor === actor.id && mark.tick === entry.tick ? mark.kind : 'attack'
          damage[kind] += amount
          lastKind = { kind, by: actor, amount }
        } else {
          dealt += amount
          const enemy = enemyHp.get(target.id)
          if (enemy) enemy.hp = Math.max(0, enemy.hp - amount)
        }
        break
      }
      case 'log.thorns': {
        // The thorny enemy is the actor; the hero who struck it is hurt.
        const amount = num(entry, 'amount')
        if (target && heroIds.has(target.id)) {
          damage.thorns += amount
          lastKind = { kind: 'thorns', by: actor, amount }
        }
        break
      }
      case 'log.dot':
      case 'log.burn': {
        // The one hurt is the actor of a damage-over-time line.
        const amount = num(entry, 'amount')
        if (!actor) break
        if (heroIds.has(actor.id)) {
          const kind: DamageKind = entry.key === 'log.dot' ? 'poison' : 'burn'
          damage[kind] += amount
          lastKind = { kind, amount }
        } else {
          dealt += amount
          const enemy = enemyHp.get(actor.id)
          if (enemy) enemy.hp = Math.max(0, enemy.hp - amount)
        }
        break
      }
      case 'log.trapHit': {
        const amount = num(entry, 'amount')
        damage.trap += amount
        lastKind = { kind: 'trap', amount }
        break
      }
      case 'log.heal': {
        const amount = num(entry, 'amount')
        if (target && heroIds.has(target.id)) healed += amount
        else if (target) {
          const enemy = enemyHp.get(target.id)
          if (enemy) enemy.hp = Math.min(enemy.max, enemy.hp + amount)
        }
        break
      }
      case 'log.summon': {
        // Summoned enemies join the floor; their health is in the line.
        const units = String(entry.params.units ?? '').split(',').filter(Boolean)
        const hps = String(entry.params.hps ?? '').split(',').map(Number)
        units.forEach((id, i) => enemyHp.set(id.trim(), { hp: hps[i] ?? 0, max: hps[i] ?? 0, boss: false }))
        break
      }
      case 'log.paralyzed':
        if (actor && heroIds.has(actor.id)) lostTurns += 1
        break
      case 'log.regen': {
        const amount = num(entry, 'amount')
        const enemy = actor ? enemyHp.get(actor.id) : undefined
        if (enemy) {
          enemy.hp = Math.min(enemy.max, enemy.hp + amount)
          if (enemy.boss) bossRegen += amount
        }
        break
      }
      case 'log.curse':
        curses += 1
        break
      case 'log.graveWard':
        warded = true
        break
      case 'log.rise': {
        const enemy = actor ? enemyHp.get(actor.id) : undefined
        if (enemy) enemy.hp = num(entry, 'amount')
        rises += 1
        break
      }
      case 'log.hallow':
        hallowed += 1
        break
      case 'log.charm':
        charms += 1
        break
      case 'log.enrage':
        if (actor && enemyHp.get(actor.id)?.boss) enraged = true
        break
      case 'log.silence':
        if (target && heroIds.has(target.id)) silenced += 1
        break
      case 'log.down': {
        if (actor && heroIds.has(actor.id) && !firstDown) {
          const killer = text(entry, 'killerId')
          firstDown = {
            hero: actor,
            ...(killer ? { by: names.get(killer) ?? { id: killer } } : lastKind?.by ? { by: lastKind.by } : {}),
            kind: lastKind?.kind ?? 'attack',
            amount: lastKind?.amount ?? 0,
            log: index,
            floor,
          }
        }
        break
      }
      case 'log.retreat':
        outcome = 'retreat'
        break
    }
  })
  // A floor that runs out its clock also ends with a defeat line.
  const lastTick = report.log.at(-1)?.tick ?? 0
  if (outcome !== 'retreat' && (lastTick >= combatRules.maxTicks || !report.log.some((entry) => entry.key === 'log.defeat'))) outcome = 'timeout'

  const taken = DAMAGE_KINDS.reduce((sum, kind) => sum + damage[kind], 0)
  const floors = dungeon?.floors.length ?? report.floors?.length ?? Math.max(floor, 1)
  const enemies = [...enemyHp.entries()]
  const bossEntry = enemies.find(([, enemy]) => enemy.boss)
  const boss = bossEntry ? { ref: names.get(bossEntry[0]) ?? { id: bossEntry[0] }, left: bossEntry[1].max > 0 ? bossEntry[1].hp / bossEntry[1].max : 0 } : undefined
  const total = enemies.reduce((sum, [, enemy]) => sum + enemy.max, 0)
  const enemiesLeft = total > 0 ? enemies.reduce((sum, [, enemy]) => sum + enemy.hp, 0) / total : 0

  const causes: Cause[] = []
  const add = (id: CauseId, score: number, params: Cause['params'] = {}) => {
    if (score > 0) causes.push({ id, score: Math.min(1, score), params })
  }
  const roles = new Set(roleOf.values())
  if (roleOf.size) {
    if (!roles.has('tank')) add('noTank', 0.95)
    if (!roles.has('healer')) add('noHealer', 0.9)
  }
  if (dungeon && report.growth?.length) {
    const average = report.growth.reduce((sum, hero) => sum + hero.levelFrom, 0) / report.growth.length
    const gap = dungeon.recommendedLevel - average
    if (gap > 0.5) add('underLevel', 0.45 + gap * 0.12, { level: Math.floor(average), recommended: dungeon.recommendedLevel })
  }
  const share = (kind: DamageKind) => (taken > 0 ? damage[kind] / taken : 0)
  // Damage of one kind counts once it is a real part of what the party took.
  const shareCause = (id: CauseId, kind: DamageKind, floorShare: number) => {
    const part = share(kind)
    if (part >= floorShare) add(id, 0.3 + part, { share: Math.round(part * 100) })
  }
  shareCause('poison', 'poison', combatRules.poisonedShare * 0.5)
  shareCause('burn', 'burn', 0.15)
  shareCause('trap', 'trap', combatRules.trappedShare * 0.6)
  shareCause('ambush', 'ambush', combatRules.ambushedShare)
  shareCause('blast', 'blast', combatRules.blastedShare * 0.6)
  shareCause('sweep', 'sweep', 0.2)
  shareCause('thorns', 'thorns', 0.12)
  const actions = acted.size
  if (lostTurns >= Math.max(2, combatRules.stunnedTurns / 2)) add('stun', 0.3 + lostTurns / Math.max(1, actions) * 3, { turns: lostTurns })
  if (silenced >= 2) add('silence', 0.25 + silenced * 0.08, { count: silenced })
  if (boss && boss.left > 0 && outcome !== 'retreat') add('bossLeft', 0.2 + boss.left * 0.6, { left: Math.round(boss.left * 100) })
  else if (!boss && floor < floors && outcome !== 'retreat') add('stalled', 0.25 + enemiesLeft * 0.3, { floor, floors, left: Math.round(enemiesLeft * 100) })
  // A hero who is not the tank fell to plain blows: the front did not hold them.
  if (firstDown && firstDown.kind === 'attack' && roleOf.get(firstDown.hero.id) !== 'tank' && roles.has('tank')) add('focused', 0.35)
  if (roles.has('healer') && taken > 0 && healed / taken < 0.25) add('healing', 0.3 + (0.25 - healed / taken), { share: Math.round((healed / taken) * 100) })
  // Boss tests (Docs/combat-depth.md 1): what the boss did that the party had no answer for.
  shareCause('mark', 'mark', 0.1)
  shareCause('charm', 'charm', 0.06)
  if (charms >= 2 && share('charm') < 0.06) add('charm', 0.25 + charms * 0.05, { count: charms })
  if (curses >= 2) add('curse', 0.3 + curses * 0.06, { count: curses })
  // The grave's ward stood with little or nothing to lift it.
  if (warded && hallowed < 2) add('grave', (hallowed ? 0.4 : 0.8) + Math.min(0.1, rises * 0.02), { count: rises })
  if (boss && bossEntry && boss.left > 0) {
    const bossMax = bossEntry[1].max
    const regenShare = bossMax > 0 ? bossRegen / bossMax : 0
    if (regenShare >= 0.1) add('regen', 0.35 + regenShare, { percent: Math.round(regenShare * 100) })
    if (enraged) add('enrage', 0.45 + boss.left * 0.4, { left: Math.round(boss.left * 100) })
    const shell = monsterShell(boss.ref.key)
    if (shell > 0) add('shell', 0.3 + shell * 0.6 + boss.left * 0.2, { percent: Math.round(shell * 100) })
  }
  if (outcome === 'timeout') add('timeout', 0.6)
  if (outcome === 'retreat') add('retreat', 0.5)
  causes.sort((a, b) => b.score - a.score)

  return {
    outcome,
    floor,
    floors,
    bossFloor: Boolean(bossEntry),
    ...(firstDown ? { firstDown } : {}),
    damage,
    taken,
    healed,
    dealt,
    ...(boss ? { boss } : {}),
    enemiesLeft,
    lostTurns,
    actions,
    silenced,
    bossRegen,
    curses,
    charms,
    enraged,
    causes: causes.slice(0, 3),
  }
}

function monsterShell(id: string | undefined): number {
  if (!id) return 0
  try {
    return testsOf(monsterById(id)).shell ?? 0
  } catch {
    return 0
  }
}

function safeDungeon(id: string) {
  try {
    return dungeonById(id)
  } catch {
    return null
  }
}

// Research notes (Docs/combat-depth.md 3): the last few tries at each
// dungeon, small enough to keep after the full reports roll out of history.
export type Attempt = {
  at: number
  victory: boolean
  floor: number
  floors: number
  // Boss health left in %, when the party reached it.
  bossLeft?: number
  causes: CauseId[]
  classes: ClassId[]
  level: number
  potions?: Partial<Record<PotionId, number>>
  tripId?: string
}
export type Research = Record<string, Attempt[]>
export const ATTEMPTS_KEPT = 5

export function attemptOf(report: DungeonReport, at: number): Attempt {
  const analysis = analyzeDefeat(report)
  const levels = (report.growth ?? []).map((hero) => hero.levelFrom)
  const floors = analysis?.floors ?? report.floors?.length ?? report.floorsCleared
  const potions = Object.fromEntries(Object.entries(report.potionsUsed ?? {}).filter(([, count]) => (count ?? 0) > 0))
  return {
    at,
    victory: report.victory,
    floor: analysis?.floor ?? report.floorsCleared,
    floors,
    ...(analysis?.boss ? { bossLeft: Math.round(analysis.boss.left * 100) } : {}),
    causes: analysis?.causes.map((cause) => cause.id) ?? [],
    classes: (report.party ?? []).map((hero) => hero.classId),
    level: levels.length ? Math.round((levels.reduce((sum, level) => sum + level, 0) / levels.length) * 10) / 10 : 0,
    ...(Object.keys(potions).length ? { potions } : {}),
    ...(report.tripId ? { tripId: report.tripId } : {}),
  }
}

export function recordAttempt(research: Research | undefined, dungeonId: string, attempt: Attempt): Research {
  const list = [attempt, ...(research?.[dungeonId] ?? [])].slice(0, ATTEMPTS_KEPT)
  return { ...(research ?? {}), [dungeonId]: list }
}

const CAUSE_IDS = new Set<string>(Object.keys(ANSWERS))

export function readResearch(value: unknown): Research {
  if (!value || typeof value !== 'object') return {}
  const out: Research = {}
  for (const [id, list] of Object.entries(value as Record<string, unknown>)) {
    if (!Array.isArray(list)) continue
    const attempts = list.flatMap((raw): Attempt[] => {
      if (!raw || typeof raw !== 'object') return []
      const entry = raw as Record<string, unknown>
      if (typeof entry.at !== 'number' || typeof entry.victory !== 'boolean') return []
      return [{
        at: entry.at,
        victory: entry.victory,
        floor: typeof entry.floor === 'number' ? entry.floor : 0,
        floors: typeof entry.floors === 'number' ? entry.floors : 0,
        ...(typeof entry.bossLeft === 'number' ? { bossLeft: entry.bossLeft } : {}),
        causes: Array.isArray(entry.causes) ? entry.causes.filter((cause): cause is CauseId => typeof cause === 'string' && CAUSE_IDS.has(cause)) : [],
        classes: Array.isArray(entry.classes) ? entry.classes.filter((klass): klass is ClassId => typeof klass === 'string') : [],
        level: typeof entry.level === 'number' ? entry.level : 0,
        ...(entry.potions && typeof entry.potions === 'object' ? { potions: entry.potions as Attempt['potions'] } : {}),
        ...(typeof entry.tripId === 'string' ? { tripId: entry.tripId } : {}),
      }]
    }).slice(0, ATTEMPTS_KEPT)
    if (attempts.length) out[id] = attempts
  }
  return out
}

// The party's health over a trip, for the timeline under the replay
// (Docs/combat-depth.md 8-2): a point every few log lines and a mark at
// each turning point, both by log index so the replay can jump there.
export type TimelineMark = { log: number; kind: 'floor' | 'down' | 'blast' | 'summon' | 'potion' | 'retreat' | 'phase' | 'mark' | 'curse' | 'charm' | 'enrage'; heroId?: string }
export type Timeline = { heroes: string[]; points: { log: number; hp: number[] }[]; marks: TimelineMark[]; length: number }

export function timelineOf(report: DungeonReport, samples = 120): Timeline {
  const heroes = (report.party ?? []).map((hero) => hero.id)
  const index = new Map(heroes.map((id, i) => [id, i]))
  const hp = heroes.map(() => 1)
  const max = heroes.map(() => 1)
  const points: Timeline['points'] = []
  const marks: TimelineMark[] = []
  const length = report.log.length
  const every = Math.max(1, Math.floor(length / samples))
  const hurt = (id: string | undefined, amount: number) => {
    const i = id ? index.get(id) : undefined
    if (i != null) hp[i] = Math.max(0, hp[i]! - amount)
  }
  report.log.forEach((entry, at) => {
    const actor = text(entry, 'actorId')
    const target = text(entry, 'targetId')
    const amount = num(entry, 'amount')
    switch (entry.key) {
      case 'log.floor': {
        const floor = num(entry, 'floor')
        for (const unit of report.floors?.[floor - 1] ?? []) {
          const i = index.get(unit.id)
          if (i != null) {
            hp[i] = unit.hp
            max[i] = unit.maxHp
          }
        }
        if (floor > 1) marks.push({ log: at, kind: 'floor' })
        break
      }
      case 'log.attack':
        hurt(target, amount)
        break
      case 'log.thorns':
        hurt(target, amount)
        break
      case 'log.dot':
      case 'log.burn':
      case 'log.trapHit':
        hurt(actor, amount)
        break
      case 'log.heal': {
        const i = target ? index.get(target) : undefined
        if (i != null) hp[i] = Math.min(max[i]!, hp[i]! + amount)
        break
      }
      case 'log.revive': {
        const i = target ? index.get(target) : undefined
        if (i != null) hp[i] = Math.max(1, Math.round(max[i]! * 0.3))
        break
      }
      case 'log.guardian':
        heroes.forEach((_, i) => { hp[i] = Math.max(hp[i]!, Math.round(max[i]! * 0.3)) })
        break
      case 'log.down':
        if (actor && index.has(actor)) marks.push({ log: at, kind: 'down', heroId: actor })
        break
      case 'log.blast':
        marks.push({ log: at, kind: 'blast' })
        break
      case 'log.summon':
        marks.push({ log: at, kind: 'summon' })
        break
      case 'log.mark':
        marks.push({ log: at, kind: 'mark', ...(target ? { heroId: target } : {}) })
        break
      case 'log.curse':
        marks.push({ log: at, kind: 'curse' })
        break
      case 'log.charm':
        marks.push({ log: at, kind: 'charm', ...(target ? { heroId: target } : {}) })
        break
      case 'log.enrage':
        marks.push({ log: at, kind: 'enrage' })
        break
      case 'log.phase':
        marks.push({ log: at, kind: 'phase' })
        break
      case 'log.potion':
      case 'log.brew':
        marks.push({ log: at, kind: 'potion', ...(actor ? { heroId: actor } : {}) })
        break
      case 'log.retreat':
        marks.push({ log: at, kind: 'retreat' })
        break
    }
    if (at % every === 0 || at === length - 1) points.push({ log: at, hp: hp.map((value, i) => (max[i]! > 0 ? value / max[i]! : 0)) })
  })
  return { heroes, points, marks, length }
}
