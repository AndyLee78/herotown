import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  MAX_ESTATE,
  MAX_STAGE,
  awakened,
  bloodRules,
  bondOf,
  canCourt,
  canFound,
  forecastChild,
  foundingLines,
  crestColor,
  districtOpen,
  estateBeds,
  estateCost,
  freePlots,
  houseFame,
  houseMembers,
  houseRules,
  houseStage,
  housing,
  nextStageFame,
  plotCount,
  type AnnexId,
  type Blood,
  type Crest,
  type GameAction,
  type GameState,
  type House,
} from '../../core'
import type { BloodlineId, Hero } from '../../core/types'
import { gameNow } from '../clock'
import { Bar, Chip, CostList, Portrait, affordable, useNow, waitLabel } from './kit'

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

export function CrestBadge({ crest, size = 40 }: { crest: Crest; size?: number }) {
  const color = crestColor(crest)
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-hidden="true" className="crest-badge">
      <path d="M3 3h18v8c0 5-4 9-9 10C7 20 3 16 3 11z" fill={color} stroke="rgba(0,0,0,.35)" strokeWidth="1" />
      <path d={GLYPHS[crest.pattern] ?? GLYPHS.lion} fill="none" stroke="#fff7e0" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

export function Houses({ save, onAction, onSelectHero }: { save: GameState; onAction: (action: GameAction) => void; onSelectHero: (id: string) => void }) {
  const { t } = useTranslation()
  const now = useNow(save.estateWork != null)
  const [founding, setFounding] = useState<string | null>(null)
  if (!districtOpen(save)) {
    return <p className="banner">{t('houses.locked', { level: houseRules.unlockTown })}</p>
  }
  const houses = save.houses ?? []
  const plots = plotCount(save)
  const open = freePlots(save).length
  const founders = save.roster.filter((hero) => canFound(save, hero))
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
      <p className="muted">{t('houses.intro')}</p>
      {houses.map((house) => (
        <HouseCard key={house.id} save={save} house={house} beds={beds.estates[house.id] ?? { used: 0, total: 0 }} busy={work != null} onAction={onAction} onSelectHero={onSelectHero} />
      ))}
      <div className="card">
        <h3>{t('houses.foundTitle')}</h3>
        {open === 0 ? <p className="muted">{t('houses.noPlot')}</p> : founders.length === 0 ? <p className="muted">{t('houses.noFounder')}</p> : null}
        {open > 0 && founders.length > 0 ? (
          <div className="hero-list">
            {founders.map((hero) => (
              <button key={hero.id} type="button" className={founding === hero.id ? 'hero-row selected' : 'hero-row'} aria-pressed={founding === hero.id} onClick={() => setFounding(founding === hero.id ? null : hero.id)}>
                <Portrait hero={hero} />
                <span className="hero-row-body">
                  <strong>{t('houses.houseOf', { name: hero.family ?? hero.name })}</strong>
                  <span className="muted">{t('houses.founderLine', { name: hero.name })}</span>
                </span>
              </button>
            ))}
          </div>
        ) : null}
        {founding && open > 0 ? <FoundForm save={save} hero={founders.find((hero) => hero.id === founding)} onAction={onAction} onDone={() => setFounding(null)} /> : null}
      </div>
      <Matchmaking save={save} onAction={onAction} />
    </div>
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
      </div>
      <div className="line">
        <span>{t('houses.fame', { fame: fame.total })}</span>
        {next != null && next > 0 ? <Bar value={fame.total} max={next} tone="warn" /> : null}
      </div>
      <p className="muted">{t('houses.fameParts', { births: fame.births, adults: fame.adults, feats: fame.feats, legends: fame.legends })}</p>
      {capped ? <p className="banner">{t('houses.capped')}</p> : null}
      <Perks house={house} stage={stage} />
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
    </div>
  )
}

