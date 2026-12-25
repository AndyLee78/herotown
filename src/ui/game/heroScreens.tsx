import { seasonedOf, TEST_IDS, veteranCap } from '../../core/veteran'
import { BloodChips, HeroHousePerks } from './houseScreens'
import { aptitudeOf, keyStats, xpToNext } from '../../core/hero'
import { reviveCost } from '../../core/game'
import { atLevelCap } from '../../core/growth'
import { PostPicker } from './posts'
import { VaultSources } from './vaultSource'
import { gainXp } from '../../core/dungeon'
import { passOnXp } from '../../core/mentor'
import { TitleBadges, DeedProgress } from './titleBadges'
import { QuestPanel } from './questPanel'
import { GradeBadge, KeyStats } from './aptitude'
import { clearHeroTab, wantedHeroPart, wantedHeroTab, type HeroTab } from './heroTab'
import { PartyChips, PartyMark } from './heroParty'
import { ChevronLeft, Clock, Sparkles } from 'lucide-react'
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react'
import { isOpen, isTried } from '../../core/unlocks'
import { useTranslation } from 'react-i18next'
import { housing,
  STAT_KEYS,
  adRules,
  affinityScale,
  busyHeroIds,
  blessing,
  adsRemaining,
  ancestorsOf,
  canDeploy,
  deployAge,
  familyRules,
  isChild,
  familyLegends,
  familyOf,
  emotionScale,
  freeInterviews,
  guildLevel,
  heirloomBonus,
  isHeir,
  interviewsLeft,
  knowledge,
  legendBonus,
  lifeRules,
  moraleRules,
  potentialBand,
  personalityOf,
  peakStats,
  residents,
  statRange,
  scoutingRules,
  topBonds,
  type GameAction,
  type GameState,
  type Gear,
  type Grave,
  type Hero,
  magicRules,
  retirementAdvised,
  retreatRoom,
  retirementRules,
  trinketOf,
  type BuildingId,
} from '../../core'
import { GiftBadge, SkillTree } from './identity'
import { interviewCost } from '../../core/scouting'
import { AgeChip, LifeStageCard } from './lifeStage'
import { GearOptions, GearSummary, SetProgress, Wielders } from './gearDetails'
import { canWield } from '../../core/gear'
import { classById, progression } from '../../core/data'
import { heroPower } from '../../core/dungeon'
import { lowMorale, moraleOf } from '../../core/morale'
import { enhanceLimit, innRefreshInfo } from '../../core/game'
import { bestPost, postAbility, postScale, postStats, shownBonus } from '../../core/retiree'
import { PostBoard, PostChoice } from './postCompare'
import { promotionAdvised } from '../../core/advice'
import { canPromote, growthRules, hireCost } from '../../core/growth'
import { absentKin, type AbsentKin, type Departed } from '../../core/departed'
import { sendOffNotes } from '../../core/sendOff'
import { NICKNAME_MAX, type ChronicleEntry } from '../../core/chronicle'
import { gameNow } from '../clock'
import { josa } from '../josa'
import { portraitUrl } from '../voxel/portrait'
import { GearWait,
  Bar,
  Chip,
  HeroXp,
  MoraleBar,
  SchoolInfo,
  Portrait,
  Res,
  Window,
  conditionTone,
  fatigueText,
  fatigueTone,
  gearNameClass,
  itemLabel,
  needsWarning,
  recoveryText,
  useNow,
  waitLabel,
  VaultAmount,
} from './kit'

type Act = (action: GameAction) => void

// Stats stop at progression.statCap (the excess goes to the other stats), so
// the bars are drawn against it. Was 30, from stage 1, which left every late
// hero's bars full (2026-12-01). The cap went 100 → 140 for tiers 15–20
// (Docs/tiers-20.md).
const STAT_SCALE = progression.statCap

// The level, marked once it reaches how far the hero's potential goes. The
// limit itself stays hidden until then (2026-12-01).
function LevelChip({ hero }: { hero: Hero }) {
  const { t } = useTranslation()
  return atLevelCap(hero)
    ? <Chip tone="good">{t('hero.levelMax', { level: hero.level })}</Chip>
    : <Chip>{t('ui.level', { level: hero.level })}</Chip>
}
const emotions = ['grief', 'joy', 'pride', 'anxiety', 'resentment'] as const

function HeroChips({ hero, scouting = false, drilling = false }: { hero: Hero; scouting?: boolean; drilling?: boolean }) {
  const { t } = useTranslation()
  return (
    <span className="chips">
      <GiftBadge hero={hero} compact />
      <Chip tone="info">{t(`class.${hero.classId}`)}</Chip>
      <LevelChip hero={hero} />
      <Chip>{t(`gender.${hero.gender}`)}</Chip>
      <AgeChip age={hero.age} />
      <Chip tone={conditionTone(hero)}>{t(`condition.${hero.condition}`)}</Chip>
      {scouting ? <Chip tone="info">{t('hero.scouting')}</Chip> : null}
      {drilling ? <Chip tone="info">{t('hero.drilling')}</Chip> : null}
      {hero.deaths > 0 ? <Chip tone="bad">{t('hero.seenDeath')}</Chip> : null}
      {promotionAdvised(hero) ? <Chip tone="good">{t('growth.readyChip')}</Chip> : null}
      {retirementAdvised(hero) ? <Chip tone="warn">{t('retire.advised')}</Chip> : null}
    </span>
  )
}

// A star and a nickname: the player's own marks (2026-11-30).
function HeroMarks({ hero, onAction }: { hero: Hero; onAction: Act }) {
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(hero.nickname ?? '')
  return (
    <span className="hero-marks">
      <button type="button" className={hero.favorite ? 'btn tiny gold' : 'btn tiny'} aria-pressed={hero.favorite ?? false} onClick={() => onAction({ type: 'favorite', heroId: hero.id, on: !hero.favorite })}>
        {hero.favorite ? '★' : '☆'} {t('marks.favorite')}
      </button>
      {editing ? (
        <form className="nickname-form" onSubmit={(event) => { event.preventDefault(); onAction({ type: 'nickname', heroId: hero.id, nickname: draft }); setEditing(false) }}>
          <input value={draft} maxLength={NICKNAME_MAX} placeholder={t('marks.nicknamePlaceholder')} onChange={(event) => setDraft(event.target.value)} autoFocus />
          <button type="submit" className="btn tiny primary">{t('marks.save')}</button>
        </form>
      ) : (
        <button type="button" className="btn tiny" onClick={() => { setDraft(hero.nickname ?? ''); setEditing(true) }}>
          {t(hero.nickname ? 'marks.rename' : 'marks.nickname')}
        </button>
      )}
    </span>
  )
}

