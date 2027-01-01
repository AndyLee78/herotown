import { MayorReportCard } from './mayor'
import { KeeperBar } from './postCompare'
import { LANGUAGES, type Language } from '../languages'
import { inApp } from '../nativeApp'
import { canKeepAwake } from '../screenAwake'
import { openClasses, xpToNext } from '../../core/hero'
import { guildHealable } from '../../core/game'
import { GUILD_AIDS, aidBlock, aidLeft, guildPoints, guildRank, trainingLeftMs, type GuildAid } from '../../core/guildAid'
import { lifeStages } from '../../core/lifeStage'
import { layoutRules } from '../../core/layout'
import { buildingBlock, buildingStepOpen, isOpen, nextBuilding, type StepBlock } from '../../core/unlocks'
import { upgradePreview, type UpgradeLine } from '../../core/upgradePreview'
import { MissedChance, type GoTo } from './advice'
import { potionDetail } from './potionInfo'
import type { CloudStatus } from '../cloud'
import { CloudCard } from './cloudScreens'
import { PostPicker } from './posts'
import { TitleAwards } from './titleBadges'
import { Lock } from 'lucide-react'
import type { TFunction } from 'i18next'
import { IconSheet, UiIcon } from './icons'
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { potionsOwned,
  rewardRules,
  type RewardOption,
  personalityOf,
  POTION_IDS,
  PROMOTION_FREE,
  STAT_KEYS,
  adRules,
  alchemyRules,
  brewTime,
  adsRemaining,
  housing,
  busyHeroIds,
  canDeploy,
  classList,
  isChild,
  firstborn,
  playLeftToGrow,
  drillCaughtUp,
  drillFatigueCut,
  drillGold,
  drillTime,
  trainingRules,
  lessonTime,
  drillXp,
  dungeons,
  enchantTime,
  endgameRules,
  enhanceLimit,
  expeditionSlots,
  fountainLevel,
  fountainNextAt,
  fountainRules,
  fountainWishes,
  festivalScale,
  guildLevel,
  guildRules,
  hallOfFame,
  isLegend,
  familyRules,
  legendBonus,
  legendsRules,
  livingLegends,
  houseRooms,
  magicRules,
  moraleOf,
  moraleRules,
  partyLevel,
  population,
  pupils,
  schoolRules,
  specialLesson,
  specialPlay,
  timeForSpecial,
  seasonKey,
  shrineMorale,
  displayFame,
  displayMorale,
  shrineSlots,
  smithRules,
  timeRules,
  townLevelOf,
  tuition,
  villageRules,
  visitorCap,
  type BuildingId,
  type ClassId,
  type Contract,
  type DungeonReport,
  type GameAction,
  type GameState,
  type Hero,
  type StatKey,
  splitTrinketOrder,
} from '../../core'
import { festivalLeftMs } from './festivalCard'
import { festivalCost, promotionMaterials, type MaterialName } from '../../core/game'
import { gameNow, gameOffset, offsetParts, subscribeGameClock } from '../clock'
import { loadSoundPrefs, saveSoundPrefs, SOUND_NAMES } from '../sound'
import { canReplay } from '../voxel/replay'
import { dungeonPreviewUrl } from '../voxel/portrait'
import { GraveFace, bonusValue } from './heroScreens'
import { DefeatAnalysisCard } from './analysisViews'
import { Bar, Chip, CostList, RareConfirm, VaultCost, takesVault, Portrait, Res, SchoolInfo, VaultAmount, Window, affordable, formatEntry, gearGradeClass, gearNameClass, itemLabel, recipeLabel, useNow, vaultKinds, waitLabel } from './kit'
import { GearOptions, GearTypePicker } from './gearDetails'
import { recipeById, splitOrder } from '../../core/gear'
import type { GearType } from '../../core/types'
import { GearExchange, LootInbox, ReportLoot } from './lootScreens'
import { STASH_PAGE, Storage } from './storageScreen'
import { EnhanceButton, EnhanceCard, EnhanceInfo } from './enhanceCard'
import { FitCard, SalvageButton } from './smithFit'
import { TrinketFitCard } from './magicFit'
import { josa } from '../josa'
import { Graveyard, type HallView } from './graveyard'
import { InvasionCard, InvasionOutcome } from './invasion'
import { EliteMonsters, GiftBadge } from './identity'
import { Monuments, Prosperity } from './lateTown'
import { SpecialRewardChips } from './specialDungeons'
import { VaultSources, type GoSpecial } from './vaultSource'
import { constructionName } from './placement'
import type { useGameNotifications } from '../notifications'

const BattleView = lazy(() => import('../BattleView').then((mod) => ({ default: mod.BattleView })))

type Act = (action: GameAction) => void
type Workshop = keyof GameState['automation']['queues']

export function House({ save, onSelectHero }: { save: GameState; onSelectHero: (id: string) => void }) {
  const { t } = useTranslation()
  const view = houseRooms(save)
  const kinds = ['family', 'parent', 'shared', 'single'] as const
  const groups = kinds.map((kind) => ({ kind, rooms: view.rooms.filter((room) => room.kind === kind) }))
  const busy = busyHeroIds(save)
  const retired = new Set(save.retirees.map(({ hero }) => hero.id))
  const occupant = (hero: Hero) => (
    <button key={hero.id} type="button" className="hero-row house-occupant" onClick={() => onSelectHero(hero.id)}>
      <Portrait hero={hero} />
      <span className="hero-row-body">
        <strong>{hero.name}</strong>
        <span className="chips">
          <Chip>{t('hero.age', { age: hero.age })}</Chip>
          {isChild(hero) ? <Chip>{t('house.child')}</Chip> : null}
          {retired.has(hero.id) ? <Chip>{t('house.retired')}</Chip> : null}
          {busy.has(hero.id) ? <Chip tone="info">{t('house.busy')}</Chip> : null}
          {/* The fallen and the wounded keep their bed (review b1261a7). */}
          {hero.condition === 'dead' || hero.condition === 'injured' || hero.condition === 'critical' ? (
            <Chip tone={hero.condition === 'injured' ? 'warn' : 'bad'}>{t(`condition.${hero.condition}`)}</Chip>
          ) : null}
        </span>
      </span>
    </button>
  )
  return (
    <div className="column">
      <div className="card">
        <div className="chips">
          <Chip>{t('house.beds', { used: view.used, beds: view.beds })}</Chip>
          <Chip>{t('house.free', { count: view.free })}</Chip>
          {/* A single room only comes from an odd bed count: no chip when there is none. */}
          {groups.filter(({ kind, rooms }) => kind !== 'single' || rooms.length > 0).map(({ kind, rooms }) => <Chip key={kind}>{t('house.roomCount', { room: t(`house.${kind}`), count: rooms.length })}</Chip>)}
        </div>
        {view.overflow > 0 ? <p className="banner bad">{t('house.overflow', { count: view.overflow })}</p> : null}
        {/* A full house stops new hires and births (2026-11-30). */}
        {view.free <= 0 ? <p className="banner warn">{t('house.fullHint')}</p> : null}
      </div>
      <div className="house-rooms">
        {groups.flatMap(({ kind, rooms }) => rooms.map((room, index) => {
          const first = room.members[0]
          return (
            <article key={`${kind}-${index}`} className="card">
              <h3 className="section-title">{kind === 'family' && first
                ? t('house.familyName', { name: first.family ?? first.name })
                : t(`house.${kind}`)}</h3>
              <div className="column">
                {room.members.map(occupant)}
                {room.expecting ? <Chip tone="info">{t('house.expecting')}</Chip> : null}
                {Array.from({ length: room.empty }, (_, bed) => <span className="house-vacancy" key={bed}>{t('house.emptyBed')}</span>)}
              </div>
            </article>
          )
        }))}
      </div>
      {view.retirees.length > 0 ? <section>
        <h3 className="section-title">{t('house.retirees')}</h3>
        <div className="house-rooms">{view.retirees.map(occupant)}</div>
      </section> : null}
    </div>
  )
}

// A queued trinket, and the hero it is made for (2026-12-11).
function magicOrderLabel(t: TFunction, save: GameState, order: string): string {
  const { trinketId, heroId } = splitTrinketOrder(order)
  const hero = heroId ? save.roster.find((entry) => entry.id === heroId) : undefined
  const name = t(`item.trinket.${trinketId}`)
  return hero ? t('magicFit.for', { item: name, name: hero.nickname ?? hero.name }) : name
}

// A queued piece, and the hero it is made for.
function smithOrderLabel(t: TFunction, save: GameState, order: string): string {
  const { heroId } = splitOrder(order)
  const hero = heroId ? save.roster.find((entry) => entry.id === heroId) : undefined
  return hero ? t('magicFit.for', { item: recipeLabel(t, order), name: hero.nickname ?? hero.name }) : recipeLabel(t, order)
}

