import { Heart } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import {
  MAX_ESTATE,
  MAX_STAGE,
  awakened,
  bloodRules,
  bestLine,
  bondOf,
  bondStage,
  canCourt,
  canFound,
  canHaveChild,
  firstChildLevel,
  FIRST_TRIAL,
  foundersByPromise,
  forecastChild,
  giftMatches,
  giftStageOf,
  foundingLines,
  crestColor,
  dissolveTerms,
  districtOpen,
  estateBeds,
  estateCost,
  freePlots,
  familyRules,
  houseFame,
  houseGuide,
  houseMembers,
  houseRules,
  houseStage,
  joinableHouse,
  housing,
  housingFree,
  nextStageFame,
  partyHouses,
  perkOf,
  playLeftToGrow,
  plotCount,
  trialsOf,
  type AnnexId,
  type Blood,
  type ChildForecast,
  type Crest,
  type GameAction,
  type GameState,
  type House,
} from '../../core'
import type { BloodlineId, Hero } from '../../core/types'
import type { TFunction } from 'i18next'
import { gameNow } from '../clock'
import { play } from '../sound'
import { FamilyPictureButton } from './familyPicture'
import { GiftBadge, giftName } from './identity'
import type { ResourceKind } from './icons'
import { Bar, Chip, CostList, Portrait, Res, Window, affordable, useNow, waitLabel } from './kit'

// The family district: houses, their estates and founding a new one
// (Docs/bloodline.md 5, stage G2).

const GLYPHS: Record<string, string> = {
  lion: 'M12 6c3 0 5 2 5 5s-2 6-5 6-5-3-5-6 2-5 5-5zm-2 4h1m3 0h1m-4 3h3',
  eagle: 'M4 10l8-3 8 3-4 1 2 4-6-2-6 2 2-4z',
  tree: 'M12 5l5 7h-3l3 4H7l3-4H7zM11 16h2v3h-2z',
  sun: 'M12 8a4 4 0 110 8 4 4 0 010-8zM12 4v2m0 12v2M4 12h2m12 0h2M6 6l1.5 1.5m9 9L18 18M6 18l1.5-1.5m9-9L18 6',
  moon: 'M15 5a7 7 0 100 14 6 6 0 010-14z',
  sword: 'M12 4l1.5 2v9h-3V6zM8 15h8v1.5H8zM11 16.5h2V20h-2z',
  rose: 'M12 7a3 3 0 013 3 3 3 0 01-3 3 3 3 0 01-3-3 3 3 0 013-3zm0 6v6m0-3l-3-1m3 1l3-1',
  tower: 'M8 6h2v2h1V6h2v2h1V6h2v4l-1 1v8H9v-8l-1-1z',
}

export const CREST_SHIELD = 'M3 3h18v8c0 5-4 9-9 10C7 20 3 16 3 11z'
export const crestGlyph = (crest: Crest) => GLYPHS[crest.pattern] ?? GLYPHS.lion!