// The moments lived with this hero, newest first (2026-11-30).
// For a hero who died, `ending` closes the story and `heading` names it.
export function Chronicle({ hero, ending, heading }: { hero: Pick<Hero, 'chronicle' | 'classId'>; ending?: { at?: number; text: string }; heading?: string }) {
  const { t, i18n } = useTranslation()
  const entries = [...(hero.chronicle ?? [])].reverse()
  const text = (entry: ChronicleEntry) => {
    const params = { ...(entry.params ?? {}) } as Record<string, string | number>
    if (typeof params.dungeon === 'string') params.dungeon = t(`dungeon.${params.dungeon}.name`)
    if (typeof params.title === 'string') params.title = t(`deeds.names.${params.title}`)
    if (entry.kind === 'quest') return t('chronicle.quest', { title: t(`quests.list.${String(params.quest)}.title`) })
    if (entry.kind === 'reunion') return t(`story.chronicle.${params.side === 'host' ? 'host' : 'guest'}.${params.kind}`, { name: params.name })
    return t(`chronicle.${entry.kind}`, { ...params, rank: t(`growth.rank.${hero.classId}`) })
  }
  return (
    <details className="card chronicle" open={ending != null || (entries.length > 0 && entries.length <= 6)}>
      <summary>{heading ?? t('chronicle.heading', { count: entries.length })}</summary>
      {entries.length === 0 && !ending ? <p className="muted">{t('chronicle.empty')}</p> : null}
      <ul className="plain">
        {ending ? (
          <li className="chronicle-line">
            {ending.at != null ? <span className="muted">{new Date(ending.at).toLocaleDateString(i18n.language)}</span> : null}
            <strong>{ending.text}</strong>
          </li>
        ) : null}
        {entries.map((entry, index) => (
          <li key={`${entry.at}-${index}`} className="chronicle-line">
            <span className="muted">{new Date(entry.at).toLocaleDateString(i18n.language)}</span>
            <span>{text(entry)}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}

// How a hero has grown with the village, and the way to promotion (Docs/growth.md).
function GrowthPanel({ save, hero, editable, onAction }: { save: GameState; hero: Hero; editable: boolean; onAction: Act }) {
  const { t } = useTranslation()
  const rules = growthRules.promotion
  const ready = canPromote(hero)
  return (
    <div className="card growth-panel">
      <div className="chips">
        <Chip tone="info">{t('growth.awakened', { count: hero.awakened ?? 0 })}</Chip>
        {hero.prospect ? <Chip tone="good">{t('growth.prospect')}</Chip> : null}
        {hero.promoted ? <Chip tone="warn">{t(`growth.rank.${hero.classId}`)}</Chip> : null}
      </div>
      <p className="muted">{t(hero.prospect ? 'growth.hintProspect' : hero.age >= growthRules.awaken.oldAge ? 'growth.hintOld' : 'growth.hint')}</p>
      {hero.promoted ? <span className="muted">{t('growth.rankEffect', { effect: t(`growth.effect.${hero.classId}`) })}</span> : (
        <div className="column">
          <strong>{t('growth.promotion', { rank: t(`growth.rank.${hero.classId}`) })}</strong>
          <span className="muted">
            {t('growth.needs', { level: rules.level, bosses: rules.bossKills, now: hero.level, kills: hero.deeds?.bossKills ?? 0 })}
          </span>
          <span className="muted">{t(`growth.effect.${hero.classId}`)}</span>
          {/* Ready, and what is still missing to pay for it (2026-12-21). */}
          {ready ? <Chip tone="good">{t('growth.ready')}</Chip> : null}
          {ready && save.gold < rules.cost.gold ? <span className="muted small">{t('growth.shortGold', { gold: rules.cost.gold - save.gold })}</span> : null}
          {ready && (save.vault?.valor ?? 0) < rules.cost.valor ? <VaultSources cost={{ valor: rules.cost.valor }} save={save} /> : null}
          {editable ? (
            <button type="button" className="btn gold" disabled={!ready || save.gold < rules.cost.gold || (save.vault?.valor ?? 0) < rules.cost.valor} onClick={() => onAction({ type: 'promoteHero', heroId: hero.id })}>
              {t('growth.promote')} <Res kind="gold" amount={rules.cost.gold} light /> <VaultAmount kind="valor" amount={rules.cost.valor} />
            </button>
          ) : null}
        </div>
      )}
    </div>
  )
}

// Who receives the experience a leaving hero passes on (2026-11-30).
function HeirPicker({ save, hero, heir, onHeir }: { save: GameState; hero: Hero; heir: string; onHeir: (id: string) => void }) {
  const { t } = useTranslation()
  const amount = passOnXp(hero)
  const choices = save.roster.filter((entry) => entry.id !== hero.id && !isChild(entry) && entry.condition !== 'dead')
  if (amount <= 0 || choices.length === 0) {
    return null
  }
  return (
    <label className="field heir-picker">
      <span>{t('passOn.label', { xp: amount })}</span>
      <select value={heir} onChange={(event) => onHeir(event.target.value)}>
        <option value="">{t('passOn.none')}</option>
        {choices.map((entry) => (
          <option key={entry.id} value={entry.id}>
            {t('passOn.option', { name: entry.name, level: entry.level, after: gainXp(entry, amount, { gear: false }).level })}
          </option>
        ))}
      </select>
    </label>
  )
}

// The temple shows who needs care first, with treatment and revival under way (2026-11-30).
export function Temple({ save, onAction, busy, onWatch, onSelectHero }: { save: GameState; onAction: Act; busy: boolean; onWatch: () => void; onSelectHero: (id: string) => void }) {
  const { t } = useTranslation()
  const now = useNow(true)
  const care = save.roster.filter(
    (hero) => hero.condition === 'injured' || hero.condition === 'critical' || hero.condition === 'dead' || (hero.treatAt != null && hero.treatAt > now) || (hero.resurrectAt != null && hero.resurrectAt > now),
  )
  return (
    <>
      <p className="banner">{t('temple.intro', { treat: waitLabel(lifeRules.treatMs), revive: waitLabel(lifeRules.reviveMs) })}</p>
      {care.length === 0 ? <p className="empty">{t('temple.none')}</p> : null}
      <div className="column">
        {care.map((hero) => {
          const treating = hero.treatAt != null && hero.treatAt > now
          const reviving = hero.resurrectAt != null && hero.resurrectAt > now
          const lost = hero.condition === 'dead' && !reviving && hero.deaths > 1
          return (
            <div key={hero.id} className="card temple-row">
              <div className="card-top">
                <button type="button" className="portrait-button" onClick={() => onSelectHero(hero.id)}>
                  <Portrait hero={hero} />
                </button>
                <div className="grow">
                  <strong>{hero.name}</strong>
                  <span className="muted">{t(`temple.state.${reviving ? 'reviving' : treating ? 'treating' : lost ? 'lost' : hero.condition}`)}</span>
                </div>
              </div>
              {treating ? (
                <>
                  <Bar value={lifeRules.treatMs - (hero.treatAt! - now)} max={lifeRules.treatMs} tone="info" />
                  <span className="muted">{t('temple.left', { time: waitLabel(hero.treatAt! - now) })}</span>
                  <button type="button" className="btn ad small" disabled={busy} onClick={onWatch}>
                    {t('action.adTemple', { left: adsRemaining(save, 'temple', gameNow()), cap: adRules.temple.daily })}
                  </button>
                </>
              ) : null}
              {reviving ? (
                <>
                  <Bar value={lifeRules.reviveMs - (hero.resurrectAt! - now)} max={lifeRules.reviveMs} tone="info" />
                  <span className="muted">{t('temple.left', { time: waitLabel(hero.resurrectAt! - now) })}</span>
                </>
              ) : null}
              {!treating && (hero.condition === 'injured' || hero.condition === 'critical') ? (
                <button type="button" className="btn" onClick={() => onAction({ type: 'treat', id: hero.id, now: gameNow() })}>
                  {t('action.treat')}
                </button>
              ) : null}
              {!reviving && hero.condition === 'dead' && hero.deaths === 1 ? (
                <button type="button" className="btn gold" disabled={save.gold < reviveCost(save)} onClick={() => onAction({ type: 'revive', id: hero.id, now: gameNow() })}>
                  {t('ui.revive')} <Res kind="gold" amount={reviveCost(save)} light />
                </button>
              ) : null}
            </div>
          )
        })}
      </div>
    </>
  )
}

export function Inn({ save, onAction, busy = false, onWatch }: { save: GameState; onAction: Act; busy?: boolean; onWatch?: () => void }) {
  const { t, i18n } = useTranslation()
  const now = useNow(true)
  const korean = i18n.language.startsWith('ko')
  const free = interviewsLeft(save)
  const total = freeInterviews(save)
  const refresh = innRefreshInfo(save, gameNow())
  const beds = housing(save).common
  const full = beds.used >= beds.total
  // Until the first chapter is over a guest is a face, a job and two strengths;
  // the full table is one tap away, and the choice is kept (2026-12-26).
  const [detail, setDetail] = useState(() => {
    try {
      const kept = localStorage.getItem('herotown.innDetail')
      if (kept) return kept === 'full'
    } catch {
      // Without storage the default stands.
    }
    return isTried(save, 'chapter')
  })
  const flipDetail = () => {
    setDetail(!detail)
    try {
      localStorage.setItem('herotown.innDetail', detail ? 'simple' : 'full')
    } catch {
      // The choice then lasts until the window closes.
    }
  }
  const adults = save.roster.filter((hero) => !isChild(hero))
  // The visitors come first; the inn's status is one line above them and the
  // tools for calling new guests sit below (2026-12-01).
  const tools = (
    <section className="inn-tools column">
      <strong>{t('inn.tools')}</strong>
      <div className="card column">
        {refresh.ad ? (
          <button type="button" className="btn ad" disabled={busy || !onWatch || adsRemaining(save, 'inn', gameNow()) <= 0} onClick={onWatch}>
            {t('inn.refreshAd', { left: adsRemaining(save, 'inn', gameNow()), cap: adRules.inn.daily })}
          </button>
        ) : (
          <button type="button" className="btn" disabled={save.gold < refresh.gold || refresh.used >= refresh.daily} onClick={() => onAction({ type: 'innRefresh' })}>
            {refresh.gold > 0 ? t('interview.refresh', { gold: refresh.gold }) : t('inn.refreshFree')} · {t('inn.refreshLeft', { left: Math.max(0, refresh.daily - refresh.used), cap: refresh.daily })}
          </button>
        )}
        <span className="muted">{t('inn.refreshRule', { cap: adRules.inn.daily })}</span>
      </div>
      <PostPicker save={save} post="talent" onAction={onAction} />
    </section>
  )
  return (
    <>
      <div className="inn-status">
        <Chip tone="info"><Clock size={13} aria-hidden="true" /> {t('inn.next', { time: waitLabel(save.nextVisitorAt - now) })}</Chip>
        <Chip tone={full ? 'bad' : undefined}>{t('inn.bedsShort', { taken: beds.used, beds: beds.total })}</Chip>
        <Chip>{t('interview.allowance', { free, total })}</Chip>
        <button type="button" className="btn tiny" aria-pressed={detail} onClick={flipDetail}>{t(detail ? 'inn.simple' : 'inn.detail')}</button>
      </div>
      {full ? <p className="banner warn">{t('inn.fullHint')}</p> : null}
      {save.visitors.length === 0 ? <p className="empty">{t('hint.innEmpty')}</p> : null}
      <div className="grid">
        {save.visitors.map((hero) => {
          const depth = knowledge(hero)
          const deep = depth === 1 && save.buildings.inn >= scoutingRules.deepInnLevel
          const peak = depth >= 2 ? peakStats(hero) : null
          const prodigy = depth > 0 && hero.prodigy
          const role = classById(hero.classId).role
          const wanted = !isTried(save, 'chapter') && (role === 'tank' || role === 'healer') && !adults.some((entry) => classById(entry.classId).role === role)
          const shown = detail ? STAT_KEYS : [...STAT_KEYS].sort((a, b) => hero.stats[b] - hero.stats[a]).slice(0, 2)
          return (
            <article key={hero.id} className="card hero-card">
              <div className="card-top">
                <Portrait hero={hero} large />
                <div>
                  <strong className="name">{hero.name}</strong>
                  {detail ? <><Chip>{t('ui.level', { level: hero.level })}</Chip><HeroXp hero={hero} /></> : null}
                  <GiftBadge hero={hero} />
                  <TitleBadges hero={hero} />
                  <span className="chips">
                    <Chip tone="info">{t(`class.${hero.classId}`)}</Chip>
                    {detail ? <Chip>{t(`gender.${hero.gender}`)}</Chip> : hero.level > 1 ? <Chip>{t('ui.level', { level: hero.level })}</Chip> : null}
                    <AgeChip age={hero.age} />
                    {hero.prospect ? <Chip tone="good">{t('growth.prospect')}</Chip> : null}
                    {hero.story ? (
                      <Chip tone="warn">
                        {t(`story.line.${hero.story.kind}`, { name: save.roster.find((entry) => entry.id === hero.story!.heroId)?.name ?? '?' })}
                      </Chip>
                    ) : null}
                    {isOpen(save, 'morale') ? <Chip>{t(`personality.names.${personalityOf(hero)}`)}</Chip> : null}
                  </span>
                  {detail
                    ? <span className="muted">{korean ? t('hint.inn', { name: josa(hero.name, '이') }) : t('hint.inn', { name: hero.name })}</span>
                    : <span className="guest-job">{t(`inn.job.${role}`)}</span>}
                  {wanted ? <span className="guest-wanted">{t(`inn.wanted.${role}`)}</span> : null}
                </div>
              </div>
              {detail || depth > 0 || hero.blood ? <span className="chips">
                <Chip tone={depth > 0 ? 'good' : undefined}>{depth > 0 ? t(`potential.${potentialBand(hero.potential)}`) : t('interview.hiddenPotential')}</Chip>
                {depth > 0 ? hero.traitIds.map((trait) => (
                  <Chip key={trait}>{t(`trait.${trait}`)}</Chip>
                )) : <Chip>{t('interview.hiddenTraits')}</Chip>}
                {hero.blood ? <BloodChips blood={hero.blood} noble /> : null}
                {prodigy ? <span className="prodigy-chip"><Chip tone="warn"><Sparkles size={14} aria-hidden="true" /> {t('interview.prodigy')}</Chip></span> : null}
              </span> : null}
              {detail ? null : <strong className="guest-strong">{t('inn.strong')}</strong>}
              <dl className="stats">
                {shown.map((key) => {
                  const range = statRange(hero.stats[key], guildLevel(save.buildings.guild).appraisal)
                  return (
                    <div key={key}>
                      <dt>{t(`stat.${key}`)}</dt>
                      <dd>{range.min === range.max ? range.min : t('hero.range', range)}{depth > 0 ? <GradeBadge value={aptitudeOf(hero)[key]} /> : null}{peak ? <small className="muted peak-stat">{t('interview.peak', { value: peak[key] })}</small> : null}</dd>
                    </div>
                  )
                })}
              </dl>
              {/* When the guests leave is in the inn's header (UX pass 2026-11-30). */}
              <div className="card-foot visitor-foot">
                {(depth === 0 || deep) ? (
                  <button type="button" className="btn interview-btn" onClick={() => onAction({ type: 'interview', id: hero.id })} disabled={free === 0 && save.gold < interviewCost(hero)}>
                    <span>{t(deep ? 'interview.deep' : 'interview.action')}</span>
                    {free > 0 ? <small>{t('interview.free', { free, total })}</small> : <Res kind="gold" amount={interviewCost(hero)} light />}
                  </button>
                ) : null}
                <button type="button" className="btn primary" onClick={() => onAction({ type: 'hire', id: hero.id, now: gameNow() })} disabled={save.gold < hireCost(hero)}>
                  <span>{t('ui.hire')}</span> <Res kind="gold" amount={hireCost(hero)} light />
                </button>
              </div>
            </article>
          )
        })}
      </div>
      {tools}
    </>
  )
}

// The roster's own filter and order (2026-11-30), as in the party editor.
type RosterRole = 'all' | 'tank' | 'dps' | 'healer' | 'support'
type RosterSort = 'level' | 'power' | 'fatigue' | 'morale' | 'name' | 'old' | 'young'
const ROSTER_ROLES: RosterRole[] = ['all', 'tank', 'dps', 'healer', 'support']
// Age both ways (2026-12-18).
const ROSTER_SORTS: RosterSort[] = ['level', 'power', 'fatigue', 'morale', 'old', 'young', 'name']

function rosterRoleCounts(heroes: Hero[]): Record<RosterRole, number> {
  const counts: Record<RosterRole, number> = { all: heroes.length, tank: 0, dps: 0, healer: 0, support: 0 }
  for (const hero of heroes) counts[classById(hero.classId).role as RosterRole] += 1
  return counts
}

// Favourites stay on top; the chosen order runs within them and the rest.
function sortRoster(heroes: Hero[], sort: RosterSort): Hero[] {
  const key = (hero: Hero): number | string => {
    switch (sort) {
      case 'power': return -heroPower(hero)
      case 'fatigue': return hero.fatigue
      case 'morale': return -moraleOf(hero)
      case 'name': return hero.name
      case 'old': return -hero.age
      case 'young': return hero.age
      default: return -hero.level
    }
  }
  return [...heroes].sort((a, b) => {
    const star = Number(b.favorite ?? false) - Number(a.favorite ?? false)
    if (star) return star
    const left = key(a)
    const right = key(b)
    return typeof left === 'string' ? left.localeCompare(right as string) : left - (right as number)
  })
}

function RosterFilters({ role, sort, onRole, onSort, counts }: { role: RosterRole; sort: RosterSort; onRole: (role: RosterRole) => void; onSort: (sort: RosterSort) => void; counts: Record<RosterRole, number> }) {
  const { t } = useTranslation()
  return (
    <div className="roster-filters">
      {ROSTER_ROLES.map((entry) => (
        <button key={entry} type="button" className={role === entry ? 'btn tiny gold' : 'btn tiny'} onClick={() => onRole(entry)}>
          {t(`battle.role.${entry}`)} {counts[entry]}
        </button>
      ))}
      <select className="sort" value={sort} onChange={(event) => onSort(event.target.value as RosterSort)} aria-label={t('battle.sort')}>
        {ROSTER_SORTS.map((entry) => (
          <option key={entry} value={entry}>{t(`roster.sortBy.${entry}`)}</option>
        ))}
      </select>
    </div>
  )
}

function HeroLine({ hero, selected, status, onSelect, showMorale = true, party }: { hero: Hero; selected: boolean; status: 'away' | 'drilling' | 'scouting' | null; onSelect: () => void; showMorale?: boolean; party?: ReactNode }) {
  const { t } = useTranslation()
  const xpMax = xpToNext(hero.level)
  const morale = Math.round(moraleOf(hero))
  const fatigue = Math.round(hero.fatigue)
  return (
    <button type="button" className={selected ? 'hero-line selected' : 'hero-line'} onClick={onSelect}>
      <Portrait hero={hero} />
      <span className="hero-line-main">
        <span className="hero-line-top">
          <strong>{hero.favorite ? '★ ' : ''}{hero.nickname ?? hero.name}</strong>
          {party}
          {status ? <Chip tone="info">{t(status === 'away' ? 'battle.onTrip' : status === 'drilling' ? 'hero.drilling' : 'hero.scouting')}</Chip>
            : hero.condition !== 'healthy' ? <Chip tone={conditionTone(hero)}>{t(`condition.${hero.condition}`)}</Chip> : null}
          {/* Expecting a child: stays home until the birth, said so plainly (2026-12-12). */}
          {hero.expecting ? <Chip tone="warn">{t('battle.expectingStays')}</Chip> : null}
          {hero.nursing ? <Chip tone="warn">{t('battle.nursingStays')}</Chip> : null}
          <KeyStats hero={hero} />
        </span>
        <span className="hero-line-meta">
          {t(`class.${hero.classId}`)} · {t(`gender.${hero.gender}`)} · {atLevelCap(hero) ? t('hero.levelMax', { level: hero.level }) : t('ui.level', { level: hero.level })} · {t('hero.age', { age: hero.age })}
        </span>
        <span className="hero-line-bottom">
          <span className={atLevelCap(hero) ? 'hero-line-xp max' : 'hero-line-xp'} title={atLevelCap(hero) ? t('hero.xpMax') : t('storage.xp', { xp: hero.xp, max: xpMax })}>
            <span style={{ width: atLevelCap(hero) ? '100%' : `${Math.round((100 * Math.min(hero.xp, xpMax)) / xpMax)}%` }} />
          </span>
          <span className={`dot ${fatigueTone(hero)}`} title={fatigueText(t, hero)}>{t('roster.fatigue', { value: fatigue })}</span>
          {showMorale ? <span className={`dot ${lowMorale(hero) ? 'bad' : morale >= moraleRules.high ? 'good' : 'warn'}`}>{t('roster.morale', { value: morale })}</span> : null}
        </span>
      </span>
      {needsWarning(hero) ? <span className="warn-dot" aria-label={t('hero.warning')} /> : null}
    </button>
  )
}

export function Roster({
  save,
  selectedId,
  onSelect,
  onAction,
  busy,
  onWatch,
  onParty,
  onGraves,
}: {
  save: GameState
  selectedId: string | null
  onSelect: (id: string | null) => void
  onAction: Act
  busy: boolean
  onWatch: () => void
  onGraves?: () => void
  // Opens a party on the expedition screen (2026-12-10).
  onParty?: (presetId: string) => void
}) {
  const { t } = useTranslation()
  const [treeHouse, setTreeHouse] = useState<string | null>(null)
  const [role, setRole] = useState<RosterRole>('all')
  const [sort, setSort] = useState<RosterSort>('level')
  const adults = save.roster.filter((hero) => !isChild(hero))
  const awayIds = busyHeroIds(save)
  const roleCounts = rosterRoleCounts(adults)
  const listed = sortRoster(adults.filter((hero) => role === 'all' || classById(hero.classId).role === role), sort)
  // On a wide screen the first hero shows rather than an empty half (UX pass 2026-11-30).
  const wide = typeof window !== 'undefined' && window.matchMedia('(min-width: 761px)').matches
  const first = listed[0]
  const shownId = selectedId ?? (wide ? first?.id ?? null : null)
  const selected = shownHero(save, shownId)
  const inRoster = selected != null && save.roster.some((hero) => hero.id === selected.id)
  return (
    <div className={selected ? 'split has-detail' : 'split'}>
      <div className="list-pane">
        {save.roster.length === 0 ? <p className="empty">{t('hint.emptyRoster')}</p> : null}
        <RosterFilters role={role} sort={sort} onRole={setRole} onSort={setSort} counts={roleCounts} />
        {/* Many heroes at a glance: one compact line each (2026-11-30). */}
        <div className="hero-lines">
          {listed.map((hero) => (
            <HeroLine showMorale={isOpen(save, 'morale')}
              key={hero.id}
              hero={hero}
              selected={hero.id === shownId}
              status={save.drills.some((drill) => drill.heroId === hero.id) ? 'drilling' : save.scout?.heroId === hero.id ? 'scouting' : awayIds.has(hero.id) ? 'away' : null}
              onSelect={() => onSelect(hero.id)}
              party={<PartyMark save={save} heroId={hero.id} />}
            />
          ))}
          {listed.length === 0 && adults.length > 0 ? <p className="muted">{t('roster.noneInRole')}</p> : null}
        </div>
        {save.roster.some(isChild) ? <p className="muted">{t('hero.childrenElsewhere', { count: save.roster.filter(isChild).length })}</p> : null}
        {save.retirees.length > 0 ? <p className="muted">{t('retreat.rosterNote', { count: save.retirees.length })}</p> : null}
        {/* The graveyard itself is a tab of the hall of fame (2026-12-24). */}
        {save.graveyard.length > 0 ? (
          <p className="muted roster-graves">
            {t('roster.gravesNote', { count: save.graveyard.length })}
            {onGraves ? <button type="button" className="btn tiny" onClick={onGraves}>{t('passing.graves')}</button> : null}
          </p>
        ) : null}
      </div>
      <div className="detail-pane">
        {selected ? (
          <>
            <HeroDetail hero={selected} save={save} inRoster={inRoster} onAction={onAction} busy={busy} onWatch={onWatch} onBack={() => onSelect(null)} onOpenTree={setTreeHouse} onSelect={onSelect} onParty={onParty} />
            {treeHouse ? <FamilyTree save={save} house={treeHouse} onSelect={onSelect} onClose={() => setTreeHouse(null)} /> : null}
          </>
        ) : (
          <p className="empty">{t('ui.pickHero')}</p>
        )}
      </div>
    </div>
  )
}

const HERO_TABS: HeroTab[] = ['gear', 'growth', 'records']

function HeroDetail({
  hero,
  save,
  inRoster,
  onAction,
  busy,
  onWatch,
  onBack,
  onOpenTree,
  onSelect,
  onParty,
}: {
  hero: Hero
  save: GameState
  inRoster: boolean
  onAction: Act
  busy: boolean
  onWatch: () => void
  onBack: () => void
  onOpenTree: (house: string) => void
  onSelect: (id: string) => void
  onParty?: (presetId: string) => void
}) {
  const { t } = useTranslation()
  const [confirmDismiss, setConfirmDismiss] = useState(false)
  const [confirmRetire, setConfirmRetire] = useState(false)
  const [heir, setHeir] = useState('')
  // Another hero is asked about afresh: the last one's confirm button stayed up (2026-12-23).
  useEffect(() => {
    setConfirmDismiss(false)
    setConfirmRetire(false)
    setHeir('')
  }, [hero.id])
  const retireRoom = retreatRoom(save)
  const [tab, setTab] = useState<HeroTab>(() => wantedHeroTab() ?? 'gear')
  // A retiree hands gear down right where it is worn (2026-12-21).
  const [handing, setHanding] = useState<string | null>(null)
  const retired = save.retirees.some((entry) => entry.hero.id === hero.id)
  const handButton = (item: Gear) => retired && item.recipeId !== 'starter' ? (
    <button type="button" className="btn small" aria-expanded={handing === item.id} onClick={() => setHanding(handing === item.id ? null : item.id)}>
      {t(handing === item.id ? 'action.close' : 'heirloom.bequeath')}
    </button>
  ) : null
  useEffect(() => {
    const part = wantedHeroPart()
    // After the screen has opened, or its own scroll reset wins (2026-12-21).
    if (part) window.setTimeout(() => document.querySelector(`.${part}`)?.scrollIntoView({ block: 'center' }), 150)
    clearHeroTab()
  }, [])
  // Which gear slot has its storage picks open; tied to the hero so it closes on switching.
  const [picking, setPicking] = useState<{ heroId: string; slot: 'weapon' | 'armor' } | null>(null)
  const waiting = hero.treatAt != null || hero.resurrectAt != null || hero.recoverAt != null || hero.expecting != null || hero.nursing != null
  const now = useNow(waiting)
  const careAt = hero.resurrectAt ?? hero.treatAt
  const recovery = recoveryText(t, hero, now)
  const personality = personalityOf(hero)
  const ancestorBonus = blessing(save, hero)
  const describeEmotions = (strong: boolean) => emotions
    .filter((emotion) => strong ? emotionScale(hero, emotion) >= 1.2 : emotionScale(hero, emotion) <= 0.8)
    .map((emotion) => t(`personality.emotions.${emotion}`)).join(', ')
  const strongEmotions = describeEmotions(true)
  const mildEmotions = describeEmotions(false)
  // Morale, family and bloodline join the hero window step by step (Docs/unlock.md).
  const showMorale = isOpen(save, 'morale')
  const showFamily = isOpen(save, 'family') || hero.spouseId != null
  const showBlood = isOpen(save, 'bloodline')
  // Seeing a view-only step once counts as trying it.
  const seeMorale = inRoster && showMorale && !isTried(save, 'morale')
  const seeBlood = inRoster && showBlood && showFamily && hero.blood != null && !isTried(save, 'bloodline')
  useEffect(() => {
    if (seeMorale) onAction({ type: 'seeUnlock', id: 'morale' })
    if (seeBlood) onAction({ type: 'seeUnlock', id: 'bloodline' })
  }, [seeMorale, seeBlood, onAction])
  return (
    <article className="card detail">
      <button type="button" className="btn small back" onClick={onBack}>
        <ChevronLeft size={16} /> {t('ui.back')}
      </button>
      <div className="card-top">
        <Portrait hero={hero} large />
        <div>
          <strong className="name">
            {hero.family ? `${hero.name} · ${hero.family}` : hero.name}
            {hero.nickname ? <span className="nickname"> '{hero.nickname}'</span> : null}
          </strong>
          {inRoster ? <HeroMarks hero={hero} onAction={onAction} /> : null}
          <HeroChips
            hero={hero}
            scouting={save.scout?.heroId === hero.id}
            drilling={save.drills.some((drill) => drill.heroId === hero.id)}
          />
          {inRoster ? <PartyChips save={save} heroId={hero.id} onParty={onParty} /> : null}
          <HeroXp hero={hero} detailed />
          <span className="chips">
            {showMorale ? <Chip tone="info">{t(`personality.names.${personality}`)}</Chip> : null}
            {ancestorBonus > 0 ? <Chip tone="good">{t('legends.blessing', { percent: Math.round(100 * ancestorBonus) })}</Chip> : null}
            {hero.traitIds.map((trait) => (
              <Chip key={trait}>{t(`trait.${trait}`)}</Chip>
            ))}
          </span>
        </div>
      </div>
      <GiftBadge hero={hero} />
      {careAt != null ? <p className="banner">{t(hero.resurrectAt != null ? 'hero.reviving' : 'hero.treating', { time: waitLabel(careAt - now) })}</p> : null}
      {/* Stats, skills and gear are what players look at most; the rest is a tab away (2026-12-08). */}
      <div className="tabs hero-tabs" role="tablist">
        {HERO_TABS.map((item) => (
          <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setTab(item)}>
            {t(`hero.tab.${item}`)}
          </button>
        ))}
      </div>
      {tab === 'gear' ? <>
        <h3 className="section-title">{t('ui.stats')}</h3>
        <dl className="stat-bars with-grade">
          {STAT_KEYS.map((key) => (
            <div key={key} className={keyStats(hero.classId).includes(key) ? 'key' : undefined}>
              <dt>{t(`stat.${key}`)}</dt>
              <dd>
                <Bar value={hero.stats[key]} max={STAT_SCALE} tone="info" />
                <span>{hero.stats[key]}</span>
                <GradeBadge value={aptitudeOf(hero)[key]} />
              </dd>
            </div>
          ))}
        </dl>
        <p className="muted small stat-hint">{t('aptitude.hint')}</p>
        <LifeStageCard hero={hero} save={save} inRoster={inRoster} />

        <SkillTree hero={hero} save={save} editable={inRoster} onAction={onAction} />

        <h3 className="section-title">{t('ui.gear')}</h3>
        {inRoster ? <GearWait save={save} heroId={hero.id} /> : null}
        <GearSummary hero={hero} />
        <SetProgress hero={hero} />
        {(['weapon', 'armor'] as const).map((slot) => {
          const worn = hero.gear.find((item) => item.slot === slot)
          const spares = inRoster ? save.stash.filter((item) => item.slot === slot) : []
          const open = inRoster && picking?.heroId === hero.id && picking.slot === slot
          return (
            <div key={slot} className="gear-slot">
              <h4 className="gear-slot-title">{t(`label.slot.${slot}`)}</h4>
              <ul className="plain">
                <li className="line">
                  {worn ? (
                    <div className="column gear-entry">
                      <span className={gearNameClass(worn)}>{itemLabel(t, worn, hero.classId, heirloomBonus(save, hero, worn))}</span>
                      <GearOptions item={worn} />
                      {worn.options?.length ? <span className="muted">{t('gearDetail.takeOff')}</span> : null}
                      {inRoster && save.buildings.smith > 0 && worn.enhance < enhanceLimit(worn) ? <span className="muted small">{t('enhanceGuide.heroHint', { current: worn.enhance, max: enhanceLimit(worn) })}</span> : null}
                    </div>
                  ) : (
                    <span className="muted">{t(`hero.slotEmpty.${slot}`)}</span>
                  )}
                  {inRoster && (worn || spares.length > 0) ? (
                    <button type="button" className="btn small" aria-expanded={open} onClick={() => setPicking(open ? null : { heroId: hero.id, slot })}>
                      {open ? t('action.close') : t(worn ? 'ui.swap' : 'ui.equip')}
                    </button>
                  ) : null}
                  {worn ? handButton(worn) : null}
                </li>
              </ul>
              {worn && retired && handing === worn.id ? <HandDown save={save} hero={hero} item={worn} onAction={onAction} /> : null}
              {open ? (
                <div className="gear-spares">
                  <span className="gear-spares-title">{spares.length > 0 ? t('hero.spares', { count: spares.length }) : t('hero.noSpares')}</span>
                  <ul className="plain">
                    {spares.map((item) => {
                      const allowed = canWield(hero.classId, item)
                      return <li key={item.id} className={allowed ? 'line spare-line' : 'line spare-line gear-incompatible'}>
                        <div className="column gear-entry">
                          <span className={gearNameClass(item)}>{itemLabel(t, item, hero.classId, heirloomBonus(save, hero, item))}</span>
                          {!allowed ? <Wielders item={item} /> : null}
                          <GearOptions item={item} />
                        </div>
                        <button
                          type="button"
                          className="btn small"
                          disabled={!allowed}
                          onClick={() => {
                            onAction({ type: 'equip', heroId: hero.id, gearId: item.id })
                            setPicking(null)
                          }}
                        >
                          {t('ui.equip')}
                        </button>
                      </li>
                    })}
                    {worn ? (
                      <li className="line spare-line">
                        <span className="muted">{t('hero.takeOff')}</span>
                        <button
                          type="button"
                          className="btn small"
                          onClick={() => {
                            onAction({ type: 'unequip', heroId: hero.id, slot, gearId: worn.id })
                            setPicking(null)
                          }}
                        >
                          {t('ui.unequip')}
                        </button>
                      </li>
                    ) : null}
                  </ul>
                </div>
              ) : null}
            </div>
          )
        })}

        <h3 className="section-title">{t('label.trinkets')}</h3>
        <ul className="plain">
          {Array.from({ length: magicRules.trinketSlots }, (_, slot) => {
            const item = hero.gear.filter((gear) => gear.slot === 'trinket')[slot]
            if (!item) {
              return (
                <li key={`empty-${slot}`} className="line">
                  <span className="muted">{t('hero.trinketEmpty')}</span>
                </li>
              )
            }
            const id = trinketOf(item)
            return (
              <Fragment key={item.id}><li className="line trinket-line">
                <span>
                  <strong className={gearNameClass(item)}>{itemLabel(t, item, hero.classId, heirloomBonus(save, hero, item))}</strong>
                        <GearOptions item={item} />
                  {id ? <span className="muted">{t(`trinket.hint.${id}`)}</span> : null}
                </span>
                {inRoster ? (
                  <button type="button" className="btn small" onClick={() => onAction({ type: 'unequip', heroId: hero.id, slot: 'trinket', gearId: item.id })}>
                    {t('ui.unequip')}
                  </button>
                ) : null}
                {handButton(item)}
              </li>
              {retired && handing === item.id ? <li><HandDown save={save} hero={hero} item={item} onAction={onAction} /></li> : null}</Fragment>
            )
          })}
          {inRoster
            ? save.stash
                .filter((item) => item.slot === 'trinket')
                .map((item) => {
                  const id = trinketOf(item)
                  return (
                    <li key={item.id} className="line trinket-line">
                      <span>
                        <span className={gearNameClass(item)}>{itemLabel(t, item, hero.classId, heirloomBonus(save, hero, item))}</span>
                        <GearOptions item={item} />
                        {id ? <span className="muted">{t(`trinket.hint.${id}`)}</span> : null}
                      </span>
                      <button type="button" className="btn small" onClick={() => onAction({ type: 'equip', heroId: hero.id, gearId: item.id })}>
                        {t('ui.equip')}
                      </button>
                    </li>
                  )
                })
            : null}
        </ul>
      </> : null}
      {tab === 'growth' ? <>
        {isChild(hero) ? <p><SchoolInfo hero={hero} /></p> : null}
        <TitleBadges hero={hero} />
        <TrialsLine hero={hero} />
        <DeedProgress hero={hero} />
        <GrowthPanel save={save} hero={hero} editable={inRoster} onAction={onAction} />
        {!isChild(hero) ? <QuestPanel save={save} hero={hero} editable={inRoster} onAction={onAction} /> : null}
        {showMorale ? <div className="personality-detail">
          <span>{t(`personality.descriptions.${personality}`)}</span>
          {strongEmotions ? <span className="muted">{t('personality.strong', { emotions: strongEmotions })}</span> : null}
          {mildEmotions ? <span className="muted">{t('personality.mild', { emotions: mildEmotions })}</span> : null}
          {(hero.losses ?? 0) > 0 ? <span className="muted">{t('personality.losses', { count: hero.losses })}</span> : null}
          {(hero.benched ?? 0) > 0 ? <span className="muted">{t('personality.benched', { count: hero.benched })}</span> : null}
        </div> : null}
        <span className="fatigue">
          <Bar value={hero.fatigue} max={100} tone={fatigueTone(hero)} />
          <span className="muted">{fatigueText(t, hero)}</span>
        </span>
        {showMorale ? <MoraleBar hero={hero} /> : null}
        {showMorale ? <p className="muted">{t('morale.recovery', { base: moraleRules.base })}</p> : null}
        {recovery ? <p className="muted">{recovery}</p> : null}
      </> : null}
      {tab === 'records' ? <>
        {showFamily ? <FamilyPanel hero={hero} save={save} now={now} showBlood={showBlood} onSelect={onSelect} onOpenTree={onOpenTree} /> : null}
        <Chronicle hero={hero} />
      </> : null}

      {inRoster ? <div className="actions">
        {hero.condition === 'injured' || hero.condition === 'critical' ? (
          <button type="button" className="btn" onClick={() => onAction({ type: 'treat', id: hero.id, now: gameNow() })}>
            {t('action.treat')}
          </button>
        ) : null}
        {hero.treatAt != null && hero.treatAt > gameNow() ? (
          <button type="button" className="btn ad" disabled={busy} onClick={onWatch}>
            {t('action.adTemple', { left: adsRemaining(save, 'temple', gameNow()), cap: adRules.temple.daily })}
          </button>
        ) : null}
        {hero.condition === 'dead' && hero.deaths === 1 ? (
          <button type="button" className="btn gold" disabled={save.gold < reviveCost(save)} onClick={() => onAction({ type: 'revive', id: hero.id, now: gameNow() })}>
            {t('ui.revive')} <Res kind="gold" amount={reviveCost(save)} light />
          </button>
        ) : null}
        {hero.age >= retirementRules.minAge && hero.condition !== 'dead' ? (
          confirmRetire ? (
            <button type="button" className="btn gold" onClick={() => onAction({ type: 'retire', id: hero.id })}>
              {t('retire.confirm', { name: hero.name })}
            </button>
          ) : retireRoom.used < retireRoom.total ? (
            <button type="button" className={retirementAdvised(hero) ? 'btn gold' : 'btn'} onClick={() => setConfirmRetire(true)}>
              {t('retire.action')}
            </button>
          ) : (
            // Retiring needs a free room at the retreat (2026-12-21).
            <span className="muted small">{t(retireRoom.total < 1 ? 'retreat.needBuilt' : 'retreat.needRoom', { total: retireRoom.total })}</span>
          )
        ) : null}
        {hero.age >= retirementRules.minAge && hero.condition !== 'dead' ? <p className="muted small retire-why">{t('retire.why', { advise: retirementRules.adviseAge })}</p> : null}
        {confirmDismiss ? (
          <>
            <HeirPicker save={save} hero={hero} heir={heir} onHeir={setHeir} />
            <button type="button" className="btn danger" onClick={() => onAction({ type: 'dismiss', id: hero.id, ...(heir ? { heirId: heir } : {}) })}>
              {t('action.confirmDismiss')}
            </button>
          </>
        ) : (
          <button type="button" className="btn" onClick={() => setConfirmDismiss(true)}>
            {t('action.dismiss')}
          </button>
        )}
      </div> : null}
      {canDeploy(hero) ? null : (
        <p className="muted">{isChild(hero) ? t('hero.growsUp', { age: deployAge() }) : hero.expecting ? t('hero.afterBirth') : hero.nursing ? t('hero.afterNursing') : t('result.dead')}</p>
      )}
    </article>
  )
}

function shownHero(save: GameState, id: string | null): Hero | null {
  if (!id) {
    return null
  }
  return save.roster.find((hero) => hero.id === id) ?? save.retirees.find((retiree) => retiree.hero.id === id)?.hero ?? null
}

function FamilyPanel({
  hero,
  save,
  now,
  showBlood = true,
  onSelect,
  onOpenTree,
}: {
  hero: Hero
  save: GameState
  now: number
  showBlood?: boolean
  onSelect: (id: string) => void
  onOpenTree: (house: string) => void
}) {
  const { t } = useTranslation()
  const family = familyOf(save, hero.id)
  const absent = absentKin(save, hero)
  const bonds = topBonds(save, hero.id, 3)
  const house = hero.family ?? family.children.find((child) => child.family)?.family ?? null
  return (
    <>
      <h3 className="section-title">{t('family.title')}</h3>
      <p className="line">
        <span className="muted">{t('family.house')}</span>
        {house ? (
          <button type="button" className="btn tiny" onClick={() => onOpenTree(house)}>
            {house}
          </button>
        ) : (
          <span className="muted">{t('family.none')}</span>
        )}
      </p>
      {hero.joined ? <p className="chips"><Chip tone="info">{t('sonInLaw.chip')}</Chip></p> : null}
      {showBlood ? <BloodChips blood={hero.blood} /> : null}
      <HeroHousePerks save={save} hero={hero} />
      {house ? (
        <p className="muted">{t('family.legends', { count: familyLegends(save, house).length, bonus: legendBonus(save, house) })}</p>
      ) : null}
      <FamilyLine label={t('family.spouse')} people={family.spouse ? [family.spouse] : []} empty={t('family.noSpouse')} onSelect={onSelect} />
      <FamilyLine label={t('family.parents')} people={family.parents} absent={absent.parents} empty={t('family.noParents')} onSelect={onSelect} />
      <FamilyLine label={t('family.children')} people={family.children} absent={absent.children} empty={t('family.noChildren')} onSelect={onSelect} />
      {hero.expecting ? (
        <p className="chips">
          <Chip tone="info">{t('family.due')}</Chip>
          <span className="muted">{t('family.dueIn', { time: waitLabel(Math.max(0, hero.expecting.dueAt - now)) })}</span>
        </p>
      ) : null}
      {hero.nursing ? (
        <p className="chips">
          <Chip tone="info">{t('family.nursing')}</Chip>
          <span className="muted">{t('family.nursingLeft', { time: waitLabel(Math.max(0, hero.nursing.untilAt - now)) })}</span>
        </p>
      ) : null}
      <h3 className="section-title">{t('family.bonds')}</h3>
      {bonds.length === 0 ? <p className="muted">{t('family.noBonds')}</p> : null}
      {bonds.map((bond) => {
        const other = shownHero(save, bond.id)
        if (!other) {
          return null
        }
        const fit = affinityScale(hero, other)
        return (
          <button key={bond.id} type="button" className="bond" onClick={() => onSelect(other.id)}>
            <span>{other.family ? `${other.name} · ${other.family}` : other.name}</span>
            <span className="bond-meter">
              <Bar value={bond.affinity} max={100} tone={bond.stage === 'spouse' || bond.stage === 'lover' ? 'good' : 'info'} />
              <span className="muted small">{Math.round(bond.affinity)}/100</span>
            </span>
            <span className="chips">
              <Chip>{t(`family.stage.${bond.stage}`)}</Chip>
              {fit >= 1.15 ? <Chip tone="good">{t('personality.goodMatch')}</Chip> : null}
              {fit <= 0.85 ? <Chip tone="warn">{t('personality.badMatch')}</Chip> : null}
            </span>
          </button>
        )
      })}
    </>
  )
}

function FamilyLine({ label, people, absent = [], empty, onSelect }: { label: string; people: Hero[]; absent?: AbsentKin[]; empty: string; onSelect: (id: string) => void }) {
  const { t } = useTranslation()
  return (
    <p className="line">
      <span className="muted">{label}</span>
      {people.length + absent.length === 0 ? <span className="muted">{empty}</span> : null}
      <span className="chips">
        {people.map((person) => (
          <button key={person.id} type="button" className="btn tiny" onClick={() => onSelect(person.id)}>
            {person.family ? `${person.name} · ${person.family}` : person.name}
          </button>
        ))}
        {absent.map((person) => <Chip key={person.id}>{person.family ? `${person.name} · ${person.family}` : person.name} ({t(person.left ? 'family.left' : 'family.stone')})</Chip>)}
      </span>
    </p>
  )
}

type TreeNode = {
  id: string
  name: string
  parents?: [string, string]
  spouseId?: string
  hero?: Hero
  grave?: Grave
  departed?: Departed
}

function FamilyTree({ save, house, onSelect, onClose }: { save: GameState; house: string; onSelect: (id: string) => void; onClose: () => void }) {
  const { t } = useTranslation()
  const members = treeNodes(save, house)
  const rows = generationRows(members)
  return (
    <Window title={t('family.tree', { house })} onClose={onClose} small>
      {rows.length === 0 ? <p className="empty">{t('family.emptyTree')}</p> : null}
      {rows.map((row, index) => (
        <div key={row.map((node) => node.id).join('-')} className={index === 0 ? 'tree-row' : 'tree-row next'}>
          {pairCouples(row).map((group) => (
            <div key={group.map((node) => node.id).join('-')} className={group.length > 1 ? 'tree-couple' : 'tree-one'}>
              {group.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  className={node.grave || node.departed ? 'tree-person gone' : 'tree-person'}
                  disabled={node.hero == null}
                  onClick={() => node.hero && onSelect(node.hero.id)}
                >
                  {node.hero ? <Portrait hero={node.hero} /> : node.grave ?? node.departed ? <GraveFace grave={(node.grave ?? node.departed)!} /> : null}
                  <span>{node.name}</span>
                  {node.grave ? <span className="tree-stone">{t('family.stone')}</span> : null}
                  {node.departed ? <span className="tree-stone">{t('family.left')}</span> : null}
                </button>
              ))}
            </div>
          ))}
        </div>
      ))}
    </Window>
  )
}

function treeNodes(save: GameState, house: string): TreeNode[] {
  const nodes = new Map<string, TreeNode>()
  const addHero = (hero: Hero) => {
    if (!nodes.has(hero.id)) {
      nodes.set(hero.id, { id: hero.id, name: hero.name, parents: hero.parents, spouseId: hero.spouseId, hero })
    }
  }
  const addGrave = (grave: Grave) => {
    if (!nodes.has(grave.id)) {
      nodes.set(grave.id, { id: grave.id, name: grave.name, parents: grave.parents, spouseId: grave.spouseId, grave })
    }
  }
  const addDeparted = (departed: Departed) => {
    if (!nodes.has(departed.id)) {
      nodes.set(departed.id, { id: departed.id, name: departed.name, parents: departed.parents, spouseId: departed.spouseId, departed })
    }
  }
  for (const hero of houseMembers(residents(save), house)) {
    addHero(hero)
  }
  for (const hero of [...nodes.values()]) {
    if (!hero.hero) {
      continue
    }
    for (const ancestor of ancestorsOf(save, hero.hero.id)) {
      if (ancestor.hero) {
        addHero(ancestor.hero)
      } else if (ancestor.grave) {
        addGrave(ancestor.grave)
      } else if (ancestor.departed) {
        addDeparted(ancestor.departed)
      }
    }
  }
  for (const grave of save.graveyard) {
    if (grave.spouseId && nodes.has(grave.spouseId)) {
      addGrave(grave)
    }
  }
  // Whoever left town keeps their place, with or without children (2026-12-23).
  for (const departed of save.departed ?? []) {
    if ((departed.family ?? departed.name) === house || (departed.spouseId && nodes.has(departed.spouseId))) {
      addDeparted(departed)
    }
  }
  return [...nodes.values()]
}

export function GraveFace({ grave }: { grave: Pick<Grave, 'id' | 'classId' | 'gender' | 'age' | 'genes'> }) {
  const src = useMemo(() => {
    const face = {
      id: grave.id,
      classId: grave.classId,
      gender: grave.gender ?? 'male',
      age: grave.age ?? 30,
      genes: grave.genes,
    }
    return portraitUrl(face)
  }, [grave])
  return (
    <span className="portrait">
      <img className="portrait-img" src={src} alt="" width={64} height={64} />
    </span>
  )
}

function houseMembers(all: Hero[], house: string): Hero[] {
  const named = all.filter((hero) => hero.family === house || (hero.family == null && hero.name === house))
  const ids = new Set(named.map((hero) => hero.id))
  const spouses = all.filter((hero) => hero.spouseId != null && ids.has(hero.spouseId) && !ids.has(hero.id))
  return [...named, ...spouses]
}

function generationRows(members: TreeNode[]): TreeNode[][] {
  const ids = new Set(members.map((hero) => hero.id))
  const rows: TreeNode[][] = []
  const seen = new Set<string>()
  let current = members.filter((hero) => !hero.parents?.some((parent) => ids.has(parent)))
  while (current.length > 0) {
    const row = current.filter((hero) => !seen.has(hero.id))
    if (row.length === 0) {
      break
    }
    for (const hero of row) {
      seen.add(hero.id)
    }
    rows.push(row)
    const parentIds = new Set(row.map((hero) => hero.id))
    current = members.filter((hero) => hero.parents?.some((parent) => parentIds.has(parent)))
  }
  const left = members.filter((hero) => !seen.has(hero.id))
  if (left.length > 0) {
    rows.push(left)
  }
  return rows
}

function pairCouples(row: TreeNode[]): TreeNode[][] {
  const placed = new Set<string>()
  const groups: TreeNode[][] = []
  for (const hero of row) {
    if (placed.has(hero.id)) {
      continue
    }
    const spouse = hero.spouseId ? row.find((other) => other.id === hero.spouseId) : undefined
    placed.add(hero.id)
    if (spouse && !placed.has(spouse.id)) {
      placed.add(spouse.id)
      groups.push([hero, spouse])
    } else {
      groups.push([hero])
    }
  }
  return groups
}

// Who gets a retiree's piece of gear: a descendant, or the stash (Docs/tavern.md).
function HandDown({ save, hero, item, onAction }: { save: GameState; hero: Hero; item: Gear; onAction: Act }) {
  const { t } = useTranslation()
  const heirs = save.roster.filter((entry) => isHeir(save, entry.id, hero.id) && entry.condition !== 'dead')
  const busy = busyHeroIds(save)
  const give = (toId: string | null) => onAction({ type: 'bequeath', retireeId: hero.id, gearId: item.id, toId })
  return (
    <div className="gear-spares">
      {heirs.length === 0 ? <span className="muted">{t('heirloom.noHeirs')}</span> : null}
      <div className="row">
        {heirs.map((heir) => <button className="btn small" type="button" key={heir.id} disabled={busy.has(heir.id)}
          onClick={() => give(heir.id)}>{heir.name}{busy.has(heir.id) ? ` · ${t('house.busy')}` : ''}</button>)}
        <button className="btn small" type="button" onClick={() => give(null)}>{t('heirloom.stash')}</button>
      </div>
    </div>
  )
}

// Retired heroes: who they were, and the building each one runs.
export function Retirees({ save, onAction, onSelect }: { save: GameState; onAction: Act; onSelect: (id: string) => void }) {
  const { t } = useTranslation()
  const [view, setView] = useState<'people' | 'buildings'>('people')
  return (
    <>
      <h3 className="section-title">{t('retire.title')}</h3>
      <p className="muted">{t('retire.hint', { min: retirementRules.minAge, low: retirementRules.ability.min, high: retirementRules.ability.max, hours: familyRules.ageEveryMs / 3_600_000 })}</p>
      <div className="tabs retire-tabs" role="tablist">
        {(['people', 'buildings'] as const).map((item) => (
          <button key={item} type="button" role="tab" aria-selected={view === item} onClick={() => setView(item)}>{t(`retire.compare.view.${item}`)}</button>
        ))}
      </div>
      {view === 'buildings' ? <><p className="muted small">{t('retire.compare.hint')}</p><PostBoard save={save} onAction={onAction} /></> : <div className="hero-list">
        {save.retirees.map((retiree) => {
          const hero = retiree.hero
          return (
            <div key={hero.id} className="hero-row retiree">
              <Portrait hero={hero} />
              <span className="hero-row-body">
                <button type="button" className="btn tiny" onClick={() => onSelect(hero.id)}>{hero.name}</button>
                <span className="chips">
                  <Chip tone="info">{t(`class.${hero.classId}`)}</Chip>
                  <Chip>{t('hero.age', { age: hero.age })}</Chip>
                  <Chip>{t('ui.level', { level: hero.level })}</Chip>
                  <Chip>{t('retire.since', { year: retiree.retiredYear })}</Chip>
                </span>
                <PostChoice save={save} hero={hero} building={retiree.building} onAction={onAction} />
                <PostFit save={save} hero={hero} building={retiree.building} />
                <SendOff save={save} hero={hero} onAction={onAction} />
              </span>
            </div>
          )
        })}
      </div>}
    </>
  )
}

// Sending a retiree away for good: asks once more, with what the town loses.
function SendOff({ save, hero, onAction }: { save: GameState; hero: Hero; onAction: Act }) {
  const { t } = useTranslation()
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return <button type="button" className="btn tiny send-off-open" onClick={() => setAsking(true)}>{t('retreat.sendOff.action')}</button>
  }
  const { notes, gear } = sendOffNotes(save, hero.id)
  return (
    <div className="send-off" role="group" aria-label={t('retreat.sendOff.ask', { name: hero.name })}>
      <strong>{t('retreat.sendOff.ask', { name: hero.name })}</strong>
      <ul>
        {notes.map((note) => <li key={note} className={note === 'legend' || note === 'expecting' ? 'warn' : undefined}>{t(`retreat.sendOff.note.${note}`)}</li>)}
        {gear > 0 ? <li>{t('retreat.sendOff.gear', { count: gear })}</li> : null}
        <li>{t('retreat.sendOff.forever')}</li>
      </ul>
      <div className="row">
        <button type="button" className="btn small" onClick={() => setAsking(false)}>{t('retreat.sendOff.cancel')}</button>
        <button type="button" className="btn small danger" onClick={() => onAction({ type: 'sendOff', id: hero.id })}>{t('retreat.sendOff.confirm')}</button>
      </div>
    </div>
  )
}