function WorkshopQueue({ save, building, onAction }: { save: GameState; building: Workshop; onAction: Act }) {
  const { t } = useTranslation()
  const queue = save.automation.queues[building]
  const prefix = { smith: 'item', alchemy: 'potion', magic: 'item.trinket' }[building]
  const capacity = save.buildings[building]
  if (capacity === 0) return null
  return (
    <section className="card workshop-queue">
      <h3 className="section-title">{t('automation.queue', { used: queue.length, capacity })}</h3>
      {queue.length > 0 ? (
        <ol className="plain">
          {queue.map((id, index) => (
            <li key={`${id}-${index}`} className="line">
              <span>{t('automation.order', { number: index + 1, name: building === 'smith' ? smithOrderLabel(t, save, id) : building === 'magic' ? magicOrderLabel(t, save, id) : t(`${prefix}.${id}`) })}</span>
              <span className="chips">
                {building === 'smith' ? <VaultCost cost={recipeById(splitOrder(id).recipeId) ?? {}} /> : null}
                <button type="button" className="btn small" onClick={() => onAction({ type: 'dequeue', building, index })}>{t('ui.cancel')}</button>
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  )
}

// Buildable now, then short of resources, then locked by town level, then full.
function buildOrder(save: GameState, building: (typeof villageRules.buildings)[number], level: ReturnType<typeof townLevelOf>): number {
  const current = save.buildings[building.id as BuildingId]
  const cost = building.levels.find((entry) => entry.level === current + 1)
  if (!cost || current >= level.maxBuildingLevel) return 3
  if (level.level < Math.max(building.unlockLevel, cost.town ?? 0) || !buildingStepOpen(save, building.id as BuildingId)) return 2
  return affordable(cost, save) ? 0 : 1
}

// What the next level brings, shown before paying for it (Docs/village.md, 2026-12-08).
function UpgradeInfo({ id, current }: { id: BuildingId; current: number }) {
  const { t } = useTranslation()
  const preview = upgradePreview(id, current)
  const show = (line: UpgradeLine, value: number) => (line.key === 'appraisal' ? appraisalLabel(value / 100, t) : String(value))
  const text = (line: UpgradeLine) => line.key === 'deepScout'
    ? t('upgrade.line.deepScout')
    : t(`upgrade.line.${line.key}`, { value: line.from == null ? show(line, line.to) : `${show(line, line.from)} → ${show(line, line.to)}` })
  const unlock = (kind: string, unlockId: string) => kind === 'recipe' ? recipeLabel(t, unlockId) : kind === 'potion' ? t(`potion.${unlockId}`) : t(`item.trinket.${unlockId}`)
  return (
    <div className="upgrade-preview">
      <span className="upgrade-title">{t(current === 0 ? 'upgrade.titleBuild' : 'upgrade.title', { level: preview.level })}</span>
      <ul>
        {preview.lines.map((line) => <li key={line.key}>{text(line)}</li>)}
        {preview.unlocks.length > 0 ? (
          <li>{t('upgrade.unlock', { names: preview.unlocks.map((entry) => unlock(entry.kind, entry.id)).join(', ') })}</li>
        ) : null}
        <li className="muted">{t('upgrade.fame', { value: preview.fame })}</li>
      </ul>
    </div>
  )
}

export function Town({
  save,
  onAction,
  busy,
  onWatch,
  onAlchemy,
  onMagic,
  onTraining,
  onSchool,
  onGuild,
  onMarket,
  onTavern,
  onLegends,
  onSpring,
  onRetreat,
  onFestival,
  onSelectHero,
  onSpecial,
}: {
  save: GameState
  onAction: Act
  busy: boolean
  onWatch: () => void
  onAlchemy: () => void
  onMagic: () => void
  onTraining: () => void
  onSchool: () => void
  onGuild: () => void
  onMarket: () => void
  onTavern: () => void
  onLegends: () => void
  onSpring: () => void
  onRetreat: () => void
  onFestival: () => void
  onSelectHero: (id: string) => void
  onSpecial?: GoSpecial
}) {
  const { t } = useTranslation()
  const [census, setCensus] = useState(false)
  const level = townLevelOf(save)
  const people = population(save)
  const kids = save.roster.filter(isChild).sort((a, b) => b.age - a.age)
  const adults = save.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead')
  const villageMorale = adults.length > 0 ? Math.round(adults.reduce((total, hero) => total + moraleOf(hero), 0) / adults.length) : '—'
  const next = villageRules.levels.find((entry) => entry.level === level.level + 1)
  const now = useNow(save.construction != null || save.invasion != null)
  const lodge = save.construction?.lodge ? save.layout.lodges.find((entry) => entry.id === save.construction?.lodge) : undefined
  const total = lodge
    ? layoutRules.lodges.kinds[lodge.kind].ms
    : save.construction
      ? villageRules.buildings.find((b) => b.id === save.construction?.id)?.levels.find((l) => l.level === save.buildings[save.construction!.id] + 1)?.ms ?? 1
      : 1
  return (
    <>
      <div className="card summary">
        <div>
          <strong className="name">{t('town.level', { level: level.level })}</strong>
          <span className="fame">
            <Res kind="fame" amount={next ? `${save.fame}/${next.fame}` : save.fame} light />
            {next ? <Bar value={save.fame} max={next.fame} tone="warn" /> : null}
          </span>
          {next && next.level > PROMOTION_FREE && save.fame >= next.fame ? <Chip tone="warn">{t('promotion.waiting')}</Chip> : null}
        </div>
        <span className="chips">
          <Chip>
            {t('town.beds', { used: housing(save).common.used, count: housing(save).common.total })}
            {kids.length > 0 ? ` ${t('family.withChildren', { count: kids.length })}` : ''}
          </Chip>
          {/* Census, hall, morale and festival join as their steps open (Docs/unlock.md). */}
          {isOpen(save, 'family') ? (
            <button type="button" className="chip" onClick={() => setCensus(true)}>
              {t('family.population')}
            </button>
          ) : null}
          {isOpen(save, 'legends') || save.buildings.legends > 0 || save.graveyard.length > 0 ? (
            <button type="button" className="chip" onClick={onLegends}>
              {t('family.hall')}
            </button>
          ) : null}
          <Chip>{t('town.parties', { count: expeditionSlots(save.buildings.guild) })}</Chip>
          <Chip>{t('town.visitors', { count: visitorCap(save.buildings.inn) })}</Chip>
          {isOpen(save, 'morale') ? <Chip>{t('morale.village', { value: villageMorale })}</Chip> : null}
          {save.buildings.guild > 0 ? (
            <Chip tone={save.guild && save.guild.seasonal.length > 0 && save.guild.seasonal.every((c) => c.done) ? 'good' : 'info'}>
              {t('town.contracts', {
                done: save.guild?.seasonal.filter((c) => c.done).length ?? 0,
                count: save.guild?.seasonal.length || guildLevel(save.buildings.guild).contracts,
              })}
            </Chip>
          ) : null}
        </span>
        {isOpen(save, 'festival') ? <button type="button" className="btn gold small" onClick={onFestival}>{t('morale.festival.open')}</button> : null}
      </div>

      <InvasionCard save={save} now={now} onAction={onAction} />
      {!next ? <Prosperity save={save} onAction={onAction} /> : level.level >= PROMOTION_FREE ? <Promotion save={save} onAction={onAction} /> : null}

      {save.construction ? (
        <div className="card building-now">
          <UiIcon name="town" size={22} />
          <div className="grow">
            <strong>{t('town.building', { name: constructionName(save, t), time: waitLabel(save.construction.finishAt - now) })}</strong>
            <Bar value={total - (save.construction.finishAt - now)} max={total} tone="info" />
          </div>
          <button type="button" className="btn ad small" disabled={busy} onClick={onWatch}>
            {t('action.adConstruction', { left: adsRemaining(save, 'construction', gameNow()), cap: adRules.construction.daily, minutes: Math.round(adRules.construction.shortenMs / 60_000) })}
          </button>
          {import.meta.env.DEV ? (
            <button type="button" className="btn small" onClick={() => onAction({ type: 'finishBuild', now: gameNow() })}>
              {t('action.finishNow')}
            </button>
          ) : null}
        </div>
      ) : (
        <p className="banner">{t('town.slotFree')}</p>
      )}

      {/* What can be built comes first; full or locked buildings last (UX pass 2026-11-30). */}
      <div className="grid">
        {/* Buildings join the list as the chain opens them; the next one shows faintly (Docs/unlock.md). */}
        {[...villageRules.buildings].filter((building) => buildingStepOpen(save, building.id as BuildingId) || nextBuilding(save) === building.id).sort((a, b) => buildOrder(save, a, level) - buildOrder(save, b, level)).map((building) => {
          const id = building.id as BuildingId
          const current = save.buildings[id]
          const cost = building.levels.find((entry) => entry.level === current + 1)
          const requiredTown = Math.max(building.unlockLevel, cost?.town ?? 0)
          const soon = !buildingStepOpen(save, id)
          const locked = level.level < requiredTown || soon
          const capped = !cost || current >= level.maxBuildingLevel
          const disabled = locked || capped || save.construction != null || !cost || !affordable(cost, save)
          return (
            <article key={id} className={locked ? 'card building locked' : 'card building'}>
              <div className="card-top">
                <strong className="name">{t(`building.${id}`)}</strong>
                <Chip tone={current > 0 ? 'good' : undefined}>{t('ui.level', { level: current })}</Chip>
              </div>
              <p className="muted">{t(`buildingHint.${id}`)}</p>
              {id === 'fountain' ? <FountainFacts save={save} /> : null}
              {(() => {
                // These two have no screen of their own, so their keeper is changed here (2026-12-23).
                if (id === 'hall' || id === 'fountain') return <KeeperBar save={save} building={id} onAction={onAction} />
                const keeper = save.retirees.find((retiree) => retiree.building === id)
                return keeper ? (
                  <Chip tone="good">
                    {t('retire.keeper', { name: keeper.hero.name })} · {t(`retire.bonus.${id}`, { value: bonusValue(id, keeper.hero) })}
                  </Chip>
                ) : null
              })()}
              {locked ? (
                <p className="locked-note">
                  <Lock size={14} /> {soon ? <BlockText block={buildingBlock(save, id, gameNow())} building={id} /> : t('town.locked', { level: requiredTown })}
                </p>
              ) : capped ? (
                <p className="muted">{t('town.maxed')}</p>
              ) : null}
              {cost && (locked || !capped) ? <UpgradeInfo id={id} current={current} /> : null}
              {cost && (locked || !capped) ? <CostList cost={cost} save={save} /> : null}
              {cost && (locked || !capped) ? <VaultSources cost={cost} save={save} onGo={onSpecial} /> : null}
              <button type="button" className="btn primary" disabled={disabled} onClick={() => onAction({ type: 'build', id, now: gameNow() })}>
                {current === 0 ? t('action.construct') : t('action.upgrade')}
              </button>
              {id === 'alchemy' && current > 0 ? (
                <button type="button" className="btn" onClick={onAlchemy}>
                  {t('alchemy.open')}
                </button>
              ) : null}
              {id === 'magic' && current > 0 ? (
                <button type="button" className="btn" onClick={onMagic}>
                  {t('magic.open')}
                </button>
              ) : null}
              {id === 'training' && current > 0 ? (
                <button type="button" className="btn" onClick={onTraining}>
                  {t('training.open')}
                </button>
              ) : null}
              {id === 'school' && current > 0 ? (
                <button type="button" className="btn" onClick={onSchool}>{t('school.open')}</button>
              ) : null}
              {id === 'guild' && current > 0 ? (
                <button type="button" className="btn" onClick={onGuild}>
                  {t('guild.open')}
                </button>
              ) : null}
              {id === 'market' && current > 0 ? (
                <button type="button" className="btn" onClick={onMarket}>{t('market.open')}</button>
              ) : null}
              {id === 'tavern' && current > 0 ? (
                <button type="button" className="btn" onClick={onTavern}>{t('tavern.open')}</button>
              ) : null}
              {id === 'retreat' && current > 0 ? (
                <button type="button" className="btn" onClick={onRetreat}>{t('retreat.open')}</button>
              ) : null}
              {id === 'spring' && current > 0 ? (
                <button type="button" className="btn" onClick={onSpring}>{t('spring.open')}</button>
              ) : null}
              {id === 'temple' && current > 0 ? (
                <label className="toggle">
                  <input type="checkbox" role="switch" checked={save.automation.care} onChange={(event) => onAction({ type: 'automation', care: event.currentTarget.checked })} />
                  {t('automation.care')}
                </label>
              ) : null}
            </article>
          )
        })}
      </div>
      {census ? (
        <Window title={t('family.population')} onClose={() => setCensus(false)} small>
          <table className="census">
            <thead>
              <tr>
                <th />
                <th>{t('gender.male')}</th>
                <th>{t('gender.female')}</th>
              </tr>
            </thead>
            <tbody>
              {lifeStages.map((band) => (
                <tr key={band.id}>
                  <th>{t(`family.band.${band.id}`)}</th>
                  <td>{people.bands[band.id]?.male ?? 0}</td>
                  <td>{people.bands[band.id]?.female ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <span className="chips">
            <Chip>{t('family.marriedCount', { count: people.married })}</Chip>
            <Chip>{t('family.singleCount', { count: people.single })}</Chip>
            <Chip>
              {t('family.beds', { used: people.beds.used, total: people.beds.total })}
              {kids.length > 0 ? ` ${t('family.withChildren', { count: kids.length })}` : ''}
            </Chip>
          </span>
          {kids.length > 0 ? (
            <>
              <h3 className="section-title">{t('family.kids')}</h3>
              <div className="hero-list">
                {kids.map((kid) => (
                  <button key={kid.id} type="button" className="hero-row" onClick={() => onSelectHero(kid.id)}>
                    <Portrait hero={kid} />
                    <span className="hero-row-body">
                      <strong>{kid.name}</strong>
                      <GiftBadge hero={kid} compact />
                      <span className="chips">
                        <Chip>{t('family.kidAge', { age: kid.age })}</Chip>
                        <Chip tone="info">{t('family.kidYears', { hours: hoursUntilGrown(save, kid) })}</Chip>
                      </span>
                      {parentNames(save, kid) ? <span className="muted">{t('family.kidParents', { names: parentNames(save, kid) })}</span> : null}
                      <SchoolInfo hero={kid} />
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </Window>
      ) : null}
      <Monuments save={save} onAction={onAction} />
      <LootInbox save={save} onAction={onAction} />
      {Object.values(save.vault).some((amount) => amount > 0) ? (
        <div className="card column">
          <strong>{t('special.vault')}</strong>
          <div className="chips">{vaultKinds.map((kind) => <VaultAmount key={kind} kind={kind} amount={save.vault[kind]} />)}</div>
        </div>
      ) : null}
    </>
  )
}

export function School({ save, onAction }: { save: GameState; onAction: Act }) {
  const { t } = useTranslation()
  // One form at a time: a child's career or their special lesson.
  const [editing, setEditing] = useState<{ id: string; form: 'career' | 'special' } | null>(null)
  const level = save.buildings.school
  const children = save.roster.filter((hero) => isChild(hero) && hero.age >= schoolRules.minAge && hero.condition !== 'dead')
  const students = pupils(save)
  const available = children.filter((hero) => !hero.school)
  const first = firstborn(save)?.id
  const lessonHours = schoolRules.special.durationMs / 3_600_000
  return (
    <>
      <div className="banner">
        <span>{t('school.tuition', { hours: familyRules.ageEveryMs / 3_600_000 })}</span>
        <Res kind="gold" amount={tuition(save)} />
      </div>
      {level === 0 ? <p className="muted">{t('result.noSchool')}</p> : null}
      <table className="school-effects">
        <thead><tr><th scope="col">{t('school.level')}</th><th scope="col">{t('school.potential')}</th><th scope="col">{t('school.specialGain')}</th></tr></thead>
        <tbody>{schoolRules.potentialPerSeason.map((gain, index) => (
          <tr key={index} aria-current={level === index + 1 ? 'true' : undefined}>
            <th scope="row">{t('ui.level', { level: index + 1 })}</th>
            <td>+{gain}</td><td>+{schoolRules.special.gain[index]}</td>
          </tr>
        ))}</tbody>
      </table>
      <p className="muted">{t('school.specialHint', { hours: lessonHours })}</p>
      {first ? <p className="muted">{t('school.firstborn', { count: familyRules.firstborn.lessonsPerTurn })}</p> : null}
      <p className="muted">{t('school.careerHint', { count: schoolRules.careerSeasons })}</p>
      {([['school.students', students], ['school.eligible', available]] as const).map(([title, kids]) => (
        <section key={title}>
          <h3 className="section-title">{t(title, { age: schoolRules.minAge })}</h3>
          {kids.length === 0 ? <p className="muted">{t('school.empty')}</p> : null}
          {kids === available && kids.length > 1 && level > 0 ? (
            <button type="button" className="btn primary small" style={{ marginBottom: 10 }} onClick={() => {
              onAction({ type: 'enrollAll' })
              setEditing(null)
            }}>{t('school.enrollAll', { count: kids.length })}</button>
          ) : null}
          <div className="column">{kids.map((hero) => {
            const seasons = hero.school?.seasons ?? 0
            // Lessons count toward a career only once one is chosen.
            const remaining = hero.school?.career ? schoolRules.careerSeasons - seasons : 0
            const special = hero.school?.special
            const late = hero.school != null && !special && !timeForSpecial(save, hero)
            const form = editing?.id === hero.id && level > 0 ? editing.form : null
            return (
              <article key={hero.id} className="card">
                <div className="card-top">
                  <Portrait hero={hero} />
                  <div>
                    <strong>{hero.name}</strong>
                    <div className="chips">
                      <Chip>{t('hero.age', { age: hero.age })}</Chip>
                      <Chip>{t('family.kidYears', { hours: hoursUntilGrown(save, hero) })}</Chip>
                      {first === hero.id ? <Chip tone="good">{t('family.firstborn')}</Chip> : null}
                      {hero.school ? <Chip>{t('school.attended', { count: seasons })}</Chip> : null}
                    </div>
                    {hero.school ? <SchoolInfo hero={hero} /> : null}
                  </div>
                </div>
                {remaining > 0 ? <p className="muted">{t('school.remaining', { count: remaining })}</p> : null}
                {special ? <div className="column">
                  <div className="chips"><Chip tone="info">{t('school.specialNow', { stat: t(`stat.${special.stat}`), gain: special.gain, time: waitLabel(specialPlay(save, hero, special.left)) })}</Chip></div>
                  <Bar value={schoolRules.special.durationMs - special.left} max={schoolRules.special.durationMs} />
                </div> : null}
                {late ? <p className="muted">{t('school.specialLate', { hours: Number((specialPlay(save, hero, schoolRules.special.durationMs) / 3_600_000).toFixed(1)) })}</p> : null}
                <div className="row">
                  <button type="button" className="btn small" disabled={level === 0} onClick={() => setEditing({ id: hero.id, form: 'career' })}>
                    {t(hero.school ? 'school.edit' : 'school.enroll')}
                  </button>
                  {hero.school && !special ? <button type="button" className="btn small" disabled={level === 0 || late} onClick={() => setEditing({ id: hero.id, form: 'special' })}>{t('school.special')}</button> : null}
                  {hero.school ? <button type="button" className="btn small" onClick={() => {
                    onAction({ type: 'unenroll', heroId: hero.id })
                    setEditing(null)
                  }}>{t('school.leave')}</button> : null}
                </div>
                {form === 'career' ? <CareerForm key={hero.id} hero={hero} onCancel={() => setEditing(null)} onSave={(career) => {
                  onAction({ type: 'enroll', heroId: hero.id, career })
                  setEditing(null)
                }} /> : null}
                {form === 'special' && hero.school && !special && !late ? <SpecialForm key={hero.id} save={save} hero={hero} onCancel={() => setEditing(null)} onStart={(stat) => {
                  onAction({ type: 'specialLesson', heroId: hero.id, stat })
                  setEditing(null)
                }} /> : null}
              </article>
            )
          })}</div>
        </section>
      ))}
    </>
  )
}

function CareerForm({ hero, onSave, onCancel }: { hero: Hero; onSave: (career: ClassId | null) => void; onCancel: () => void }) {
  const { t } = useTranslation()
  const [career, setCareer] = useState<ClassId | ''>(hero.school?.career ?? '')
  return (
    <div className="column">
      <label className="field">{t('school.career')}
        <select value={career} onChange={(event) => setCareer(event.target.value as ClassId | '')}>
          <option value="">{t('school.noCareer', { name: t(`class.${hero.classId}`) })}</option>
          {classList.filter((klass) => !klass.bloodline && (!klass.femaleOnly || hero.gender === 'female') && (klass.id !== hero.classId || klass.id === career)).map(({ id }) => <option key={id} value={id}>{t(`class.${id}`)}</option>)}
        </select>
      </label>
      <div className="row">
        <button type="button" className="btn primary small" onClick={() => onSave(career || null)}>{t(hero.school ? 'school.save' : 'school.enroll')}</button>
        <button type="button" className="btn small" onClick={onCancel}>{t('ui.cancel')}</button>
      </div>
    </div>
  )
}

// A special lesson: pick a stat, pay, and it rises when the time is up (2026-12-20).
function SpecialForm({ save, hero, onStart, onCancel }: { save: GameState; hero: Hero; onStart: (stat: StatKey) => void; onCancel: () => void }) {
  const { t } = useTranslation()
  const [stat, setStat] = useState<StatKey>('str')
  const { gold, gain } = specialLesson(save)
  return (
    <div className="column">
      <label className="field">{t('school.specialStat')}
        <select value={stat} onChange={(event) => setStat(event.target.value as StatKey)}>
          {STAT_KEYS.map((key) => <option key={key} value={key}>{t(`stat.${key}`)} {hero.potentials[key]} → {hero.potentials[key] + gain}</option>)}
        </select>
      </label>
      <p className="muted">{t('school.specialBase')}</p>
      <div className="row">
        <button type="button" className="btn primary small" disabled={save.gold < gold} onClick={() => onStart(stat)}>{t('school.specialStart')} <Res kind="gold" amount={gold} /></button>
        <button type="button" className="btn small" onClick={onCancel}>{t('ui.cancel')}</button>
      </div>
      {save.gold < gold ? <p className="muted">{t('result.poor')}</p> : null}
    </div>
  )
}

export function Festival({ save, onAction, onClose }: { save: GameState; onAction: Act; onClose: () => void }) {
  const { t } = useTranslation()
  const season = save.calendar.season
  const held = save.festival?.season === seasonKey(save.calendar)
  const cost = festivalCost(save)
  const rules = moraleRules.festival
  const scale = festivalScale(save)
  const effect = t(`morale.festival.${season}.effect`, {
    multiplier: Number((rules.bondBoost * scale).toFixed(2)),
    percent: rules.xpShare * 100,
    ...rules.harvest,
    bonus: rules.memorial,
    base: moraleRules.base,
  })
  return (
    <Window title={t(`morale.festival.${season}.name`)} onClose={onClose} small>
      <p>{t('morale.festival.common', { morale: Math.round(rules.morale * scale), fame: rules.fame })}</p>
      {scale > 1 ? <p className="muted">{t('tavern.hosted', { scale })}</p> : null}
      <p>{effect}</p>
      {held ? <FestivalLeft save={save} /> : null}
      <div className="row">
        <Res kind="gold" amount={cost} />
        <button type="button" className="btn gold" disabled={held || save.gold < cost} onClick={() => onAction({ type: 'festival' })}>
          {t(held ? 'morale.festival.held' : 'morale.festival.open')}
        </button>
      </div>
      {!held && save.gold < cost ? <p className="muted">{t('result.poor')}</p> : null}
    </Window>
  )
}

function FestivalLeft({ save }: { save: GameState }) {
  const { t } = useTranslation()
  useNow(true)
  return <p className="banner">{t('morale.festival.badge.left', { time: waitLabel(festivalLeftMs(save, gameNow())) })}</p>
}

// Hours of play until a child may go out (people age only while playing, Docs/generations.md).
function hoursUntilGrown(save: GameState, hero: Hero): number {
  return Math.ceil(playLeftToGrow(save, hero) / 3_600_000)
}

function parentNames(save: GameState, hero: Hero): string {
  const everyone = [...save.roster, ...save.retirees.map((retiree) => retiree.hero), ...save.graveyard, ...(save.departed ?? [])]
  return (hero.parents ?? []).flatMap((id) => everyone.find((entry) => entry.id === id)?.name ?? []).join(', ')
}

// Children who just came of age join the hero lists with a welcome (Docs/tasks.md 50).
// Picking a reward for a won trip, one waiting choice at a time (2026-11-30).
export function RewardPicker({ save, onPick, onClose }: { save: GameState; onPick: (id: string, index: number) => void; onClose: () => void }) {
  const { t } = useTranslation()
  const queue = save.rewardChoices ?? []
  const choice = queue[0]
  if (!choice) {
    return null
  }
  const label = (option: RewardOption): { title: string; detail: string; icon: ReactNode } => {
    switch (option.kind) {
      case 'gold':
        return { title: t('reward.gold'), detail: `+${option.amount}`, icon: <Res kind="gold" amount={option.amount} /> }
      case 'material':
        return { title: t('reward.material', { material: t(`material.${option.material}`) }), detail: `+${option.amount}`, icon: <Res kind={option.material} amount={option.amount} /> }
      case 'xp':
        return { title: t('reward.xp'), detail: t('reward.xpDetail', { xp: option.amount, count: choice.heroIds.length }), icon: <UiIcon name="roster" size={28} /> }
      case 'potion':
        return { title: t('reward.potion', { potion: t(`potion.${option.potionId}`) }), detail: `×${option.count} · ${t(`potion.hint.${option.potionId}`)}`, icon: <UiIcon name="alchemy" size={28} /> }
      case 'gear':
        return { title: t('reward.gear'), detail: itemLabel(t, option.gear, 'warrior'), icon: <UiIcon name="smith" size={28} /> }
      case 'valor':
        return { title: t('reward.valor'), detail: `+${option.amount}`, icon: <UiIcon name="town" size={28} /> }
    }
  }
  return (
    <Window title={t('reward.title', { left: queue.length, cap: rewardRules.maxPending })} onClose={onClose} small>
      <p className="muted">{t('reward.lead', { dungeon: t(`dungeon.${choice.dungeonId}.name`) })}</p>
      <div className="reward-cards">
        {choice.options.map((option, index) => {
          const shown = label(option)
          return (
            <button key={index} type="button" className={option.kind === 'valor' ? 'card reward-card rare' : 'card reward-card'} onClick={() => onPick(choice.id, index)}>
              <span className="reward-icon">{shown.icon}</span>
              <strong>{shown.title}</strong>
              <span className="muted">{shown.detail}</span>
            </button>
          )
        })}
      </div>
      <p className="muted">{t('reward.later', { cap: rewardRules.maxPending })}</p>
    </Window>
  )
}

// The village's first hero, introduced once (2026-11-30).
export function FirstHero({ save, onView, onClose }: { save: GameState; onView: (id: string) => void; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const hero = save.roster.find((entry) => entry.id === save.firstHero)
  if (!hero) {
    return null
  }
  const korean = i18n.language.startsWith('ko')
  const personality = personalityOf(hero)
  return (
    <Window title={t('firstHero.title')} onClose={onClose} small>
      <div className="first-hero column">
        <div className="card-top">
          <Portrait hero={hero} />
          <div className="grow">
            <strong>{t('firstHero.lead', { name: korean ? josa(hero.name, '이') : hero.name })}</strong>
            <span className="chips">
              <Chip tone="info">{t(`class.${hero.classId}`)}</Chip>
              <Chip>{t(`personality.names.${personality}`)}</Chip>
              {hero.gift ? <Chip tone="warn">{t(`gift.${hero.gift}.name`)}</Chip> : null}
            </span>
          </div>
        </div>
        <p className="muted">{t(`personality.descriptions.${personality}`)}</p>
        {hero.gift ? <p>{t('firstHero.gift', { gift: t(`gift.${hero.gift}.name`), description: t(`gift.${hero.gift}.description`) })}</p> : null}
        <p>{t('firstHero.hint')}</p>
        <div className="row">
          <button type="button" className="btn" onClick={() => onView(hero.id)}>{t('firstHero.view')}</button>
          <button type="button" className="btn primary" onClick={onClose}>{t('firstHero.ok')}</button>
        </div>
      </div>
    </Window>
  )
}

export function ComingOfAge({ save, onView, onClose }: { save: GameState; onView: (id: string) => void; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const grown = save.comingOfAge.flatMap((id) => save.roster.find((hero) => hero.id === id) ?? [])
  if (grown.length === 0) {
    return null
  }
  const korean = i18n.language.startsWith('ko')
  return (
    <Window title={t('family.comingOfAge')} onClose={onClose} small>
      <div className="hero-list">
        {grown.map((hero) => (
          <article key={hero.id} className="hero-row">
            <Portrait hero={hero} />
            <span className="hero-row-body">
              <strong>{t('family.grownUp', { name: korean ? josa(hero.name, '이') : hero.name, age: hero.age })}</strong>
              <span className="chips">
                <Chip tone="info">{t(`class.${hero.classId}`)}</Chip>
                <Chip>{t('ui.level', { level: hero.level })}</Chip>
              </span>
            </span>
            <button type="button" className="btn small" onClick={() => onView(hero.id)}>
              {t('family.viewHero')}
            </button>
          </article>
        ))}
      </div>
      <div className="row">
        <button type="button" className="btn primary" onClick={onClose}>
          {t('family.welcomeOk')}
        </button>
      </div>
    </Window>
  )
}

// The hall of fame's two tabs (2026-12-24): the legends, and everyone who died.
// Until its step opens (Docs/unlock.md) only the graveyard shows.
export function HallScreen({ save, view, onView, graveId, onGrave, onHero, onAction }: { save: GameState; view: HallView; onView: (view: HallView) => void; graveId: string | null; onGrave: (id: string | null) => void; onHero: (id: string) => void; onAction: Act }) {
  const { t } = useTranslation()
  const graves = <Graveyard save={save} graveId={graveId} onGrave={onGrave} onHero={onHero} />
  if (!isOpen(save, 'legends') && save.buildings.legends === 0) return graves
  return (
    <div className="column">
      <div className="tabs" role="tablist" aria-label={t('family.hall')}>
        {(['legends', 'graves'] as const).map((item) => (
          <button key={item} type="button" role="tab" aria-selected={view === item} onClick={() => onView(item)}>
            {t(`legends.tab.${item}`)}{item === 'graves' && save.graveyard.length ? ` ${save.graveyard.length}` : ''}
          </button>
        ))}
      </div>
      {view === 'graves' ? graves : <Legends save={save} onAction={onAction} />}
    </div>
  )
}

function Legends({ save, onAction }: { save: GameState; onAction: Act }) {
  const { t } = useTranslation()
  const dead = hallOfFame(save).map((grave) => ({ kind: 'grave' as const, person: grave }))
  const living = livingLegends(save).map((hero) => ({ kind: 'living' as const, person: hero }))
  const groups = new Map<string, Array<(typeof dead)[number] | (typeof living)[number]>>()
  for (const entry of [...dead, ...living]) {
    const family = entry.person.family ?? entry.person.name
    const group = groups.get(family) ?? []
    group.push(entry)
    groups.set(family, group)
  }
  const onDisplay = save.shrine?.gear ?? []
  const slots = shrineSlots(save)
  // The pieces that lift spirits most come first (2026-12-21).
  const stash = save.stash.filter((gear) => gear.heirloom).sort((a, b) => displayMorale(b) - displayMorale(a))
  // What the hall is for and how a hero becomes a legend (2026-12-11): the
  // screen opened on the table with no word on either.
  const firstLegendDungeons = dungeons.filter((dungeon) => dungeon.tier === familyRules.legendTier && !('special' in dungeon && dungeon.special))
  const qualified = save.roster.filter((hero) => hero.condition !== 'dead' && isLegend(hero))
  return (
    <div className="column">
      <p className="banner">{t('legends.about')}</p>
      <details className="fold" open={groups.size === 0}>
        <summary>{t('legends.howTitle')}</summary>
        <ul className="plain legends-how">
          <li>{t('legends.howQualify', { level: familyRules.legendLevel, dungeons: firstLegendDungeons.map((dungeon) => t(`dungeon.${dungeon.id}.name`)).join(', ') })}</li>
          <li>{t('legends.howEnter')}</li>
          <li>{t('legends.howRetire')}</li>
          <li>{t('legends.howGains')}</li>
          <li>{t('legends.howHeirloom')}</li>
        </ul>
        <p className="muted">{qualified.length ? t('legends.qualified', { names: qualified.map((hero) => hero.name).join(', ') }) : t('legends.noneQualified')}</p>
      </details>
      <table className="school-effects legends-effects">
        <thead><tr>{(['level', 'potential', 'cap', 'attack', 'slots'] as const).map((key) => <th scope="col" key={key}>{t(`legends.${key}`)}</th>)}</tr></thead>
        <tbody>{[familyRules.legendPotential, ...legendsRules.legendPotential].map((gain, level) => (
          <tr key={level} aria-current={save.buildings.legends === level ? 'true' : undefined}>
            <th scope="row">{level === 0 ? t('legends.unbuilt') : t('ui.level', { level })}</th>
            <td>+{gain}</td><td>{level === 0 ? familyRules.legendPotentialMax : legendsRules.legendPotentialMax[level - 1]}</td>
            <td>{level === 0 ? '—' : `+${Math.round(100 * legendsRules.blessing[level - 1]!)}%`}</td>
            <td>{level === 0 ? '—' : legendsRules.shrineSlots[level - 1]}</td>
          </tr>
        ))}</tbody>
      </table>
      {groups.size === 0 ? <p className="empty">{t('family.hallEmpty')}</p> : null}
      {[...groups.entries()].map(([family, entries]) => (
        <section key={family}>
          <h3 className="section-title">{family} <Chip tone="good">{t('legends.familyBonus', { bonus: legendBonus(save, family) })}</Chip></h3>
          {entries.map((entry) => {
            const person = entry.person
            return <article key={person.id} className="grave legend">
              {entry.kind === 'living' ? <Portrait hero={entry.person} /> : <GraveFace grave={entry.person} />}
              <span className="hero-row-body">
                <strong>{person.name}</strong>
                <span className="chips">
                  <Chip tone="info">{t(`class.${person.classId}`)}</Chip>
                  <Chip>{t('ui.level', { level: person.level })}</Chip>
                  {entry.kind === 'living' ? <Chip tone="good">{t('legends.living')}</Chip> : null}
                </span>
                <span className="muted">{person.clears.length ? person.clears.map((id) => t(`dungeon.${id}.name`, { defaultValue: id })).join(', ') : t('family.noClears')}</span>
              </span>
            </article>
          })}
        </section>
      ))}
      {slots > 0 ? <section>
        <h3 className="section-title">{t('legends.display', { used: onDisplay.length, slots })}</h3>
        <p className="muted">{t('legends.displayHint', { current: shrineMorale(save) })}</p>
        {onDisplay.length === 0 ? <p className="muted">{t('legends.noDisplay')}</p> : null}
        <ul className="plain">{onDisplay.map((gear) => <li key={gear.id} className="line">
          <div className="column gear-entry"><span className={gearNameClass(gear)}>{itemLabel(t, gear, 'warrior')}</span><GearOptions item={gear} /><span className="muted small">{t('legends.worth', { morale: displayMorale(gear) })}</span></div>
          <button type="button" className="btn small" onClick={() => onAction({ type: 'unshrine', gearId: gear.id })}>{t('legends.withdraw')}</button>
        </li>)}</ul>
        <h3 className="section-title">{t('legends.spare')}</h3>
        {stash.length === 0 ? <p className="muted">{t('legends.noSpare')}</p> : null}
        <ul className="plain">{stash.map((gear) => <li key={gear.id} className="line">
          <div className="column gear-entry"><span className={gearNameClass(gear)}>{itemLabel(t, gear, 'warrior')}</span><GearOptions item={gear} /><span className="muted small">{displayFame(save, gear) > 0 ? t('legends.worthFirst', { morale: displayMorale(gear), fame: displayFame(save, gear) }) : t('legends.worth', { morale: displayMorale(gear) })}</span></div>
          <button type="button" className="btn small" disabled={onDisplay.length >= slots} onClick={() => onAction({ type: 'enshrine', gearId: gear.id })}>{t('legends.place')}</button>
        </li>)}</ul>
      </section> : null}
    </div>
  )
}

function chancePercent(chance: number): number {
  return Math.round(chance * 1000) / 10
}

function FountainFacts({ save }: { save: GameState }) {
  const { t } = useTranslation()
  const rule = fountainLevel(save.buildings.fountain)
  const next = fountainRules.levels.find((entry) => entry.level === save.buildings.fountain + 1)
  const jackpot = save.fountain.lastJackpot
  return (
    <>
      <p className="muted">
        {t('fountain.now', { seconds: rule.intervalMs / 1000, cap: rule.cap, gold: rule.gold, chance: chancePercent(rule.jackpotChance) })}
      </p>
      {next ? (
        <p className="muted">
          {t('fountain.next', { seconds: next.intervalMs / 1000, cap: next.cap, gold: next.gold, chance: chancePercent(next.jackpotChance) })}
        </p>
      ) : null}
      {jackpot ? (
        <p>{t('fountain.lastJackpot', { year: jackpot.year, season: t(`season.${jackpot.season}`), gold: jackpot.gold })}</p>
      ) : (
        <p className="muted">{t('fountain.noJackpot')}</p>
      )}
    </>
  )
}

export function WishButton({ save, onWish, coins }: { save: GameState; onWish: () => void; coins: { id: number; amount: number; jackpot: boolean }[] }) {
  const { t } = useTranslation()
  const now = useNow(true)
  const rule = fountainLevel(save.buildings.fountain)
  const wishes = fountainWishes(save, now)
  const nextAt = fountainNextAt(save, now)
  const progress = nextAt == null ? 1 : 1 - Math.min(1, Math.max(0, (nextAt - now) / rule.intervalMs))
  const radius = 16
  const circumference = 2 * Math.PI * radius
  return (
    <button type="button" className="wish-button" onClick={onWish} aria-label={t('fountain.wish', { count: wishes })}>
      <svg className="wish-ring" viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r={radius} />
        <circle cx="20" cy="20" r={radius} strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress)} />
      </svg>
      <span className="wish-mark">✦</span>
      {wishes > 0 ? <span className="badge">{wishes}</span> : null}
      {coins.map((coin) => (
        <span key={coin.id} className={coin.jackpot ? 'coin-fly jackpot' : 'coin-fly'}>
          +{coin.amount}
        </span>
      ))}
    </button>
  )
}

export function Alchemy({ save, onAction }: { save: GameState; onAction: Act }) {
  const { t } = useTranslation()
  const working = save.alchemy != null
  const now = useNow(working)
  const level = save.buildings.alchemy
  const queueFull = save.automation.queues.alchemy.length >= level
  const job = save.alchemy
  const total = job ? Math.max(1, brewTime(save, job.potionId)) : 1
  const left = job ? Math.max(0, job.finishAt - now) : 0
  return (
    <>
      <p className="banner">
        <UiIcon name="alchemy" size={18} />
        {level < 1
          ? t('alchemy.unbuilt')
          : t('alchemy.level', { level })}
        {' · '}
        {job ? t('alchemy.working', { name: t(`potion.${job.potionId}`), time: waitLabel(left) }) : t('alchemy.idle')}
      </p>
      {job ? <Bar value={total - left} max={total} tone="info" /> : null}
      <WorkshopQueue save={save} building="alchemy" onAction={onAction} />
      <div className="split wide-right">
        <div>
          <h3 className="section-title">{t('alchemy.brew')}</h3>
          <p className="muted">{t('potion.rules', { max: alchemyRules.potionsPerTrip })}</p>
          <div className="grid">
            {alchemyRules.potions.map((potion) => {
              const locked = level < potion.alchemyLevel
              return (
                <article key={potion.id} className={locked ? 'card locked' : 'card'}>
                  <strong className="name">{t(`potion.${potion.id}`)}</strong>
                  <p>{potionDetail(t, potion.id as Parameters<typeof potionDetail>[1])}</p>
                  <p className="muted">{t('alchemy.batch', { count: alchemyRules.batch, time: waitLabel(brewTime(save, potion.id)) })}</p>
                  <CostList cost={potion} save={save} />
                  <button
                    type="button"
                    className="btn primary"
                    disabled={locked || (working && queueFull) || !affordable(potion, save)}
                    onClick={() => onAction({ type: 'brew', potionId: potion.id, now: gameNow() })}
                  >
                    {locked ? t('alchemy.locked', { level: potion.alchemyLevel }) : t(working ? 'automation.enqueue' : 'action.brew')}
                  </button>
                </article>
              )
            })}
          </div>
        </div>
        <div>
          <h3 className="section-title">{t('alchemy.stock')}</h3>
          <p className="muted">{t('automation.stockHint')}</p>
          <ul className="plain">
            {POTION_IDS.map((id) => {
              const name = t(`potion.${id}`)
              const target = save.automation.potions[id] ?? 0
              const setTarget = (count: number) => onAction({ type: 'potionTarget', potionId: id, count })
              return (
                <li key={id} className="column potion-target">
                  <div className="line">
                    <span>{name}</span>
                    <Chip>{t('automation.inStock', { count: save.potions[id] ?? 0 })}</Chip>
                    {/* Potions out with parties count toward the standing stock (2026-12-11). */}
                    {potionsOwned(save, id) > (save.potions[id] ?? 0) ? <Chip tone="info">{t('automation.carried', { count: potionsOwned(save, id) - (save.potions[id] ?? 0) })}</Chip> : null}
                  </div>
                  <div className="row">
                    <label htmlFor={`potion-target-${id}`}>{t('automation.stockTarget')}</label>
                    <button type="button" className="btn tiny" aria-label={t('automation.decrease', { name })} disabled={target === 0} onClick={() => setTarget(target - 1)}>−</button>
                    <input
                      id={`potion-target-${id}`}
                      type="number"
                      min={0}
                      step={1}
                      value={target}
                      aria-label={t('automation.stockTargetFor', { name })}
                      onChange={(event) => {
                        const { value, valueAsNumber } = event.currentTarget
                        if (value === '') setTarget(0)
                        else if (Number.isSafeInteger(valueAsNumber) && valueAsNumber >= 0) setTarget(valueAsNumber)
                      }}
                    />
                    <button type="button" className="btn tiny" aria-label={t('automation.increase', { name })} disabled={target >= Number.MAX_SAFE_INTEGER} onClick={() => setTarget(target + 1)}>+</button>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </>
  )
}

export function Training({ save, onAction, busy: adBusy = false, onWatch }: { save: GameState; onAction: Act; busy?: boolean; onWatch?: (heroId: string) => void }) {
  const { t } = useTranslation()
  const level = save.buildings.training
  const active = save.drills.length > 0
  const now = useNow(active)
  const busy = busyHeroIds(save)
  const total = Math.max(1, drillTime(save))
  const listed = save.roster
    .filter((hero) => !isChild(hero) && hero.condition !== 'dead')
    .map((hero) => ({ hero, xp: drillXp(save, hero), gold: drillGold(hero) }))
    .sort((a, b) => a.hero.level - b.hero.level || a.hero.name.localeCompare(b.hero.name))
  return (
    <>
      <p className="banner">
        <UiIcon name="roster" size={18} />
        {level < 1 ? t('training.unbuilt') : t('training.level', { level })}
        {' · '}
        {t('training.slots', { used: save.drills.length, count: Math.max(1, level) })}
        {' · '}
        {t('training.partyLevel', { level: Math.round(partyLevel(save) * 10) / 10 })}
      </p>
      <p className="muted">{t('training.time', { time: waitLabel(drillTime(save)), fatigue: trainingRules.drillFatigue.perSession })}</p>
      <PostPicker save={save} post="coach" onAction={onAction} />
      <label className="toggle">
        <input type="checkbox" role="switch" checked={save.automation.drill} onChange={(event) => onAction({ type: 'automation', drill: event.currentTarget.checked })} />
        {t('automation.drill')}
      </label>
      <p className="muted">{t('automation.drillHint')}</p>
      {save.drills.length === 0 ? <p className="muted">{t('training.idle')}</p> : null}
      <div className="column">
        {save.drills.map((drill) => {
          const hero = save.roster.find((entry) => entry.id === drill.heroId)
          const left = Math.max(0, drill.finishAt - now)
          return (
            <div key={drill.heroId} className="card training-job">
              <div className="card-top">
                {hero ? <Portrait hero={hero} /> : null}
                <div className="grow">
                  <strong>{hero?.name ?? drill.heroId}</strong>
                  <span className="muted">{t('training.working', { name: hero?.name ?? drill.heroId, time: waitLabel(left) })}</span>
                </div>
                {drill.ultimate ? <Chip tone="warn">{t('ultimate.lesson', { name: t(`ultimate.name.${drill.ultimate}`) })}</Chip> : <Chip>+{drill.xp} XP</Chip>}
              </div>
              <Bar value={(drill.ultimate ? lessonTime(save) : total) - left} max={drill.ultimate ? lessonTime(save) : total} tone="info" />
              <div className="row">
                {onWatch ? (
                  <button type="button" className="btn ad small" disabled={adBusy || adsRemaining(save, 'training', gameNow()) <= 0} onClick={() => onWatch(drill.heroId)}>
                    {t('action.adTraining', { left: adsRemaining(save, 'training', gameNow()), cap: adRules.training.daily, minutes: Math.round(adRules.training.shortenMs / 60_000) })}
                  </button>
                ) : null}
                <button type="button" className="btn small" onClick={() => onAction({ type: 'cancelDrill', heroId: drill.heroId })}>
                  {t('action.cancelDrill')} <Res kind="gold" amount={drill.ultimate ? (drill.gold ?? 0) : hero ? drillGold(hero) : 0} light />
                </button>
                {/* Train this hero again and again (2026-12-11). */}
                {drill.ultimate ? null : (
                  <button type="button" className={drill.repeat ? 'btn small primary' : 'btn small'} aria-pressed={Boolean(drill.repeat)}
                    title={t('training.repeatHint')} onClick={() => onAction({ type: 'repeatDrill', heroId: drill.heroId, on: !drill.repeat })}>
                    {t(drill.repeat ? 'action.repeatDrillOn' : 'action.repeatDrill')}
                  </button>
                )}
              </div>
              {drill.repeat ? <span className="muted small">{t('training.repeatHint')}</span> : null}
            </div>
          )
        })}
      </div>
      <h3 className="section-title">{t('training.roster')}</h3>
      <div className="hero-list">
        {listed.map(({ hero, xp, gold }) => {
          const drilling = busy.has(hero.id)
          const share = xp / Math.max(1, xpToNext(hero.level))
          // A sliver of a level (training at party level) shows as 0.03, not 0.
          const levels = share < 0.1 ? Math.round(share * 100) / 100 : Math.round(share * 10) / 10
          const canSend =
            level >= 1 &&
            !drilling &&
            canDeploy(hero) &&
            hero.condition !== 'injured' &&
            hero.condition !== 'critical' &&
            save.drills.length < level &&
            save.gold >= gold
          return (
            <div key={hero.id} className="hero-row">
              <Portrait hero={hero} />
              <span className="hero-row-body">
                <strong>
                  {hero.name} · {t('ui.level', { level: hero.level })}
                </strong>
                <span className="chips">
                  <Chip tone="info">{t(`class.${hero.classId}`)}</Chip>
                  {drilling ? <Chip tone="info">{t('hero.drilling')}</Chip> : null}
                  {hero.expecting ? <Chip tone="warn">{t('training.expecting')}</Chip> : null}
                  {hero.nursing ? <Chip tone="warn">{t('training.nursing')}</Chip> : null}
                  {drillCaughtUp(save, hero) ? <Chip tone="warn">{t('training.caughtUp')}</Chip> : null}
                  {drillFatigueCut(hero) > 0 ? <Chip tone="warn">{t('training.tired', { percent: Math.round(drillFatigueCut(hero) * 100) })}</Chip> : null}
                </span>
                <span className="muted">{t('training.gain', { xp, levels })}</span>
              </span>
              <button type="button" className="btn primary small" disabled={!canSend} onClick={() => onAction({ type: 'drill', heroId: hero.id, now: gameNow() })}>
                {t('action.drill')} <Res kind="gold" amount={gold} light />
              </button>
            </div>
          )
        })}
      </div>
    </>
  )
}

function appraisalLabel(share: number, t: TFunction): string {
  if (share <= 0) {
    return t('guild.appraisalExact')
  }
  return t('guild.appraisalRange', { percent: Math.round(share * 100) })
}

function ContractCard({
  save,
  contract,
  repeat,
  onAction,
}: {
  save: GameState
  contract: Contract
  repeat?: boolean
  onAction: Act
}) {
  const { t } = useTranslation()
  const title =
    contract.kind === 'clear'
      ? t('guild.clear', { dungeon: t(`dungeon.${contract.dungeonId}.name`), need: contract.need })
      : t('guild.deliver', { material: t(`material.${contract.material}`), need: contract.need })
  const canDeliver =
    contract.kind === 'deliver' &&
    !contract.done &&
    !!contract.material &&
    save.materials[contract.material] >= contract.need - contract.progress
  return (
    <article className={contract.done ? 'card contract done' : 'card contract'}>
      <div className="card-top">
        <strong className="name">{title}</strong>
        {repeat ? <Chip tone="warn">{t('guild.repeat')}</Chip> : null}
        {contract.done ? <Chip tone="good">{t('guild.done')}</Chip> : null}
      </div>
      {repeat && !contract.done ? <p className="muted">{t('guild.repeatHint')}</p> : null}
      <Bar value={contract.progress} max={contract.need} tone={contract.done ? 'good' : 'info'} />
      <p className="muted">{t('guild.progress', { progress: contract.progress, need: contract.need })}</p>
      <span className="chips">
        <Chip tone="good">
          {t('guild.reward')} <Res kind="gold" amount={contract.gold} light />
        </Chip>
        {contract.fame > 0 ? (
          <Chip tone="warn">
            <Res kind="fame" amount={contract.fame} light />
          </Chip>
        ) : null}
      </span>
      {contract.done ? null : <button type="button" className="btn small" disabled={aidBlock(save, 'reroll', 0) != null} onClick={() => onAction({ type: 'guildAid', aid: 'reroll', contractId: contract.id, now: gameNow() })}>
        {t('guild.aid.reroll.action', { count: guildRules.aid.reroll.cost, left: aidLeft(save, 'reroll') })}
      </button>}
      {contract.kind === 'deliver' && !contract.done ? (
        <button type="button" className="btn primary" disabled={!canDeliver} onClick={() => onAction({ type: 'deliver', contractId: contract.id })}>
          {t('action.deliver')}
          {contract.material ? <Res kind={contract.material} amount={contract.need - contract.progress} light /> : null}
        </button>
      ) : null}
    </article>
  )
}

// What guild points buy (Docs/guild.md, 2026-12-13).
function GuildSupport({ save, onAction }: { save: GameState; onAction: Act }) {
  const { t } = useTranslation()
  useNow(true)
  const now = gameNow()
  const hurt = save.roster.filter((hero) => guildHealable(save, hero))
  const classes = openClasses(save)
  const [heroId, setHeroId] = useState('')
  const [classId, setClassId] = useState<ClassId>(classes[0]!)
  const patient = hurt.find((hero) => hero.id === heroId) ?? hurt[0]
  const running = trainingLeftMs(save, now)
  const ask = (aid: GuildAid) => {
    if (aid === 'trial' || aid === 'training' || aid === 'valor') onAction({ type: 'guildAid', aid, now })
    if (aid === 'heal' && patient) onAction({ type: 'guildAid', aid, heroId: patient.id, now })
    if (aid === 'call') onAction({ type: 'guildAid', aid, classId, now })
  }
  return <>
    <div className="card guild-record">
      <strong>{t('guild.points', { count: guildPoints(save) })}</strong>
      <p className="muted">{t('guild.pointsHint')}</p>
    </div>
    <div className="column">
      {GUILD_AIDS.map((aid) => {
        const block = aidBlock(save, aid, now)
        const idle = aid === 'heal' && !patient
        return <article key={aid} className="card guild-aid">
          <div className="card-top">
            <strong className="name">{t(`guild.aid.${aid}.name`)}</strong>
            {aid === 'training'
              ? running > 0 ? <Chip tone="good">{t('guild.aid.running', { time: waitLabel(running) })}</Chip> : null
              : <Chip tone={aidLeft(save, aid) > 0 ? 'info' : 'bad'}>{t('guild.aid.left', { left: aidLeft(save, aid), total: guildRules.aid[aid].perSeason })}</Chip>}
          </div>
          <p className="muted">{t(`guild.aid.${aid}.effect`, { percent: Math.round(guildRules.trainingXp * 100), count: guildRules.aidValor, have: save.vault?.valor ?? 0 })}</p>
          {aid === 'reroll' ? null : <div className="guild-aid-row">
            {aid === 'heal' && patient && !block ? <select className="sort" value={patient.id} aria-label={t('guild.aid.heal.pick')} onChange={(event) => setHeroId(event.target.value)}>
              {hurt.map((hero) => <option key={hero.id} value={hero.id}>{hero.nickname ?? hero.name} · {t(`condition.${hero.condition}`)}</option>)}
            </select> : null}
            {aid === 'call' && !block ? <select className="sort" value={classId} aria-label={t('guild.aid.call.pick')} onChange={(event) => setClassId(event.target.value as ClassId)}>
              {classes.map((id) => <option key={id} value={id}>{t(`class.${id}`)}</option>)}
            </select> : null}
            {idle || block ? <p className="muted small">{block ? t(`result.${block}`) : t('guild.aid.heal.none')}</p> : null}
            <button type="button" className="btn primary" disabled={block != null || idle} onClick={() => ask(aid)}>{t('guild.aid.use', { count: guildRules.aid[aid].cost })}</button>
          </div>}
        </article>
      })}
    </div>
  </>
}

// Titles go on past the last guild level, each with a flag on the roof.
function GuildTitle({ record }: { record: number }) {
  const { t } = useTranslation()
  const rank = guildRank(record)
  const need = guildRules.ranks[rank]
  return <div className="card guild-record">
    <div className="card-top">
      <strong>{rank > 0 ? t(`guild.title.${rank}`) : t('guild.title.none')}</strong>
      <span className="chips">{guildRules.ranks.map((_, index) => <i key={index} className={index < rank ? `guild-flag r${index + 1}` : 'guild-flag'} />)}</span>
    </div>
    {need ? <>
      <p className="muted">{t('guild.title.next', { name: t(`guild.title.${rank + 1}`), have: record, need })}</p>
      <Bar value={record} max={need} tone="warn" />
    </> : <p className="muted">{t('guild.title.max')}</p>}
  </div>
}

export function Guild({ save, onAction }: { save: GameState; onAction: Act }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'board' | 'aid'>('board')
  const level = save.buildings.guild
  const effects = guildLevel(level)
  const board = save.guild
  const left = Math.max(0, timeRules.seasonMs - save.calendar.intoSeasonMs)
  const record = board?.record ?? 0
  const nextLevel = level >= guildRules.levels.length - 1 ? null : guildLevel(level + 1)
  const seasonalDone = board?.seasonal.every((c) => c.done) ?? false
  const tabs = level < 1 ? null : <div className="tabs" role="tablist" aria-label={t('building.guild')}>
    <button type="button" role="tab" aria-selected={tab === 'board'} onClick={() => setTab('board')}>{t('guild.board')}</button>
    <button type="button" role="tab" aria-selected={tab === 'aid'} onClick={() => setTab('aid')}>{t('guild.support', { count: guildPoints(save) })}</button>
  </div>
  if (level > 0 && tab === 'aid') return <>{tabs}<GuildSupport save={save} onAction={onAction} /></>
  return (
    <>
      {tabs}
      <p className="banner">
        <UiIcon name="party" size={18} />
        {level < 1 ? t('guild.unbuilt') : t('guild.level', { level })}
      </p>
      {level < 1 ? null : (
        <>
          <h3 className="section-title">{t('guild.effects')}</h3>
          <span className="chips">
            <Chip>{t('guild.expeditions', { count: effects.expeditions })}</Chip>
            <Chip>{t('guild.autoParties', { count: effects.autoParties })}</Chip>
            <Chip>{t('guild.seasonalCount', { count: effects.contracts })}</Chip>
            <Chip>{t('guild.appraisal', { label: appraisalLabel(effects.appraisal, t) })}</Chip>
          </span>
          <div className="card guild-record">
            <strong>{t('guild.record', { count: record })}</strong>
            {nextLevel ? (
              <>
                <p className="muted">{t('guild.recordNext', { have: record, need: nextLevel.record })}</p>
                <Bar value={Math.min(record, nextLevel.record)} max={Math.max(1, nextLevel.record)} tone="warn" />
              </>
            ) : (
              <p className="muted">{t('guild.recordMax')}</p>
            )}
          </div>
          <GuildTitle record={record} />
          <h3 className="section-title">{t('guild.board')}</h3>
          <p className="muted">{t('guild.seasonLeft', { time: waitLabel(left) })}</p>
          {!board || board.seasonal.length === 0 ? (
            <p className="banner">{t(save.cleared.length === 0 ? 'guild.empty' : 'guild.boardEmpty')}</p>
          ) : (
            <div className="grid">
              {board.seasonal.map((contract) => (
                <ContractCard key={contract.id} save={save} contract={contract} onAction={onAction} />
              ))}
            </div>
          )}
          {seasonalDone && board?.repeat ? (
            <>
              <h3 className="section-title">{t('guild.repeat')}</h3>
              <ContractCard save={save} contract={board.repeat} repeat onAction={onAction} />
            </>
          ) : null}
        </>
      )}
    </>
  )
}

export function Magic({ save, onAction }: { save: GameState; onAction: Act }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'magic' | 'storage'>('magic')
  const working = save.magic != null
  const now = useNow(working)
  const level = save.buildings.magic
  const queueFull = save.automation.queues.magic.length >= level
  const job = save.magic
  const total = job ? Math.max(1, enchantTime(save, job.trinketId)) : 1
  const left = job ? Math.max(0, job.finishAt - now) : 0
  const maker = job?.forHeroId ? save.roster.find((hero) => hero.id === job.forHeroId) : undefined
  // Trinkets are kept here, not at the smith (2026-12-11).
  const tabs = <div className="tabs" role="tablist" aria-label={t('screen.magic')}>
    <button type="button" role="tab" aria-selected={tab === 'magic'} onClick={() => setTab('magic')}>{t('screen.magic')}</button>
    <button type="button" role="tab" aria-selected={tab === 'storage'} onClick={() => setTab('storage')}>{t('label.stash')}</button>
  </div>
  if (tab === 'storage') return <>{tabs}<div role="tabpanel" aria-label={t('label.stash')}><Storage save={save} onAction={onAction} trinkets /></div></>
  return (
    <>
      {tabs}
      <p className="banner">
        <UiIcon name="magic" size={18} />
        {level < 1 ? t('magic.unbuilt') : t('magic.level', { level })}
        {' · '}
        {job ? t('magic.working', { name: maker ? t('magicFit.for', { item: t(`item.trinket.${job.trinketId}`), name: maker.nickname ?? maker.name }) : t(`item.trinket.${job.trinketId}`), time: waitLabel(left) }) : t('magic.idle')}
      </p>
      {job ? <Bar value={total - left} max={total} tone="info" /> : null}
      <WorkshopQueue save={save} building="magic" onAction={onAction} />
      <TrinketFitCard save={save} onAction={onAction} />
      <h3 className="section-title">{t('magic.craft')}</h3>
      <div className="grid">
        {magicRules.trinkets.map((trinket) => {
          const locked = level < trinket.magicLevel
          const cost = { gold: trinket.gold, crystal: trinket.crystal }
          return (
            <article key={trinket.id} className={locked ? 'card locked' : 'card'}>
              <strong className="name">{t(`item.trinket.${trinket.id}`)}</strong>
              <p className="muted">{t(`trinket.hint.${trinket.id}`)}</p>
              <p className="muted">{waitLabel(enchantTime(save, trinket.id))}</p>
              <CostList cost={cost} save={save} />
              <button
                type="button"
                className="btn primary"
                disabled={locked || (working && queueFull) || !affordable(cost, save)}
                onClick={() => onAction({ type: 'enchant', trinketId: trinket.id, now: gameNow() })}
              >
                {locked ? t('magic.locked', { level: trinket.magicLevel }) : t(working ? 'automation.enqueue' : 'action.enchant')}
              </button>
            </article>
          )
        })}
      </div>
      <p className="muted">{t('magic.stashHint', { count: save.stash.filter((item) => item.slot === 'trinket').length })}</p>
    </>
  )
}

function Promotion({ save, onAction }: { save: GameState; onAction: Act }) {
  const { t } = useTranslation()
  const promotion = endgameRules.promotions.find(({ level }) => level === save.promoted + 1)
  const required = villageRules.levels.find(({ level }) => level === promotion?.level)
  if (!promotion || !required) return <p className="banner">{t('promotion.max')}</p>
  const enoughFame = save.fame >= required.fame
  const deepEnough = save.abyss.best >= promotion.abyssBest
  const raidKills = 'raidKills' in promotion ? promotion.raidKills : 0
  const invasionWins = 'invasionWins' in promotion ? promotion.invasionWins : 0
  const wins = save.invasion?.wins ?? 0
  const offerings = vaultKinds.flatMap((kind) => {
    const need = (promotion.offering as Partial<GameState['vault']>)[kind] ?? 0
    return need > 0 ? [{ kind, have: save.vault[kind], need }] : []
  })
  const materials = (Object.entries(promotionMaterials(promotion.level)) as [MaterialName, number][]).map(([kind, need]) => ({ kind, need, have: save.materials[kind] }))
  const enoughOffering = offerings.every(({ have, need }) => have >= need) && materials.every(({ have, need }) => have >= need)
  return (
    <section className="card column">
      <strong>{t('promotion.target', { level: promotion.level })}</strong>
      <div className="chips">
        <Chip tone={enoughFame ? 'good' : 'bad'}>{t('promotion.fame', { have: save.fame, need: required.fame })}</Chip>
        <Chip tone={deepEnough ? 'good' : 'bad'}>{t('promotion.depth', { have: save.abyss.best, need: promotion.abyssBest })}</Chip>
        {raidKills ? <Chip tone={save.raidKills >= raidKills ? 'good' : 'bad'}>{t('promotion.raid', { have: save.raidKills, need: raidKills })}</Chip> : null}
        {invasionWins ? <Chip tone={wins >= invasionWins ? 'good' : 'bad'}>{t('promotion.defense', { have: wins, need: invasionWins })}</Chip> : null}
      </div>
      <strong>{t('promotion.offering')}</strong>
      <div className="chips">
        {offerings.map(({ kind, have, need }) => <Chip key={kind} tone={have >= need ? 'good' : 'bad'}><VaultAmount kind={kind} amount={`${have}/${need}`} /></Chip>)}
        {materials.map(({ kind, have, need }) => <Chip key={kind} tone={have >= need ? 'good' : 'bad'}><Res kind={kind} amount={`${have}/${need}`} light /></Chip>)}
      </div>
      <button type="button" className="btn gold" disabled={!enoughFame || !deepEnough || !enoughOffering || save.raidKills < (raidKills ?? 0) || wins < (invasionWins ?? 0)} onClick={() => onAction({ type: 'promote' })}>
        {t('promotion.action')}
      </button>
    </section>
  )
}

export function Smith({ save, onAction, onSpecial }: { save: GameState; onAction: Act; onSpecial?: GoSpecial }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'smith' | 'storage'>('smith')
  const [selected, setSelected] = useState<string | null>(null)
  const [stashShown, setStashShown] = useState(STASH_PAGE)
  // An order that takes essences or spoils waits for a second yes (2026-12-14).
  const [asking, setAsking] = useState<{ recipeId: string; gearType?: GearType } | null>(null)
  const working = save.smith != null
  const now = useNow(working)
  const recipes = smithRules.recipes.filter((recipe) => recipe.smithLevel < 99)
  const queueFull = save.automation.queues.smith.length >= save.buildings.smith
  // Trinkets live in the magic workshop's storage (2026-12-11).
  const smithStash = save.stash.filter((item) => item.slot !== 'trinket')
  const tabs = <div className="tabs" role="tablist" aria-label={t('screen.smith')}>
    <button type="button" role="tab" aria-selected={tab === 'smith'} onClick={() => setTab('smith')}>{t('screen.smith')}</button>
    <button type="button" role="tab" aria-selected={tab === 'storage'} onClick={() => setTab('storage')}>{t('label.stash')}</button>
  </div>
  if (tab === 'storage') return <>{tabs}<div role="tabpanel" aria-label={t('label.stash')}><Storage save={save} onAction={onAction} /></div></>
  return (
    <>
      {tabs}
      <p className="banner">
        <UiIcon name="smith" size={18} />
        {t('smith.level', { level: save.buildings.smith })} ·{' '}
        {save.smith ? t('smith.working', { name: recipeLabel(t, save.smith.recipeId, save.smith.gearType ?? save.smith.gear?.type), time: waitLabel(save.smith.finishAt - now) }) : t('smith.idle')}
      </p>
      <WorkshopQueue save={save} building="smith" onAction={onAction} />
      <FitCard save={save} onAction={onAction} />
      <EnhanceCard save={save} onAction={onAction} onSpecial={onSpecial} />
      <GearExchange save={save} onAction={onAction} />
      <div className="split wide-right">
        <div>
          <h3 className="section-title">{t('label.smith')}</h3>
          <div className="grid">
            {recipes.map((recipe) => {
              const locked = save.buildings.smith < recipe.smithLevel
              return (
                <article key={recipe.id} className={locked ? 'card locked' : 'card'}>
                  <strong className="name">{t(`item.${recipe.id}`)}</strong>
                  <span className="chips">
                    <Chip tone="info"><span className={gearGradeClass(recipe.grade)}>{t(`grade.${recipe.grade}`)}</span></Chip>
                    {recipe.element ? <Chip tone="warn">{t(`element.${recipe.element}`)}</Chip> : null}
                  </span>
                  <p className="muted">{t('smith.stats', { attack: recipe.attack, defense: recipe.defense })}</p>
                  <CostList cost={recipe} save={save} />
                  {/* Only the next smith level: far-off recipes would bury the page in sources. */}
                  {recipe.smithLevel <= save.buildings.smith + 1 ? <VaultSources cost={recipe} save={save} onGo={onSpecial} /> : null}
                  <button
                    type="button"
                    className="btn primary"
                    disabled={locked}
                    aria-expanded={selected === recipe.id}
                    onClick={() => { setAsking(null); setSelected(selected === recipe.id ? null : recipe.id) }}
                  >
                    {locked ? t('smith.locked', { level: recipe.smithLevel }) : t('gearDetail.choose')}
                  </button>
                  {selected === recipe.id && !locked ? <GearTypePicker
                    slot={recipe.slot === 'armor' ? 'armor' : 'weapon'}
                    disabled={(working && queueFull) || !affordable(recipe, save)}
                    queued={working}
                    onCraft={(gearType) => {
                      setSelected(null)
                      if (takesVault(recipe)) setAsking({ recipeId: recipe.id, gearType })
                      else onAction({ type: 'craft', recipeId: recipe.id, gearType, now: gameNow() })
                    }}
                  /> : null}
                  {asking?.recipeId === recipe.id ? (
                    <>
                      <span>{recipeLabel(t, recipe.id, asking.gearType)}</span>
                      <RareConfirm cost={recipe} save={save} note={t(working ? 'rareCost.queued' : 'rareCost.now')} yes={t('rareCost.make')} disabled={working && queueFull}
                        onYes={() => { setAsking(null); onAction({ type: 'craft', recipeId: recipe.id, gearType: asking.gearType, now: gameNow() }) }} onNo={() => setAsking(null)} />
                    </>
                  ) : null}
                </article>
              )
            })}
          </div>
        </div>
        <div>
          <h3 className="section-title">{t('label.stash')}</h3>
          {smithStash.length === 0 ? <p className="muted">{t('hint.emptyStash')}</p> : null}
          <ul className="plain gear-grid narrow">
            {[...smithStash].reverse().slice(0, stashShown).map((item) => {
              const limit = enhanceLimit(item)
              const canEnhance = item.slot !== 'trinket' && item.enhance < limit
              const canChange = !item.unique && (item.options?.length ?? 0) > 0
              return <li key={item.id} className="card column">
                <span className={gearNameClass(item)}>{itemLabel(t, item, 'warrior')}</span>
                {item.slot !== 'trinket' ? <Chip>{t('lateSmith.progress', { current: item.enhance, max: limit })}</Chip> : null}
                {canEnhance ? <>
                  <EnhanceInfo save={save} item={item} />
                  <EnhanceButton save={save} item={item} onAction={onAction} onSpecial={onSpecial} />
                </> : null}
                <SalvageButton save={save} item={item} onAction={onAction} />
                {canChange ? <div className="column">
                  <VaultAmount kind="valor" amount={smithRules.optionValor} short={save.vault.valor < smithRules.optionValor} />
                  <GearOptions item={item} disabled={save.vault.valor < smithRules.optionValor}
                    onReroll={(index) => onAction({ type: 'reroll', gearId: item.id, index })} />
                </div> : <GearOptions item={item} />}
              </li>
            })}
          </ul>
          {smithStash.length > stashShown ? <button type="button" className="btn" onClick={() => setStashShown((count) => count + STASH_PAGE)}>{t('storage.more', { count: smithStash.length - stashShown })}</button> : null}
        </div>
      </div>
    </>
  )
}

export function Report({ report, save }: { report: DungeonReport | null; save?: GameState }) {
  const { t } = useTranslation()
  const [shown, setShown] = useState(20)
  const [jump, setJump] = useState<{ log: number; at: number } | undefined>()
  const replayRef = useRef<HTMLDivElement>(null)
  if (!report) {
    return <p className="empty">{t('ui.noReport')}</p>
  }
  const describe = (index: number) => {
    const entry = report.log[index]
    return entry ? formatEntry(t, entry) : ''
  }
  const recommended = dungeons.find((dungeon) => dungeon.id === report.dungeonId)?.recommendedLevel ?? 1
  return (
    <>
      <div className={report.victory ? 'result-banner win' : 'result-banner lose'}>
        <strong>{report.victory ? t('result.victory') : t('result.defeat')}</strong>
        {report.dungeonId ? <span>{t(`dungeon.${report.dungeonId}.name`)}</span> : null}
        <TitleAwards awards={report.titlesEarned} names={report.units} />
        <span className="chips"><SpecialRewardChips report={report} /></span>
        {report.defeatReason ? (
          <span>{report.defeatReason === 'ordeal' ? t('defeat.ordeal', { ordeals: (report.openOrdeals?.ids ?? []).map((id) => t(`ordeal.${id}.name`)).join(', ') }) : report.defeatReason === 'tooWeak' ? t('defeat.tooWeak', { level: recommended }) : t(`defeat.${report.defeatReason}`)}</span>
        ) : null}
        {POTION_IDS.some((id) => (report.potionsUsed?.[id] ?? 0) > 0) ? (
          <span className="chips">
            {POTION_IDS.filter((id) => (report.potionsUsed?.[id] ?? 0) > 0).map((id) => (
              <Chip key={id}>{t('battle.usedPotion', { potion: t(`potion.${id}`), count: report.potionsUsed?.[id] ?? 0 })}</Chip>
            ))}
          </span>
        ) : null}
        {report.affixes?.length ? (
          <span className="chips">
            {report.affixes.map((id) => (
              <Chip key={id} tone="warn">
                {t(`affix.${id}`)}
              </Chip>
            ))}
          </span>
        ) : null}
        {report.traps ? (
          <span className="chips">
            {report.traps.disarmed > 0 ? <Chip tone="good">{t('battle.trapsDisarmed', { count: report.traps.disarmed })}</Chip> : null}
            {report.traps.sprung > 0 ? <Chip tone="warn">{t('battle.trapsSprung', { count: report.traps.sprung })}</Chip> : null}
          </span>
        ) : null}
        {(() => {
          const interrupted = report.log.filter((entry) => entry.key === 'log.interrupt').length
          const blasted = report.log.filter((entry) => entry.key === 'log.blast').length
          if (interrupted === 0 && blasted === 0) {
            return null
          }
          return (
            <span className="chips">
              {interrupted > 0 ? <Chip tone="good">{t('battle.interrupted', { count: interrupted })}</Chip> : null}
              {blasted > 0 ? <Chip tone="warn">{t('battle.blasted', { count: blasted })}</Chip> : null}
            </span>
          )
        })()}
        <span className="row">
          <Res kind="gold" amount={report.gold} light />
          <Chip>{t('result.xp', { xp: report.xp })}</Chip>
          <Chip>{t('result.floors', { count: report.floorsCleared })}</Chip>
        </span>
      </div>
      <EliteMonsters report={report} />
      <ReportLoot report={report} />
      {!report.victory ? (
        <DefeatAnalysisCard save={save} report={report} onJump={canReplay(report) ? (log) => {
          setJump({ log, at: Date.now() })
          replayRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        } : undefined} />
      ) : null}
      {canReplay(report) ? (
        <div ref={replayRef}>
          <Suspense fallback={<div className="battle-canvas" />}>
            <BattleView report={report} describe={describe} jump={jump} timeline />
          </Suspense>
        </div>
      ) : null}
      <h3 className="section-title">{t('label.report')}</h3>
      <div className="unit-table">
        {report.units.map((unit) => (
          <div key={unit.id} className="unit-line">
            <strong>{unit.name}</strong>
            <Bar value={unit.hp} max={unit.maxHp} tone={unit.hp > 0 ? 'good' : 'bad'} />
            <span className="muted">
              {t('unit.hp', { hp: unit.hp, maxHp: unit.maxHp })} · {t('result.dealt', { amount: unit.dealt })} · {t('result.taken', { amount: unit.taken })} ·{' '}
              {t('result.healed', { amount: unit.healed })}
            </span>
          </div>
        ))}
      </div>
      <details className="fold">
        <summary>{t('label.log')}</summary>
        <ol className="log">
          {report.log.slice(0, shown).map((entry, index) => (
            <li key={`${entry.tick}-${entry.key}-${index}`}>{formatEntry(t, entry)}</li>
          ))}
        </ol>
        {shown < report.log.length ? (
          <button type="button" className="btn small" onClick={() => setShown(report.log.length)}>
            {t('action.all')}
          </button>
        ) : null}
      </details>
    </>
  )
}

// In the app, where the law asks for it: change the ad consent again (Docs/android.md).
function AdPrivacy() {
  const { t } = useTranslation()
  const [needed, setNeeded] = useState(false)
  useEffect(() => {
    if (inApp) void import('../admobAds').then(({ adPrivacyNeeded }) => adPrivacyNeeded()).then(setNeeded)
  }, [])
  if (!needed) return null
  return (
    <>
      <h3 className="section-title">{t('adPrivacy.title')}</h3>
      <div className="row">
        <button type="button" className="btn" onClick={() => void import('../admobAds').then(({ openAdPrivacy }) => openAdPrivacy())}>{t('adPrivacy.open')}</button>
      </div>
    </>
  )
}

export function Settings({
  save,
  notifications,
  notice,
  cloud,
  chatter,
  onChatter,
  idle,
  onIdle,
  awake,
  onAwake,
  onLanguage,
  onExport,
  onImport,
  onAction,
  onJump,
  onResetClock,
}: {
  save: GameState
  notifications: ReturnType<typeof useGameNotifications>
  notice: string | null
  cloud: CloudStatus
  chatter: boolean
  onChatter: (on: boolean) => void
  idle: boolean
  onIdle: (on: boolean) => void
  awake: boolean
  onAwake: (on: boolean) => void
  onLanguage: (lng: Language) => void
  onExport: () => void
  onImport: (text: string) => void
  onAction: Act
  onJump: (ms: number) => void
  onResetClock: () => void
}) {
  const { t, i18n } = useTranslation()
  const [revision, setRevision] = useState(0)
  const [sound, setSound] = useState(loadSoundPrefs)
  useEffect(() => subscribeGameClock(() => setRevision((value) => value + 1)), [])
  return (
    <>
      <h3 className="section-title">{t('label.language')}</h3>
      <div className="row">
        {LANGUAGES.map(({ id, name }) => (
          <button key={id} type="button" lang={id} className={i18n.language === id ? 'btn gold' : 'btn'} onClick={() => onLanguage(id)}>{name}</button>
        ))}
      </div>
      <h3 className="section-title">{t('chatter.toggle')}</h3>
      <div className="row">
        <button type="button" className={chatter ? 'btn gold' : 'btn'} onClick={() => onChatter(true)}>{t('chatter.on')}</button>
        <button type="button" className={chatter ? 'btn' : 'btn gold'} onClick={() => onChatter(false)}>{t('chatter.off')}</button>
      </div>
      <h3 className="section-title">{t('idle.title')}</h3>
      <p className="muted">{t('idle.lead')}</p>
      <div className="row">
        <button type="button" className={idle ? 'btn gold' : 'btn'} onClick={() => onIdle(true)}>{t('chatter.on')}</button>
        <button type="button" className={idle ? 'btn' : 'btn gold'} onClick={() => onIdle(false)}>{t('chatter.off')}</button>
      </div>
      <h3 className="section-title">{t('awake.title')}</h3>
      <p className="muted">{t(canKeepAwake ? 'awake.lead' : 'awake.unsupported')}</p>
      {canKeepAwake ? (
        <div className="row">
          <button type="button" className={awake ? 'btn gold' : 'btn'} aria-pressed={awake} onClick={() => onAwake(true)}>{t('chatter.on')}</button>
          <button type="button" className={awake ? 'btn' : 'btn gold'} aria-pressed={!awake} onClick={() => onAwake(false)}>{t('chatter.off')}</button>
        </div>
      ) : null}
      <h3 className="section-title">{t('cloud.title')}</h3>
      <CloudCard cloud={cloud} />
      <h3 className="section-title">{t('sound.title')}</h3>
      <div className="row">
        <label className="field">
          <span>{t('sound.volume')} {sound.volume}</span>
          <input
            type="range"
            min={0}
            max={100}
            value={sound.volume}
            onChange={(event) => {
              const volume = Number(event.target.value)
              const next = { ...sound, volume }
              setSound(next)
              saveSoundPrefs(next)
            }}
          />
        </label>
        <label className="field">
          <span>{t('sound.music')} {sound.music}</span>
          <input
            type="range"
            min={0}
            max={100}
            value={sound.music}
            onChange={(event) => {
              const next = { ...sound, music: Number(event.target.value) }
              setSound(next)
              saveSoundPrefs(next)
            }}
          />
        </label>
        <button
          type="button"
          className={sound.muted ? 'btn small gold' : 'btn small'}
          onClick={() => {
            const next = { ...sound, muted: !sound.muted }
            setSound(next)
            saveSoundPrefs(next)
          }}
        >
          {sound.muted ? t('sound.unmute') : t('sound.mute')}
        </button>
      </div>
      <div className="row">
        <span>{t('sound.background')}</span>
        <button type="button" className={sound.background ? 'btn small gold' : 'btn small'} onClick={() => { const next = { ...sound, background: true }; setSound(next); saveSoundPrefs(next) }}>{t('chatter.on')}</button>
        <button type="button" className={sound.background ? 'btn small' : 'btn small gold'} onClick={() => { const next = { ...sound, background: false }; setSound(next); saveSoundPrefs(next) }}>{t('chatter.off')}</button>
      </div>
      <p className="muted">{t('sound.backgroundHint')}</p>
      <AdPrivacy />
      <h3 className="section-title">{t('notifications.title')}</h3>
      <label className="field">
        <span>{t('notifications.enable')}</span>
        <input type="checkbox" checked={notifications.enabled} disabled={!notifications.supported} onChange={(event) => void notifications.toggle(event.target.checked)} />
      </label>
      {!notifications.supported ? <p className="muted">{t('notifications.unsupported')}</p>
        : notifications.denied ? <p className="muted">{t('notifications.denied')}</p>
          : <p className="muted">{t('notifications.hint')}</p>}
      <h3 className="section-title">{t('label.save')}</h3>
      <p className="muted">{t('hint.backup')}</p>
      <div className="row">
        <button type="button" className="btn" onClick={onExport}>
          {t('action.export')}
        </button>
        <label className="btn file-button">
          {t('action.import')}
          <input
            type="file"
            accept="application/json"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) {
                void file.text().then(onImport)
              }
            }}
          />
        </label>
      </div>
      {notice ? <p className="banner bad">{notice}</p> : null}
      {import.meta.env.DEV ? (
        <>
          <h3 className="section-title">{t('screen.debug')}</h3>
          <p key={revision} className="muted">
            {t('debug.offset', offsetParts(gameOffset()))}
          </p>
          <div className="row">
            <button type="button" className="btn small" onClick={() => onJump(10 * 60_000)}>
              {t('debug.skip10')}
            </button>
            <button type="button" className="btn small" onClick={() => onJump(3_600_000)}>
              {t('debug.skipHour')}
            </button>
            <button type="button" className="btn small" onClick={() => onJump(timeRules.seasonMs)}>
              {t('debug.skipSeason')}
            </button>
            <button type="button" className="btn small" onClick={onResetClock}>
              {t('debug.resetOffset')}
            </button>
          </div>
          <div className="row">
            <button type="button" className="btn small" onClick={() => onAction({ type: 'debugGold' })}>
              {t('action.addGold')}
            </button>
            <button type="button" className="btn small" onClick={() => onAction({ type: 'refreshVisitors' })}>
              {t('action.refresh')}
            </button>
            <button type="button" className="btn small" onClick={() => onAction({ type: 'rest', times: 4 })}>
              {t('action.restFast')}
            </button>
            <button type="button" className="btn small danger" onClick={() => onAction({ type: 'reset', now: gameNow() })}>
              {t('action.reset')}
            </button>
          </div>
          <div className="row">
            <label className="field">
              <span>{t('label.seed')}</span>
              <input type="number" value={save.seed} onChange={(event) => onAction({ type: 'setSeed', seed: Number.parseInt(event.target.value, 10) || 0 })} />
            </label>
            <button type="button" className={save.seedLocked ? 'btn small gold' : 'btn small'} onClick={() => onAction({ type: 'lockSeed', locked: !save.seedLocked })}>
              {t('label.seedLocked')}
            </button>
          </div>
          <h3 className="section-title">{t('sound.samples')}</h3>
          <div className="row">
            {SOUND_NAMES.map((name) => (
              <button key={name} type="button" className="btn small" data-sound={name}>
                {t(`sound.${name}`)}
              </button>
            ))}
          </div>
          <h3 className="section-title">{t('debug.icons')}</h3>
          <IconSheet />
          <h3 className="section-title">{t('debug.previews')}</h3>
          <DungeonPreviewSheet />
        </>
      ) : null}
    </>
  )
}

// Why a building's step has not opened yet, in the player's terms (2026-12-18).
function BlockText({ block, building }: { block: StepBlock | null; building: BuildingId }) {
  const { t } = useTranslation()
  if (!block) return <>{t('town.soon')}</>
  if (block.kind === 'try') return <>{t('town.block.try', { name: t(`unlock.name.${block.step}`) })}</>
  if (block.kind === 'soon') return <>{t('town.block.soon')}</>
  const own = block.step === building
  const need = t(`town.block.need.${block.need}`, {
    value: block.value,
    dungeon: block.need === 'cleared' ? t(`dungeon.${block.value}.name`) : '',
    level: familyRules.legendLevel,
    tier: familyRules.legendTier,
  })
  return <>
    {own ? null : <>{t('town.block.first', { name: t(`unlock.name.${block.step}`) })} </>}
    {need}
    {block.need === 'pupil' ? <span className="muted locked-hint">{block.child ? t('town.block.child', block.child) : t('town.block.noChild')}</span> : null}
  </>
}

export function Absence({ save, busy, onWatch, onClose, onGo }: { save: GameState; busy: boolean; onWatch: () => void; onClose: () => void; onGo?: GoTo }) {
  const { t } = useTranslation()
  const report = save.absence
  if (!report) {
    return null
  }
  const crafted = report.crafted ?? []
  const incidents = report.incidents
  const hasIncidents = !!(incidents?.pending || incidents?.ignored.length)
  return (
    <Window title={t('absence.title')} onClose={onClose} small>
      <p>{t('absence.hours', { hours: Math.max(1, Math.round(report.elapsedMs / 3_600_000)) })}</p>
      <TitleAwards awards={report.titlesEarned} names={[...save.roster, ...save.retirees.map(r => r.hero), ...save.graveyard]} />
      {report.capped ? <p className="muted">{t('absence.capped')}</p> : null}
      <p className="muted">{t('absence.season', { year: report.year, season: t(`season.${report.season}`) })}</p>
      <div className="reward-line">
        <Res kind="gold" amount={report.goldGained < 0 ? `−${-report.goldGained}` : `+${report.goldGained}`} light />
        {(report.wagesPaid ?? 0) > 0 ? <Chip tone="warn">{t('absence.wages', { gold: report.wagesPaid })}</Chip> : null}
      </div>
      {(report.autoRuns ?? 0) > 0 ? <p>{t('absence.auto', { count: report.autoRuns, gold: report.autoGold })}</p> : null}
      {report.autoDetails?.dungeons.map(({ dungeonId, wins, losses, xp, materials }) => <section className="card column" key={dungeonId}>
        <strong>{t(`dungeon.${dungeonId}.name`)}</strong>
        <span>{t('storage.autoRecord', { count: wins + losses, wins, losses, xp })}</span>
        <div className="chips">{(Object.keys(materials) as (keyof GameState['materials'])[]).map((id) => <Res key={id} kind={id} amount={`+${materials[id]}`} />)}</div>
      </section>)}
      {report.autoDetails?.gear.length ? <section className="card column">
        <strong>{t('storage.absenceGear')}</strong>
        <ul className="plain">{report.autoDetails.gear.map((item) => <li key={item.id} className={gearNameClass(item)}>{itemLabel(t, item, 'warrior')} · {t(`grade.${item.grade}`)}</li>)}</ul>
      </section> : null}
      {report.autoDetails?.injured.length ? <p>{t('storage.autoInjured', { names: report.autoDetails.injured.map(({ name }) => name).join(', ') })}</p> : null}
      {report.completed.length > 0 ? <p>{t('absence.completed', { names: report.completed.map((id) => t(`building.${id}`)).join(', ') })}</p> : null}
      {crafted.length > 0 ? <p>{t('absence.crafted', { names: crafted.map((id) => t(`item.${id}`)).join(', ') })}</p> : null}
      {report.visitors.length > 0 ? <p>{t('absence.visitors', { names: report.visitors.join(', ') })}</p> : null}
      {(report.aged ?? []).length > 0 ? (
        <p>{t('absence.aged', { names: (report.aged ?? []).map((hero) => t('absence.agedHero', { name: hero.name, age: hero.age })).join(', ') })}</p>
      ) : null}
      {(report.proposals ?? 0) > 0 ? <p>{t('absence.proposals', { count: report.proposals })}</p> : null}
      {(report.births ?? []).length > 0 ? <p>{t('absence.births', { names: (report.births ?? []).join(', ') })}</p> : null}
      {(report.deaths ?? []).length > 0 ? <p>{t('absence.deaths', { names: (report.deaths ?? []).join(', ') })}</p> : null}
      <MayorReportCard save={save} />
      {/* An invasion fought while away (2026-12-18); closing the report marks it read. */}
      {save.invasion?.news && save.invasion.last ? <section className={save.invasion.last.won ? 'card column' : 'card column invasion-warning'}>
        <strong>{t('invasion.newsTitle')}</strong>
        <span>{t(save.invasion.last.won ? 'invasion.newsWon' : 'invasion.newsLost')}</span>
        <InvasionOutcome save={save} />
      </section> : null}
      {hasIncidents ? <section className="card column">
        <strong>{t('incidents.absence.title')}</strong>
        {incidents?.pending ? <span>{t('incidents.absence.pending', { event: t(`incidents.events.${incidents.pending}.title`) })}</span> : null}
        {incidents?.ignored.map((id, index) => <span key={`${id}-${index}`}>{t('incidents.absence.ignored', { event: t(`incidents.events.${id}.title`) })}</span>)}
      </section> : null}
      {/* What the haul could go to (Docs/onboarding.md). */}
      {onGo ? <MissedChance save={save} now={gameNow()} onGo={onGo} /> : null}
      {!hasIncidents && !save.mayor?.report && !save.invasion?.news && report.completed.length === 0 && report.visitors.length === 0 && crafted.length === 0 && (report.aged ?? []).length === 0 && (report.proposals ?? 0) === 0 && (report.births ?? []).length === 0 && (report.deaths ?? []).length === 0 && !report.autoRuns && !report.autoDetails?.gear.length && !report.autoDetails?.injured.length ? <p className="muted">{t('absence.quiet')}</p> : null}
      <div className="actions">
        {report.adClaimed ? null : (
          <button type="button" className="btn ad" disabled={busy} onClick={onWatch}>
            {t('action.adAbsence', { left: adsRemaining(save, 'absence', gameNow()), cap: adRules.absence.daily })}
          </button>
        )}
        <button type="button" className="btn primary" onClick={onClose}>
          {t('absence.dismiss')}
        </button>
      </div>
    </Window>
  )
}

function DungeonPreviewSheet() {
  const shots = dungeons.map((dungeon) => ({
    id: dungeon.id,
    tier: dungeon.tier,
    boss: dungeon.floors[dungeon.floors.length - 1]?.monsters[0] ?? 'slime',
  }))
  const first = shots[0]
  return (
    <div className="preview-sheet">
      {shots.map((shot) => (
        <img key={shot.id} src={dungeonPreviewUrl(shot.id, shot.tier, shot.boss)} alt="" width={168} height={78} />
      ))}
      {first ? <img src={dungeonPreviewUrl(first.id, first.tier, first.boss, true)} alt="" width={168} height={78} /> : null}
    </div>
  )
}

export function ConfirmDepart({ notice, onConfirm, onCancel }: { notice: 'seenDeath' | 'wornParty' | 'fallenInParty' | 'restingInParty' | 'busyInParty'; onConfirm: () => void; onCancel: () => void }) {
  const { t } = useTranslation()
  return (
    <Window title={t('action.fight')} onClose={onCancel} small>
      <p>{t(`result.${notice}`)}</p>
      <div className="actions">
        <button type="button" className="btn" onClick={onCancel}>
          {t('ui.cancel')}
        </button>
        <button type="button" className="btn danger" onClick={onConfirm}>
          {t('action.departAnyway')}
        </button>
      </div>
    </Window>
  )
}
