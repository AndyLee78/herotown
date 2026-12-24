import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { ESSENCES, MARKET_MATERIALS, abyssFloors, abyssShards, currentRaid, dungeonById, dungeonUnlocked, endgameRules, eventDungeonId, eventRunsLeft, eventShop, lastSpecial, nextDayAt, nextWeekAt, raidBoss, reduce, specialBlock, specialDungeons, todayElement, trialBank, trialsLeft, type DungeonReport, type GameAction, type GameState, type SpecialKind, type VaultKey } from '../../core'
import { Bar, Chip, Res, VaultAmount, vaultKinds, waitLabel } from './kit'
import { lootRules } from '../../core/data'
import { attachReportLoot } from './lootScreens'
import { RaidUniques } from './raidGear'
import { SquadBoard } from './squadScreens'
import { EssenceUses } from './vaultSource'
import { festivalLeftMs } from './festivalCard'

// Time left until a reset, with days once it is a day or more (2026-12-11).
export function resetLeft(t: TFunction, ms: number): string {
  const days = Math.floor(Math.max(0, ms) / 86_400_000)
  return days > 0 ? t('special.days', { days, time: waitLabel(ms - days * 86_400_000) }) : waitLabel(ms)
}

type SpecialReward = { key: VaultKey; amount: number; best?: number }
type SpecialReport = DungeonReport & { specialReward?: SpecialReward }

export function applyWithVaultHistory(state: GameState, action: GameAction): GameState {
  const reduced = reduce(state, action)
  const next = action.type === 'catchUp' ? attachReportLoot(state, reduced) : reduced
  if (action.type !== 'catchUp' || next.history === state.history) return next
  const returning = state.expeditions.filter((trip) => !next.expeditions.some(({ id }) => id === trip.id))
    .sort((a, b) => a.returnAt - b.returnAt)
  const annotations = new Map<DungeonReport, SpecialReward>()
  let best = state.abyss.best
  const candidates = next.history.filter((report) => !state.history.includes(report)).reverse()
  for (const trip of returning) {
    const dungeon = specialDungeons.find(({ id }) => id === trip.dungeonId)
    if (!dungeon) continue
    const index = candidates.findIndex((report) => report.finishedAt === trip.returnAt && report.presetId === trip.presetId && report.dungeonId === trip.dungeonId)
    const report = index < 0 ? undefined : candidates.splice(index, 1)[0]
    if (dungeon.special === 'endless') {
      const from = trip.abyssFrom ?? state.abyss.checkpoint
      const reached = from + trip.report.floorsCleared
      let amount = 0
      for (let floor = from + 1; floor <= reached; floor += 1) amount += abyssShards(floor, best)
      if (report) annotations.set(report, { key: 'abyss', amount, ...(reached > best ? { best: reached } : {}) })
      best = Math.max(best, reached)
    } else if (report?.victory && dungeon.element) {
      annotations.set(report, { key: dungeon.element, amount: endgameRules.weekday.essence[(dungeon.difficulty ?? 1) - 1] ?? 0 })
    }
  }
  if (annotations.size === 1 && returning.length === 1) {
    const reward = [...annotations.values()][0]!
    reward.amount = next.vault[reward.key] - state.vault[reward.key]
  }
  // Persist display metadata on the existing history entries. The core save
  // reader preserves report fields, including reports from offline returns.
  const history: SpecialReport[] = next.history.map((report) => annotations.has(report) ? { ...report, specialReward: annotations.get(report) } : report)
  return annotations.size ? { ...next, history } : next
}

export function SpecialRewardChips({ report }: { report: SpecialReport }) {
  const { t } = useTranslation()
  const dungeon = specialDungeons.find(({ id }) => id === report.dungeonId)
  const recorded = report.specialReward
  const reward = recorded ?? (dungeon?.element && report.victory
    ? { key: dungeon.element, amount: endgameRules.weekday.essence[(dungeon.difficulty ?? 1) - 1] ?? 0 } : undefined)
  const vault = report.gained?.vault as Partial<Record<VaultKey, number>> | undefined
  return <>
    {vault ? vaultKinds.map((kind) => {
      const amount = vault[kind] ?? 0
      return amount > 0 ? <VaultAmount key={kind} kind={kind} amount={`+${amount}`} /> : null
    }) : reward && reward.amount > 0 ? <VaultAmount kind={reward.key} amount={`+${reward.amount}`} /> : null}
    {recorded?.best != null ? <Chip tone="good">{t('special.newBest', { floor: recorded.best })}</Chip> : null}
  </>
}

