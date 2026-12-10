import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Beer } from 'lucide-react'
import { adRules, adsRemaining, affinityScale, bondOf, bondStage, courtBlock, familyRules, gatherLeft, gatherPreview, tavernCost, heroBusy, isChild, personalityOf, tavernRules, type BondStage, type GameAction, type GameState, type Hero } from '../../core'
import { Bar, Chip, Portrait, Res, useNow, waitLabel, Window } from './kit'
import { gameNow } from '../clock'
import { UiIcon } from './icons'

// A night at the tavern as it was when the cups were raised: who came, and
// each pair's affinity and stage before (2026-12-10).
type Night = { ids: string[]; pairs: { a: string; b: string; before: number; stage: BondStage }[] }

// How long the short scene plays before the results (a tap skips it).
const SCENE_MS = 2200

export function Tavern({ save, onAction, busy: adBusy = false, onWatch }: { save: GameState; onAction: (action: GameAction) => void; busy?: boolean; onWatch?: (heroIds: string[]) => void }) {
  const { t, i18n } = useTranslation()
  const [selected, setSelected] = useState<string[]>([])
  const [night, setNight] = useState<Night | null>(null)
  const now = useNow(save.expeditions.length > 0 || save.scout != null || save.drills.length > 0)
  const level = save.buildings.tavern
  const left = gatherLeft(save)
  const adults = save.roster.filter((hero) => !isChild(hero)).map((hero) => ({ hero, busy: heroBusy(save, hero.id) }))
  const active = selected.filter((id) => adults.some(({ hero, busy }) => hero.id === id && !busy && hero.condition !== 'dead'))
  const preview = gatherPreview(save, active)
  const number = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 0 })
  const cost = tavernCost(save)
  // An ad round lands once the ad is watched: the night shows when the
  // tavern's last round changes (2026-12-10).
  const waiting = useRef<{ night: Night; at: number | undefined } | null>(null)
  const lastAt = save.tavern?.last?.at
  useEffect(() => {
    if (waiting.current && waiting.current.at !== lastAt) {
      setNight(waiting.current.night)
      waiting.current = null
      setSelected([])
    }
  }, [lastAt])
  if (level < 1) return <p className="banner">{t('result.noTavern')}</p>
  const snapshot = (): Night => ({ ids: active, pairs: preview.map(({ a, b }) => ({ a, b, before: bondOf(save, a, b), stage: bondStage(save, a, b) })) })
  const gather = () => {
    setNight(snapshot())
    onAction({ type: 'gather', heroIds: active })
    setSelected([])
  }
  const adsLeft = adsRemaining(save, 'tavern', gameNow())
  const watch = () => {
    waiting.current = { night: snapshot(), at: lastAt }
    onWatch?.(active)
  }
  const enough = active.length >= tavernRules.minPeople && save.gold >= cost
  return (
    <div className="column">
      <div className="banner">
        <Chip>{t('tavern.left', { left, total: tavernRules.sessionsPerSeason[level - 1] })}</Chip>
        <Res kind="gold" amount={cost} />
      </div>
      {/* The level table is reference, folded away so the heroes come first (2026-12-10). */}
      <details className="fold tavern-levels">
        <summary>{t('tavern.levels')}</summary>
        <table className="school-effects tavern-effects">
          <thead><tr>{(['level', 'sessions', 'cost', 'affinity', 'mingle', 'festival'] as const).map((key) => <th scope="col" key={key}>{t(`tavern.${key}`)}</th>)}</tr></thead>
          <tbody>{tavernRules.sessionsPerSeason.map((sessions, index) => (
            <tr key={index} aria-current={index + 1 === level ? 'true' : undefined}>
              <th scope="row">{index + 1}</th><td>{sessions}</td>
              <td>{tavernRules.cost[index]}</td>
              <td>+{tavernRules.affinity[index]}</td>
              <td>+{(index + 1) * tavernRules.minglePerLevel}</td>
              <td>×{tavernRules.festivalScale[index]!.toLocaleString(i18n.language, { maximumFractionDigits: 2 })}</td>
            </tr>
          ))}</tbody>
        </table>
        <p className="muted">{t('tavern.beyondTrips', { cap: familyRules.tripAffinityCap })}</p>
      </details>
      <p className="muted">{t('tavern.choose', { min: tavernRules.minPeople, max: tavernRules.maxPeople })} <b>{active.length}/{tavernRules.maxPeople}</b></p>
      {/* Small cards in a grid instead of one wide row each (2026-12-10). */}
      <div className="tavern-list">
        {adults.map(({ hero, busy }) => {
          const checked = active.includes(hero.id)
          const unavailable = busy != null || hero.condition === 'dead'
          const reason = busy ? t(`tavern.busy.${busy.kind}`, { time: waitLabel(busy.until - now) }) : unavailable ? t('condition.dead') : ''
          return <button key={hero.id} type="button" aria-pressed={checked} className={checked ? 'tavern-pick selected' : 'tavern-pick'}
            disabled={unavailable || (!checked && active.length >= tavernRules.maxPeople)} title={reason || undefined}
            onClick={() => setSelected(checked ? active.filter((id) => id !== hero.id) : [...active, hero.id])}>
            <Portrait hero={hero} />
            <span className="tavern-pick-body">
              <strong>{hero.name}</strong>
              <span className="muted">{reason || `${t(`gender.${hero.gender}`)} · ${t(`personality.names.${personalityOf(hero)}`)}`}</span>
            </span>
          </button>
        })}
      </div>
      {preview.length ? <div className="tavern-preview" aria-live="polite">{preview.map(({ a, b, affinity }) => {
        const first = adults.find(({ hero }) => hero.id === a)!.hero
        const second = adults.find(({ hero }) => hero.id === b)!.hero
        const before = bondOf(save, a, b)
        const fit = affinityScale(first, second)
        const blocked = courtBlock(first, second, save.lastTickAt)
        const stage = bondStage(save, a, b)
        return <div className="line" key={`${a}|${b}`}>
          <span>{t('tavern.preview', { a: first.name, b: second.name, before: number.format(before), after: number.format(Math.min(100, before + affinity)) })}</span>
          <Chip tone={stage === 'lover' || stage === 'spouse' ? 'good' : undefined}>{t(`family.stage.${stage}`)}</Chip>
          {stage === 'lover' && before >= familyRules.proposeAt ? <Chip tone="good">{t('tavern.proposeSoon')}</Chip> : null}
          {fit >= 1.15 ? <Chip tone="good">{t('personality.goodMatch')}</Chip> : null}
          {fit <= 0.85 ? <Chip tone="warn">{t('personality.badMatch')}</Chip> : null}
          {blocked ? <Chip>{t(`tavern.court.${blocked}`)}</Chip> : null}
        </div>
      })}</div> : null}
      {left > 0 || !onWatch ? (
        <button className="btn primary" type="button" disabled={!enough || left === 0} onClick={gather}>
          {t('tavern.gather')} <Res kind="gold" amount={cost} light />
        </button>
      ) : (
        // The season's rounds are spent: an ad opens one more, up to the daily cap.
        <button className="btn gold" type="button" disabled={!enough || adsLeft === 0 || adBusy} onClick={watch}>
          {t('tavern.adGather')} <Res kind="gold" amount={cost} light />
        </button>
      )}
      {left === 0 && onWatch ? <p className="muted">{t('tavern.adLeft', { left: adsLeft, total: adRules.tavern.daily })}</p> : null}
      {left === 0 && (!onWatch || adsLeft === 0) ? <p className="muted">{t('result.tavernFull')}</p> : null}
      {save.gold < cost ? <p className="muted">{t('result.poor')}</p> : null}
      {night ? createPortal(<NightWindow save={save} night={night} onClose={() => setNight(null)} />, document.body) : null}
    </div>
  )
}

