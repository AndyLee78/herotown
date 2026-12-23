import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { BuildingId, GameAction, GameState, Hero } from '../../core'
import { betterKeeper, compareKeepers, comparePosts, openPosts, postAbility, postStats, shownBonus } from '../../core/retiree'
import { Chip, Portrait } from './kit'

// Who should look after which building (Docs/retreat.md, 2026-12-22): one
// retiree against every keeper, or every retiree for one building.

type Act = (action: GameAction) => void

function useBonusText() {
  const { t } = useTranslation()
  return (building: BuildingId, value: number) => t(`retire.bonus.${building}`, { value })
}

function Gain({ gain }: { gain: number }) {
  const { t } = useTranslation()
  if (gain === 0) return <Chip>{t('retire.compare.same')}</Chip>
  return <Chip tone={gain > 0 ? 'good' : 'bad'}>{t(gain > 0 ? 'retire.compare.up' : 'retire.compare.down', { value: Math.abs(gain) })}</Chip>
}

// The job of one retiree, and every other job beside its keeper.
export function PostChoice({ save, hero, building, onAction }: { save: GameState; hero: Hero; building: BuildingId | null; onAction: Act }) {
  const { t } = useTranslation()
  const bonus = useBonusText()
  const [open, setOpen] = useState(false)
  const take = (id: BuildingId | null, swap: boolean) => {
    onAction({ type: 'assignRetiree', id: hero.id, building: id, ...(swap ? { swap } : {}) })
    setOpen(false)
  }
  return (
    <div className="post-choice">
      <div className="post-now">
        <span>{t('retire.post')}: <strong>{building ? t(`building.${building}`) : t('retire.noPost')}</strong></span>
        <button type="button" className={building || open ? 'btn tiny' : 'btn tiny gold'} aria-expanded={open} onClick={() => setOpen(!open)}>{t(open ? 'retire.compare.close' : 'retire.compare.open')}</button>
      </div>
      {open && building ? <span className="muted small">{t('retire.compare.move', { building: t(`building.${building}`) })}</span> : null}
      {open ? (
        <ul className="plain post-list">
          {comparePosts(save, hero).map((row) => (
            <li key={row.building} className={row.own ? 'post-row own' : 'post-row'}>
              <span className="post-body">
                <span className="post-head"><strong>{t(`building.${row.building}`)}</strong>{row.own ? <Chip tone="info">{t('retire.compare.own')}</Chip> : row.keeper ? <Gain gain={row.gain} /> : <Chip tone="good">{t('retire.compare.vacant')}</Chip>}</span>
                <span>{bonus(row.building, row.value)}</span>
                {row.keeper ? <span className="muted small">{t('retire.keeper', { name: row.keeper.name })}: {bonus(row.building, shownBonus(row.keeper, row.building))}</span> : null}
              </span>
              {row.own
                ? <button type="button" className="btn tiny" onClick={() => take(null, false)}>{t('retire.compare.rest')}</button>
                : <button type="button" className={row.gain > 0 && !building ? 'btn tiny gold' : 'btn tiny'} onClick={() => take(row.building, row.keeper != null)}>{t(row.keeper ? 'retire.compare.swap' : 'retire.compare.take')}</button>}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

// Every retiree ranked for one building, to put to work or swap in.
function KeeperList({ save, building: id, onAction }: { save: GameState; building: BuildingId; onAction: Act }) {
  const { t } = useTranslation()
  const bonus = useBonusText()
  const ranked = compareKeepers(save, id)
  const keeper = ranked.find((entry) => entry.own)
  const stats = postStats(id).map((key) => t(`stat.${key}`)).join(' · ')
  return (
    <ol className="plain post-list">
      {ranked.map((entry) => (
        <li key={entry.hero.id} className={entry.own ? 'post-row own' : 'post-row'}>
          <Portrait hero={entry.hero} />
          <span className="post-body">
            <span className="post-head"><strong>{entry.hero.name}</strong>{entry.own ? <Chip tone="info">{t('retire.compare.own')}</Chip> : keeper ? <Gain gain={entry.gain} /> : null}</span>
            <span>{bonus(id, entry.value)}</span>
            <span className="muted small">
              {t('retire.compare.average', { stats, value: Math.round(postAbility(entry.hero, id)) })}
              {entry.own ? null : ` · ${entry.post ? t('retire.compare.busy', { building: t(`building.${entry.post}`) }) : t('retire.noPost')}`}
            </span>
          </span>
          {entry.own
            ? <button type="button" className="btn tiny" onClick={() => onAction({ type: 'assignRetiree', id: entry.hero.id, building: null })}>{t('retire.compare.rest')}</button>
            : <button type="button" className={entry.gain > 0 && entry.post == null ? 'btn tiny gold' : 'btn tiny'} onClick={() => onAction({ type: 'assignRetiree', id: entry.hero.id, building: id, ...(keeper ? { swap: true } : {}) })}>{t(keeper ? 'retire.compare.swap' : 'retire.compare.take')}</button>}
        </li>
      ))}
    </ol>
  )
}

// At the top of a building's own screen (2026-12-23): who looks after it, what
// that gives, and the same list to change them on the spot.
export function KeeperBar({ save, building, onAction }: { save: GameState; building: BuildingId; onAction: Act }) {
  const { t } = useTranslation()
  const bonus = useBonusText()
  const [open, setOpen] = useState(false)
  if (!save.retirees.length || !openPosts(save).includes(building)) return null
  const keeper = save.retirees.find((retiree) => retiree.building === building)?.hero
  const better = betterKeeper(save, building)
  return (
    <section className="keeper-bar" aria-label={t('retire.bar.title')}>
      <div className="keeper-now">
        {keeper ? <Portrait hero={keeper} /> : null}
        <span className="post-body">
          <span className="post-head"><span className="muted small">{t('retire.bar.title')}</span>{keeper ? <strong>{keeper.name}</strong> : <strong>{t('retire.compare.vacant')}</strong>}</span>
          {keeper ? <span>{bonus(building, shownBonus(keeper, building))}</span> : null}
          {better && !open ? <span><Chip tone="good">{t(keeper ? 'retire.compare.better' : 'retire.compare.fill', { name: better.hero.name, value: better.gain })}</Chip></span> : null}
        </span>
        <button type="button" className={!keeper && !open ? 'btn tiny gold' : 'btn tiny'} aria-expanded={open} onClick={() => setOpen(!open)}>{t(open ? 'retire.compare.close' : keeper ? 'retire.bar.change' : 'retire.compare.take')}</button>
      </div>
      {open ? <KeeperList save={save} building={building} onAction={onAction} /> : null}
    </section>
  )
}

// Every building with its keeper; opened, every retiree ranked for it.
export function PostBoard({ save, onAction }: { save: GameState; onAction: Act }) {
  const { t } = useTranslation()
  const bonus = useBonusText()
  const [open, setOpen] = useState<BuildingId | null>(null)
  return (
    <ul className="plain post-list">
      {openPosts(save).map((id) => {
        const ranked = compareKeepers(save, id)
        const keeper = ranked.find((entry) => entry.own)
        const better = betterKeeper(save, id)
        const stats = postStats(id).map((key) => t(`stat.${key}`)).join(' · ')
        return (
          <li key={id} className="post-building">
            <button type="button" className="post-fold" aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}>
              <span className="post-body">
                <span className="post-head"><strong>{t(`building.${id}`)}</strong><span className="muted small">{stats}</span></span>
                <span>{keeper ? `${t('retire.keeper', { name: keeper.hero.name })} · ${bonus(id, keeper.value)}` : t('retire.compare.vacant')}</span>
                {better ? <span><Chip tone="good">{t(keeper ? 'retire.compare.better' : 'retire.compare.fill', { name: better.hero.name, value: better.gain })}</Chip></span> : null}
              </span>
              <span aria-hidden="true">{open === id ? '▲' : '▼'}</span>
            </button>
            {open === id ? (
              <KeeperList save={save} building={id} onAction={onAction} />
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