export function SpecialDungeons({ save, now, onSelect, onAction }: { save: GameState; now: number; onSelect: (id: string) => void; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const element = todayElement(now)
  const allowed = element === 'choice' ? ESSENCES : [element]
  const first = specialDungeons.find((dungeon) => dungeon.element === allowed[0])!
  const weekdayLocked = specialBlock(save, first.id, now) === 'lockedDungeon'
  const abyssLocked = specialBlock(save, 'abyss', now) === 'lockedDungeon'
  const abyss = dungeonById('abyss')
  // Four kinds with different aims share this tab: a picker says what each is
  // for and what is left, and only the chosen one is shown (2026-12-08).
  const eventId = eventDungeonId(save)
  const eventLocked = !dungeonUnlocked(save, eventId)
  const squad = save.squad
  const squadOpen = Boolean(squad && (squad.joint || squad.challenges.length))
  // When each kind fills up again (2026-12-11): trials at midnight, the
  // event when the season turns, the week's operations on Monday.
  const resets: Partial<Record<SpecialKind, number>> = { weekday: nextDayAt(now) - now, event: festivalLeftMs(save, now), squad: nextWeekAt(now) - now }
  const squadLeft = squad ? Number(Boolean(squad.joint && !squad.joint.done)) + squad.challenges.filter((entry) => !entry.done).length : 0
  const kinds: { id: SpecialKind; status: string; ready: boolean }[] = [
    { id: 'weekday', status: weekdayLocked ? t('special.unlock', { level: endgameRules.weekday.unlockTown }) : t('special.attempts', { left: trialsLeft(save, now), total: endgameRules.weekday.attemptsPerDay + trialBank(save, now) }), ready: !weekdayLocked && trialsLeft(save, now) > 0 },
    { id: 'abyss', status: abyssLocked ? t('special.unlock', { level: endgameRules.abyss.unlockTown }) : t('special.best', { floor: save.abyss.best }), ready: !abyssLocked },
    { id: 'event', status: eventLocked ? t('special.unlock', { level: endgameRules.event.unlockTown }) : t('special.attempts', { left: eventRunsLeft(save), total: endgameRules.event.attemptsPerSeason }), ready: !eventLocked && eventRunsLeft(save) > 0 },
    { id: 'squad', status: squadOpen ? t('special.kind.todo', { count: squadLeft }) : t('special.kind.locked'), ready: squadLeft > 0 },
  ]
  const [kind, setKind] = useState<SpecialKind>(() => {
    const wanted = wantedKind
    wantedKind = null
    // Then where a party last went (2026-12-13), then the first with something left.
    return wanted ?? lastSpecial(save) ?? kinds.find((entry) => entry.ready)?.id ?? 'weekday'
  })
  return <section className="column">
    <div className="special-kinds" role="tablist">
      {kinds.map((entry) => (
        <button key={entry.id} type="button" role="tab" aria-selected={kind === entry.id} className={kind === entry.id ? 'special-kind selected' : 'special-kind'} onClick={() => setKind(entry.id)}>
          <strong>{t(`special.kind.${entry.id}.name`)}</strong>
          <span className="muted small">{t(`special.kind.${entry.id}.aim`)}</span>
          <Chip tone={entry.ready ? 'good' : undefined}>{entry.status}</Chip>
          {resets[entry.id] != null ? <span className="muted small">{t('special.resetShort', { time: resetLeft(t, resets[entry.id]!) })}</span> : null}
        </button>
      ))}
    </div>
    {kind === 'squad' ? <>
      <p className="muted">{t('special.resetWeekly', { time: resetLeft(t, resets.squad!) })}</p>
      <SquadBoard save={save} onAction={onAction} />
    </> : null}
    {kind === 'weekday' ? <div className="card column">
      <strong>{t('special.weekday')}</strong>
      <span>{t('special.today', { element: element === 'choice' ? t('special.choice') : t(`vault.${element}`) })}</span>
      <EssenceUses save={save} elements={allowed} />
      <div className="chips">
        <Chip>{t('special.attempts', { left: trialsLeft(save, now), total: endgameRules.weekday.attemptsPerDay + trialBank(save, now) })}</Chip>
        {trialBank(save, now) > 0 ? <Chip tone="good">{t('special.carried', { count: trialBank(save, now) })}</Chip> : null}
      </div>
      <span className="muted">{t('special.resetDaily', { time: resetLeft(t, resets.weekday!) })}</span>
      <span className="muted">{t('special.carryHint', { max: endgameRules.weekday.maxCarry })}</span>
      {weekdayLocked ? <p className="muted">{t('special.unlock', { level: endgameRules.weekday.unlockTown })}</p> : null}
      {!weekdayLocked && trialsLeft(save, now) === 0 ? <p className="muted">{t('result.trialsUsed')}</p> : null}
      {specialDungeons.filter((entry) => entry.element && allowed.includes(entry.element)).map((entry) => (
        <button key={entry.id} type="button" className="dungeon special-choice" disabled={specialBlock(save, entry.id, now) != null} onClick={() => onSelect(entry.id)}>
          <span className="dungeon-body">
            <strong>{t(`dungeon.${entry.id}.name`)}</strong>
            <span className="muted">{t('dungeon.recommended', { level: entry.recommendedLevel })}</span>
          </span>
          <VaultAmount kind={entry.element!} amount={`+${endgameRules.weekday.essence[(entry.difficulty ?? 1) - 1]}`} />
        </button>
      ))}
    </div> : null}
    {kind === 'abyss' ? <div className="card column">
      <strong>{t('dungeon.abyss.name')}</strong>
      <p className="muted">{t('dungeon.abyss.hint')}</p>
      {abyssLocked ? <p className="muted">{t('special.unlock', { level: endgameRules.abyss.unlockTown })}</p> : <>
        <span className="chips">
          <Chip>{t('special.best', { floor: save.abyss.best })}</Chip>
          <Chip>{t('special.checkpoint', { floor: save.abyss.checkpoint })}</Chip>
        </span>
        <ul className="plain">{abyssFloors(save.abyss.checkpoint).map(({ monsters }, index) => {
          const floor = save.abyss.checkpoint + index + 1
          return <li key={floor} className="line">
            <span>{t('special.floor', { floor })} · {monsters.map((id) => t(`enemy.${id}`)).join(', ')}</span>
            <VaultAmount kind="abyss" amount={`+${abyssShards(floor, save.abyss.best)}`} />
          </li>
        })}</ul>
        <button type="button" className="btn primary" onClick={() => onSelect(abyss.id)}>{t('battle.prepare')}</button>
      </>}
    </div> : null}
    {kind === 'event' ? <EventCard save={save} now={now} onSelect={onSelect} onAction={onAction} /> : null}
  </section>
}

// A screen that sends the player here for a resource names the kind to open on (2026-12-08).
let wantedKind: SpecialKind | null = null
export function openSpecialOn(kind: SpecialKind) {
  wantedKind = kind
}

export function RaidCard({ save, now, onSelect }: { save: GameState; now: number; onSelect?: (id: string) => void }) {
  const { t } = useTranslation()
  const raid = currentRaid(save, now)
  const boss = raidBoss(raid.week)
  const reset = nextWeekAt(now)
  const locked = !dungeonUnlocked(save, 'raid')
  return <section className="card column">
    <strong>{t('dungeon.raid.name')} · {t(`enemy.${boss.boss}`)}</strong>
    <span className="muted">{t('raid.reset', { time: resetLeft(t, reset - now) })}</span>
    <p className="muted">{t('raid.guard', { names: boss.minions.map((id) => t(`enemy.${id}`)).join(', ') })}</p>
    <div className="column">
      <span>{raid.max != null && raid.hp != null ? t('raid.hp', { hp: raid.hp, max: raid.max }) : t('raid.full')}</span>
      <Bar value={raid.hp ?? 1} max={raid.max ?? 1} tone="bad" />
    </div>
    <div className="chips">
      <Chip tone="info">{t('raid.tier', { tier: raid.tier })}</Chip>
      {raid.tier > 1 && !raid.killed ? <Chip tone="good">{t('raid.unlocked', { tier: raid.tier })}</Chip> : null}
      {raid.killed ? <Chip tone="good">{t('raid.killed')}</Chip> : null}
    </div>
    <div className="raid-prizes">
      <strong>{t('raid.prizes')}</strong>
      <span className="muted small">{t('raid.prizesHint')}</span>
      {endgameRules.raid.tiers.map(({ spoils }, index) => (
        <div className={raid.killed || index + 1 < raid.tier ? 'raid-prize done' : index + 1 === raid.tier ? 'raid-prize now' : 'raid-prize'} key={index}>
          <b>{t('raid.tier', { tier: index + 1 })}</b>
          <VaultAmount kind={boss.spoil as VaultKey} amount={`+${spoils}`} />
          <span>{t('raid.uniqueChance', { percent: Math.round((lootRules.raidUniqueChance[index] ?? 0) * 100) })}</span>
          <span className="raid-miss">{t('raid.miss')} <VaultAmount kind="valor" amount={`+${lootRules.raidMissValor[index] ?? 0}`} /></span>
        </div>
      ))}
    </div>
    {onSelect ? <RaidUniques save={save} bossId={boss.id} /> : null}
    {locked ? <p className="muted">{t('special.unlock', { level: endgameRules.raid.unlockTown })}</p> : null}
    {!locked && !raid.killed ? <p className="muted">{t('raid.onReturn')}</p> : null}
    {onSelect && !locked && !raid.killed ? <button type="button" className="btn primary" onClick={() => onSelect('raid')}>{t('battle.prepare')}</button> : null}
  </section>
}

function EventCard({ save, now, onSelect, onAction }: { save: GameState; now: number; onSelect: (id: string) => void; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const id = eventDungeonId(save)
  const left = eventRunsLeft(save)
  const rules = endgameRules.event
  const unlocked = dungeonUnlocked(save, id)
  return <section className="card column">
    <strong>{t('event.title')}</strong>
    <span>{t(`season.${save.calendar.season}`)} · {t(`dungeon.${id}.name`)}</span>
    <span className="muted">{t('special.resetSeason', { time: resetLeft(t, festivalLeftMs(save, now)) })}</span>
    {!unlocked ? <span className="muted">{t('special.unlock', { level: rules.unlockTown })}</span> : <>
      <div className="chips">
        <Chip>{t('special.attempts', { left, total: rules.attemptsPerSeason })}</Chip>
        <VaultAmount kind="token" amount={`+${rules.tokens}`} />
      </div>
      <button type="button" className="btn primary" disabled={!left} onClick={() => onSelect(id)}>{t('battle.prepare')}</button>
      {/* What the village holds, so the prices below read at a glance (2026-12-11). */}
      <div className="row event-shop-head">
        <strong>{t('event.shop')}</strong>
        <Chip tone="info">{t('event.owned')} <VaultAmount kind="token" amount={save.vault.token} /></Chip>
      </div>
      <div className="grid">{eventShop(save).map((item) => <article className="card column" key={item.id}>
        <div className="chips">
          {item.gear ? <strong>{t(`item.${item.gear}`)}</strong> : null}
          {item.pick ? <strong>{t('event.pick', { count: item.pick })}</strong> : null}
          {item.gold ? <Res kind="gold" amount={item.gold} /> : null}
          {vaultKinds.map((kind) => item.vault?.[kind] ? <VaultAmount key={kind} kind={kind} amount={item.vault[kind]} /> : null)}
          {MARKET_MATERIALS.map((kind) => item.materials?.[kind] ? <span className="chips" key={kind}>{t(`material.${kind}`)} <Res kind={kind} amount={item.materials[kind]} light /></span> : null)}
          {Object.entries(item.potions ?? {}).map(([key, value]) => <Chip key={key}>{t(`potion.${key}`)} ×{value}</Chip>)}
        </div>
        <div className="chips">
          <VaultAmount kind="token" amount={item.cost} />
          <Chip tone={item.left > 0 ? undefined : 'bad'}>{t('event.stock', { left: Math.max(0, item.left), stock: item.stock })}</Chip>
        </div>
        {/* The essence of the buyer's choosing: one button an element (2026-12-12). */}
        {item.pick ? <div className="chips">{ESSENCES.map((element) => (
          <button key={element} type="button" className="btn small" disabled={item.left <= 0 || save.vault.token < item.cost} onClick={() => onAction({ type: 'buyEvent', itemId: item.id, element })}>{t(`vault.${element}`)}</button>
        ))}</div> : <button type="button" className="btn small" disabled={item.left <= 0 || save.vault.token < item.cost} onClick={() => onAction({ type: 'buyEvent', itemId: item.id })}>{t('market.buy')}</button>}
      </article>)}</div>
    </>}
  </section>
}
