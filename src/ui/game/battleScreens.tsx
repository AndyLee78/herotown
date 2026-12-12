import { monsterStage } from '../../core/intel'
import { strainChance } from '../../core/dungeon'
import { clearBattleTab, wantedBattleTab } from './battleTab'
import { MasteryCard, MockCard, ResearchNotes, ScoutReport, StageChip } from './analysisViews'
import { DungeonRumor } from './storyScreens'
import { potionDetail } from './potionInfo'
import { CaptainPicker } from './posts'
import { TitleAwards } from './titleBadges'
import { ChevronDown, ChevronLeft, ChevronRight, Clock, List, Lock } from 'lucide-react'
import { dungeonGroups, type ListedDungeon } from '../../core/dungeonList'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { TFunction } from 'i18next'
import { PartyHousePerks } from './houseScreens'
import { useTranslation } from 'react-i18next'
import { cheerOf, autoStatus,
  POTION_IDS,
  alchemyRules,
  canDeploy,
  isChild,
  classById,
  combatRules,
  dungeonById,
  dungeonUnlocked,
  dungeons,
  expeditionSlots,
  guildLevel,
  heroPower,
  heroTrinkets,
  busyHeroIds,
  currentRaid,
  eventDungeonId,
  eventRunsLeft,
  blessing,
  isNest,
  monsterById,
  nestRevealed,
  nestRules,
  nestSeason,
  partyBonus,
  partyFit,
  readiness,
  specialBlock,
  timeRules,
  villageRules,
  type AffixId,
  type DungeonReport,
  type GameAction,
  type GameState,
  type Hero,
  type PartyPreset,
  type PotionId,
  type Supplies,
  type TargetPriority,
  townLevelOf,
  tierWins,
  AUTO_LATEST,
  latestCleared,
  tierWinsNeeded,
  tripRoom,
  lowMorale,
  smithLevelFor,
  dungeonPrep,
  prepScore,
  type PrepItem,
  type PrepScreen,
  lifeRules,
  perkOf,
} from '../../core'
import { gameNow } from '../clock'
import { josa } from '../josa'
import { ResourceIcon, type ResourceKind } from './icons'
import { Bar, Chip, Portrait, Res, clampPercent, needsWarning, useNow, waitLabel } from './kit'
import { KeyStats } from './aptitude'
import { Report } from './villageScreens'
import { EliteMonsters, MonsterIdentity } from './identity'
import { DungeonLootHint } from './lootScreens'
import { RaidCard, SpecialDungeons, SpecialRewardChips } from './specialDungeons'
import { dungeonPreviewUrl, monsterPortraitUrl } from '../voxel/portrait'

type Act = (action: GameAction) => void
type Tab = 'dungeons' | 'prep' | 'editor' | 'history'
type Role = 'all' | 'tank' | 'dps' | 'healer' | 'support'
type Sort = 'level' | 'power' | 'fatigue'

// The battle window: pick a dungeon, prepare a party preset, edit presets,
// and look back at past expeditions.
export type BattleView = 'dungeons' | 'special' | 'raid'

// The window's foot: ordinary dungeons, special dungeons, the weekly raid.
// Why a dungeon is shut: the town's promotion it waits for, or the tier before (2026-12-01).
function lockedText(t: TFunction, save: GameState, dungeon: { tier: number; unlockTown?: number }): string {
  if (dungeon.unlockTown != null && townLevelOf(save).level < dungeon.unlockTown) return t('battle.lockedTown', { level: dungeon.unlockTown, tier: dungeon.tier - 1 })
  const need = tierWinsNeeded(dungeon.tier)
  if (need > 0) return t('battle.lockedWins', { tier: dungeon.tier - 1, wins: Math.min(need, tierWins(save, dungeon.tier - 1)), need })
  return t('battle.lockedHint', { tier: dungeon.tier - 1 })
}

// `fresh` views hold a dungeon that opened and was never entered: they wear a
// dot so a new special dungeon doesn't open unnoticed (2026-12-08).
export function BattleViewTabs({ view, onView, views = ['dungeons', 'special', 'raid'], fresh = [] }: { view: BattleView; onView: (view: BattleView) => void; views?: readonly BattleView[]; fresh?: readonly BattleView[] }) {
  const { t } = useTranslation()
  return (
    <div className="foot-tabs" role="tablist">
      {views.map((item) => (
        <button key={item} type="button" role="tab" aria-selected={view === item} onClick={() => onView(item)}>
          {t(`battle.view.${item}`)}
          {fresh.includes(item) ? <span className="badge dot" title={t('battle.view.fresh')} aria-label={t('battle.view.fresh')} /> : null}
        </button>
      ))}
    </div>
  )
}

export function BattleHub({ save, view = 'dungeons', onAction, onDepart, onOpen }: { save: GameState; view?: BattleView; onAction: Act; onDepart: (presetId: string) => void; onOpen?: (screen: Exclude<PrepScreen, 'editor' | 'scout'>) => void }) {
  const { t } = useTranslation()
  // A party chip on the hero window opens on the party's setup (2026-12-10).
  const [tab, setTab] = useState<Tab>(() => wantedBattleTab() ?? 'dungeons')
  const now = useNow(true)
  useEffect(() => {
    clearBattleTab()
  }, [])
  // A new foot tab always opens on its list.
  const shownView = useRef(view)
  useEffect(() => {
    if (shownView.current === view) return
    shownView.current = view
    setTab('dungeons')
  }, [view])
  // The destination follows the foot tab: the regular tab never readies a
  // party for the raid or a special dungeon, and the raid tab picks the raid.
  const current = dungeonById(save.dungeonId)
  const lastRegular = useRef<string | null>(null)
  if (!current.special) lastRegular.current = current.id
  useEffect(() => {
    if (view === 'raid' && save.dungeonId !== 'raid' && dungeonUnlocked(save, 'raid')) {
      onAction({ type: 'dungeon', id: 'raid' })
    } else if (view === 'dungeons' && current.special) {
      const regular = [...dungeons].filter((dungeon) => !dungeon.special && dungeonUnlocked(save, dungeon.id))
        .sort((a, b) => Number(save.cleared.includes(a.id)) - Number(save.cleared.includes(b.id)) || b.tier - a.tier || b.recommendedLevel - a.recommendedLevel)
      // The deepest one not yet cleared, else the deepest cleared.
      const pick = regular.find((dungeon) => !save.cleared.includes(dungeon.id)) ?? [...regular].sort((a, b) => b.tier - a.tier || b.recommendedLevel - a.recommendedLevel)[0]
      const back = lastRegular.current && dungeonUnlocked(save, lastRegular.current) ? lastRegular.current : pick?.id
      if (back) onAction({ type: 'dungeon', id: back })
    }
    // Only when the tab changes or a special destination is left behind.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, current.special])
  const choose = (id: string) => {
    onAction({ type: 'dungeon', id })
    setTab('prep')
  }
  const [opened, setOpened] = useState<DungeonReport | null>(null)
  // The record tab waits for the first trip home (Docs/unlock.md).
  const tabs: Tab[] = save.history.length > 0 ? ['dungeons', 'prep', 'history'] : ['dungeons', 'prep']
  return (
    <>
      <div className="tabs" role="tablist">
        {tabs.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={tab === item || (item === 'prep' && tab === 'editor')}
            onClick={() => {
              setTab(item)
              setOpened(null)
            }}
          >
            {item === 'dungeons' ? t(`battle.view.${view}`) : t(`battle.tab.${item}`)}
          </button>
        ))}
      </div>
      {tab === 'dungeons' && view === 'dungeons' ? <DungeonBoard save={save} onAction={onAction} onPrepare={() => setTab('prep')} /> : null}
      {tab === 'dungeons' && view === 'special' ? <SpecialDungeons save={save} now={now} onAction={onAction} onSelect={choose} /> : null}
      {tab === 'dungeons' && view === 'raid' ? <RaidCard save={save} now={now} onSelect={choose} /> : null}
      {tab === 'prep' ? <Prep save={save} onAction={onAction} onEdit={() => setTab('editor')} onDepart={onDepart} onDungeons={() => setTab('dungeons')} onOpen={onOpen} /> : null}
      {tab === 'editor' ? <PartyEditor save={save} onAction={onAction} onBack={() => setTab('prep')} /> : null}
      {tab === 'history' ? (
        opened ? (
          <>
            <button type="button" className="btn small back-link" onClick={() => setOpened(null)}>
              <ChevronLeft size={16} /> {t('battle.backToHistory')}
            </button>
            <Report report={opened} save={save} />
          </>
        ) : (
          <History save={save} onOpen={setOpened} />
        )
      ) : null}
    </>
  )
}

