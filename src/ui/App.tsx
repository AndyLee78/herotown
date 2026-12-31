import { Clock, Hammer, Menu, MessageCircle, Moon, PictureInPicture2, X } from 'lucide-react'
import type { Gear } from '../core/types'
import { HudResources } from './game/hudResources'
import { openBattleTab } from './game/battleTab'
import { lazy, Suspense, useCallback, useEffect, useMemo, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { guildRank,
  fountainLevel,
  fountainWishes,
  guideStatus,
  exportSave,
  housingFree,
  joinableHouse,
  crestColor,
  canFoundFirst,
  districtOpen,
  plotCount,
  hallOfFame,
  livingLegends,
  merchantHere,
  importSave,
  lowMorale,
  firstborn,
  playLeftToGrow,
  isChild,
  reduce,
  residents,
  timeRules,
  townLevelOf,
  rewardRules,
  townLevel,
  warned,
  villageRules,
  visitorCap,
  visitorStay,
  type AdPlacement,
  type BuildingId,
  type GameAction,
  type GameNotice,
  type GameState,
  canLearnUltimate,
  ultimatesOf,
} from '../core'
import { rewardedAds } from './ads'
import { inApp, shareSave, useBackButton } from './nativeApp'
import { addGameOffset, gameNow, offsetSteps, resetGameOffset } from './clock'
import { setLanguage } from './i18n'
import { BattleHub, BattleViewTabs, type BattleView } from './game/battleScreens'
import { AchievementsScreen, CodexScreen } from './game/codexScreens'
import { AchievementPop, FirstAchievementCard, useAchievementNews } from './game/achievementNews'
import { skillNewsShown } from '../core/advice'
import { mayorRules } from '../core/data'
import { MayorWindow } from './game/mayor'
import { achievementProgress } from '../core/codex'
import { useGameNotifications } from './notifications'
import { applyWithVaultHistory, openSpecialOn } from './game/specialDungeons'
import type { GoSpecial } from './game/vaultSource'
import { smithStepAt } from '../core/gearAdvice'
import { Market } from './game/marketScreens'
import { Tavern } from './game/tavernScreens'
import { Spring } from './game/springScreen'
import { Retreat } from './game/retreatScreen'
import { IncidentScreen } from './game/incidentScreen'
import { Inn, Roster, Temple } from './game/heroScreens'
import { UiIcon, TownLogo, type ResourceKind } from './game/icons'
import { itemLabel, Bar, Portrait, Res, Window, needsWarning, useNow, waitLabel } from './game/kit'
import { Absence, Alchemy, ComingOfAge, FirstHero, RewardPicker, ConfirmDepart, Festival, Guild, HallScreen, House, Magic, School, Settings, Smith, Town, Training, WishButton } from './game/villageScreens'
import { Houses, JoinCompare } from './game/houseScreens'
import { loadGame, storeGame } from './storage'
import { useCloudSync } from './cloud'
import { pickLine } from './chatter'
import { autoStatus, expeditionSlots } from '../core/game'
import { FIRST_BOSS_DUNGEON, loreDue } from '../core/lore'
import { LoreArchive, StoryWindow } from './game/storyScreens'
import { CloudConflictWindow } from './game/cloudScreens'
import { CasualtyAlert } from './game/casualtyAlert'
import type { HallView } from './game/graveyard'
import { PassingWindow } from './game/passingWindow'
import { mayorOf } from '../core/mayor'
import { staffMade } from '../core/staff'
import { passingNews } from '../core/passing'
import { FestivalCard, festivalSummary } from './game/festivalCard'
import { ChapterCard } from './game/chapterCard'
import { QuickDepartCard } from './game/quickDepart'
import { ReturnReport, pendingReturn } from './game/returnReport'
import { PromotionWindow, type PromotionNews } from './game/promotion'
import { KeeperBar } from './game/postCompare'
import { CeremonyCaption, PartingToast, useCeremonies } from './game/ceremony'
import { InvasionNews } from './game/invasion'
import { SuggestionCard, UnlockCard, type GoTo } from './game/advice'
import { buildingMarks, finishedWork } from './game/marks'
import { constructionName, PlacementPanel, usePlacement } from './game/placement'
import { MiniStrip, miniSupported, useMiniWindow } from './miniWindow'
import { createPortal } from 'react-dom'
import { buildingStepOpen, cardUnlock, isOpen, isTried, nextBuilding, unlockSteps } from '../core/unlocks'
import { registerSW } from 'virtual:pwa-register'
import { startMusic } from './music'
import { localNames, nameTable, withLocalNames } from './names'
import { isSoundName, play, unlockSound } from './sound'
import { Prologue, prologueDue } from './game/prologue'

const ExpeditionPanel = lazy(() => import('./ExpeditionPanel').then((mod) => ({ default: mod.ExpeditionPanel })))
const VillageView = lazy(() => import('./VillageView').then((mod) => ({ default: mod.VillageView })))

const IDLE_MS = 3 * 60_000

type Screen = 'temple' | 'incident' | 'town' | 'inn' | 'roster' | 'battle' | 'smith' | 'alchemy' | 'magic' | 'training' | 'school' | 'guild' | 'house' | 'market' | 'tavern' | 'legends' | 'spring' | 'retreat' | 'houses' | 'settings' | 'festival' | 'codex' | 'achievements'
type Toast = { id: number; text: string }
type NewsItem = { key: string; kind: 'town'; level: number; unlocks: BuildingId[]; maxLevel: number } | { key: string; kind: 'skill'; heroId: string; ultimate?: boolean }

const DOCK: { screen: Screen; icon: ReactNode }[] = [
  { screen: 'town', icon: <UiIcon name="town" size={26} /> },
  { screen: 'inn', icon: <UiIcon name="inn" size={26} /> },
  { screen: 'roster', icon: <UiIcon name="roster" size={26} /> },
  { screen: 'battle', icon: <UiIcon name="party" size={26} /> },
  { screen: 'smith', icon: <UiIcon name="smith" size={26} /> },
]

// Tapping a building in the village opens the screen that runs it.
const BUILDING_SCREEN: Record<BuildingId, Screen> = {
  hall: 'town',
  inn: 'inn',
  house: 'house',
  guild: 'guild',
  smith: 'smith',
  temple: 'temple',
  fountain: 'town',
  alchemy: 'alchemy',
  magic: 'magic',
  school: 'school',
  // The market screen comes with its own task (Docs/market.md); until then it opens the town.
  market: 'market',
  // The tavern screen comes with its own task (Docs/tavern.md); until then it opens the town.
  tavern: 'tavern',
  // The hall of fame screen comes with its own task (Docs/legends.md); until then it opens the town.
  legends: 'legends',
  training: 'training',
  spring: 'spring',
  retreat: 'retreat',
}

const CONFIRM_NOTICES = new Set<GameNotice>(['seenDeath', 'wornParty', 'fallenInParty', 'restingInParty', 'busyInParty'])

// Gold paid when contracts finish (seasonal or repeat). Core has no notice for this.
function finishedContractGold(before: GameState, after: GameState): number {
  const prev = before.guild
  const next = after.guild
  if (!prev || !next || next.record <= prev.record) {
    return 0
  }
  let gold = 0
  for (const contract of prev.seasonal) {
    if (contract.done) {
      continue
    }
    const updated = next.seasonal.find((entry) => entry.id === contract.id)
    if (updated?.done) {
      gold += contract.gold
    }
  }
  if (prev.repeat && !prev.repeat.done) {
    const sameOpen = next.repeat?.id === prev.repeat.id && !next.repeat.done
    if (!sameOpen) {
      gold += prev.repeat.gold
    }
  }
  return gold
}

// The game is open and in view: the guild's auto runs wait, and idle mode
// sends the parties out as trips to watch instead (2026-12-08).
function playing(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'visible'
}

export function App() {
  const { t, i18n } = useTranslation()
  // `game` is the real state; `save` is the same with names in the player's
  // script, for the screen only. Store, send and reduce `game` (Docs/languages.md).
  const [game, setSave] = useState<GameState | null>(null)
  const save = useMemo(() => withLocalNames(game, nameTable(i18n.language)), [game, i18n.language])
  const saveRef = useRef<GameState | null>(null)
  // Cards for a new town level and for heroes who can learn a skill (2026-11-30).
  const [news, setNews] = useState<NewsItem[]>([])
  const [picking, setPicking] = useState(false)
  // A hero just promoted: the scene and what it gave (2026-12-21).
  const [promotion, setPromotion] = useState<PromotionNews | null>(null)
  // The picker closes itself when the last reward is taken; so does the flag.
  const rewardsLeft = (save?.rewardChoices ?? []).length
  useEffect(() => {
    if (picking && rewardsLeft === 0) setPicking(false)
  }, [picking, rewardsLeft])
  const seen = useRef<{ level: number; points: Record<string, number>; ready: Record<string, boolean> } | null>(null)
  saveRef.current = game
  const [screen, setScreen] = useState<Screen | null>(null)
  const [hallView, setHallView] = useState<HallView>('legends')
  const [graveId, setGraveId] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [battleView, setBattleView] = useState<BattleView>('dungeons')
  const [readingLore, setReadingLore] = useState(false)
  const [prologueDone, setPrologueDone] = useState(false)
  // Idle mode (Docs/idle.md): after a few minutes without input, parties the
  // auto rules would send go out as trips to watch, again as soon as they are back.
  const [idleOn, setIdleOn] = useState(() => {
    try {
      return localStorage.getItem('herotown.idle') !== 'off'
    } catch {
      return true
    }
  })
  const [idle, setIdle] = useState(false)
  const idleRef = useRef(false)
  const lastInput = useRef(Date.now())
  useEffect(() => {
    const mark = () => {
      lastInput.current = Date.now()
      if (idleRef.current) {
        idleRef.current = false
        setIdle(false)
      }
    }
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
    for (const name of events) window.addEventListener(name, mark, { passive: true })
    return () => {
      for (const name of events) window.removeEventListener(name, mark)
    }
  }, [])
  const notifications = useGameNotifications(save)
  const [fileNotice, setFileNotice] = useState<string | null>(null)
  const [adBusy, setAdBusy] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [updateReady, setUpdateReady] = useState(false)
  const updateSw = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null)

  useEffect(() => {
    if (!save) {
      return
    }
    const level = townLevelOf(save).level
    const points = Object.fromEntries(save.roster.map((hero) => [hero.id, hero.skillPoints]))
    const ready = Object.fromEntries(save.roster.map((hero) => [hero.id, ultimatesOf(hero.classId).some((entry) => canLearnUltimate(hero, entry.id))]))
    const before = seen.current
    seen.current = { level, points, ready }
    if (!before) {
      return
    }
    const fresh: NewsItem[] = []
    if (level > before.level) {
      const unlocks = villageRules.buildings.filter((building) => building.unlockLevel > before.level && building.unlockLevel <= level).map((building) => building.id as BuildingId)
      const maxLevel = townLevel(level).maxBuildingLevel > townLevel(before.level).maxBuildingLevel ? townLevel(level).maxBuildingLevel : 0
      fresh.push({ key: `town-${level}`, kind: 'town', level, unlocks, maxLevel })
    }
    for (const hero of save.roster) {
      if (hero.skillPoints > (before.points[hero.id] ?? hero.skillPoints) && skillNewsShown(save, hero.id)) {
        fresh.push({ key: `skill-${hero.id}-${hero.level}`, kind: 'skill', heroId: hero.id })
      }
      if (ready[hero.id] && before.ready[hero.id] === false) {
        fresh.push({ key: `ultimate-${hero.id}`, kind: 'skill', heroId: hero.id, ultimate: true })
      }
    }
    if (fresh.length) {
      setNews((list) => [...list.filter((item) => !fresh.some((entry) => entry.key === item.key)), ...fresh].slice(-3))
    }
  }, [save])
  const [confirm, setConfirm] = useState<'seenDeath' | 'wornParty' | 'fallenInParty' | 'restingInParty' | 'busyInParty' | null>(null)
  const [proposalLater, setProposalLater] = useState<string[]>([])
  // New-content cards put off this visit (Docs/unlock.md U4).
  const [unlockLater, setUnlockLater] = useState<string[]>([])
  const [reportUnseen, setReportUnseen] = useState(false)
  const toastId = useRef(0)
  const coinId = useRef(0)
  const [coins, setCoins] = useState<{ id: number; amount: number; jackpot: boolean }[]>([])
  const pendingPreset = useRef('p1')
  const lastReturn = useRef<number | null>(null)

  useBackButton()

  useEffect(() => {
    document.title = t('app.title')
    document.documentElement.lang = i18n.language
  }, [i18n.language, t])

  useEffect(() => {
    // The app updates through the store, so it needs no service worker.
    if (!import.meta.env.PROD || inApp) {
      return
    }
    updateSw.current = registerSW({ onNeedRefresh: () => setUpdateReady(true) })
  }, [])

  useEffect(() => {
    const onPointer = () => {
      unlockSound()
      startMusic()
    }
    const onClick = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element)) {
        return
      }
      const button = target.closest('button')
      if (!(button instanceof HTMLButtonElement) || !button.classList.contains('btn')) {
        return
      }
      const named = button.dataset.sound
      play(named && isSoundName(named) ? named : 'tap')
    }
    window.addEventListener('pointerdown', onPointer, true)
    window.addEventListener('click', onClick)
    return () => {
      window.removeEventListener('pointerdown', onPointer, true)
      window.removeEventListener('click', onClick)
    }
  }, [])

  const heardAbsence = useRef(save?.absence ?? null)
  useEffect(() => {
    const report = save?.absence ?? null
    if (report && report !== heardAbsence.current) {
      play('open')
      if (report.completed.length > 0 || (report.crafted?.length ?? 0) > 0) {
        play('complete')
      }
    }
    heardAbsence.current = report
  }, [save])

  useEffect(() => {
    const now = gameNow()
    let cancel = false
    void loadGame(now).then((loaded) => {
      if (!cancel) {
        setSave(applyWithVaultHistory(loaded, { type: 'catchUp', now }))
      }
    })
    return () => {
      cancel = true
    }
  }, [])

  useEffect(() => {
    if (game) {
      void storeGame(game)
    }
  }, [game])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSave((current) => (current ? applyWithVaultHistory(current, { type: 'catchUp', now: gameNow(), live: playing(), open: true, idle: Date.now() - lastInput.current >= mayorRules.awayAfterMs }) : current))
    }, timeRules.tickMs)
    return () => window.clearInterval(timer)
  }, [])

  // Wake up exactly when the next visitor arrives or leaves.
  useEffect(() => {
    if (!save) {
      return
    }
    const stay = visitorStay(save.buildings.inn)
    const dueTimes = save.visitors.map((hero) => (hero.arrivedAt ?? save.lastTickAt) + stay)
    if (save.visitors.length < visitorCap(save.buildings.inn)) {
      dueTimes.push(save.nextVisitorAt)
    }
    if (dueTimes.length === 0) {
      return
    }
    const due = Math.max(Math.min(...dueTimes), save.lastTickAt + 1)
    const timer = window.setTimeout(() => {
      setSave((current) => (current ? applyWithVaultHistory(current, { type: 'catchUp', now: gameNow(), live: playing(), open: true, idle: Date.now() - lastInput.current >= mayorRules.awayAfterMs }) : current))
    }, Math.max(250, due - gameNow() + 40))
    return () => window.clearTimeout(timer)
  }, [save])

  // Wake up when the next expedition comes home, and tell the player.
  useEffect(() => {
    const next = save?.expeditions.reduce((soon, trip) => Math.min(soon, trip.returnAt), Number.POSITIVE_INFINITY)
    if (next == null || !Number.isFinite(next)) {
      return
    }
    const timer = window.setTimeout(() => {
      setSave((current) => (current ? applyWithVaultHistory(current, { type: 'catchUp', now: gameNow(), live: playing(), open: true, idle: Date.now() - lastInput.current >= mayorRules.awayAfterMs }) : current))
    }, Math.max(250, next - gameNow() + 40))
    return () => window.clearTimeout(timer)
  }, [save?.expeditions])

  const latest = save?.history[0]?.finishedAt ?? null
  useEffect(() => {
    if (latest == null) {
      return
    }
    if (lastReturn.current != null && latest > lastReturn.current) {
      const report = saveRef.current?.history[0]
      setReportUnseen(true)
      if (report?.dungeonId) {
        play('return')
        play(report.victory ? 'victory' : 'defeat')
        pushToast(t(report.victory ? 'battle.returnedWin' : 'battle.returnedLose', { dungeon: t(`dungeon.${report.dungeonId}.name`) }))
      }
    }
    lastReturn.current = latest
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latest])

  const pushToast = (text: string) => {
    play('notice')
    const id = (toastId.current += 1)
    setToasts((list) => [...list.slice(-2), { id, text }])
    window.setTimeout(() => setToasts((list) => list.filter((toast) => toast.id !== id)), 3500)
  }

  // How an enhancement ended: it used to finish without a word (2026-12-21).
  const enhancing = useRef<{ piece: Gear; wornBy?: string } | null>(null)
  const enhanceJob = save?.smith?.kind === 'enhance' ? save.smith : null
  useEffect(() => {
    const was = enhancing.current
    enhancing.current = enhanceJob?.gear ? { piece: enhanceJob.gear, wornBy: enhanceJob.wornBy } : null
    if (!was || enhanceJob) return
    const now = saveRef.current
    // Worn gear stays on its hero, so there is nothing to put back on (2026-12-31).
    const wearer = was.wornBy ? now?.roster.find((hero) => hero.id === was.wornBy) : undefined
    const worn = wearer?.gear.find((item) => item.id === was.piece.id)
    const piece = worn ?? now?.stash.find((item) => item.id === was.piece.id)
    if (!piece) return
    const up = piece.enhance > was.piece.enhance
    const name = itemLabel(t, piece, wearer?.classId ?? 'warrior')
    pushToast(worn && wearer
      ? t(up ? 'enhanceGuide.successWorn' : 'enhanceGuide.failedWorn', { hero: wearer.nickname ?? wearer.name, name })
      : t(up ? 'enhanceGuide.success' : 'enhanceGuide.failed', { name }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enhanceJob?.finishAt])

  const warnedInvasion = useRef<number | undefined>(undefined)
  const invasionWarning = save && warned(save, gameNow()) ? save.invasion?.nextAt : undefined
  useEffect(() => {
    if (invasionWarning == null || warnedInvasion.current === invasionWarning) return
    warnedInvasion.current = invasionWarning
    pushToast(t('invasion.warning'))
    // Announce once for each scheduled invasion, including after loading.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invasionWarning])

  const ceremonies = useCeremonies()
  const apply = (action: GameAction) => {
    const current = saveRef.current
    if (!current) {
      return
    }
    const beforeLevel = townLevelOf(current).level
    const next = reduce(current, action)
    saveRef.current = next
    setSave(next)
    const contractGold = finishedContractGold(current, next)
    const rank = guildRank(next.guild?.record ?? 0)
    if (rank > guildRank(current.guild?.record ?? 0)) {
      pushToast(t('guild.title.earned', { name: t(`guild.title.${rank}`) }))
    }
    if (contractGold > 0) {
      pushToast(t('guild.contractDone', { gold: contractGold }))
    }
    if (action.type !== 'catchUp' && action.type !== 'wish' && next.gold > current.gold) {
      play('coin')
    }
    if (action.type === 'hire' && next.roster.length > current.roster.length) {
      play('coin')
    }
    if (action.type === 'build' && next.construction && !current.construction) {
      play('build')
    }
    // The staff is shown to the village; an old mayor is seen off once the news is read (Docs/mayor.md).
    const holder = mayorOf(next)
    if (action.type === 'carveStaff' && holder && staffMade(next) && !staffMade(current)) ceremonies.add({ kind: 'staff', from: 'retiree', hero: localNames(holder) })
    if (action.type === 'dismissPassings') {
      for (const { rest } of current.passings ?? []) if (rest) ceremonies.add({ kind: 'rest', from: 'retiree', hero: localNames(rest) })
    }
    if (action.type === 'sendOff' && next.retirees.length < current.retirees.length) {
      const gone = current.retirees.find((entry) => entry.hero.id === action.id)
      if (gone) ceremonies.add({ kind: 'farewell', from: 'retiree', hero: localNames(gone.hero) })
    }
    if ((action.type === 'dismiss' || action.type === 'retire') && next.roster.length < current.roster.length) {
      const gone = current.roster.find((hero) => hero.id === action.id)
      // The dead do not walk out.
      if (gone && gone.condition !== 'dead') ceremonies.add({ kind: action.type === 'retire' ? 'retire' : 'farewell', from: 'roster', hero: localNames(gone) })
    }
    if (action.type === 'promoteHero') {
      const before = current.roster.find((hero) => hero.id === action.heroId)
      const after = next.roster.find((hero) => hero.id === action.heroId)
      if (before && after?.promoted && !before.promoted) setPromotion({ before: localNames(before), after: localNames(after) })
    }
    if (townLevelOf(next).level > beforeLevel) {
      play('levelUp')
    }
    // What the festival just did, said once as it opens (2026-12-01).
    if (action.type === 'festival' && next.festival && next.festival !== current.festival && !next.notice) {
      const { common, effect } = festivalSummary(t, next)
      pushToast(t('morale.festival.badge.opened', { name: t(`morale.festival.${next.festival.kind}.name`), common, effect }))
    }
    if (next.notice && CONFIRM_NOTICES.has(next.notice)) {
      setConfirm(next.notice as 'seenDeath' | 'wornParty' | 'fallenInParty' | 'restingInParty' | 'busyInParty')
      play('open')
    } else if (next.notice) {
      pushToast(t(`result.${next.notice}`))
    }
    // The first try of a newly opened step pays a little (Docs/unlock.md U4).
    for (const step of unlockSteps) {
      const was = current.unlocks?.[step.id]
      if (step.gold > 0 && was?.openedAt != null && was.triedAt == null && next.unlocks?.[step.id]?.triedAt != null) {
        play('coin')
        pushToast(t('unlock.paid', { name: t(`unlock.name.${step.id}`), gold: step.gold }))
      }
    }
    if (action.type === 'claimGuide' && next !== current && !guideStatus(next).step) {
      pushToast(t('guide.done'))
    }
    if (action.type === 'depart' && next.expeditions.length > current.expeditions.length) {
      setConfirm(null)
      setScreen(null)
      play('depart')
      pushToast(t('battle.departed', { dungeon: t(`dungeon.${next.dungeonId}.name`) }))
    }
    if (action.type === 'wish' && next.gold > current.gold) {
      const gained = next.gold - current.gold
      const jackpot = next.fountain.last?.jackpot ?? false
      play(jackpot ? 'jackpot' : 'wish')
      const id = (coinId.current += 1)
      setCoins((list) => [...list.slice(-2), { id, amount: gained, jackpot }])
      window.setTimeout(() => setCoins((list) => list.filter((coin) => coin.id !== id)), 900)
      if (jackpot) {
        pushToast(t('fountain.jackpot', { gold: gained }))
      }
    }
    if (action.type === 'acceptProposal') {
      const pair = residents(localNames(next))
      const first = pair.find((hero) => hero.id === action.a)
      const second = pair.find((hero) => hero.id === action.b)
      if (first?.spouseId === action.b && second) {
        pushToast(t('family.married', { a: first.name, b: second.name }))
        const joined = action.join ? [first, second].find((hero) => hero.joined) : undefined
        if (joined) pushToast(t('sonInLaw.joined', { man: joined.name, name: joined.family }))
      }
    }
    if (action.type === 'joinHouse' && !next.notice) {
      const joined = localNames(next).roster.find((hero) => hero.id === action.heroId)
      if (joined) pushToast(t('sonInLaw.joined', { man: joined.name, name: joined.family }))
    }
    return next
  }

  const applyRef = useRef(apply)
  applyRef.current = apply
  // Parties the auto rules would send go out as trips to watch (Docs/idle.md).
  const sendIdleParties = () => {
    let state = saveRef.current
    if (!state) return
    for (const entry of autoStatus(state).statuses) {
      if (entry.state !== 'ready' || state.expeditions.length >= expeditionSlots(state.buildings.guild)) continue
      applyRef.current({ type: 'idleDepart', presetId: entry.presetId, now: gameNow() })
      state = saveRef.current ?? state
    }
  }
  // Straight into idle mode from the HUD (2026-12-01). A click is not one of
  // the inputs that end it (pointerdown came first), so it stays on.
  const startIdle = () => {
    lastInput.current = 0
    idleRef.current = true
    setIdle(true)
    play('open')
    sendIdleParties()
  }
  useEffect(() => {
    if (!idleOn) {
      idleRef.current = false
      setIdle(false)
      return
    }
    const timer = window.setInterval(() => {
      const current = saveRef.current
      if (!current || document.visibilityState !== 'visible' || Date.now() - lastInput.current < IDLE_MS) return
      if (!idleRef.current) {
        idleRef.current = true
        setIdle(true)
      }
      sendIdleParties()
    }, 5000)
    return () => window.clearInterval(timer)
  }, [idleOn])

  // Work that finished shows a check above its building until that building
  // is opened (Docs/layout.md 5C). Kept in memory only: after a reload the
  // absence report tells the same story.
  const [doneWork, setDoneWork] = useState<BuildingId[]>([])
  // The small always-on-top window (Docs/layout.md 5A).
  const mini = useMiniWindow()
  const lastWork = useRef<GameState | null>(null)
  useEffect(() => {
    const previous = lastWork.current
    lastWork.current = save
    if (!previous || !save || previous === save) return
    const ended = finishedWork(previous, save, gameNow())
    if (ended.length) setDoneWork((current) => [...new Set([...current, ...ended])])
  }, [save])

  const lastTitles = useRef<GameState['titleLog'] | null>(null)
  useEffect(() => {
    if (!save) return
    const previous = lastTitles.current
    lastTitles.current = save.titleLog
    if (!previous || previous === save.titleLog) return
    const names = [...save.roster, ...save.retirees.map(r => r.hero), ...save.graveyard]
    const messages = save.titleLog.filter(row => !previous.some(old => old.heroId === row.heroId && old.title === row.title && old.at === row.at))
      .map(row => t('deeds.awarded', { hero: names.find(h => h.id === row.heroId)?.name ?? row.heroId, title: t(`deeds.names.${row.title}`) }))
    if (messages.length) pushToast(messages.join('\n'))
  }, [save, t])

  // Achievements reached while playing or away are told as they come (2026-12-12).
  const achievements = useMemo(() => (save ? achievementProgress(save, townLevelOf(save).level) : []), [save])
  const achievementNews = useAchievementNews(save && isOpen(save, 'achievements') ? achievements : null)
  const resetAchievementNews = useRef(achievementNews.reset)
  resetAchievementNews.current = achievementNews.reset
  const [firstAchievementLater, setFirstAchievementLater] = useState(false)
  // The achievements screen already shows what is new.
  useEffect(() => {
    if (screen === 'achievements' && achievementNews.fresh.length) achievementNews.clear()
  }, [screen, achievementNews])

  const merchantArrival = save ? merchantHere(save)?.arriveAt : undefined
  useEffect(() => {
    if (merchantArrival != null) pushToast(t('market.arrived'))
    // Announce once per visit, including a visit still active after loading.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merchantArrival])

  // Hero chatter in the village (Docs/chatter.md), on unless turned off in the settings.
  const [chatterOn, setChatterOn] = useState(() => {
    try {
      return localStorage.getItem('herotown.chatter') !== 'off'
    } catch {
      return true
    }
  })
  const latestSave = useRef(save)
  latestSave.current = save
  const speak = useCallback((heroId: string) => {
    const current = latestSave.current
    if (!current) return null
    const line = pickLine(current, heroId, gameNow(), Math.random)
    if (!line) return null
    const params: Record<string, string | number> = { ...(line.params ?? {}) }
    if (typeof params.dungeon === 'string') params.dungeon = t(`dungeon.${params.dungeon}.name`)
    if (typeof params.title === 'string') params.title = t(`deeds.names.${params.title}`)
    return t(`chatter.${line.key}`, params)
  }, [t])
  // Cloud save (Docs/cloud-save.md): a save brought down from the cloud replaces this one.
  const cloud = useCloudSync(game, useCallback((loaded: GameState) => {
    resetAchievementNews.current()
    setSave(loaded)
  }, []))

  const jumpClock = (ms: number) => {
    const base = gameNow()
    addGameOffset(ms)
    setSave((current) => {
      if (!current) {
        return current
      }
      let next = current
      let cursor = base
      for (const step of offsetSteps(ms, timeRules.maxOfflineMs)) {
        cursor += step
        next = applyWithVaultHistory(next, { type: 'catchUp', now: cursor })
      }
      return next
    })
  }

  const resetClock = () => {
    resetGameOffset()
    setSave((current) => (current ? applyWithVaultHistory(current, { type: 'catchUp', now: gameNow() }) : current))
  }

  const watchAd = (placement: AdPlacement, heroId?: string) => {
    if (adBusy) {
      return
    }
    setAdBusy(true)
    void rewardedAds.showRewarded(placement).then((result) => {
      setAdBusy(false)
      if (result === 'rewarded') {
        apply({ type: 'adReward', placement, now: gameNow(), ...(heroId ? { heroId } : {}) })
      } else {
        pushToast(t(result === 'skipped' ? 'result.adSkipped' : 'result.adUnavailable'))
      }
    })
  }

  // The confirm window re-sends the same preset if the player goes anyway.
  const depart = (presetId: string) => {
    pendingPreset.current = presetId
    apply({ type: 'depart', presetId, now: gameNow() })
  }

  const open = (next: Screen) => {
    setScreen(next)
    setDoneWork((current) => (current.some((id) => BUILDING_SCREEN[id] === next) ? current.filter((id) => BUILDING_SCREEN[id] !== next) : current))
    play('open')
    if (next === 'battle') {
      setReportUnseen(false)
    }
    if (next === 'legends') {
      setHallView('legends')
      setGraveId(null)
    }
  }
  // A retiree opened from the retreat goes back to their row there, not to the hero list (2026-12-27).
  const fromRetreat = useRef<string | null>(null)
  const selectHero = (id: string | null) => {
    const back = id == null && fromRetreat.current === selectedId ? fromRetreat.current : null
    if (id !== selectedId) fromRetreat.current = null
    setSelectedId(id)
    if (!back) return
    open('retreat')
    // After the screen has opened, or its own scroll reset wins.
    window.setTimeout(() => document.getElementById(`retiree-${back}`)?.scrollIntoView({ block: 'center' }), 150)
  }
  const openGraves = (id: string | null = null) => {
    open('legends')
    setHallView('graves')
    setGraveId(id)
  }
  // The smith and town send the player to the special dungeon that gives what is short (2026-12-08).
  const goSpecial: GoSpecial = (place) => {
    if (place === 'raid') setBattleView('raid')
    else { openSpecialOn(place); setBattleView('special') }
    open('battle')
  }
  // Where a suggestion or advice points (Docs/onboarding.md).
  const goTo: GoTo = (next, heroId) => {
    if (heroId && next === 'roster') setSelectedId(heroId)
    open(next)
  }

  // The placement screen (Docs/layout.md L3).
  const placing = usePlacement(save, apply, gameNow)
  // Opened from a "new" card, placing points at the hammer once it closes,
  // so players learn where to find it again (2026-12-10).
  const [placeTip, setPlaceTip] = useState<'opened' | 'show' | null>(null)
  useEffect(() => {
    if (placeTip === 'opened' && !placing.active) setPlaceTip('show')
  }, [placeTip, placing.active])

  if (!save) {
    return (
      <div className="loading">
        <TownLogo />
      </div>
    )
  }

  const districtView = {
    plots: districtOpen(save) && isOpen(save, 'houses') ? plotCount(save) : 0,
    estates: (save.houses ?? []).map((house) => ({ houseId: house.id, estate: house.estate, color: crestColor(house.crest), building: save.estateWork?.houseId === house.id })),
  }
  // Lots of buildings the chain has not opened carry no sign, except the next one (Docs/unlock.md).
  const comingBuilding = nextBuilding(save)
  const buildingLabels = Object.fromEntries(villageRules.buildings.map((building) => [building.id, buildingStepOpen(save, building.id as BuildingId) || comingBuilding === building.id ? t(`building.${building.id}`) : ''])) as Record<BuildingId, string>
  // The coming-of-age welcome waits until the absence report is closed.
  // A death is told first, whether it came while playing or away (2026-12-24).
  const grieving = save.absence == null && confirm == null && !save.firstHero && passingNews(save).length > 0
  const welcoming = !grieving && save.absence == null && confirm == null && (save.comingOfAge ?? []).length > 0
  const newStep = cardUnlock(save, unlockLater)
  const opening = !prologueDone && save.absence == null && prologueDue(save)
  const covered = opening || screen != null || save.absence != null || confirm != null || welcoming || grieving
  const away = new Set(save.expeditions.flatMap((expedition) => expedition.heroIds))
  if (save.scout) {
    away.add(save.scout.heroId)
  }
  // Heroes being treated at the temple stay inside (2026-12-11).
  for (const hero of save.roster) {
    if (hero.treatAt != null) away.add(hero.id)
  }
  const firstHouse = canFoundFirst(save, gameNow())
  const ready = achievements.filter((entry) => entry.ready)
  const readyAchievements = ready.length
  const firstReward = save.achievements.length === 0 && isOpen(save, 'achievements') && !firstAchievementLater ? ready[0] : undefined
  const told = ready.filter((entry) => achievementNews.fresh.includes(entry.id))
  // What the town badge counts, said in words (2026-11-30).
  const townBadgeLabel = [
    save.loot.length ? t('townBadge.loot', { count: save.loot.length }) : '',
    readyAchievements && isOpen(save, 'achievements') ? t('townBadge.achievements', { count: readyAchievements }) : '',
    save.incident ? t('townBadge.incident') : '',
    firstHouse ? t('townBadge.house') : '',
  ]
    .filter(Boolean)
    .join(' · ')
  // Numbers only for what waits to be taken; new gear and notable visitors
  // get a dot (2026-12-02: '37' on the town meant nothing to act on).
  const claimable = (isOpen(save, 'achievements') ? readyAchievements : 0) + Number(!!save.incident) + Number(firstHouse)
  // Special dungeons opened but never entered (2026-12-08: one opened unnoticed).
  const freshViews = ([['special', 'trials'], ['special', 'abyss'], ['raid', 'raid']] as const)
    .filter(([, step]) => isOpen(save, step) && !isTried(save, step)).map(([view]) => view as BattleView)
  const badges: Partial<Record<Screen, number | boolean>> = {
    town: claimable > 0 ? claimable : save.loot.length > 0,
    inn: save.visitors.some((hero) => hero.gift != null || hero.prospect || hero.story != null),
    roster: save.roster.some((hero) => needsWarning(hero) || (hero.skillPoints > 0 && !isChild(hero)) || (isOpen(save, 'morale') && !isChild(hero) && hero.condition !== 'dead' && lowMorale(hero))),
    battle: reportUnseen || save.expeditions.length > 0 || freshViews.length > 0,
  }

  // The building whose own screen is open; the town screen shows its keepers on the cards.
  const screenBuilding = screen === 'town' ? undefined : (Object.keys(BUILDING_SCREEN) as BuildingId[]).find((id) => BUILDING_SCREEN[id] === screen)

  // A farewell or a retirement waits until nothing covers the village (Docs/ceremony.md).
  // The mayor's report waits for the player to come back to the screen (Docs/mayor.md).
  const mayorNews = save.mayor?.report != null && save.absence == null && !grieving && !welcoming && !opening && confirm == null && !save.firstHero && !idle && !placing.active && promotion == null && screen == null
    && (save.casualties ?? []).length === 0 && !pendingReturn(save) && !loreDue(save) && !readingLore
  const villageClear = !mayorNews && screen == null && confirm == null && promotion == null && !placing.active && !idle && !readingLore && !welcoming && !grieving && !save.absence && !save.firstHero
    && !loreDue(save) && (save.casualties ?? []).length === 0 && !pendingReturn(save) && !(picking && (save.rewardChoices ?? []).length > 0)
  ceremonies.ready.current = villageClear

  const village = (
    <Suspense fallback={<div className="village-canvas" />}>
      <VillageView
        speak={chatterOn ? speak : undefined}
        roster={save.roster}
        awayIds={[...away]}
        drillIds={save.drills.map((drill) => drill.heroId)}
        bathIds={(save.baths ?? []).map((bath) => bath.heroId)}
        retirees={save.retirees.map((retiree) => retiree.hero)}
        staffId={staffMade(save) ? mayorOf(save)?.id : null}
        visitors={save.visitors}
        partyIds={(save.presets.find((preset) => preset.id === save.presetId)?.slots ?? []).map((slot) => slot.id)}
        selectedId={selectedId}
        onSelect={(id) => {
          setSelectedId(id)
          open('roster')
        }}
        onPickBuilding={(id) => {
          // From the small window, bring the game forward too.
          if (mini.win) window.focus()
          open(id === 'houses' ? 'houses' : BUILDING_SCREEN[id])
        }}
        villageLabel={t('label.village')}
        buildings={save.buildings}
        // A lodge going up has its own scaffolding (Docs/layout.md L3), not the house's.
        constructing={save.construction && !save.construction.lodge ? save.construction.id : null}
        buildingLabels={buildingLabels}
        marks={buildingMarks(save, gameNow(), doneWork)}
        layout={save.layout}
        placement={placing.view}
        onPlace={placing.onInput}
        expeditions={save.expeditions.length}
        graves={save.graveyard}
        district={districtView}
        wishes={fountainWishes(save, gameNow())}
        wishCap={fountainLevel(save.buildings.fountain).cap}
        wishAt={save.fountain.last?.at ?? null}
        wishJackpot={save.fountain.last?.jackpot ?? false}
        merchant={merchantHere(save) != null}
        tavernRound={save.tavern?.last ?? null}
        legends={[...hallOfFame(save), ...livingLegends(save)].map((entry) => ({ id: entry.id, name: entry.name, classId: entry.classId, gender: entry.gender, genes: 'genes' in entry ? entry.genes : undefined }))}
        shrine={(save.shrine?.gear ?? []).map((item) => ({ id: item.id, slot: item.slot, grade: item.grade }))}
        townLevel={townLevelOf(save).level}
        monuments={save.monuments}
        prosperity={save.prosperity}
        guildRank={guildRank(save.guild?.record ?? 0)}
        invasion={save.invasion ? { warned: warned(save, gameNow()), at: save.invasion.nextAt, last: save.invasion.last ? { at: save.invasion.last.at, won: save.invasion.last.won } : null } : null}
        festival={save.festival && save.festival.season === `${save.calendar.year}-${save.calendar.season}` ? save.festival.kind : null}
        onWish={() => apply({ type: 'wish', now: gameNow() })}
        active
        leaving={ceremonies.leaving}
        ceremony={ceremonies.showing}
        onCeremonyEnd={ceremonies.end}
      />
    </Suspense>
  )

  return (
    <div className={placing.active ? 'game placing' : ceremonies.showing && villageClear ? 'game in-ceremony' : 'game'}>
      {mini.win ? (
        <div className="village-canvas mini-away">
          <p>{t('mini.away')}</p>
          <button type="button" className="btn" onClick={mini.close}>
            {t('mini.back')}
          </button>
        </div>
      ) : (
        village
      )}
      {mini.win ? createPortal(<MiniStrip save={save} village={village} onBack={mini.close} />, mini.win.document.body) : null}

      <Hud
        save={save}
        onOpen={open}
        onIdle={idleOn && !idle ? startIdle : undefined}
        onMini={miniSupported() && isTried(save, 'chapter') && !mini.win ? () => void mini.open() : undefined}
        // Until the "arrange" step joins the content order (Docs/layout.md L7), it opens with the market.
        onPlace={isOpen(save, 'arrange') && !placing.active && !mini.win ? () => { play('open'); setScreen(null); placing.open() } : undefined}
        placeTip={placeTip === 'show'}
        onPlaceTip={() => setPlaceTip(null)}
      />
      {placing.active ? <PlacementPanel save={save} placing={placing} /> : null}
      {idle ? (
        <button type="button" className="idle-banner" onClick={() => { lastInput.current = Date.now(); idleRef.current = false; setIdle(false) }}>
          <strong>{t('idle.on')}</strong>
          <span>{t('idle.hint')}</span>
        </button>
      ) : null}
      <div className="corner-cards">
        {/* One card on the left at a time: a newly opened step, else the guide (Docs/unlock.md). */}
        {firstReward ? (
          <FirstAchievementCard entry={firstReward} onGo={() => open('achievements')} onLater={() => setFirstAchievementLater(true)} />
        ) : newStep ? (
          <UnlockCard save={save} step={newStep} onGo={(target) => { if (target === 'place') { setScreen(null); placing.open(); setPlaceTip('opened') } else if (target) open(target as Screen) }} onLater={() => setUnlockLater((ids) => [...ids, newStep.id])} />
        ) : (
          <GuideCard save={save} onOpen={open} onClaim={() => apply({ type: 'claimGuide' })} />
        )}
        {isTried(save, 'chapter') ? <SuggestionCard save={save} now={gameNow()} count={newStep || firstReward ? 2 : 3} onGo={goTo} /> : null}
      </div>
      {/* What to do on the left, news and quick actions on the right (2026-12-02). */}
      <div className="corner-cards right">
        {/* First, so a phone that shows one card here shows this one (2026-12-18). */}
        {save.absence == null ? <InvasionNews save={save} onAction={apply} onOpen={() => open('town')} /> : null}
        {isOpen(save, 'chapter') ? <ChapterCard save={save} onPick={(choice) => { play('open'); apply({ type: 'closeChapter', choice, now: gameNow() }) }} /> : null}
        {save.buildings.guild > 0 ? <ContractsCard save={save} onOpen={() => open('guild')} /> : null}
        {isOpen(save, 'festival') ? <FestivalCard save={save} onOpen={() => open('festival')} /> : null}
        {save.buildings.guild > 0 ? <QuickDepartCard save={save} onGo={(presetId, dungeonId) => { apply({ type: 'dungeon', id: dungeonId }); depart(presetId) }} /> : null}
        {news.filter((item) => item.kind !== 'skill' || item.ultimate || skillNewsShown(save, item.heroId)).map((item) => (
          <aside key={item.key} className="guide news-card">
            <button type="button" className="guide-body" onClick={() => {
              setNews((list) => list.filter((entry) => entry.key !== item.key))
              if (item.kind === 'skill') { setSelectedId(item.heroId); open('roster') } else { open('town') }
            }}>
              <span className="guide-tag">{t(item.kind === 'town' ? 'news.townTag' : 'news.skillTag')}</span>
              <strong>
                {item.kind === 'town'
                  ? t('news.town', { level: item.level })
                  : t(item.ultimate ? 'ultimate.unlocked' : 'news.skill', { name: save.roster.find((hero) => hero.id === item.heroId)?.name ?? '' })}
              </strong>
              {item.kind === 'town' && item.unlocks.length ? (
                <span className="muted">{t('news.unlocks', { names: item.unlocks.map((id) => t(`building.${id}`)).join(', ') })}</span>
              ) : null}
              {item.kind === 'town' && item.maxLevel ? <span className="muted">{t('news.maxLevel', { level: item.maxLevel })}</span> : null}
              {item.kind === 'town' && smithStepAt(item.level) ? <span className="muted">{t('news.smithStep', { level: smithStepAt(item.level)!.level, grade: t(`grade.${smithStepAt(item.level)!.grade}`) })}</span> : null}
              {item.kind === 'skill' && !item.ultimate ? <span className="muted">{t('news.skillHint')}</span> : null}
            </button>
            <button type="button" className="btn tiny" aria-label={t('action.close')} onClick={() => setNews((list) => list.filter((entry) => entry.key !== item.key))}>×</button>
          </aside>
        ))}
        <ProposalCards
          save={save}
          later={proposalLater}
          onLater={(key) => setProposalLater((keys) => (keys.includes(key) ? keys : [...keys, key]))}
          onAction={apply}
        />
        <BirthCard save={save} onAction={apply} />
        <ExpectingCards save={save} onAction={apply} />
      </div>

      {save.expeditions.length > 0 ? (
        <Suspense fallback={null}>
          <ExpeditionPanel save={save} onTrail={(tripId, option) => apply({ type: 'trailChoice', tripId, option, now: gameNow() })} />
        </Suspense>
      ) : null}

      {isOpen(save, 'wish') ? <WishButton save={save} coins={coins} onWish={() => apply({ type: 'wish', now: gameNow() })} /> : null}

      {(save.rewardChoices ?? []).length > 0 && !covered ? (
        <button type="button" className={save.incident ? 'btn gold reward-badge stacked' : 'btn gold reward-badge'} onClick={() => { play('open'); setPicking(true) }}>
          {t('reward.badge', { count: (save.rewardChoices ?? []).length, cap: rewardRules.maxPending })}
        </button>
      ) : null}
      {save.incident && !covered ? (
        <button type="button" className="btn incident-badge" onClick={() => open('incident')}>
          <MessageCircle size={19} aria-hidden="true" /> {t('incidents.badge')}
        </button>
      ) : null}

      <nav className="dock" aria-label={t('label.village')}>
        {/* Expeditions and the smith join the dock as their steps open (Docs/unlock.md). */}
        {DOCK.filter((item) => (item.screen !== 'battle' || isOpen(save, 'expedition') || save.expeditions.length > 0) && (item.screen !== 'smith' || isOpen(save, 'smith') || save.buildings.smith > 0)).map((item) => {
          const badge = badges[item.screen]
          return (
          <button key={item.screen} type="button" aria-pressed={screen === item.screen || (screen === 'festival' && item.screen === 'town')} onClick={() => { play('tap'); open(item.screen) }}>
              {item.icon}
              <span>{t(`screen.${item.screen}`)}</span>
              {typeof badge === 'number' && badge > 0 ? (
                <span className="badge" title={item.screen === 'town' ? townBadgeLabel : undefined} aria-label={item.screen === 'town' ? townBadgeLabel : undefined}>
                  {badge}
                </span>
              ) : badge === true ? <span className="badge dot" /> : null}
            </button>
          )
        })}
      </nav>

      {screen === 'festival' ? (
        <Festival save={save} onAction={apply} onClose={() => { play('close'); setScreen('town') }} />
      ) : screen === 'incident' ? (
        <IncidentScreen save={save} onClose={() => { play('close'); setScreen(null) }} onResolve={(choice) => {
          const next = apply({ type: 'resolveIncident', choice })
          return next && !next.incident ? localNames(next.incidentLog.at(-1)) : undefined
        }} />
      ) : screen ? (
        <Window
          title={t(`screen.${screen}`)}
          icon={
            screen === 'alchemy' ? <UiIcon name="alchemy" size={24} /> : screen === 'magic' ? <UiIcon name="magic" size={24} /> : screen === 'training' || screen === 'school' || screen === 'temple' ? <UiIcon name="roster" size={24} /> : screen === 'guild' ? <UiIcon name="party" size={24} /> : screen === 'house' ? <UiIcon name="town" size={24} /> : DOCK.find((item) => item.screen === screen)?.icon ?? <UiIcon name="settings" size={24} />
          }
          onClose={() => { play('close'); setScreen(null) }}
          footer={screen === 'battle' && (isOpen(save, 'trials') || isOpen(save, 'raid')) ? <BattleViewTabs view={battleView} onView={setBattleView} views={(['dungeons', 'special', 'raid'] as const).filter((view) => view === 'dungeons' || isOpen(save, view === 'special' ? 'trials' : 'raid'))} fresh={freshViews} /> : undefined}
        >
          {screenBuilding ? <KeeperBar key={screenBuilding} save={save} building={screenBuilding} onAction={apply} /> : null}
          {screen === 'town' ? (
            <>{townBadgeLabel ? <p className="banner town-alerts">{t('townBadge.heading', { items: townBadgeLabel })}</p> : null}<div className="chips">
              {save.incident ? <button type="button" className="btn" onClick={() => open('incident')}><MessageCircle size={19} aria-hidden="true" /> {t('incidents.badge')}</button> : null}
              {districtOpen(save) && isOpen(save, 'houses') ? <button type="button" className={firstHouse ? 'btn gold' : 'btn'} onClick={() => open('houses')}>{t('screen.houses')}{firstHouse ? ` · ${t('houses.ready')}` : ''}</button> : null}
              {isOpen(save, 'achievements') ? <button type="button" className="btn" onClick={() => open('codex')}>{t('screen.codex')}</button> : null}
              {isOpen(save, 'achievements') ? <button type="button" className={readyAchievements ? 'btn gold' : 'btn'} onClick={() => open('achievements')}>{t('screen.achievements')}{readyAchievements ? ` · ${readyAchievements}` : ''}</button> : null}
              {isOpen(save, 'chapter') ? <button type="button" className="btn" onClick={() => setReadingLore(true)}>{t('lore.archive')}</button> : null}
            </div>
            <Town save={save} onAction={apply} busy={adBusy} onWatch={() => watchAd('construction')} onAlchemy={() => open('alchemy')} onMagic={() => open('magic')} onTraining={() => open('training')} onSchool={() => open('school')} onGuild={() => open('guild')} onMarket={() => open('market')} onTavern={() => open('tavern')} onLegends={() => open('legends')} onSpring={() => open('spring')} onRetreat={() => open('retreat')} onFestival={() => open('festival')} onSelectHero={(id) => { setSelectedId(id); open('roster') }} onSpecial={goSpecial} />
            </>
          ) : null}
          {screen === 'codex' ? <CodexScreen save={save} /> : null}
          {screen === 'achievements' ? <AchievementsScreen save={save} onAction={apply} /> : null}
          {screen === 'inn' ? <Inn save={save} onAction={apply} busy={adBusy} onWatch={() => watchAd('inn')} /> : null}
          {screen === 'house' ? <House save={save} onSelectHero={(id) => { setSelectedId(id); open('roster') }} /> : null}
          {screen === 'temple' ? <Temple save={save} onAction={apply} busy={adBusy} onWatch={() => watchAd('temple')} onSelectHero={(id) => { setSelectedId(id); open('roster') }} /> : null}
          {screen === 'roster' ? (
            <Roster save={save} selectedId={selectedId} onSelect={selectHero} onAction={apply} busy={adBusy} onWatch={() => watchAd('temple')} onGraves={() => openGraves()}
              onParty={(presetId) => { apply({ type: 'preset', id: presetId }); setBattleView('dungeons'); openBattleTab('prep'); open('battle') }} />
          ) : null}
          {screen === 'battle' ? <BattleHub save={save} view={battleView} onAction={apply} onDepart={depart} onOpen={open} /> : null}
          {screen === 'smith' ? <Smith save={save} onAction={apply} onSpecial={goSpecial} /> : null}
          {screen === 'alchemy' ? <Alchemy save={save} onAction={apply} /> : null}
          {screen === 'magic' ? <Magic save={save} onAction={apply} /> : null}
          {screen === 'training' ? <Training save={save} onAction={apply} busy={adBusy} onWatch={(heroId) => watchAd('training', heroId)} /> : null}
          {screen === 'school' ? <School save={save} onAction={apply} /> : null}
          {screen === 'guild' ? <Guild save={save} onAction={apply} /> : null}
          {screen === 'market' ? <Market save={save} onAction={apply} /> : null}
          {screen === 'tavern' ? <Tavern save={save} onAction={apply} busy={adBusy} onWatch={() => watchAd('tavern')} /> : null}
          {screen === 'retreat' ? <Retreat save={save} onAction={apply} onSelect={(id) => { fromRetreat.current = id; setSelectedId(id); open('roster') }} /> : null}
          {screen === 'spring' ? <Spring save={save} onAction={apply} busy={adBusy} onWatch={() => watchAd('spring')} /> : null}
          {screen === 'legends' ? <HallScreen save={save} view={hallView} onView={(view) => { setHallView(view); setGraveId(null) }} graveId={graveId} onGrave={setGraveId} onHero={(id) => { setSelectedId(id); open('roster') }} onAction={apply} /> : null}
          {screen === 'houses' ? <Houses save={save} onAction={apply} onSelectHero={(id) => { setSelectedId(id); open('roster') }} /> : null}
          {screen === 'settings' ? (
            <Settings
              save={save}
              notifications={notifications}
              notice={fileNotice}
              cloud={cloud}
              chatter={chatterOn}
              idle={idleOn}
              onIdle={(on) => {
                setIdleOn(on)
                try {
                  localStorage.setItem('herotown.idle', on ? 'on' : 'off')
                } catch {
                  // Storage may be blocked; the choice lasts this visit.
                }
              }}
              onChatter={(on) => {
                setChatterOn(on)
                try {
                  localStorage.setItem('herotown.chatter', on ? 'on' : 'off')
                } catch {
                  // Storage may be blocked; the choice lasts this visit.
                }
              }}
              onLanguage={(lng) => {
                void setLanguage(lng).then(() => localStorage.setItem('locale', lng)).catch(() => {})
              }}
              onExport={() => downloadSave(exportSave(game ?? save))}
              onImport={(text) => {
                try {
                  const imported = importSave(text, gameNow())
                  setSave(imported)
                  setFileNotice(null)
                } catch (error) {
                  setFileNotice(t(`result.${error instanceof Error ? error.message : 'checksum'}`))
                }
              }}
              onAction={apply}
              onJump={jumpClock}
              onResetClock={resetClock}
            />
          ) : null}
        </Window>
      ) : null}

      {/* After the screens, so a reward opened from a return report is not hidden behind the open window (2026-12-08). */}
      {picking && (save.rewardChoices ?? []).length > 0 ? (
        <RewardPicker
          save={save}
          onPick={(id, index) => { play('coin'); apply({ type: 'claimReward', id, index }) }}
          onClose={() => { play('close'); setPicking(false) }}
        />
      ) : null}
      {promotion ? <PromotionWindow news={promotion} onClose={() => { play('close'); setPromotion(null) }} /> : null}
      <CloudConflictWindow cloud={cloud} />
      {save.absence ? <Absence save={save} busy={adBusy} onWatch={() => watchAd('absence')} onClose={() => { play('close'); apply({ type: 'dismissAbsence' }) }} onGo={(next, heroId) => { apply({ type: 'dismissAbsence' }); goTo(next, heroId) }} /> : null}
      {grieving && !placing.active && promotion == null ? (
        <PassingWindow
          save={save}
          onGraves={(id) => { apply({ type: 'dismissPassings' }); openGraves(id) }}
          onRetreat={() => { apply({ type: 'dismissPassings' }); open('retreat') }}
          onClose={() => { play('close'); apply({ type: 'dismissPassings' }) }}
        />
      ) : null}
      {mayorNews ? (
        <MayorWindow
          save={save}
          onSeat={() => { apply({ type: 'heardMayor' }); open('retreat') }}
          onClose={() => { play('close'); apply({ type: 'heardMayor' }) }}
        />
      ) : null}
      {(save.casualties ?? []).length > 0 && !grieving && save.absence == null && confirm == null && !save.firstHero ? (
        <CasualtyAlert
          save={save}
          onTemple={() => { apply({ type: 'dismissCasualties' }); open('temple') }}
          onHero={(id) => { apply({ type: 'dismissCasualties' }); setSelectedId(id); open('roster') }}
          onGo={(next, heroId) => { apply({ type: 'dismissCasualties' }); goTo(next, heroId) }}
          onClose={() => { play('close'); apply({ type: 'dismissCasualties' }) }}
        />
      ) : null}
      {(() => {
        // A hand-sent party's return report, once nothing more urgent is up (2026-12-01).
        const record = pendingReturn(save)
        // Only while the picker is really open: taking the last reward closes it
        // without resetting the flag, which hid every later report (2026-12-01).
        const pickerOpen = picking && (save.rewardChoices ?? []).length > 0
        if (!record || grieving || save.absence != null || confirm != null || save.firstHero || (save.casualties ?? []).length > 0 || pickerOpen) return null
        const choice = (save.rewardChoices ?? []).find((entry) => entry.at === record.finishedAt && entry.dungeonId === record.dungeonId)
        const close = () => { play('close'); apply({ type: 'dismissReturn', tripId: record.tripId }) }
        return (
          <ReturnReport
            save={save}
            record={record}
            left={(save.returns ?? []).length - 1}
            onRewards={choice ? () => { apply({ type: 'dismissReturn', tripId: record.tripId }); play('open'); setPicking(true) } : null}
            onClose={close}
            onGo={(next, heroId) => { apply({ type: 'dismissReturn', tripId: record.tripId }); goTo(next, heroId) }}
          />
        )
      })()}
      {save.firstHero && save.absence == null && confirm == null ? (
        <FirstHero
          save={save}
          onView={(id) => { apply({ type: 'seenFirstHero' }); setSelectedId(id); open('roster') }}
          onClose={() => { play('close'); apply({ type: 'seenFirstHero' }) }}
        />
      ) : null}
      {opening ? <Prologue save={save} onDone={(meet) => { setPrologueDone(true); if (meet) open('inn') }} /> : null}
      {readingLore ? <LoreArchive save={save} onClose={() => { play('close'); setReadingLore(false) }} /> : null}
      {(() => {
        // The village's story (Docs/lore.md), one beat at a time, once nothing else is open.
        const beat = loreDue(save)
        return beat && !grieving && !save.firstHero && save.absence == null && confirm == null && screen == null ? (
          <StoryWindow
            save={save}
            beat={beat}
            onGo={() => {
              apply({ type: 'lore', id: beat })
              apply({ type: 'dungeon', id: FIRST_BOSS_DUNGEON })
              // An empty party fills itself so the cave is one tap away.
              const preset = save.presets.find((entry) => entry.id === save.presetId)
              if (preset && preset.slots.length === 0) apply({ type: 'autoFill', presetId: preset.id })
              setBattleView('dungeons')
              open('battle')
            }}
            onClose={() => { play('close'); apply({ type: 'lore', id: beat }) }}
          />
        ) : null
      })()}
      {welcoming ? (
        <ComingOfAge
          save={save}
          onView={(id) => { apply({ type: 'seenAdults' }); setSelectedId(id); open('roster') }}
          onClose={() => { play('close'); apply({ type: 'seenAdults' }) }}
        />
      ) : null}
      {confirm ? <ConfirmDepart notice={confirm} onCancel={() => { play('close'); setConfirm(null) }} onConfirm={() => apply({ type: 'depart', presetId: pendingPreset.current, confirm: true, now: gameNow() })} /> : null}

      {ceremonies.showing && villageClear ? <CeremonyCaption view={ceremonies.showing} /> : null}
      <div className="toasts" aria-live="polite">
        {updateReady ? (
          <div className="toast update">
            <span>{t('app.update')}</span>
            <button type="button" className="btn tiny" onClick={() => void updateSw.current?.(true)}>
              {t('app.reload')}
            </button>
          </div>
        ) : null}
        {/* Waits for the return report and other questions to be read first. */}
        {save.absence == null && !grieving && confirm == null && promotion == null && !ceremonies.showing && screen !== 'achievements' ? (
          <AchievementPop entries={told} onClose={achievementNews.clear}
            onOpen={() => { achievementNews.clear(); open('achievements') }}
            onClaim={() => { achievementNews.clear(); told.forEach((entry) => apply({ type: 'claimAchievement', id: entry.id })) }} />
        ) : null}
        {ceremonies.fresh && screen != null ? <PartingToast partings={ceremonies.waiting} onGo={() => { play('close'); setScreen(null) }} /> : null}
        {toasts.map((toast) => (
          <div key={toast.id} className="toast">
            {toast.text}
          </div>
        ))}
      </div>
    </div>
  )
}

function Hud({ save, onOpen, onIdle, onMini, onPlace, placeTip, onPlaceTip }: { save: GameState; onOpen: (screen: Screen) => void; onIdle?: () => void; onMini?: () => void; onPlace?: () => void; placeTip?: boolean; onPlaceTip?: () => void }) {
  const { t } = useTranslation()
  const level = townLevelOf(save)
  const next = villageRules.levels.find((entry) => entry.level === level.level + 1)
  const now = useNow(save.construction != null)
  // The folded tool buttons: open on a tap, and while the placing tip points at the hammer.
  const [tools, setTools] = useState(false)
  const toolsOpen = tools || placeTip === true
  const toolsBox = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!tools) return
    const close = (event: PointerEvent) => {
      if (toolsBox.current && !toolsBox.current.contains(event.target as Node)) setTools(false)
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [tools])
  // Where the top bar ends, so the cards under it on a phone never cover it (2026-12-10).
  const bar = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const element = bar.current
    if (!element) return
    const mark = () => document.documentElement.style.setProperty('--hud-bottom', `${Math.round(element.getBoundingClientRect().bottom)}px`)
    mark()
    const observer = new ResizeObserver(mark)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return (
    <header className="hud" ref={bar}>
      <button type="button" className="town-badge" onClick={() => onOpen('town')}>
        <span className="town-level">{level.level}</span>
        <span className="town-info">
          <strong>{t('app.title')}</strong>
          <span className="muted">{t('app.calendar', { year: save.calendar.year, season: t(`season.${save.calendar.season}`) })}</span>
          <span className="fame">
            <Bar value={save.fame} max={next?.fame ?? save.fame} tone="warn" />
            <Res kind="fame" amount={next ? `${save.fame}/${next.fame}` : save.fame} light />
          </span>
        </span>
      </button>
      <HudResources save={save} extra={<>
        {save.warning ? <span className="res alert">{t('ui.wagesShort')}</span> : null}
        {save.construction ? (
          <button type="button" className="res timer" onClick={() => onOpen('town')}>
            <Clock size={18} />
            {constructionName(save, t)} {waitLabel(save.construction.finishAt - now)}
          </button>
        ) : null}
      </>} />
      {/* On a narrow screen the buttons fold behind one menu button (2026-12-10). */}
      <div className="hud-tools" ref={toolsBox}>
        <button type="button" className={placeTip ? 'icon-btn hud-tools-toggle tip-target' : 'icon-btn hud-tools-toggle'} aria-expanded={toolsOpen} aria-label={t('hud.tools')} onClick={() => setTools(!tools)}>
          {toolsOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
        </button>
        <div className={toolsOpen ? 'hud-tool-list open' : 'hud-tool-list'}>
        {onPlace ? (
          <span className="place-btn-wrap">
            <button type="button" className={placeTip ? 'icon-btn tip-target' : 'icon-btn'} aria-label={t('place.open')} title={t('place.open')} onClick={() => { setTools(false); onPlaceTip?.(); onPlace() }}>
              <Hammer size={22} aria-hidden="true" />
            </button>
            {/* After a "new" card opened placing, where to find it again (2026-12-10). */}
            {placeTip ? (
              <span className="place-tip" role="status">
                <span>{t('place.tip')}</span>
                <button type="button" className="btn tiny" onClick={onPlaceTip}>{t('place.tipOk')}</button>
              </span>
            ) : null}
          </span>
        ) : null}
        {onMini ? (
          <button type="button" className="icon-btn" aria-label={t('mini.open')} title={t('mini.open')} onClick={() => { setTools(false); onMini() }}>
            <PictureInPicture2 size={22} aria-hidden="true" />
          </button>
        ) : null}
        {onIdle ? (
          <button type="button" className="icon-btn idle-now" aria-label={t('idle.start')} title={t('idle.start')} onClick={() => { setTools(false); onIdle() }}>
            <Moon size={22} aria-hidden="true" />
          </button>
        ) : null}
        <button type="button" className="icon-btn" aria-label={t('screen.settings')} onClick={() => { setTools(false); onOpen('settings') }}>
          <UiIcon name="settings" size={24} />
        </button>
        </div>
      </div>
    </header>
  )
}

function downloadSave(contents: string) {
  if (inApp) {
    shareSave(contents)
    return
  }
  const url = URL.createObjectURL(new Blob([contents], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'herotown-save.json'
  link.click()
  URL.revokeObjectURL(url)
}

// The first-play guide: current goal, progress and reward under the HUD.
// Tapping it opens the screen where the goal is done.
// Guild contracts at a glance on the village screen (2026-11-30).
function ContractsCard({ save, onOpen }: { save: GameState; onOpen: () => void }) {
  const { t } = useTranslation()
  const board = save.guild
  if (!board || save.buildings.guild < 1) {
    return null
  }
  const open = [...board.seasonal, ...(board.repeat ? [board.repeat] : [])].filter((contract) => !contract.done).slice(0, 3)
  if (open.length === 0) {
    return null
  }
  return (
    <aside className="guide contracts-card">
      <button type="button" className="guide-body" onClick={onOpen}>
        <span className="guide-tag">{t('guild.boardTitle')}</span>
        {open.map((contract) => (
          <span key={contract.id} className="contract-line">
            <span>
              {contract.kind === 'clear'
                ? t('guild.clear', { dungeon: t(`dungeon.${contract.dungeonId}.name`), need: contract.need })
                : t('guild.deliver', { material: t(`material.${contract.material}`), need: contract.need })}
              {contract === board.repeat ? ` · ${t('guild.repeat')}` : ''}
            </span>
            <span className="guide-progress">
              <Bar value={contract.progress} max={contract.need} tone={contract.progress >= contract.need ? 'good' : 'info'} />
              <span>
                {Math.min(contract.progress, contract.need)}/{contract.need}
              </span>
            </span>
          </span>
        ))}
      </button>
    </aside>
  )
}

function GuideCard({ save, onOpen, onClaim }: { save: GameState; onOpen: (screen: Screen) => void; onClaim: () => void }) {
  const { t } = useTranslation()
  const status = guideStatus(save)
  const step = status.step
  if (!step) {
    return null
  }
  const rewards = Object.entries(step.reward) as [ResourceKind, number][]
  return (
    <aside className={status.done ? 'guide done' : 'guide'} aria-live="polite">
      <button type="button" className="guide-body" onClick={() => onOpen(step.screen)}>
        <span className="guide-tag">{t('guide.title', { index: status.index + 1, total: status.total })}</span>
        <strong>{t(`guide.step.${step.id}`)}</strong>
        <span className="guide-progress">
          <Bar value={status.current} max={status.target} tone={status.done ? 'good' : 'info'} />
          <span>
            {status.current}/{status.target}
          </span>
        </span>
      </button>
      <span className="guide-reward">
        {rewards.map(([kind, amount]) => (
          <Res key={kind} kind={kind} amount={`+${amount}`} light />
        ))}
        {status.done ? (
          <button type="button" className="btn gold small" onClick={onClaim}>
            {t('guide.claim')}
          </button>
        ) : null}
      </span>
    </aside>
  )
}

// Babies born since the player last looked, all on one card, up until read
// (Docs/generations.md, 2026-12-12).
function BirthCard({ save, onAction }: { save: GameState; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const babies = save.roster.filter((hero) => hero.bornNews)
  if (babies.length === 0) return null
  const people = residents(save)
  return (
    <aside className="proposal">
      <strong>{t('family.birthTitle')}</strong>
      <div className="birth-list">{babies.map((baby) => {
        const [mother, father] = (baby.parents ?? []).map((id) => people.find((hero) => hero.id === id))
        return (
          <div key={baby.id}>
            <div className="proposal-people"><span><Portrait hero={baby} />{baby.name}</span></div>
            <p>{mother && father ? t('family.birthText', { a: mother.name, b: father.name, name: baby.name }) : t('family.birthAlone', { name: baby.name })}</p>
            {firstborn(save)?.id === baby.id ? <p className="birth-first">{t('family.birthFirst', { hours: Math.ceil(playLeftToGrow(save, baby) / 3_600_000) })}</p> : null}
            {father?.nursing ? <p className="muted">{t('family.birthNursing', { name: father.name })} {t('family.nursingLeft', { time: waitLabel(Math.max(0, father.nursing.untilAt - gameNow())) })}</p> : null}
          </div>
        )
      })}</div>
      <div className="actions">
        <button type="button" className="btn primary small" onClick={() => onAction({ type: 'heardBirths' })}>{t('family.birthOk')}</button>
      </div>
    </aside>
  )
}

// A couple who learned a baby is on the way: stays up until read, also after
// coming back to the game (Docs/generations.md, 2026-12-12).
function ExpectingCards({ save, onAction }: { save: GameState; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const people = residents(save)
  return (
    <>
      {save.roster.filter((hero) => hero.expecting?.news && hero.condition !== 'dead').map((mother) => {
        const father = people.find((hero) => hero.id === mother.spouseId)
        return (
          <aside key={mother.id} className="proposal">
            <strong>{t('family.expecting')}</strong>
            <div className="proposal-people">
              {[mother, father].map((hero) => (hero ? <span key={hero.id}><Portrait hero={hero} />{hero.name}</span> : null))}
            </div>
            <p>{father ? t('family.expectingText', { a: mother.name, b: father.name }) : t('family.expectingAlone', { a: mother.name })}</p>
            <p className="muted">{t('family.dueIn', { time: waitLabel(Math.max(0, mother.expecting!.dueAt - gameNow())) })} · {t('family.expectingStays', { name: mother.name })}</p>
            <div className="actions">
              <button type="button" className="btn primary small" onClick={() => onAction({ type: 'heardExpecting', heroId: mother.id })}>{t('family.expectingOk')}</button>
            </div>
          </aside>
        )
      })}
    </>
  )
}

function ProposalCards({
  save,
  later,
  onLater,
  onAction,
}: {
  save: GameState
  later: string[]
  onLater: (key: string) => void
  onAction: (action: GameAction) => void
}) {
  const { t } = useTranslation()
  const people = residents(save)
  const free = housingFree(save)
  // Proposals whose groom is to join the bride's house (Docs/bloodline.md, 2026-12-25).
  const [joining, setJoining] = useState<string[]>([])
  const open = (save.proposals ?? []).filter((proposal) => !later.includes(`${proposal.a}|${proposal.b}`))
  if (open.length === 0) {
    return null
  }
  return (
    <>
      {open.map((proposal) => {
        const first = people.find((hero) => hero.id === proposal.a)
        const second = people.find((hero) => hero.id === proposal.b)
        if (!first || !second) {
          return null
        }
        const key = `${proposal.a}|${proposal.b}`
        const [bride, groom] = first.gender === 'female' ? [first, second] : [second, first]
        const join = joining.includes(key) && joinableHouse(save, groom, bride) != null
        return (
          <aside key={key} className="proposal">
            <strong>{t('family.propose')}</strong>
            <div className="proposal-people">
              <span>
                <Portrait hero={first} />
                {first.name}
              </span>
              <span>
                <Portrait hero={second} />
                {second.name}
              </span>
            </div>
            <p>{t('family.proposeText', { a: first.name, b: second.name })}</p>
            {free === 0 ? <p className="muted">{t('family.needHouse')}</p> : null}
            <JoinCompare save={save} man={groom} woman={bride} join={join} onPick={(on) => setJoining((list) => (on ? [...list, key] : list.filter((entry) => entry !== key)))} />
            <div className="actions">
              <button type="button" className="btn primary small" disabled={free === 0} onClick={() => onAction({ type: 'acceptProposal', a: proposal.a, b: proposal.b, now: gameNow(), ...(join ? { join } : {}) })}>
                {t('family.accept')}
              </button>
              <button type="button" className="btn small" onClick={() => onLater(key)}>
                {t('family.later')}
              </button>
              <button type="button" className="btn small danger" onClick={() => onAction({ type: 'declineProposal', a: proposal.a, b: proposal.b, now: gameNow() })}>
                {t('family.decline')}
              </button>
            </div>
          </aside>
        )
      })}
    </>
  )
}