function FoundForm({ save, hero, onAction, onDone }: { save: GameState; hero: Hero | undefined; onAction: (action: GameAction) => void; onDone: () => void }) {
  const { t } = useTranslation()
  const [color, setColor] = useState(0)
  const [pattern, setPattern] = useState(houseRules.crest.patterns[0]!)
  const lines = hero ? foundingLines(hero) : []
  const [picked, setBloodline] = useState<BloodlineId>(lines[0] ?? 'steel')
  if (!hero) return null
  const bloodline = lines.includes(picked) ? picked : lines[0]!
  const poor = save.gold < houseRules.found.gold
  return (
    <div className="column found-form">
      <div className="line">
        <CrestBadge crest={{ color, pattern }} size={56} />
        <strong>{t('houses.houseOf', { name: hero.family ?? hero.name })}</strong>
      </div>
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
      <p className="muted">{t('houses.pickBloodline')}</p>
      <div className="column">
        {lines.map((id) => (
          <button key={id} type="button" className={bloodline === id ? 'hero-row selected' : 'hero-row'} aria-pressed={bloodline === id} onClick={() => setBloodline(id)}>
            <span className="hero-row-body">
              <strong>{t(`bloodline.${id}.name`)}</strong>
              <span className="muted">{t(`bloodline.${id}.about`)}</span>
            </span>
          </button>
        ))}
      </div>
      <p className="muted">{t(lines.length === 1 ? 'houses.ownLine' : 'houses.bloodlineSoon')}</p>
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
function Matchmaking({ save, onAction }: { save: GameState; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const now = gameNow()
  const living = save.roster.filter((hero) => hero.condition !== 'dead')
  const free = (hero: Hero) => !save.proposals.some((proposal) => proposal.a === hero.id || proposal.b === hero.id) && living.some((other) => canCourt(hero, other, now))
  const men = living.filter((hero) => hero.gender === 'male' && free(hero))
  const women = living.filter((hero) => hero.gender === 'female' && free(hero))
  const [manId, setMan] = useState('')
  const [womanId, setWoman] = useState('')
  const man = men.find((hero) => hero.id === manId) ?? men[0]
  const woman = women.find((hero) => hero.id === womanId) ?? women[0]
  const label = (hero: Hero) => `${hero.name}${hero.family ? ` · ${hero.family}` : ''} (${t('ui.level', { level: hero.level })})`
  return (
    <div className="card">
      <h3>{t('match.title')}</h3>
      <p className="muted">{t('match.intro', { gold: bloodRules.match.gold })}</p>
      {!man || !woman ? <p className="muted">{t('match.none')}</p> : (
        <>
          <div className="line">
            <select aria-label={t('match.man')} value={man.id} onChange={(event) => setMan(event.target.value)}>
              {men.map((hero) => <option key={hero.id} value={hero.id}>{label(hero)}</option>)}
            </select>
            <select aria-label={t('match.woman')} value={woman.id} onChange={(event) => setWoman(event.target.value)}>
              {women.map((hero) => <option key={hero.id} value={hero.id}>{label(hero)}</option>)}
            </select>
          </div>
          <MatchPreview save={save} man={man} woman={woman} onAction={onAction} />
        </>
      )}
    </div>
  )
}

function MatchPreview({ save, man, woman, onAction }: { save: GameState; man: Hero; woman: Hero; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const now = gameNow()
  if (!canCourt(man, woman, now)) {
    return <p className="banner warn">{t('match.kin')}</p>
  }
  const forecast = forecastChild(save, woman, man)
  const { blood } = forecast
  const affinity = bondOf(save, man.id, woman.id)
  return (
    <div className="column">
      <div className="line"><span>{t('match.affinity', { value: Math.round(affinity) })}</span><Bar value={affinity} max={100} tone="good" /></div>
      <div className="line"><span className="muted">{man.name}</span><BloodChips blood={man.blood} /></div>
      <div className="line"><span className="muted">{woman.name}</span><BloodChips blood={woman.blood} /></div>
      <p className="muted">{t('match.child')}</p>
      <span className="chips">
        <Chip>{t('match.potential', { low: forecast.potential[0], high: forecast.potential[1] })}</Chip>
        {blood.main ? <Chip tone="info">{t('match.main', { line: t(`bloodline.${blood.main.id}.name`), level: blood.main.level, chance: percent(blood.raise) })}</Chip> : <Chip>{t('match.noMain')}</Chip>}
        {blood.side ? <Chip>{t('match.side', { line: t(`bloodline.${blood.side.id}.name`), level: blood.side.level, chance: percent(blood.sideChance) })}</Chip> : null}
        {forecast.bloodClass && forecast.bloodClass.chance > 0 ? <Chip tone="good">{t('match.bloodClass', { name: t(`class.${forecast.bloodClass.classId}`), chance: percent(forecast.bloodClass.chance) })}</Chip> : null}
        {blood.combo && blood.comboChance > 0 ? <Chip tone="warn">{t('match.combo', { name: t(`blood.comboName.${blood.combo}`), chance: percent(blood.comboChance) })}</Chip> : null}
      </span>
      <button type="button" className="btn primary" disabled={save.gold < bloodRules.match.gold} onClick={() => onAction({ type: 'matchmake', a: man.id, b: woman.id, now: gameNow() })}>
        {t('match.go', { gold: bloodRules.match.gold })}
      </button>
    </div>
  )
}

const pct = (value: number | undefined) => Math.round((value ?? 0) * 100)
const first = (table: Record<string, number> | undefined) => Object.values(table ?? {})[0]

// What each crest stage gives this house (Docs/bloodline.md 7).
function Perks({ house, stage }: { house: House; stage: number }) {
  const { t } = useTranslation()
  const line = house.bloodline
  const { passive, bond, skill, skillLevel } = houseRules.perks
  const rows = [
    t('houses.perk.s1', { text: t(`perk.passive.${line}`, { v: pct(first(passive[line])) }) }),
    t('houses.perk.s2', { text: t(`perk.bond.${line}`, { v: pct(first(bond[line])) }) }),
    t('houses.perk.s3', { name: t(`perk.skill.${line}.name`), level: skillLevel, text: t(`perk.skill.${line}.text`, { v: pct(first(skill[line])) }) }),
    t('houses.perk.s4'),
    t('houses.perk.s5', { text: t(`perk.secret.${line}`) }),
  ]
  return (
    <details className="perks">
      <summary>{t('houses.perk.title', { stage })}</summary>
      <ul>
        {rows.map((row, index) => <li key={index} className={index < stage ? 'perk-on' : 'muted'}>{index < stage ? '✓ ' : ''}{row}</li>)}
      </ul>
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