// How ready the chosen party is, on each dungeon of the board (2026-12-08).
function PrepChip({ save, dungeonId, heroes, preset }: { save: GameState; dungeonId: string; heroes: Hero[]; preset?: PartyPreset }) {
  const { t } = useTranslation()
  const items = useMemo(() => dungeonPrep(save, dungeonId, heroes, preset), [save, dungeonId, heroes, preset])
  if (items.length === 0) return null
  const score = prepScore(items)
  return <Chip tone={score.done === score.total ? 'good' : 'warn'}>{t('prepList.score', score)}</Chip>
}

function DungeonBoard({ save, onAction, onPrepare }: { save: GameState; onAction: Act; onPrepare: () => void }) {
  const { t } = useTranslation()
  const selected = dungeonById(save.dungeonId)
  const groups = useMemo(() => dungeonGroups(save), [save])
  // Coming from a special fight, the hardest open place, not the first cave.
  const dungeon = selected.special ? groups.now.filter((entry) => dungeonUnlocked(save, entry.id)).at(-1) ?? dungeons[0]! : selected
  const open = dungeonUnlocked(save, dungeon.id)
  const drop = villageRules.drops[dungeon.id as keyof typeof villageRules.drops]
  const season = isNest(dungeon.id) ? nestSeason(save.seed, save.calendar) : null
  const revealed = isNest(dungeon.id) && nestRevealed(save)
  const monsterIds = [...new Set((revealed && season ? season.floors : dungeon.floors).flatMap((floor) => floor.monsters))]
  const bosses = monsterIds.filter((id) => monsterById(id).boss)
  const boardPreset = save.presets.find((entry) => entry.id === save.presetId) ?? save.presets[0]
  const boardHeroes = boardPreset ? presetHeroes(save, boardPreset) : []
  const regulars = monsterIds.filter((id) => !monsterById(id).boss)
  const repeat = villageRules.repeatReward
  const auto = repeat * villageRules.auto.rewardScale
  const material = drop?.material as ResourceKind | undefined
  const [showDone, setShowDone] = useState(false)
  const [showFar, setShowFar] = useState(false)
  const [picking, setPicking] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  // The list opens on the chosen dungeon: in its own scroller on a wide
  // screen, in the window on a narrow one.
  useEffect(() => {
    const list = listRef.current
    const row = list?.querySelector<HTMLElement>('.dungeon.selected')
    if (!list || !row) return
    if (list.scrollHeight > list.clientHeight + 1) list.scrollTop = row.offsetTop - (list.clientHeight - row.offsetHeight) / 2
    else if (picking) row.scrollIntoView({ block: 'center' })
  }, [picking])
  // Another dungeon's details start at their top.
  useEffect(() => {
    if (!picking) listRef.current?.closest('.window-body')?.scrollTo({ top: 0 })
  }, [save.dungeonId, picking])
  const row = (entry: ListedDungeon) => {
    const unlocked = dungeonUnlocked(save, entry.id)
    return (
      <button
        key={entry.id}
        type="button"
        aria-pressed={save.dungeonId === entry.id}
        className={save.dungeonId === entry.id ? 'dungeon selected' : 'dungeon'}
        onClick={() => { onAction({ type: 'dungeon', id: entry.id }); setPicking(false) }}
      >
        <TierBadge tier={entry.tier} />
        <span className="dungeon-body">
          <strong>{unlocked ? t(`dungeon.${entry.id}.name`) : '???'}</strong>
          <span className="muted">{unlocked ? t('dungeon.recommended', { level: entry.recommendedLevel }) : lockedText(t, save, entry)}</span>
          {/* The marks go under the name: in the narrow list column four of
              them beside it squeezed the name to a letter a line (2026-12-09). */}
          {unlocked ? (
            <span className="dungeon-tags">
              {entry.side ? <Chip>{t('dungeon.side')}</Chip> : null}
              <PrepChip save={save} dungeonId={entry.id} heroes={boardHeroes} preset={boardPreset} />
              {save.cleared.includes(entry.id) ? <Chip tone="good">{t('dungeon.cleared')}</Chip> : null}
              {save.mastery?.[entry.id]?.length ? <span className="stars small" aria-label={t('mastery.count', { count: save.mastery[entry.id]!.length })}>{'★'.repeat(save.mastery[entry.id]!.length)}</span> : null}
            </span>
          ) : null}
        </span>
        {!unlocked ? <Lock size={16} /> : null}
      </button>
    )
  }
  return (
    <div className="column">
    <div className={picking ? 'board picking' : 'board'}>
      {/* On a narrow screen the list and the details take turns (2026-12-12). */}
      <button type="button" className="btn board-switch" onClick={() => setPicking(!picking)}>
        {picking ? <><ChevronLeft size={16} aria-hidden="true" /> {t('battle.backToDungeon')}</> : <><List size={16} aria-hidden="true" /> {t('battle.changeDungeon')}</>}
      </button>
      <div className="board-list" ref={listRef}>
        {groups.done.length ? (
          <button type="button" className="dungeon-fold" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>
            {showDone ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}
            <span>{t('battle.doneFold', { from: groups.done[0]!.tier, to: groups.done.at(-1)!.tier, count: groups.done.length })}{!showDone && groups.done.some((entry) => entry.id === dungeon.id) ? <b>{t('battle.foldPicked', { name: t(`dungeon.${dungeon.id}.name`) })}</b> : null}</span>
          </button>
        ) : null}
        {showDone ? groups.done.map(row) : null}
        {groups.now.map(row)}
        {showFar ? groups.far.map(row) : null}
        {groups.far.length ? (
          <button type="button" className="dungeon-fold" aria-expanded={showFar} onClick={() => setShowFar(!showFar)}>
            {showFar ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}
            <span>{t(showFar ? 'battle.farHide' : 'battle.farFold', { count: groups.far.length })}</span>
          </button>
        ) : null}
      </div>

      <div className="card board-detail">
        <DungeonStill dungeonId={dungeon.id} tier={dungeon.tier} bossId={bosses[0] ?? regulars[0] ?? 'wolf'} locked={!open} />
        {open ? (
          <>
            <div className="card-top">
              <TierBadge tier={dungeon.tier} big />
              <div>
                <strong className="name">{t(`dungeon.${dungeon.id}.name`)}</strong>
                <span className="chips">
                  <Chip>{t('dungeon.recommended', { level: dungeon.recommendedLevel })}</Chip>
                  <Chip>{t('battle.floors', { count: dungeon.floors.length })}</Chip>
                  {dungeon.side ? <Chip>{t('dungeon.side')}</Chip> : null}
                </span>
              </div>
            </div>
            <p>{t(`dungeon.${dungeon.id}.hint`)}</p>
            {dungeon.side ? <p className="muted">{t('dungeon.sideHint')}</p> : null}
            <DungeonRumor dungeonId={dungeon.id} cleared={save.cleared.includes(dungeon.id)} />
            <DungeonLootHint id={dungeon.id} tier={dungeon.tier} />
            {isNest(dungeon.id) ? (
              <NestCard save={save} onAction={onAction} />
            ) : (
              <>
                <h3 className="section-title">{t('battle.boss')}</h3>
                <span className="chips">
                  {bosses.map((id) => <MonsterCard key={id} save={save} id={id} dungeonId={dungeon.id} large />)}
                </span>
                <h3 className="section-title">{t('battle.monsters')}</h3>
                <span className="chips">
                  {regulars.map((id) => <MonsterCard key={id} save={save} id={id} dungeonId={dungeon.id} />)}
                </span>
              </>
            )}
            {!isNest(dungeon.id) ? (
              <ScoutReport save={save} dungeonId={dungeon.id} heroes={boardPreset ? presetHeroes(save, boardPreset) : []} preset={boardPreset}
                partyLabel={boardPreset ? t('battle.preset', { number: save.presets.indexOf(boardPreset) + 1 }) : undefined}
                onBuy={() => onAction({ type: 'dungeonIntel', dungeonId: dungeon.id })} />
            ) : null}
            {save.research?.[dungeon.id]?.length ? <ResearchNotes save={save} dungeonId={dungeon.id} /> : null}
            {!isNest(dungeon.id) ? (
              <MockCard save={save} dungeonId={dungeon.id} preset={boardPreset}
                partyLabel={boardPreset ? t('battle.preset', { number: save.presets.indexOf(boardPreset) + 1 }) : undefined}
                onMock={() => boardPreset && onAction({ type: 'mockBattle', dungeonId: dungeon.id, presetId: boardPreset.id })} />
            ) : null}
            <MasteryCard save={save} dungeonId={dungeon.id} />
          </>
        ) : (
          <p className="empty">
            <Lock size={18} /> {lockedText(t, save, dungeon)}
          </p>
        )}
      </div>

      <div className="board-side">
      <div className="card board-rewards">
        <h3 className="section-title">{t('battle.rewards')}</h3>
        {open && drop && material ? (
          <>
            <RewardRow label={t('battle.firstClear')} gold={dungeon.gold} drop={drop} scale={1} fame={drop.fame} xp={dungeon.xp} />
            <RewardRow label={t('battle.repeat')} gold={Math.floor(dungeon.gold * repeat)} drop={drop} scale={repeat} xp={dungeon.xp} />
            {/* Auto trips learn less too (2026-12-12). */}
            {save.buildings.guild > 0 ? <RewardRow label={t('battle.autoReward')} gold={Math.floor(dungeon.gold * auto)} drop={drop} scale={auto} xp={Math.round(dungeon.xp * villageRules.auto.xpScale)} /> : null}
          </>
        ) : (
          <p className="muted">???</p>
        )}
      </div>
      <div className="board-go">
        <button type="button" className="btn primary big" disabled={!open} onClick={() => {
          if (selected.special) onAction({ type: 'dungeon', id: dungeon.id })
          onPrepare()
        }}>
          {t('battle.prepare')}
        </button>
      </div>
      </div>
    </div>
    </div>
  )
}