export function CrestBadge({ crest, size = 40 }: { crest: Crest; size?: number }) {
  const color = crestColor(crest)
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-hidden="true" className="crest-badge">
      <path d={CREST_SHIELD} fill={color} stroke="rgba(0,0,0,.35)" strokeWidth="1" />
      <path d={crestGlyph(crest)} fill="none" stroke="#fff7e0" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

export function Houses({ save, onAction, onSelectHero }: { save: GameState; onAction: Act; onSelectHero: (id: string) => void }) {
  const { t } = useTranslation()
  const now = useNow(save.estateWork != null)
  // The first house opens its form at once: players did not see that a name has to be tapped (2026-12-12).
  const [founding, setFounding] = useState<string | null>(() => ((save.houses ?? []).length === 0 ? foundersByPromise(save)[0]?.id ?? null : null))
  if (!districtOpen(save)) {
    return <div className="column"><p className="banner">{t('houses.locked', { level: houseRules.unlockTown })}</p><HouseGuideCard save={save} /></div>
  }
  const houses = save.houses ?? []
  const plots = plotCount(save)
  const open = freePlots(save).length
  const founders = foundersByPromise(save)
  const work = save.estateWork
  const beds = housing(save)
  return (
    <div className="column">
      <div className="banner">
        <Chip>{t('houses.plots', { used: houses.length, total: plots })}</Chip>
        {work ? (
          <Chip tone="info">{t('houses.building', { name: houses.find((house) => house.id === work.houseId)?.name ?? '', time: waitLabel(work.finishAt - now) })}</Chip>
        ) : null}
      </div>
      <HouseGuideCard save={save} />
      <p className="muted">{t('houses.intro')}</p>
      {houses.map((house) => (
        <HouseCard key={house.id} save={save} house={house} beds={beds.estates[house.id] ?? { used: 0, total: 0 }} busy={work != null} onAction={onAction} onSelectHero={onSelectHero} />
      ))}
      <div className="card">
        <h3>{t('houses.foundTitle')}</h3>
        {open === 0 ? <p className="muted">{t('houses.noPlot')}</p> : founders.length === 0 ? <p className="muted">{t('houses.noFounder')}</p> : null}
        {open > 0 && founders.length > 0 ? <p className="muted">{t('houses.pickFounder')}</p> : null}
        {open > 0 && founders.length > 0 ? (
          <div className="hero-list">
            {founders.map((hero) => (
              <button key={hero.id} type="button" className={founding === hero.id ? 'hero-row selected' : 'hero-row'} aria-pressed={founding === hero.id} onClick={() => setFounding(founding === hero.id ? null : hero.id)}>
                <Portrait hero={hero} />
                <span className="hero-row-body">
                  <strong>{t('houses.houseOf', { name: hero.family ?? hero.name })}</strong>
                  <span className="muted">{t('houses.couple', { name: hero.name, wife: save.roster.find((entry) => entry.id === hero.spouseId)?.name ?? '' })}</span>
                  <span className="chips">
                    {/* A man who carries a line founds on it alone; say so before he is picked (2026-12-12). */}
                    {hero.blood?.main ? <Chip tone="warn">{t('houses.lineFixed', { line: t(`bloodline.${hero.blood.main.id}.name`), level: hero.blood.main.level })}</Chip> : <Chip tone="good">{t('houses.lineFree')}</Chip>}
                    {canHaveChild(save, hero) ? null : <Chip tone="warn">{t('houses.noChild')}</Chip>}
                  </span>
                </span>
              </button>
            ))}
          </div>
        ) : null}
        {founding && open > 0 ? <FoundForm key={founding} save={save} hero={founders.find((hero) => hero.id === founding)} onAction={onAction} onDone={() => setFounding(null)} /> : null}
      </div>
      <Matchmaking save={save} onAction={onAction} />
    </div>
  )
}

// How to get from a wedding to a won trial: what is done, and what to do now (2026-12-12).
function HouseGuideCard({ save }: { save: GameState }) {
  const { t } = useTranslation()
  const { steps, current, heir, expecting } = houseGuide(save)
  const how = (id: string) => {
    if (id === 'child' && expecting) return t('houseGuide.expecting', { name: expecting.name })
    if (id === 'estate' && save.estateWork) return t('houseGuide.building')
    if (id === 'grow' && heir) return t('houseGuide.growing', { name: heir.name, hours: Math.ceil(playLeftToGrow(save, heir) / 3_600_000) })
    const estate = estateCost(1)
    return t(`houseGuide.how.${id}`, { level: houseRules.unlockTown, gold: houseRules.found.gold, estateGold: estate?.gold ?? 0, dungeon: t(`dungeon.${FIRST_TRIAL.id}.name`), tier: FIRST_TRIAL.tier })
  }
  return (
    <details className="card house-guide" open={current != null}>
      <summary>{t('houseGuide.title')} <Chip tone={current ? 'info' : 'good'}>{steps.filter((step) => step.done).length}/{steps.length}</Chip></summary>
      <p className="muted">{t('houseGuide.why', { tier: FIRST_TRIAL.tier })}</p>
      <ol>
        {steps.map((step, index) => (
          <li key={step.id} className={step.done ? 'done' : step.id === current ? 'now' : undefined} aria-current={step.id === current ? 'step' : undefined}>
            <span className="step-mark" aria-hidden="true">{step.done ? '✓' : index + 1}</span>
            <span>
              <strong>{t(`houseGuide.step.${step.id}`)}</strong>
              {step.id === current ? <span className="step-how">{how(step.id)}</span> : null}
            </span>
          </li>
        ))}
      </ol>
    </details>
  )
}

function HouseCard({ save, house, beds, busy, onAction, onSelectHero }: { save: GameState; house: House; beds: { used: number; total: number }; busy: boolean; onAction: (action: GameAction) => void; onSelectHero: (id: string) => void }) {
  const { t } = useTranslation()
  const fame = houseFame(save, house)
  const stage = houseStage(save, house)
  const next = nextStageFame(stage)
  const { living } = houseMembers(save, house)
  const wives = save.roster.filter((hero) => hero.gender === 'female' && hero.family !== house.name && living.some((member) => member.id === hero.spouseId))
  const cost = estateCost(house.estate + 1)
  const building = save.estateWork?.houseId === house.id
  // Fame is ready for the next crest stage but the estate holds it back.
  const capped = house.estate > 0 && house.estate < MAX_ESTATE && next != null && fame.total >= next && stage >= house.estate
  return (
    <div className="card house-card">
      <div className="line">
        <CrestBadge crest={house.crest} />
        <span className="hero-row-body">
          <strong>{t('houses.houseOf', { name: house.name })}</strong>
          <span className="chips">
            <Chip tone="info">{t(`bloodline.${house.bloodline}.name`)}</Chip>
            <Chip>{t('houses.stage', { stage, max: MAX_STAGE })}</Chip>
            <Chip>{t('houses.estate', { level: house.estate, max: MAX_ESTATE })}</Chip>
            {house.estate > 0 ? <Chip>{t('houses.beds', { used: beds.used, total: estateBeds(house) })}</Chip> : null}
          </span>
        </span>
        <FamilyPictureButton save={save} family={house.name} />
      </div>
      <div className="line">
        <span>{t('houses.fame', { fame: fame.total })}</span>
        {next != null && next > 0 ? <Bar value={fame.total} max={next} tone="warn" /> : null}
      </div>
      <p className="muted">{t('houses.fameParts', { births: fame.births, adults: fame.adults, feats: fame.feats, legends: fame.legends })}</p>
      {capped ? <p className="banner">{t('houses.capped')}</p> : null}
      <Perks house={house} stage={stage} fame={fame.total} />
      <Annex house={house} onAction={onAction} />
      {house.estate === 0 ? <p className="muted">{t('houses.noEstate')}</p> : null}
      <div className="chips">
        {[...living, ...wives].map((hero: Hero) => (
          <button key={hero.id} type="button" className="chip-button" onClick={() => onSelectHero(hero.id)}>{hero.name}</button>
        ))}
      </div>
      {cost ? (
        <div className="line">
          <CostList cost={cost} save={save} />
          <span className="muted">{waitLabel(cost.ms)}</span>
          <button type="button" className="btn" disabled={busy || !affordable(cost, save)} onClick={() => onAction({ type: 'buildEstate', houseId: house.id, now: gameNow() })}>
            {building ? t('houses.inProgress') : house.estate === 0 ? t('houses.buildEstate') : t('houses.upgradeEstate', { level: house.estate + 1 })}
          </button>
        </div>
      ) : <Chip tone="good">{t('houses.estateMax')}</Chip>}
      <SonsInLaw save={save} house={house} onAction={onAction} />
      <Dissolve save={save} house={house} stage={stage} building={building} onAction={onAction} />
    </div>
  )
}

// Giving up a house for its plot: what goes, what stays, then a second button.
function Dissolve({ save, house, stage, building, onAction }: { save: GameState; house: House; stage: number; building: boolean; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return <button type="button" className="btn small dissolve-open" onClick={() => setAsking(true)}>{t('dissolve.open')}</button>
  }
  const { refund, short } = dissolveTerms(save, house)
  const back = Object.entries(refund).some(([, amount]) => amount > 0)
  return (
    <div className="banner warn dissolve" role="group" aria-label={t('dissolve.ask', { name: house.name })}>
      <strong>{t('dissolve.ask', { name: house.name })}</strong>
      <ul>
        <li>{house.estate > 0 ? t('dissolve.lose', { estate: house.estate, stage }) : t('dissolve.loseBare')}</li>
        <li>{t('dissolve.keep')}</li>
        <li>{t('dissolve.line', { line: t(`bloodline.${house.bloodline}.name`) })}</li>
      </ul>
      {back ? <div className="line"><span>{t('dissolve.back')}</span><span className="cost">{Object.entries(refund).filter(([, amount]) => amount > 0).map(([kind, amount]) => <Res key={kind} kind={kind as ResourceKind} amount={amount} light />)}</span></div> : null}
      {building ? <p>{t('dissolve.building')}</p> : short > 0 ? <p>{t('dissolve.beds', { count: short })}</p> : null}
      <p>{t('dissolve.final')}</p>
      <div className="chips">
        <button type="button" className="btn" onClick={() => setAsking(false)}>{t('dissolve.cancel')}</button>
        <button type="button" className="btn danger" disabled={building || short > 0} onClick={() => onAction({ type: 'dissolveHouse', houseId: house.id })}>{t('dissolve.do')}</button>
      </div>
    </div>
  )
}

function FoundForm({ save, hero, onAction, onDone }: { save: GameState; hero: Hero | undefined; onAction: (action: GameAction) => void; onDone: () => void }) {
  const { t } = useTranslation()
  const [color, setColor] = useState(0)
  const [pattern, setPattern] = useState(houseRules.crest.patterns[0]!)
  const lines = hero ? foundingLines(hero) : []
  const best = bestLine(save, lines)
  const [picked, setBloodline] = useState<BloodlineId>(best?.line ?? lines[0] ?? 'steel')
  if (!hero) return null
  const bloodline = lines.includes(picked) ? picked : lines[0]!
  const poor = save.gold < houseRules.found.gold
  return (
    <div className="column found-form">
      <div className="line">
        <CrestBadge crest={{ color, pattern }} size={56} />
        <strong>{t('houses.houseOf', { name: hero.family ?? hero.name })}</strong>
      </div>
      <p className="muted">{t('houses.pickBloodline')}</p>
      {hero.blood?.main ? <p className="banner">{t('houses.ownLine', { name: hero.name, line: t(`bloodline.${hero.blood.main.id}.name`) })}</p> : null}
      <div className="column">
        {lines.map((id) => (
          <button key={id} type="button" className={bloodline === id ? 'hero-row selected' : 'hero-row'} aria-pressed={bloodline === id} onClick={() => setBloodline(id)}>
            <span className="hero-row-body">
              <strong>{t(`bloodline.${id}.name`)} {best?.line === id && lines.length > 1 ? <Chip tone="good">{t('houses.best')}</Chip> : null}</strong>
              <span className="muted">{t(`bloodline.${id}.about`)}</span>
              <span className="small">{t('houses.answers', { trials: trialsOf(id).map((trial) => t(`ordeal.${trial}.name`)).join(', ') })}</span>
            </span>
          </button>
        ))}
      </div>
      {best && lines.length > 1 ? <p className="muted">{t('houses.bestWhy', { line: t(`bloodline.${best.line}.name`), dungeon: t(`dungeon.${best.dungeonId}.name`), trials: best.ids.map((trial) => t(`ordeal.${trial}.name`)).join(', ') })}</p> : null}
      <p className="banner">{t('houses.firstChild', { level: firstChildLevel(save, hero, bloodline) })}</p>
      {hero.blood?.main ? null : <p className="muted">{t('houses.bloodlineSoon')}</p>}
      <p className="muted">{t('houses.pickColor')}</p>
      <div className="chips">
        {houseRules.crest.colors.map((swatch, index) => (
          <button key={swatch} type="button" className="crest-swatch" aria-label={t('houses.colorN', { n: index + 1 })} aria-pressed={color === index} style={{ background: swatch }} onClick={() => setColor(index)} />
        ))}
      </div>
      <p className="muted">{t('houses.pickPattern')}</p>
      <div className="chips">
        {houseRules.crest.patterns.map((id) => (
          <button key={id} type="button" className="crest-pick" aria-pressed={pattern === id} aria-label={t(`crest.${id}`)} onClick={() => setPattern(id)}>
            <CrestBadge crest={{ color, pattern: id }} size={32} />
            <span>{t(`crest.${id}`)}</span>
          </button>
        ))}
      </div>
      <button type="button" className="btn primary" disabled={poor} onClick={() => { onAction({ type: 'foundHouse', heroId: hero.id, crest: { color, pattern }, bloodline, now: gameNow() }); onDone() }}>
        {t('houses.found', { gold: houseRules.found.gold })}
      </button>
    </div>
  )
}

// A hero's bloodlines: main and side line with their levels, the awakened
// abilities and a combined one (Docs/bloodline.md 6.2).
export function BloodChips({ blood, noble = false }: { blood: Blood | undefined; noble?: boolean }) {
  const { t } = useTranslation()
  if (!blood?.main && !blood?.side) return null
  const woke = awakened({ blood })
  return (
    <span className="chips">
      {blood.main ? <Chip tone="info">{t(noble ? 'blood.noble' : 'blood.main', { line: t(`bloodline.${blood.main.id}.name`), level: blood.main.level })}</Chip> : null}
      {blood.side ? <Chip>{t('blood.side', { line: t(`bloodline.${blood.side.id}.name`), level: blood.side.level })}</Chip> : null}
      {woke.map((id) => <Chip key={id} tone="good">{t('blood.awakened', { name: t(`blood.ability.${id}`) })}</Chip>)}
      {blood.combo ? <Chip tone="warn">{t('blood.combo', { name: t(`blood.comboName.${blood.combo}`) })}</Chip> : null}
    </span>
  )
}

const percent = (value: number) => Math.round(value * 100)

// Matchmaking (Docs/bloodline.md 10): only by hand, so only while the player is here.
// Any single man and woman may meet, house or not; the tavern shows it too (2026-12-15).
// The state after an action, so the match can tell how it went.
type Act = (action: GameAction) => GameState | undefined

export function Matchmaking({ save, onAction }: { save: GameState; onAction: Act }) {
  const { t } = useTranslation()
  const [meeting, setMeeting] = useState<Meeting | null>(null)
  // Pays for a meeting; the window opens only when it really took place.
  const meet = (man: string, woman: string) => {
    const before = { affinity: bondOf(save, man, woman), stage: bondStage(save, man, woman) }
    const next = onAction({ type: 'matchmake', a: man, b: woman, now: gameNow() })
    if (!next || next.notice) return
    play('open')
    // A couple about to marry leaves the lists behind the window, but stays in it.
    setMeeting((last) => ({ key: (last?.key ?? 0) + 1, man, woman, ...before }))
  }
  const now = gameNow()
  const living = save.roster.filter((hero) => hero.condition !== 'dead')
  const free = (hero: Hero) => !save.proposals.some((proposal) => proposal.a === hero.id || proposal.b === hero.id) && living.some((other) => canCourt(hero, other, now))
  const men = living.filter((hero) => hero.gender === 'male' && free(hero))
  const women = living.filter((hero) => hero.gender === 'female' && free(hero))
  const [manId, setMan] = useState('')
  const [womanId, setWoman] = useState('')
  const man = men.find((hero) => hero.id === manId) ?? men[0]
  const woman = women.find((hero) => hero.id === womanId) ?? women[0]
  // The gift goes in the name, so a pair that shares one is easy to spot (Docs/bloodline.md 6.3).
  const label = (hero: Hero) => `${hero.name}${hero.family ? ` · ${hero.family}` : ''} (${t('ui.level', { level: hero.level })})${hero.gift ? ` · ✦${giftName(t, hero.gift, giftStageOf(hero))}` : ''}`
  const matches = giftMatches(save, now).slice(0, 4)
  const nameOf = (id: string) => living.find((hero) => hero.id === id)?.name ?? id
  return (
    <div className="card">
      <h3>{t('match.title')}</h3>
      <p className="muted">{t('match.intro', { gold: bloodRules.match.gold })}</p>
      {!man || !woman ? <p className="muted">{t('match.none')}</p> : (
        <>
          {matches.length ? (
            <div className="column gift-matches">
              <span className="muted small">{t('match.giftPairs')}</span>
              <span className="chips">
                {matches.map((match) => (
                  <button type="button" key={`${match.manId}-${match.womanId}`} className={man.id === match.manId && woman.id === match.womanId ? 'btn small gold' : 'btn small'}
                    onClick={() => { setMan(match.manId); setWoman(match.womanId) }}>
                    {t('match.giftPair', { man: nameOf(match.manId), woman: nameOf(match.womanId), gift: giftName(t, match.gift, match.stage) })}
                  </button>
                ))}
              </span>
            </div>
          ) : null}
          <div className="line match-pair">
            <select aria-label={t('match.man')} value={man.id} onChange={(event) => setMan(event.target.value)}>
              {men.map((hero) => <option key={hero.id} value={hero.id}>{label(hero)}</option>)}
            </select>
            <select aria-label={t('match.woman')} value={woman.id} onChange={(event) => setWoman(event.target.value)}>
              {women.map((hero) => <option key={hero.id} value={hero.id}>{label(hero)}</option>)}
            </select>
          </div>
          <MatchPreview save={save} man={man} woman={woman} onMeet={() => { setMan(man.id); setWoman(woman.id); meet(man.id, woman.id) }} />
        </>
      )}
      {meeting ? createPortal(<MeetingWindow key={meeting.key} save={save} meeting={meeting} onAction={onAction} onAgain={() => meet(meeting.man, meeting.woman)} onClose={() => { play('close'); setMeeting(null) }} />, document.body) : null}
    </div>
  )
}

type Meeting = { key: number; man: string; woman: string; affinity: number; stage: ReturnType<typeof bondStage> }
const MEETING_MS = 2600

// The two are brought together, then how it went (Docs/bloodline.md, 2026-12-12).
function MeetingWindow({ save, meeting, onAction, onAgain, onClose }: { save: GameState; meeting: Meeting; onAction: Act; onAgain: () => void; onClose: () => void }) {
  const { t } = useTranslation()
  const [scene, setScene] = useState(true)
  // The bar starts where it was and fills once the result shows.
  const [filled, setFilled] = useState(false)
  const [join, setJoin] = useState(false)
  const man = save.roster.find((hero) => hero.id === meeting.man)
  const woman = save.roster.find((hero) => hero.id === meeting.woman)
  const proposal = save.proposals.find((entry) => [entry.a, entry.b].includes(meeting.man) && [entry.a, entry.b].includes(meeting.woman))
  const wed = man != null && man.spouseId === meeting.woman
  useEffect(() => {
    const timer = window.setTimeout(() => setScene(false), MEETING_MS)
    return () => window.clearTimeout(timer)
  }, [])
  useEffect(() => {
    if (scene) return
    play(proposal ? 'jackpot' : 'heal')
    const timer = window.setTimeout(() => setFilled(true), 80)
    return () => window.clearTimeout(timer)
    // Said once, as the result opens.
  }, [scene]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!man || !woman) return null
  const names = { man: man.name, woman: woman.name }
  const after = bondOf(save, man.id, woman.id)
  const stage = bondStage(save, man.id, woman.id)
  const more = Math.ceil((familyRules.proposeAt - after) / bloodRules.match.affinity)
  const room = housingFree(save) > 0
  const pairOf = (className: string) => (
    <span className={className}>
      <span className="meeting-man"><Portrait hero={man} large /><b>{man.name}</b></span>
      <span className="meeting-heart"><Heart size={34} fill="currentColor" aria-hidden="true" /></span>
      <span className="meeting-woman"><Portrait hero={woman} large /><b>{woman.name}</b></span>
    </span>
  )
  return (
    <Window title={t('match.title')} onClose={onClose} small>
      {scene ? (
        <button type="button" className="meeting-scene" onClick={() => setScene(false)} aria-label={t('match.skip')}>
          {pairOf('meeting-pair')}
          <span className="meeting-text">{t('match.scene')}</span>
        </button>
      ) : (
        <div className="column meeting-result" aria-live="polite">
          {pairOf(proposal || wed ? 'meeting-pair still love' : 'meeting-pair still')}
          <strong className="meeting-headline">{t(wed ? 'match.wed' : proposal ? 'match.proposed' : 'match.closer', names)}</strong>
          {wed ? <p>{man.joined ? t('sonInLaw.joined', { man: man.name, name: man.family }) : t(canFound(save, man) ? 'match.wedHouse' : 'match.wedNext')}</p> : (
            <>
              <div className="line"><span>{t('match.affinity', { value: `${Math.round(meeting.affinity)} → ${Math.round(after)}` })}</span><Bar value={filled ? after : meeting.affinity} max={100} tone="good" /></div>
              {stage !== meeting.stage ? <span className="chips"><Chip tone="good">{t(`family.stage.${meeting.stage}`)} → {t(`family.stage.${stage}`)}</Chip></span> : null}
              <p className="muted">{proposal ? t(room ? 'match.askWed' : 'family.needHouse') : t('match.more', { count: Math.max(1, more) })}</p>
            </>
          )}
          {proposal && !wed ? <JoinCompare save={save} man={man} woman={woman} join={join} onPick={setJoin} /> : null}
          <div className="actions">
            {proposal && !wed ? (
              <button type="button" className="btn gold" disabled={!room} onClick={() => {
                const next = onAction({ type: 'acceptProposal', a: proposal.a, b: proposal.b, now: gameNow(), ...(join && joinableHouse(save, man, woman) ? { join } : {}) })
                if (next && !next.notice) play('victory')
              }}>{t('match.accept')}</button>
            ) : null}
            {!proposal && !wed ? (
              <button type="button" className="btn primary" disabled={save.gold < bloodRules.match.gold} onClick={onAgain}>{t('match.again', { gold: bloodRules.match.gold })}</button>
            ) : null}
            <button type="button" className="btn" onClick={onClose}>{t(proposal && !wed ? 'family.later' : 'match.ok')}</button>
          </div>
        </div>
      )}
    </Window>
  )
}

// What a couple's child may be, as chips.
function ChildChips({ forecast }: { forecast: ChildForecast }) {
  const { t } = useTranslation()
  const { blood } = forecast
  return (
    <span className="chips">
      <Chip>{t('match.potential', { low: forecast.potential[0], high: forecast.potential[1] })}</Chip>
      {blood.main ? <Chip tone="info">{t('match.main', { line: t(`bloodline.${blood.main.id}.name`), level: blood.main.level, chance: percent(blood.raise) })}</Chip> : <Chip>{t('match.noMain')}</Chip>}
      {blood.side ? <Chip>{t('match.side', { line: t(`bloodline.${blood.side.id}.name`), level: blood.side.level, chance: percent(blood.sideChance) })}</Chip> : null}
      {forecast.bloodClass && forecast.bloodClass.chance > 0 ? <Chip tone="good">{t('match.bloodClass', { name: t(`class.${forecast.bloodClass.classId}`), chance: percent(forecast.bloodClass.chance) })}</Chip> : null}
      {blood.combo && blood.comboChance > 0 ? <Chip tone="warn">{t('match.combo', { name: t(`blood.comboName.${blood.combo}`), chance: percent(blood.comboChance) })}</Chip> : null}
      {forecast.gifts.map((entry) => <Chip key={entry.gift} tone="warn">{t('match.gift', { name: giftName(t, entry.gift, entry.stage), chance: percent(entry.chance) })}</Chip>)}
    </span>
  )
}

// Two ways to wed a daughter of a house (Docs/bloodline.md, 2026-12-25): he
// joins her house and the child takes its line, or the child takes his. With
// `onPick` it is a choice; without, it only compares. One plain forecast when
// he may not join.
export function JoinCompare({ save, man, woman, join = false, onPick }: { save: GameState; man: Hero; woman: Hero; join?: boolean; onPick?: (join: boolean) => void }) {
  const { t } = useTranslation()
  const house = joinableHouse(save, man, woman)
  const plain = <ChildChips forecast={forecastChild(save, woman, man)} />
  if (!house) return onPick ? null : plain
  const ways = [
    { join: false, title: t('sonInLaw.plain', { name: man.family ?? man.name }), chips: plain },
    { join: true, title: t('sonInLaw.join', { name: house.name }), chips: <ChildChips forecast={forecastChild(save, woman, man, true)} /> },
  ]
  return (
    <div className="column">
      {onPick ? <p className="muted small">{t('sonInLaw.ask')}</p> : null}
      {ways.map((way) => {
        const body = <><strong>{way.title}</strong>{way.chips}</>
        return onPick
          ? <button key={way.title} type="button" className={way.join === join ? 'join-way selected' : 'join-way'} aria-pressed={way.join === join} onClick={() => onPick(way.join)}>{body}</button>
          : <div key={way.title} className="join-way">{body}</div>
      })}
      {onPick ? null : <p className="muted small">{t('sonInLaw.note')}</p>}
    </div>
  )
}

// Couples wed before, whose husband may still join this house.
function SonsInLaw({ save, house, onAction }: { save: GameState; house: House; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const [asking, setAsking] = useState<string | null>(null)
  const couples = save.roster.flatMap((man) => {
    const wife = man.spouseId ? save.roster.find((hero) => hero.id === man.spouseId) : undefined
    return wife && joinableHouse(save, man, wife)?.id === house.id ? [{ man, wife }] : []
  })
  if (couples.length === 0) return null
  return (
    <div className="column">
      <strong>{t('sonInLaw.title')}</strong>
      {couples.map(({ man, wife }) => asking === man.id ? (
        <div key={man.id} className="banner column">
          <strong>{t('houses.couple', { name: man.name, wife: wife.name })}</strong>
          <JoinCompare save={save} man={man} woman={wife} />
          <p className="small">{t('sonInLaw.born')}</p>
          <div className="actions">
            <button type="button" className="btn small" onClick={() => setAsking(null)}>{t('dissolve.cancel')}</button>
            <button type="button" className="btn small gold" onClick={() => { setAsking(null); onAction({ type: 'joinHouse', heroId: man.id }) }}>{t('sonInLaw.do')}</button>
          </div>
        </div>
      ) : (
        <div key={man.id} className="line">
          <span>{t('houses.couple', { name: man.name, wife: wife.name })}</span>
          {canHaveChild(save, man) ? null : <Chip tone="warn">{t('houses.noChild')}</Chip>}
          <button type="button" className="btn small" onClick={() => setAsking(man.id)}>{t('sonInLaw.do')}</button>
        </div>
      ))}
    </div>
  )
}

function MatchPreview({ save, man, woman, onMeet }: { save: GameState; man: Hero; woman: Hero; onMeet: () => void }) {
  const { t } = useTranslation()
  const now = gameNow()
  if (!canCourt(man, woman, now)) {
    return <p className="banner warn">{t('match.kin')}</p>
  }
  const affinity = bondOf(save, man.id, woman.id)
  return (
    <div className="column">
      <div className="line"><span>{t('match.affinity', { value: Math.round(affinity) })}</span><Bar value={affinity} max={100} tone="good" /></div>
      <div className="line"><span className="muted">{man.name}</span><span className="chips"><GiftBadge hero={man} compact /><BloodChips blood={man.blood} /></span></div>
      <div className="line"><span className="muted">{woman.name}</span><span className="chips"><GiftBadge hero={woman} compact /><BloodChips blood={woman.blood} /></span></div>
      <p className="muted">{t('match.child')}</p>
      <JoinCompare save={save} man={man} woman={woman} />
      <button type="button" className="btn primary" disabled={save.gold < bloodRules.match.gold} onClick={onMeet}>
        {t('match.go', { gold: bloodRules.match.gold })}
      </button>
    </div>
  )
}

const pct = (value: number | undefined) => Math.round((value ?? 0) * 100)
const first = (table: Record<string, number> | undefined) => Object.values(table ?? {})[0]

// One perk of a bloodline in words, for the house, party and hero screens.
function perkText(t: TFunction, kind: 'passive' | 'bond' | 'skill' | 'secret', line: string): string {
  const { passive, bond, skill } = houseRules.perks
  if (kind === 'passive') return t(`perk.passive.${line}`, { v: pct(first(passive[line as keyof typeof passive])) })
  if (kind === 'bond') return t(`perk.bond.${line}`, { v: pct(first(bond[line as keyof typeof bond])) })
  if (kind === 'skill') return t(`perk.skill.${line}.text`, { v: pct(first(skill[line as keyof typeof skill])) })
  return t(`perk.secret.${line}`)
}

type PerkRow = { key: string; on: boolean; text: string }

function PerkRows({ rows }: { rows: PerkRow[] }) {
  return <ul className="perk-rows">{rows.map((row) => <li key={row.key} className={row.on ? 'perk-on' : 'muted'}>{row.on ? '✓ ' : ''}{row.text}</li>)}</ul>
}

// The house perks a party gets as it stands (Docs/bloodline.md 7, 2026-12-05):
// active ones ticked, the bond and the skill hinted while one step short.
export function PartyHousePerks({ save, heroes }: { save: GameState; heroes: Hero[] }) {
  const { t } = useTranslation()
  const houses = partyHouses(save, heroes)
  if (houses.length === 0) return null
  return (
    <div className="party-houses">
      {houses.map((house) => {
        const line = house.bloodline
        const skillName = t(`perk.skill.${line}.name`)
        const rows: PerkRow[] = [{ key: 'passive', on: true, text: t('houses.perkLine.passive', { text: perkText(t, 'passive', line) }) }]
        if (house.stage >= 2) rows.push(house.bond
          ? { key: 'bond', on: true, text: t('houses.perkLine.bond', { text: perkText(t, 'bond', line) }) }
          : { key: 'bond', on: false, text: t('houses.perkLine.bondHint', { text: perkText(t, 'bond', line) }) })
        if (house.stage >= 3) rows.push(house.skill
          ? { key: 'skill', on: true, text: t('houses.perkLine.skill', { name: skillName, text: perkText(t, 'skill', line) }) }
          : { key: 'skill', on: false, text: t('houses.perkLine.skillHint', { name: skillName, level: houseRules.perks.skillLevel }) })
        if (house.secret) rows.push({ key: 'secret', on: true, text: t('houses.perkLine.secret', { text: perkText(t, 'secret', line) }) })
        return (
          <div key={house.houseId} className="party-house">
            <span className="chips"><Chip tone="info">{t('houses.perkLine.house', { name: house.name, stage: house.stage })}</Chip><Chip>{t('houses.perkLine.members', { count: house.members })}</Chip></span>
            <PerkRows rows={rows} />
          </div>
        )
      })}
    </div>
  )
}

// What one hero gets from their house (Docs/bloodline.md 7, 2026-12-05).
export function HeroHousePerks({ save, hero }: { save: GameState; hero: Hero }) {
  const { t } = useTranslation()
  const perk = perkOf(save, hero)
  if (!perk || perk.stage < 1) return null
  const line = perk.bloodline
  const skillName = t(`perk.skill.${line}.name`)
  const rows: PerkRow[] = [{ key: 'passive', on: true, text: t('houses.perkLine.passive', { text: perkText(t, 'passive', line) }) }]
  if (perk.stage >= 2) rows.push({ key: 'bond', on: false, text: t('houses.perkLine.bondWith', { text: perkText(t, 'bond', line) }) })
  if (perk.stage >= 3) rows.push(hero.level >= houseRules.perks.skillLevel
    ? { key: 'skill', on: true, text: t('houses.perkLine.skill', { name: skillName, text: perkText(t, 'skill', line) }) }
    : { key: 'skill', on: false, text: t('houses.perkLine.skillAt', { name: skillName, level: houseRules.perks.skillLevel }) })
  if (perk.stage >= 4) rows.push({ key: 'legacy', on: true, text: t('houses.perkLine.legacy') })
  if (perk.stage >= 5) rows.push({ key: 'secret', on: true, text: t('houses.perkLine.secret', { text: perkText(t, 'secret', line) }) })
  return (
    <div className="party-house">
      <span className="chips"><Chip tone="info">{t('houses.perkLine.stage', { stage: perk.stage })}</Chip></span>
      <PerkRows rows={rows} />
    </div>
  )
}

// What each crest stage gives this house (Docs/bloodline.md 7).
function Perks({ house, stage, fame }: { house: House; stage: number; fame: number }) {
  const { t } = useTranslation()
  const line = house.bloodline
  const rows = [
    t('houses.perk.s1', { text: perkText(t, 'passive', line) }),
    t('houses.perk.s2', { text: perkText(t, 'bond', line) }),
    t('houses.perk.s3', { name: t(`perk.skill.${line}.name`), level: houseRules.perks.skillLevel, text: perkText(t, 'skill', line) }),
    t('houses.perk.s4'),
    t('houses.perk.s5', { text: perkText(t, 'secret', line) }),
  ]
  const need = nextStageFame(stage)
  // What the next stage still waits for: fame, the estate level, or both.
  const next = need == null ? null : [
    fame < need ? t('houses.perkLine.needFame', { fame, need }) : null,
    house.estate < stage + 1 ? t('houses.perkLine.needEstate', { level: stage + 1 }) : null,
  ].filter(Boolean).join(' · ')
  return (
    <details className="perks" open={stage >= 1}>
      <summary>{t('houses.perk.title', { stage })}</summary>
      <ul>
        {rows.map((row, index) => <li key={index} className={index < stage ? 'perk-on' : 'muted'}>{index < stage ? '✓ ' : ''}{row}</li>)}
      </ul>
      {next ? <p className="muted">{t('houses.perkLine.next', { stage: stage + 1, what: next })}</p> : null}
    </details>
  )
}

// The annex: one of three, once the estate reaches Lv3 (Docs/bloodline.md 5.1).
function Annex({ house, onAction }: { house: House; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const { annexes } = houseRules
  if (house.annex) {
    return <p className="line"><Chip tone="good">{t(`houses.annex.${house.annex}.name`)}</Chip><span className="muted">{t(`houses.annex.${house.annex}.about`, { v: annexValue(house.annex) })}</span></p>
  }
  if (house.estate < annexes.estate) {
    return <p className="muted">{t('houses.annex.locked', { level: annexes.estate })}</p>
  }
  return (
    <div className="column">
      <p className="muted">{t('houses.annex.pick')}</p>
      {(annexes.ids as AnnexId[]).map((id) => (
        <button key={id} type="button" className="hero-row" onClick={() => onAction({ type: 'chooseAnnex', houseId: house.id, annex: id })}>
          <span className="hero-row-body">
            <strong>{t(`houses.annex.${id}.name`)}</strong>
            <span className="muted">{t(`houses.annex.${id}.about`, { v: annexValue(id) })}</span>
          </span>
        </button>
      ))}
    </div>
  )
}

function annexValue(id: AnnexId): number {
  const { annexes } = houseRules
  return id === 'shrine' ? annexes.shrine : id === 'hall' ? pct(annexes.hall.drillXp) : pct(annexes.library)
}