// Which stats the job asks for and how well they do it; without a job, the one that suits them best.
function PostFit({ save, hero, building }: { save: GameState; hero: Hero; building: BuildingId | null }) {
  const { t } = useTranslation()
  const id = building ?? bestPost(save, hero)
  if (!id) return null
  const stats = postStats(id).map((key) => t(`stat.${key}`)).join(' · ')
  return (
    <span className="muted small">
      {building
        ? t('retire.fit', { stats, average: Math.round(postAbility(hero, id)), bonus: t(`retire.bonus.${id}`, { value: bonusValue(id, hero) }), scale: Math.round(postScale(hero, id) * 10) / 10 })
        : t('retire.suits', { building: t(`building.${id}`), stats, average: Math.round(postAbility(hero, id)) })}
    </span>
  )
}

// Percent for multipliers, plain number for the inn's visitor potential.
export function bonusValue(id: BuildingId, hero: Hero): number {
  return shownBonus(hero, id)
}

// Boss tests the hero has lived through (Docs/combat-depth.md 8-4).
function TrialsLine({ hero }: { hero: Hero }) {
  const { t } = useTranslation()
  const tests = TEST_IDS.filter((id) => (hero.trials?.[id] ?? 0) > 0)
  if (!tests.length) return null
  const cap = veteranCap()
  return (
    <p className="trials-line small">
      {tests.map((id) => {
        const count = hero.trials![id]!
        return (
          <span key={id} className={count >= cap ? 'chip good' : 'chip'} title={t('mastery.veteranHint', { percent: Math.round(seasonedOf(hero)[id]! * 100) })}>
            {t('mastery.veteran', { test: t(`intel.threat.${id}.name`), count })}
          </span>
        )
      })}
    </p>
  )
}