// A monster as far as the village knows it (Docs/combat-depth.md 8-1).
function MonsterCard({ save, id, dungeonId, large = false }: { save: GameState; id: string; dungeonId: string; large?: boolean }) {
  const { t } = useTranslation()
  const stage = monsterStage(save, id, dungeonId)
  return (
    <span className={stage === 0 ? 'card monster-profile unknown' : 'card monster-profile'}>
      <span className="chips">
        {stage === 0 ? <span className={large ? 'monster-unknown large' : 'monster-unknown'} aria-hidden="true">?</span> : <MonsterFace refId={id} large={large} />}
        {stage === 0 ? '???' : t(`enemy.${id}`)}
        <StageChip save={save} id={id} dungeonId={dungeonId} />
      </span>
      {stage >= 2 ? <MonsterIdentity id={id} /> : null}
    </span>
  )
}

function NestCard({ save, onAction }: { save: GameState; onAction: Act }) {
  const { t } = useTranslation()
  const now = useNow(true)
  const [picking, setPicking] = useState(false)
  const season = nestSeason(save.seed, save.calendar)
  const known = nestRevealed(save)
  const left = Math.max(0, timeRules.seasonMs - save.calendar.intoSeasonMs)
  const away = new Set(save.expeditions.flatMap((expedition) => expedition.heroIds))
  if (save.scout) {
    away.add(save.scout.heroId)
  }
  const rogues = save.roster.filter(
    (hero) => hero.classId === 'rogue' && canDeploy(hero) && hero.condition !== 'injured' && hero.condition !== 'critical' && !away.has(hero.id),
  )
  return (
    <div className="nest-card">
      <p className="muted">{t('nest.seasonLeft', { time: waitLabel(left) })}</p>
      {known ? (
        <>
          <h3 className="section-title">{t('nest.affixes')}</h3>
          {season.affixes.map((id) => (
            <div key={id} className="nest-affix">
              <Chip tone="warn">{t(`affix.${id}`)}</Chip>
              <span className="muted">{t(`affix.hint.${id}`)}</span>
            </div>
          ))}
          <h3 className="section-title">{t('nest.floors')}</h3>
          {season.floors.map((floor, index) => (
            <div key={index} className="nest-floor">
              <strong>{t('nest.floor', { n: index + 1 })}</strong>
              <span className="chips">
                {floor.monsters.map((id, slot) => (
                  <span className="card monster-profile" key={`${id}-${slot}`}>
                    <span className="chips"><MonsterFace refId={id} /> {t(`enemy.${id}`)}</span>
                    <MonsterIdentity id={id} />
                  </span>
                ))}
              </span>
            </div>
          ))}
        </>
      ) : (
        <>
          <p className="banner">{t('nest.hidden')}</p>
          <h3 className="section-title">{t('nest.floors')}</h3>
          <p className="muted">?</p>
          {save.scout ? (
            <div className="nest-scout">
              <Bar value={Math.max(0, nestRules.scoutMs - (save.scout.finishAt - now))} max={nestRules.scoutMs} tone="info" />
              <span className="muted">{t('nest.scouting', { time: waitLabel(Math.max(0, save.scout.finishAt - now)) })}</span>
            </div>
          ) : picking ? (
            <div className="nest-pick">
              <strong>{t('nest.pickRogue')}</strong>
              {rogues.length === 0 ? <p className="muted">{t('nest.noRogue')}</p> : null}
              {rogues.map((hero) => (
                <button
                  key={hero.id}
                  type="button"
                  className="btn small"
                  onClick={() => {
                    onAction({ type: 'scout', heroId: hero.id, now: gameNow() })
                    setPicking(false)
                  }}
                >
                  <Portrait hero={hero} /> {hero.name}
                </button>
              ))}
              <button type="button" className="btn tiny" onClick={() => setPicking(false)}>
                {t('nest.cancelPick')}
              </button>
            </div>
          ) : (
            <div className="nest-actions">
              <button type="button" className="btn" onClick={() => setPicking(true)}>
                {t('nest.scout')}
              </button>
              <button type="button" className="btn gold" disabled={save.buildings.guild < 1 || save.gold < nestRules.intelGold} onClick={() => onAction({ type: 'buyIntel' })}>
                {t('nest.intelCost', { gold: nestRules.intelGold })}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function DungeonStill({ dungeonId, tier, bossId, locked }: { dungeonId: string; tier: number; bossId: string; locked: boolean }) {
  const src = useMemo(() => dungeonPreviewUrl(dungeonId, tier, bossId, locked), [dungeonId, tier, bossId, locked])
  return (
    <div className="dungeon-preview">
      <img src={src} alt="" />
    </div>
  )
}

function MonsterFace({ refId, large = false }: { refId: string; large?: boolean }) {
  const src = useMemo(() => monsterPortraitUrl(refId), [refId])
  const size = large ? 52 : 32
  return <img className={large ? 'monster-face boss' : 'monster-face'} src={src} alt="" width={size} height={size} />
}

// Every material a win brings, as grantVictoryRewards gives it: the main one
// and the smaller extras (2026-11-30: the extras used not to show).
const DROP_MATERIALS = ['wood', 'stone', 'iron', 'bone', 'herb', 'crystal'] as const
function RewardRow({ label, gold, drop, scale, fame, xp }: { label: string; gold: number; drop: { material: string; amount: number } & Partial<Record<(typeof DROP_MATERIALS)[number], number>>; scale: number; fame?: number; xp?: number }) {
  const { t } = useTranslation()
  const amounts = DROP_MATERIALS.flatMap((kind) => {
    const base = kind === drop.material ? drop.amount : drop[kind]
    return typeof base === 'number' ? [{ kind, amount: Math.max(1, Math.floor(base * scale)) }] : []
  })
  return (
    <div className="reward-row">
      <span className="muted">{label}</span>
      <span className="cost">
        <Res kind="gold" amount={gold} light />
        {amounts.map(({ kind, amount }) => <Res key={kind} kind={kind as ResourceKind} amount={amount} light />)}
        {fame ? <Res kind="fame" amount={fame} light /> : null}
        {xp ? <span className="muted">{t('battle.rewardXp', { value: xp })}</span> : null}
      </span>
    </div>
  )
}

function presetHeroes(save: GameState, preset: PartyPreset): Hero[] {
  return preset.slots.flatMap((slot) => {
    const hero = save.roster.find((entry) => entry.id === slot.id)
    return hero ? [hero] : []
  })
}

// The readiness list on the departure screen (2026-12-08).
function PrepList({ items, onGo }: { items: PrepItem[]; onGo: (screen: PrepScreen) => void }) {
  const { t } = useTranslation()
  if (items.length === 0) return null
  const score = prepScore(items)
  return (
    <section className="card prep-list">
      <div className="row">
        <strong>{t('prepList.title')}</strong>
        <Chip tone={score.done === score.total ? 'good' : 'warn'}>{t('prepList.score', score)}</Chip>
      </div>
      <ul className="plain">
        {items.map((item) => (
          <li key={item.id} className={item.done ? 'prep-item done' : 'prep-item'}>
            <span className="prep-mark" aria-hidden="true">{item.done ? '✓' : '!'}</span>
            <span className="grow">
              <span>{t(`prepList.item.${item.id}`, { grade: item.grade ? t(`grade.${item.grade}`) : '' })}</span>
              <span className="muted"> · {t(`prepList.progress.${item.id}`, { have: item.have, need: item.need })}</span>
              {!item.done && item.id === 'gear' && item.grade ? <span className="muted"> · {t('prep.gearMake', { level: smithLevelFor(item.grade) })}</span> : null}
            </span>
            {!item.done ? <button type="button" className="btn small" onClick={() => onGo(item.screen)}>{t(`prepList.go.${item.screen}`)}</button> : null}
          </li>
        ))}
      </ul>
    </section>
  )
}

type PartyNote = { key: string; tone: 'bad' | 'warn'; text: string }

function partyNotes(heroes: Hero[], t: TFunction, korean: boolean): PartyNote[] {
  if (heroes.length === 0) {
    return []
  }
  const notes: PartyNote[] = []
  const roles = heroes.map((hero) => classById(hero.classId).role)
  if (!roles.includes('tank')) {
    notes.push({ key: 'noTank', tone: 'bad', text: t('battle.warn.noTank') })
  }
  if (!roles.includes('healer')) {
    notes.push({ key: 'noHealer', tone: 'bad', text: t('battle.warn.noHealer') })
  }
  if (roles.filter((role) => role === 'dps').length <= 1) {
    notes.push({ key: 'fewDps', tone: 'warn', text: t('battle.warn.fewDps') })
  }
  const supports = new Map<string, number>()
  for (const hero of heroes) {
    const klass = classById(hero.classId)
    if (klass.role === 'support') {
      supports.set(hero.classId, (supports.get(hero.classId) ?? 0) + 1)
    }
  }
  for (const [classId, count] of supports) {
    if (count >= 2) {
      const name = t(`class.${classId}`)
      notes.push({ key: classId, tone: 'warn', text: t('battle.warn.overlap', { class: korean ? josa(name, '이') : name }) })
    }
  }
  return notes
}

function PartyNotes({ heroes }: { heroes: Hero[] }) {
  const { t, i18n } = useTranslation()
  const notes = partyNotes(heroes, t, i18n.language.startsWith('ko'))
  if (notes.length === 0) {
    return null
  }
  return (
    <span className="chips">
      {notes.map((note) => (
        <Chip key={note.key} tone={note.tone}>
          {note.text}
        </Chip>
      ))}
    </span>
  )
}

// Why a member would stay home from this party's auto runs, if it runs them
// (same rules as the core's autoMembers; 2026-12-01).
function autoSkip(save: GameState, hero: Hero, presetId: string): 'fatigue' | 'morale' | 'wound' | null {
  if (!save.auto.enabled || !autoStatus(save).statuses.some((entry) => entry.presetId === presetId)) return null
  if (!canDeploy(hero) || busyHeroIds(save).has(hero.id)) return null
  if (hero.condition === 'critical' || (save.auto.policy === 'safe' && hero.condition === 'injured')) return 'wound'
  if (lowMorale(hero)) return 'morale'
  if (hero.fatigue >= lifeRules.fatigue.tiredAt) return 'fatigue'
  return null
}

function HeroStatus({ save, hero, presetId, now }: { save: GameState; hero: Hero; presetId: string; now: number }) {
  const { t } = useTranslation()
  const status = readiness(save, hero)
  const ancestorBonus = blessing(save, hero)
  const { busy, condition } = status
  const recovery = hero.treatAt ?? status.recoverAt
  const injured = condition === 'injured' || condition === 'critical'
  return (
    <span className="prep-status">
      {/* Two small meters on one line: fatigue and morale. */}
      <span className="prep-meters">
        <span className="prep-meter" title={t('prep.fatigue', { value: Math.round(status.fatigue) })}>
          <span className="prep-meter-label">{t('prep.fatigueShort')}</span>
          <Bar value={status.fatigue} max={100} tone={status.fatigueLevel === 'fresh' ? 'good' : status.fatigueLevel === 'tired' ? 'warn' : 'bad'} />
          <b>{Math.round(status.fatigue)}</b>
        </span>
        <span className="prep-meter" title={t('morale.value', { value: Math.floor(status.morale) })}>
          <span className="prep-meter-label">{t('prep.moraleShort')}</span>
          <Bar value={status.morale} max={100} tone={status.moraleLevel === 'low' ? 'bad' : status.moraleLevel === 'high' ? 'warn' : 'info'} />
          <b>{Math.floor(status.morale)}</b>
        </span>
      </span>
      <span className="chips">
        {ancestorBonus > 0 ? <Chip tone="good">{t('legends.blessing', { percent: Math.round(100 * ancestorBonus) })}</Chip> : null}
        {injured || condition === 'dead' ? <Chip tone="bad">{injured && recovery != null
          ? t('prep.recovering', { condition: t(`condition.${condition}`), time: waitLabel(recovery - now) })
          : t(`condition.${condition}`)}</Chip> : null}
        {busy ? <Chip tone="info">{busy.kind === 'expedition'
          ? t('prep.returning', { dungeon: t(`dungeon.${busy.dungeonId}.name`), time: waitLabel(busy.until - now) })
          : t(`prep.${busy.kind}`, { time: waitLabel(busy.until - now) })}</Chip> : null}
        {strainChance(hero.fatigue) > 0 && !injured && condition !== 'dead' ? <Chip tone="bad">{t('prep.strain', { chance: Math.round(strainChance(hero.fatigue) * 100) })}</Chip> : null}
        {autoSkip(save, hero, presetId) ? <Chip tone="warn">{t('prep.autoSkip', { reason: t(`prep.autoSkipWhy.${autoSkip(save, hero, presetId)}`) })}</Chip> : null}
        {status.parties.filter((id) => id !== presetId).map((id) => (
          <Chip key={id}>{id === 'auto' ? t('prep.auto') : t('battle.preset', { number: save.presets.findIndex((preset) => preset.id === id) + 1 })}</Chip>
        ))}
      </span>
    </span>
  )
}

export function Prep({
  save,
  onAction,
  onEdit,
  onDepart,
  onDungeons,
  onOpen,
}: {
  save: GameState
  onAction: Act
  onEdit: () => void
  onDepart: (presetId: string) => void
  onDungeons: () => void
  onOpen?: (screen: Exclude<PrepScreen, 'editor' | 'scout'>) => void
}) {
  const { t, i18n } = useTranslation()
  const korean = i18n.language.startsWith('ko')
  const now = useNow(true)
  const dungeon = dungeonById(save.dungeonId)
  const slots = expeditionSlots(save.buildings.guild)
  const preset = save.presets.find((entry) => entry.id === save.presetId) ?? save.presets[0]
  if (!preset) {
    return null
  }
  const away = busyHeroIds(save)
  const heroes = presetHeroes(save, preset)
  const busy = heroes.some((hero) => away.has(hero.id))
  const full = save.expeditions.length >= slots
  // What this party has ready for the dungeon, each with where to fix it (2026-12-08).
  const prep = dungeonPrep(save, dungeon.id, heroes, preset)
  const [stamping, setStamping] = useState(false)
  const eventNotice = dungeon.special === 'event'
    ? dungeon.id !== eventDungeonId(save) ? 'eventSeason' : eventRunsLeft(save) === 0 ? 'eventUsed' : null
    : null
  const special = dungeon.id === 'raid' && currentRaid(save, now).killed ? 'raidDone' : specialBlock(save, dungeon.id, now) ?? eventNotice
  const blocked = special ? t(`result.${special}`) : heroes.length === 0 ? t('battle.emptyPreset') : busy ? t('result.busyHero') : full ? t('result.slotsFull') : !dungeonUnlocked(save, dungeon.id) ? t('result.lockedDungeon') : null
  const depart = () => {
    if (stamping || blocked) {
      return
    }
    setStamping(true)
    window.setTimeout(() => {
      onDepart(preset.id)
      setStamping(false)
    }, 400)
  }
  return (
    <div className="column">
      <div className="card prep-head">
        <TierBadge tier={dungeon.tier} />
        <div className="grow">
          <strong className="name">{t(`dungeon.${dungeon.id}.name`)}</strong>
          <span className="muted">{t('dungeon.recommended', { level: dungeon.recommendedLevel })}</span>
          {heroes.length > 0 ? <span className="muted">{t('storage.partyAverage', { level: Number((heroes.reduce((sum, hero) => sum + hero.level, 0) / heroes.length).toFixed(1)) })}</span> : null}
        </div>
        <Chip tone={full ? 'bad' : 'info'}>{t('battle.slots', { used: save.expeditions.length, count: slots })}</Chip>
        <button type="button" className="btn small" onClick={onDungeons}>
          {t('battle.changeDungeon')}
        </button>
      </div>

      <PrepList items={prep} onGo={(screen) => {
        if (screen === 'editor') onEdit()
        else if (screen === 'scout') document.querySelector('.prep-scout .scout-report')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        else onOpen?.(screen)
      }} />

      <h3 className="section-title">{t('battle.presets')}</h3>
      <div className="preset-list">
        {save.presets.map((entry, index) => {
          const members = presetHeroes(save, entry)
          const trip = save.expeditions.find((expedition) => expedition.presetId === entry.id)
          // Only those who can go count; an expecting hero stays home (2026-12-01).
          const busyNow = busyHeroIds(save)
          const going = (hero: Hero) => canDeploy(hero) && !busyNow.has(hero.id)
          const power = members.filter(going).reduce((sum, hero) => sum + heroPower(hero), 0)
          const staying = trip ? 0 : members.filter((hero) => !going(hero)).length
          return (
            <button
              key={entry.id}
              type="button"
              className={entry.id === preset.id ? 'preset selected' : 'preset'}
              // The chosen party, or an empty one, opens the editor; another
              // party is only chosen, to depart with (2026-12-09).
              onClick={() => {
                if (entry.id !== preset.id) onAction({ type: 'preset', id: entry.id })
                if (entry.id === preset.id || members.length === 0) onEdit()
              }}
              title={entry.id === preset.id || members.length === 0 ? t('battle.editParty', { number: index + 1 }) : undefined}
            >
              <span className="preset-top">
                <strong>{t('battle.preset', { number: index + 1 })}</strong>
                {/* Fired up at the tavern for its next trips (2026-12-11). */}
                {cheerOf(save, entry.id) ? <span className="preset-cheer" title={t('tavern.party.title')}>🍺{cheerOf(save, entry.id)!.trips}</span> : null}
                <span className="power">⚔ {power}</span>
              </span>
              <span className="preset-faces">
                {Array.from({ length: combatRules.maxParty }, (_, slot) => {
                  const hero = members[slot]
                  return hero ? <Portrait key={hero.id} hero={hero} /> : <span key={slot} className="portrait empty-face" />
                })}
              </span>
              <span className="chips">
                {trip ? <Chip tone="info">{t('battle.away', { time: waitLabel(trip.returnAt - now) })}</Chip> : null}
                {members.some(needsWarning) ? <Chip tone="bad">{t('hero.warning')}</Chip> : null}
                {members.some((hero) => hero.deaths > 0) ? <Chip tone="bad">{t('hero.seenDeath')}</Chip> : null}
                {staying > 0 ? <Chip tone="warn">{t('battle.staysHome', { count: staying })}</Chip> : null}
                {members.length === 0 ? <Chip>{t('battle.emptyPreset')}</Chip> : null}
                {partyNotes(members, t, korean).map((note) => (
                  <Chip key={note.key} tone={note.tone}>
                    {note.text}
                  </Chip>
                ))}
              </span>
            </button>
          )
        })}
      </div>
      <div className="prep-party">
        {preset.slots.map(({ id }) => {
          const hero = save.roster.find((entry) => entry.id === id)
          return hero ? (
            <div key={id} className={away.has(id) || !canDeploy(hero) ? 'prep-member prep-unavailable' : 'prep-member'}>
              <Portrait hero={hero} />
              <span className="hero-row-body">
                <strong>{hero.name}</strong>
                {/* Class and level; the gear summary lives in the hero screen (2026-12-01). */}
                <span className="chips">
                  <Chip tone="info">{t(`class.${hero.classId}`)}</Chip>
                  <Chip>{t('ui.level', { level: hero.level })}</Chip>
                </span>
                {hero.expecting ? <Chip tone="warn">{t('battle.expectingStays')}</Chip> : null}
                {hero.nursing ? <Chip tone="warn">{t('battle.nursingStays')}</Chip> : null}
                <HeroStatus save={save} hero={hero} presetId={preset.id} now={now} />
              </span>
            </div>
          ) : null
        })}
      </div>
      <div className="chips">
        <button type="button" className="btn" onClick={onEdit}>
          {t('battle.editParty', { number: save.presets.indexOf(preset) + 1 })}
        </button>
        <button type="button" className="btn" onClick={() => onAction({ type: 'autoFill', presetId: preset.id })}>
          {t('battle.autoFill')}
        </button>
      </div>

      <details className="fold">
        <summary>{t('label.tactics')}</summary>
        <label className="field">
          <span>{t('label.target')}</span>
          <select
            value={preset.tactics.target}
            onChange={(event) => onAction({ type: 'tactics', presetId: preset.id, tactics: { ...preset.tactics, target: event.target.value as TargetPriority } })}
          >
            {(['lowestHp', 'backRow', 'boss'] as const).map((target) => (
              <option key={target} value={target}>
                {t(`target.${target}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t('label.healBelow')}</span>
          <input
            type="number"
            min={0}
            max={100}
            value={preset.tactics.healBelow}
            onChange={(event) => onAction({ type: 'tactics', presetId: preset.id, tactics: { ...preset.tactics, healBelow: clampPercent(event.target.value) } })}
          />
        </label>
        <label className="field">
          <span>{t('label.retreatBelow')}</span>
          <input
            type="number"
            min={0}
            max={100}
            value={preset.tactics.retreatBelow}
            onChange={(event) => onAction({ type: 'tactics', presetId: preset.id, tactics: { ...preset.tactics, retreatBelow: clampPercent(event.target.value) } })}
          />
        </label>
        <label className="field">
          <span>{t('label.potionBelow')}</span>
          <input
            type="number"
            min={0}
            max={100}
            value={preset.tactics.potionBelow ?? alchemyRules.potionBelow}
            onChange={(event) => onAction({ type: 'tactics', presetId: preset.id, tactics: { ...preset.tactics, potionBelow: clampPercent(event.target.value) } })}
          />
        </label>
        <div className="field">
          <span>{t('label.blast')}</span>
          <span className="blast-pick">
            {(['interrupt', 'brace'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className={(preset.tactics.blast ?? 'interrupt') === mode ? 'btn small primary' : 'btn small'}
                onClick={() => onAction({ type: 'tactics', presetId: preset.id, tactics: { ...preset.tactics, blast: mode } })}
              >
                {t(`blast.${mode}`)}
              </button>
            ))}
          </span>
          <p className="muted">{t(`blast.hint.${preset.tactics.blast ?? 'interrupt'}`)}</p>
        </div>
      </details>

      <AutoSettings save={save} onAction={onAction} />

      <SuppliesPicker save={save} preset={preset} onAction={onAction} />
      {dungeon.id === 'raid' ? <RaidCard save={save} now={now} /> : null}

      {!isNest(dungeon.id) ? <div className="prep-scout"><ScoutReport save={save} dungeonId={dungeon.id} heroes={heroes} preset={preset} now={now} onBuy={() => onAction({ type: 'dungeonIntel', dungeonId: dungeon.id })} /></div> : null}
      <FortReady dungeonId={dungeon.id} heroes={heroes} />
      <CitadelReady dungeonId={dungeon.id} heroes={heroes} blast={preset.tactics.blast ?? 'interrupt'} />
      <NestReady
        save={save}
        dungeonId={dungeon.id}
        heroes={heroes}
        supplies={preset.supplies ?? {}}
        blast={preset.tactics.blast ?? 'interrupt'}
      />

      {/* Stays at the bottom of the window while the long screen scrolls, so
          departing never needs a scroll to the end (2026-12-09). */}
      <div className="depart-bar">
        {blocked ? <p className="banner bad">{blocked}</p> : null}
        <div className={stamping ? 'stamp-stage stamping' : 'stamp-stage'}>
          <button type="button" className="btn primary big depart" disabled={blocked != null || stamping} onClick={depart}>
            {t('action.fight')}
          </button>
          {stamping ? <span className="depart-stamp">{t('action.fight')}</span> : null}
        </div>
      </div>
    </div>
  )
}

function AutoSettings({ save, onAction }: { save: GameState; onAction: Act }) {
  const { t } = useTranslation()
  const guildBuilt = save.buildings.guild >= 1
  const autoParties = guildLevel(save.buildings.guild).autoParties
  const status = autoStatus(save)
  // This screen is about the party being readied: its own auto runs only (2026-11-30).
  const entry = status.statuses.find((item) => item.presetId === save.presetId)
  // On when this party is in the auto rotation: picked, or every party while none is picked.
  const mine = save.auto.enabled && entry != null
  const chosen = save.auto.presets ?? []
  const toggleMine = () => {
    if (!mine) {
      if (!save.auto.enabled) onAction({ type: 'auto', enabled: true })
      if (chosen.length > 0 && !chosen.includes(save.presetId)) onAction({ type: 'autoPreset', presetId: save.presetId, enabled: true })
      return
    }
    // Taking the last picked party off would send every party: pick the rest, or stop.
    const others = (chosen.length > 0 ? chosen : save.presets.filter((preset) => preset.slots.length > 0).map((preset) => preset.id)).filter((id) => id !== save.presetId)
    if (others.length === 0) {
      onAction({ type: 'auto', enabled: false })
      return
    }
    if (chosen.length === 0) {
      for (const id of others) onAction({ type: 'autoPreset', presetId: id, enabled: true })
    } else {
      onAction({ type: 'autoPreset', presetId: save.presetId, enabled: false })
    }
  }
  return (
    <details className="fold" open={!mine || undefined} key={`${save.presetId}-${mine}`}>
      <summary>
        {t('label.auto')} {mine ? <Chip tone="good">ON</Chip> : <Chip>OFF</Chip>}
        {!guildBuilt ? <Chip tone="warn"><Lock size={12} /></Chip> : null}
        {mine && entry ? (
          <Chip tone={entry.state === 'ready' ? 'info' : 'warn'}>{t(`autoStatus.stateShort.${entry.state}`)}</Chip>
        ) : null}
      </summary>
      {!guildBuilt ? (
        <p className="banner">{t('guild.autoLocked')}</p>
      ) : (
        <>
          <button type="button" className={mine ? 'btn primary' : 'btn'} onClick={toggleMine}>
            {t(mine ? 'autoStatus.turnOff' : 'autoStatus.turnOn')}
          </button>
          <label className="field">
            <span>{t('label.policy')}</span>
            <select value={save.auto.policy} onChange={(event) => onAction({ type: 'autoPolicy', policy: event.target.value as 'material' | 'safe' | 'fixed' })}>
              {(['safe', 'material', 'fixed'] as const).map((policy) => (
                <option key={policy} value={policy}>
                  {t(`policy.${policy}`)}
                </option>
              ))}
            </select>
          </label>
          {save.auto.policy === 'material' ? (
            <label className="field">
              <span>{t('label.material')}</span>
              <select
                value={save.auto.material}
                onChange={(event) => onAction({ type: 'autoMaterial', material: event.target.value as 'wood' | 'stone' | 'iron' | 'bone' | 'herb' | 'crystal' })}
              >
                {(['wood', 'stone', 'iron', 'bone', 'herb', 'crystal'] as const).map((material) => (
                  <option key={material} value={material}>
                    {t(`material.${material}`)}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {/* One choice of dungeon: where this party goes on auto runs (2026-11-30). */}
          <label className="field">
            <span>{t('label.autoDungeon')}</span>
            <select
              value={save.auto.targets?.[save.presetId] ?? (save.auto.policy === 'material' ? '' : save.auto.dungeonId)}
              onChange={(event) => onAction({ type: 'autoTarget', presetId: save.presetId, dungeonId: event.target.value || null })}
            >
              {save.auto.policy === 'material' ? <option value="">{t('autoStatus.byMaterial')}</option> : null}
              <option value={AUTO_LATEST}>{t('autoStatus.latest', { name: latestCleared(save, save.presetId) ? t(`dungeon.${latestCleared(save, save.presetId)}.name`) : '—' })}</option>
              {dungeons
                .filter((entry) => save.cleared.includes(entry.id) && !entry.special)
                .map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {t(`dungeon.${entry.id}.name`)}
                  </option>
                ))}
            </select>
          </label>
          <button type="button" className="btn small" onClick={() => onAction({ type: 'autoParty' })}>
            {t('action.autoParty')}
          </button>
          <AutoParties save={save} />
          <p className="muted">{t('hint.auto')}</p>
          {autoParties >= 2 ? <p className="muted">{t('guild.autoPartiesHint')}</p> : null}
        </>
      )}
    </details>
  )
}

// Which parties go on auto runs, where, and why one waits (2026-11-30).
function AutoParties({ save }: { save: GameState }) {
  const { t } = useTranslation()
  const status = autoStatus(save)
  const chosen = save.auto.presets ?? []
  const names = (ids: string[]) => ids.map((id) => save.roster.find((hero) => hero.id === id)?.name ?? id).join(', ')
  return (
    <div className="auto-parties column">
      <strong>{t('autoStatus.title')}</strong>
      <p className="banner">{t('autoStatus.paused')}</p>
      <p className="muted">{t('autoStatus.rule', { parties: status.parties, time: waitLabel(villageRules.auto.runMs), longest: waitLabel(villageRules.auto.runMs * Math.max(...((villageRules.auto as { runScaleByTier?: number[] }).runScaleByTier ?? [1]))) })}</p>
      {save.presets.map((preset, index) => ({ preset, index })).filter(({ preset }) => preset.id === save.presetId).map(({ preset, index }) => {
        const entry = status.statuses.find((item) => item.presetId === preset.id)
        return (
          <div key={preset.id} className="card auto-party">
            <strong>{t('battle.preset', { number: index + 1 })}</strong>
            <span className={save.auto.enabled && entry?.state === 'ready' ? 'auto-state ready' : 'muted auto-state'}>
              {!save.auto.enabled ? t('autoStatus.off') : entry ? t(`autoStatus.state.${entry.state}`, { names: names(entry.waiting) }) : t('autoStatus.notChosen')}
              {save.auto.enabled && entry?.dungeonId ? ` · ${t(`dungeon.${entry.dungeonId}.name`)}` : ''}
            </span>
          </div>
        )
      })}
      {chosen.length === 0 ? <p className="muted">{t('autoStatus.noneChosen')}</p> : null}
      {chosen.filter((id) => id !== save.presetId).length > 0 ? (
        <p className="muted">{t('autoStatus.others', { count: chosen.filter((id) => id !== save.presetId).length })}</p>
      ) : null}
    </div>
  )
}

export function PartyEditor({ save, onAction, onBack }: { save: GameState; onAction: Act; onBack: () => void }) {
  const { t } = useTranslation()
  const [role, setRole] = useState<Role>('all')
  const [sort, setSort] = useState<Sort>('power')
  // The parties as they were on opening, for cancel (2026-12-09). Adding a
  // hero can take them from another party, so all of them are kept.
  const [opening] = useState(() => save.presets.map(({ id, slots, captainId }) => ({ id, slots, captainId })))
  const now = useNow(true)
  const preset = save.presets.find((entry) => entry.id === save.presetId) ?? save.presets[0]
  if (!preset) {
    return null
  }
  const away = busyHeroIds(save)
  const inPreset = new Set(preset.slots.map((slot) => slot.id))
  const full = preset.slots.length >= combatRules.maxParty
  // Children stay off this list until they come of age (Docs/tasks.md 50).
  const listed = save.roster
    .filter((hero) => !isChild(hero))
    .filter((hero) => role === 'all' || classById(hero.classId).role === role)
    .map((hero) => ({ hero, power: heroPower(hero) }))
    .sort((a, b) => (sort === 'level' ? b.hero.level - a.hero.level : sort === 'fatigue' ? a.hero.fatigue - b.hero.fatigue : b.power - a.power))
  const rows = (['back', 'front'] as const).map((row) => ({
    row,
    size: row === 'front' ? combatRules.frontRowSize : combatRules.backRowSize,
    slots: preset.slots.filter((slot) => slot.row === row),
  }))
  const members = presetHeroes(save, preset)
  const bonuses = partyBonus(save, members.map(({ id }) => id))
  return (
    <div className="column">
      <PartyNotes heroes={members} />
      <PartyHousePerks save={save} heroes={members} />
      <CaptainPicker save={save} presetId={preset.id} onAction={onAction} />
      <div className="split wide-right editor">
      <div className="column">
        <div className="row">
          {(['all', 'tank', 'dps', 'healer', 'support'] as const).map((entry) => (
            <button key={entry} type="button" className={role === entry ? 'btn tiny gold' : 'btn tiny'} onClick={() => setRole(entry)}>
              {t(`battle.role.${entry}`)}
            </button>
          ))}
          <select className="sort" value={sort} onChange={(event) => setSort(event.target.value as Sort)} aria-label={t('battle.sort')}>
            {(['power', 'level', 'fatigue'] as const).map((entry) => (
              <option key={entry} value={entry}>
                {t(`battle.sortBy.${entry}`)}
              </option>
            ))}
          </select>
        </div>
        <div className="hero-list">
          {listed.map(({ hero, power }) => {
            const chosen = inPreset.has(hero.id)
            const unavailable = away.has(hero.id) || !canDeploy(hero)
            const fit = Math.round(partyFit(hero, members) * 100)
            return (
              <button
                key={hero.id}
                type="button"
                className={`hero-row${chosen ? ' selected' : ''}${away.has(hero.id) || hero.condition === 'dead' ? ' prep-unavailable' : ''}`}
                disabled={unavailable || (!chosen && full)}
                onClick={() => onAction(chosen ? { type: 'remove', id: hero.id, presetId: preset.id } : { type: 'add', id: hero.id, presetId: preset.id })}
              >
                <Portrait hero={hero} />
                <span className="hero-row-body">
                  <strong>
                    {hero.name} <span className="power">⚔ {power}</span>
                  </strong>
                  <span className="chips">
                    <Chip tone="info">{t(`class.${hero.classId}`)}</Chip>
                    <Chip>{t('ui.level', { level: hero.level })}</Chip>
                    <KeyStats hero={hero} />
                    {hero.family && (perkOf(save, hero)?.stage ?? 0) >= 1 ? <Chip>{t('houses.houseOf', { name: hero.family })}</Chip> : null}
                    {hero.expecting ? <Chip tone="warn">{t('battle.expectingStays')}</Chip> : null}
                    {hero.nursing ? <Chip tone="warn">{t('battle.nursingStays')}</Chip> : null}
                    {fit !== 0 ? <Chip tone={fit > 0 ? 'good' : 'bad'}>{t(fit > 0 ? 'personality.fit' : 'personality.clash', { percent: Math.abs(fit) })}</Chip> : null}
                  </span>
                  <HeroStatus save={save} hero={hero} presetId={preset.id} now={now} />
                </span>
              </button>
            )
          })}
        </div>
      </div>
      <div className="column">
        <h3 className="section-title">{t('battle.preset', { number: save.presets.indexOf(preset) + 1 })}</h3>
        <div className="formation">
          {rows.map(({ row, size, slots }) => (
            <div key={row} className="formation-row">
              <span className="formation-label">{t(`row.${row}`)}</span>
              {Array.from({ length: size }, (_, index) => {
                const slot = slots[index]
                const hero = slot ? save.roster.find((entry) => entry.id === slot.id) : undefined
                if (!slot || !hero) {
                  return (
                    <div key={index} className="slot empty-slot">
                      {t('ui.emptySlot')}
                    </div>
                  )
                }
                return (
                  <div key={slot.id} className={away.has(hero.id) || hero.condition === 'dead' ? 'slot prep-unavailable' : 'slot'}>
                    <Portrait hero={hero} />
                    <span className="slot-body">
                      <strong>{hero.name}</strong>
                      <Chip>{t('ui.level', { level: hero.level })}</Chip>
                      {(bonuses[hero.id] ?? 0) < 0 ? <Chip tone="bad">{t('personality.clash', { percent: Math.round(-100 * bonuses[hero.id]!) })}</Chip> : null}
                      <HeroStatus save={save} hero={hero} presetId={preset.id} now={now} />
                      <span className="row">
                        <button
                          type="button"
                          className="btn tiny"
                          onClick={() => onAction({ type: 'row', id: slot.id, row: row === 'front' ? 'back' : 'front', presetId: preset.id })}
                        >
                          {t(row === 'front' ? 'action.back' : 'action.front')}
                        </button>
                        <button type="button" className="btn tiny" onClick={() => onAction({ type: 'remove', id: slot.id, presetId: preset.id })}>
                          {t('action.remove')}
                        </button>
                      </span>
                    </span>
                  </div>
                )
              })}
            </div>
          ))}
          <span className="formation-arrow" aria-hidden="true">
            ➜
          </span>
        </div>
        <div className="row editor-actions">
          <button type="button" className="btn" onClick={() => {
            onAction({ type: 'restoreParties', parties: opening })
            onBack()
          }}>
            {t('battle.cancelEdit')}
          </button>
          <button type="button" className="btn primary" onClick={onBack}>
            {t('battle.done')}
          </button>
        </div>
      </div>
      </div>
    </div>
  )
}

function SuppliesPicker({ save, preset, onAction }: { save: GameState; preset: PartyPreset; onAction: Act }) {
  const { t } = useTranslation()
  const wanted = preset.supplies ?? {}
  const carried = POTION_IDS.reduce((sum, id) => sum + (wanted[id] ?? 0), 0)
  // An alchemist in the party packs more (Docs/combat-depth.md 7).
  const room = tripRoom(preset.slots.flatMap(({ id }) => save.roster.find((hero) => hero.id === id)?.classId ?? []))
  const setCount = (id: PotionId, next: number) => {
    const others = carried - (wanted[id] ?? 0)
    const count = Math.max(0, Math.min(next, save.potions[id] ?? 0, room - others))
    onAction({ type: 'supplies', potionId: id, count, presetId: preset.id })
  }
  return (
    // Folded by default; the line shows what goes along (2026-11-30).
    <details className="fold supplies-picker">
      <summary>
        <strong>{t('battle.supplies')}</strong>
        <span className="muted">{t('battle.carry', { count: carried, max: room })}</span>
        {POTION_IDS.filter((id) => (wanted[id] ?? 0) > 0).map((id) => (
          <Chip key={id}>{t(`potion.${id}`)} {wanted[id]}</Chip>
        ))}
      </summary>
      <span className="muted">{t('potion.rules', { max: room })}</span>
      {POTION_IDS.map((id) => (
        <span key={id} className="supply-row">
          {/* What each potion does, right where it is chosen (2026-11-30). */}
          <span className="grow column supply-name">
            <strong>{t(`potion.${id}`)}</strong>
            <span className="muted">{potionDetail(t, id, preset.tactics.potionBelow ?? alchemyRules.potionBelow)}</span>
          </span>
          <span className="muted">{t('battle.inStock', { count: save.potions[id] ?? 0 })}</span>
          <button type="button" className="btn tiny" onClick={() => setCount(id, (wanted[id] ?? 0) - 1)}>
            −
          </button>
          <strong>{wanted[id] ?? 0}</strong>
          <button type="button" className="btn tiny" onClick={() => setCount(id, (wanted[id] ?? 0) + 1)}>
            +
          </button>
        </span>
      ))}
    </details>
  )
}

function FortReady({ dungeonId, heroes }: { dungeonId: string; heroes: Hero[] }) {
  const { t } = useTranslation()
  const dungeon = dungeonById(dungeonId)
  const hasTraps = dungeon.floors.some((floor) => (floor.trapChance ?? 0) > 0)
  const hasAmbush = dungeon.floors.some((floor) => floor.monsters.some((id) => monsterById(id)?.ambush))
  if (!hasTraps && !hasAmbush) {
    return null
  }
  const rogue = heroes.some((hero) => hero.classId === 'rogue')
  const sense = heroes.some((hero) => heroTrinkets(hero).has('trapSense'))
  const alert = heroes.some((hero) => heroTrinkets(hero).has('alert'))
  const trapStatus = rogue ? t('battle.trapRogue') : sense ? t('battle.trapSense') : t('battle.trapNone')
  const ambushStatus = alert ? t('battle.ambushAlert') : t('battle.ambushNone')
  return (
    <p className="banner">
      {hasTraps ? t('battle.trapReady', { status: trapStatus }) : null}
      {hasTraps && hasAmbush ? ' · ' : null}
      {hasAmbush ? t('battle.ambushReady', { status: ambushStatus }) : null}
    </p>
  )
}

function CitadelReady({ dungeonId, heroes, blast }: { dungeonId: string; heroes: Hero[]; blast: 'interrupt' | 'brace' }) {
  const { t } = useTranslation()
  if (dungeonId !== 'haunted_citadel') {
    return null
  }
  const ready = heroes.filter((hero) => hero.condition !== 'dead' && classById(hero.classId).interrupt)
  const names = ready.map((hero) => hero.name).join(', ')
  const warn = blast === 'interrupt' && ready.length === 0
  return (
    <p className={warn ? 'banner bad' : 'banner'}>
      {t('battle.interrupters', { count: ready.length, names: names || t('battle.interruptersNone') })}
      {' · '}
      {t('battle.blastTactic', { tactic: t(`blast.${blast}`) })}
    </p>
  )
}

function affixReady(
  id: AffixId,
  heroes: Hero[],
  supplies: Supplies,
  blast: 'interrupt' | 'brace',
): boolean {
  const trinkets = (hero: Hero) => heroTrinkets(hero)
  switch (id) {
    case 'venom':
      return (supplies.antidote ?? 0) > 0 || heroes.some((hero) => trinkets(hero).has('poisonWard'))
    case 'traps':
      return heroes.some((hero) => hero.classId === 'rogue') || heroes.some((hero) => trinkets(hero).has('trapSense'))
    case 'ambush':
      return heroes.some((hero) => trinkets(hero).has('alert'))
    case 'charged':
      return blast === 'brace' || heroes.some((hero) => classById(hero.classId).interrupt)
    case 'silence':
      return (supplies.clarity ?? 0) > 0 || heroes.some((hero) => trinkets(hero).has('calm'))
    case 'paralyze':
      return (supplies.tonic ?? 0) > 0 || heroes.some((hero) => trinkets(hero).has('steady'))
    case 'noRest':
      return (supplies.heal ?? 0) > 0
    case 'swift':
      return true
  }
}

function NestReady({
  save,
  dungeonId,
  heroes,
  supplies,
  blast,
}: {
  save: GameState
  dungeonId: string
  heroes: Hero[]
  supplies: Supplies
  blast: 'interrupt' | 'brace'
}) {
  const { t } = useTranslation()
  if (!isNest(dungeonId) || !nestRevealed(save)) {
    return null
  }
  const season = nestSeason(save.seed, save.calendar)
  return (
    <div className="nest-ready">
      {season.affixes.map((id) => {
        const ok = affixReady(id, heroes, supplies, blast)
        return (
          <p key={id} className={ok ? 'banner' : 'banner warn'}>
            <Chip tone={ok ? 'good' : 'warn'}>{t(`affix.${id}`)}</Chip>
            {t(`nest.check.${id}`)}
            <span className="muted"> · {ok ? t('nest.ready') : t('nest.notReady')}</span>
          </p>
        )
      })}
    </div>
  )
}

function affixChips(report: DungeonReport, t: TFunction) {
  if (!report.affixes?.length) {
    return null
  }
  return (
    <>
      {report.affixes.map((id) => (
        <Chip key={id} tone="warn">
          {t(`affix.${id}`)}
        </Chip>
      ))}
    </>
  )
}

function blastChips(report: DungeonReport, t: TFunction) {
  const interrupted = report.log.filter((entry) => entry.key === 'log.interrupt').length
  const blasted = report.log.filter((entry) => entry.key === 'log.blast').length
  if (interrupted === 0 && blasted === 0) {
    return null
  }
  return (
    <>
      {interrupted > 0 ? <Chip tone="good">{t('battle.interrupted', { count: interrupted })}</Chip> : null}
      {blasted > 0 ? <Chip tone="warn">{t('battle.blasted', { count: blasted })}</Chip> : null}
    </>
  )
}

// Who went on a trip: name, class, level (and any level gained), what each
// did, and how they came home (2026-12-01).
function HistoryParty({ report, save }: { report: DungeonReport; save: GameState }) {
  const { t } = useTranslation()
  const members = report.party ?? []
  if (members.length === 0) return null
  return (
    <ul className="history-party">
      {members.map((member) => {
        const unit = report.units.find((entry) => entry.id === member.id)
        const growth = report.growth?.find((entry) => entry.id === member.id)
        const hero = save.roster.find((entry) => entry.id === member.id)
        const name = growth?.name ?? unit?.name ?? hero?.name ?? '?'
        const level = growth ? (growth.levelTo > growth.levelFrom ? `${growth.levelFrom}→${growth.levelTo}` : `${growth.levelTo}`) : hero ? `${hero.level}` : ''
        const condition = report.conditions.find((entry) => entry.id === member.id)?.condition
        const strain = report.conditions.find((entry) => entry.id === member.id)?.strain
        const hurt = condition === 'injured' || condition === 'critical' || condition === 'dead'
        return (
          <li key={member.id}>
            <strong>{name}</strong>
            <span className="muted">{t(`class.${member.classId}`)}{level ? ` · Lv${level}` : ''}</span>
            <span className="history-party-deeds">
              {unit?.dealt ? <span>{t('battle.historyDealt', { amount: unit.dealt.toLocaleString() })}</span> : null}
              {unit?.healed ? <span>{t('battle.historyHealed', { amount: unit.healed.toLocaleString() })}</span> : null}
            </span>
            {hurt ? <Chip tone={condition === 'injured' ? 'warn' : 'bad'}>{t(strain ? 'condition.strained' : `condition.${condition}`)}</Chip> : null}
          </li>
        )
      })}
    </ul>
  )
}

function History({ save, onOpen }: { save: GameState; onOpen: (report: DungeonReport) => void }) {
  const { t } = useTranslation()
  if (save.history.length === 0) {
    return <p className="empty">{t('battle.historyEmpty')}</p>
  }
  const now = gameNow()
  return (
    <div className="history">
      {save.history.map((report, index) => {
        const faces = (report.party ?? []).map((member) => save.roster.find((hero) => hero.id === member.id) ?? null)
        const minutes = report.finishedAt ? Math.max(0, Math.round((now - report.finishedAt) / 60_000)) : null
        return (
          <article key={`${report.finishedAt ?? 0}-${index}`} className={report.victory ? 'card history-card win' : 'card history-card lose'}>
            <TitleAwards awards={report.titlesEarned} names={report.units} />
            <div className="card-top">
              <Chip tone={report.victory ? 'good' : 'bad'}>{report.victory ? t('result.victory') : t('result.defeat')}</Chip>
              <strong>{report.dungeonId ? t(`dungeon.${report.dungeonId}.name`) : ''}</strong>
              {report.presetId && save.presets.some((preset) => preset.id === report.presetId) ? (
                <Chip tone="info">{t('battle.preset', { number: save.presets.findIndex((preset) => preset.id === report.presetId) + 1 })}</Chip>
              ) : null}
              {minutes != null ? (
                <span className="muted">
                  <Clock size={12} /> {t('battle.ago', { minutes })}
                </span>
              ) : null}
            </div>
            <span className="preset-faces">
              {faces.map((hero, slot) => (hero ? <Portrait key={hero.id} hero={hero} /> : <span key={slot} className="portrait empty-face" />))}
            </span>
            <HistoryParty report={report} save={save} />
            <span className="cost">
              <Res kind="gold" amount={`+${report.gained?.gold ?? report.gold}`} light />
              {Object.entries(report.gained?.materials ?? {}).map(([kind, amount]) => (
                <span key={kind} className="res light">
                  <ResourceIcon kind={kind as ResourceKind} size={18} />+{amount}
                </span>
              ))}
              {report.gained?.fame ? <Res kind="fame" amount={`+${report.gained.fame}`} light /> : null}
              <SpecialRewardChips report={report} />
              <EliteMonsters report={report} />
              <Chip>{t('result.xp', { xp: report.xp })}</Chip>
              {POTION_IDS.filter((id) => (report.potionsUsed?.[id] ?? 0) > 0).map((id) => (
                <Chip key={id}>{t('battle.usedPotion', { potion: t(`potion.${id}`), count: report.potionsUsed?.[id] ?? 0 })}</Chip>
              ))}
              {affixChips(report, t)}
              {report.traps?.disarmed ? <Chip tone="good">{t('battle.trapsDisarmed', { count: report.traps.disarmed })}</Chip> : null}
              {report.traps?.sprung ? <Chip tone="warn">{t('battle.trapsSprung', { count: report.traps.sprung })}</Chip> : null}
              {blastChips(report, t)}
            </span>
            <button type="button" className="btn small" onClick={() => onOpen(report)}>
              {t('battle.watch')}
            </button>
          </article>
        )
      })}
    </div>
  )
}

// The number on a dungeon is its difficulty tier, labelled so it reads as one
// and coloured for every tier (2026-12-02: tiers 4 and up had no colour).
function TierBadge({ tier, big = false }: { tier: number; big?: boolean }) {
  const { t } = useTranslation()
  return (
    <span className={`tier tier-${tier}${big ? ' big' : ''}`} title={t('dungeon.tierTitle', { tier })} aria-label={t('dungeon.tierTitle', { tier })}>
      <small aria-hidden="true">{t('dungeon.tierLabel')}</small>
      <b aria-hidden="true">{tier}</b>
    </span>
  )
}