// The short scene, then how each pair came out of it.
function NightWindow({ save, night, onClose }: { save: GameState; night: Night; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const [scene, setScene] = useState(true)
  useEffect(() => {
    const timer = window.setTimeout(() => setScene(false), SCENE_MS)
    return () => window.clearTimeout(timer)
  }, [])
  const number = new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 0 })
  const heroes = night.ids.map((id) => save.roster.find((hero) => hero.id === id)).filter((hero): hero is Hero => hero != null)
  const name = (id: string) => heroes.find((hero) => hero.id === id)?.name ?? '?'
  const courtOf = (a: string, b: string) => {
    const first = heroes.find((hero) => hero.id === a)
    const second = heroes.find((hero) => hero.id === b)
    return first && second ? courtBlock(first, second, save.lastTickAt) : null
  }
  const rows = night.pairs.map((pair) => ({ ...pair, after: bondOf(save, pair.a, pair.b), next: bondStage(save, pair.a, pair.b), block: courtOf(pair.a, pair.b) }))
  // Pairs whose stage moved first, then by how much they grew.
  rows.sort((x, y) => Number(y.next !== y.stage) - Number(x.next !== x.stage) || (y.after - y.before) - (x.after - x.before))
  const moved = rows.filter((row) => row.next !== row.stage).length
  return (
    <Window title={t('tavern.night.title')} icon={<UiIcon name="town" size={24} />} onClose={onClose} small>
      {scene ? (
        <button type="button" className="tavern-scene" onClick={() => setScene(false)} aria-label={t('tavern.night.skip')}>
          <span className="tavern-table">
            {heroes.map((hero, index) => (
              <span key={hero.id} className="tavern-seat" style={{ '--seat': index, '--seats': heroes.length } as CSSProperties}>
                <Portrait hero={hero} />
              </span>
            ))}
            <span className="tavern-cheers"><Beer size={30} /><Beer size={30} className="flip" /></span>
          </span>
          <span className="tavern-scene-text">{t('tavern.night.cheers')}</span>
        </button>
      ) : (
        <div className="column tavern-result">
          <p>{moved > 0 ? t('tavern.night.moved', { count: moved }) : t('tavern.night.calm')}</p>
          <ul className="plain tavern-result-list">
            {rows.map((row) => (
              <li key={`${row.a}|${row.b}`} className={row.next !== row.stage ? 'tavern-result-row up' : 'tavern-result-row'}>
                <span className="tavern-result-names">{name(row.a)} · {name(row.b)}</span>
                <span className="tavern-result-bar">
                  <Bar value={row.after} max={100} tone={row.next !== row.stage ? 'good' : 'info'} />
                  <span className="muted">{number.format(row.before)} → <b>{number.format(row.after)}</b></span>
                </span>
                {row.next !== row.stage
                  ? <Chip tone="good">{t(`family.stage.${row.stage}`)} → {t(`family.stage.${row.next}`)}</Chip>
                  : <Chip>{t(`family.stage.${row.next}`)}</Chip>}
                {row.block && row.next !== 'spouse' ? <span className="muted small tavern-result-why">{t(`tavern.court.${row.block}`)}</span> : null}
                {row.next === 'lover' && row.after >= familyRules.proposeAt ? <span className="muted small tavern-result-why">{t('tavern.proposeSoon')}</span> : null}
              </li>
            ))}
          </ul>
          <p className="muted small">{t('tavern.night.mood', { fatigue: tavernRules.fatigue })}</p>
          <button type="button" className="btn primary" onClick={onClose}>{t('tavern.night.ok')}</button>
        </div>
      )}
    </Window>
  )
}
