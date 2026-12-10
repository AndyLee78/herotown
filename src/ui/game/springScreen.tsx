// The hot spring screen (Docs/spring.md): who is in the water now, who is
// tired, and a soak for one of them at a time.
import { useTranslation } from 'react-i18next'
import { adRules, adsRemaining, busyHeroIds, canSoak, isChild, lifeRules, soakAmount, soakCost, soakTime, soaksLeft, soaksPerDay, springCapacity, springFull, springRest, type GameAction, type GameState, type Hero } from '../../core'
import { gameNow } from '../clock'
import { Bar, Chip, Portrait, Res, useNow, waitLabel } from './kit'

export function Spring({ save, onAction, busy: adBusy = false, onWatch }: { save: GameState; onAction: (action: GameAction) => void; busy?: boolean; onWatch?: () => void }) {
  const { t } = useTranslation()
  const now = useNow(true)
  if (save.buildings.spring < 1) return <p className="banner">{t('spring.unbuilt')}</p>
  const left = soaksLeft(save, now)
  // Ten in the water at most, the seats the village pool has (2026-12-10).
  const full = springFull(save)
  const cost = soakCost()
  const poor = save.gold < cost.gold || save.materials.herb < cost.herb
  const amount = soakAmount(save)
  const away = new Set(save.expeditions.flatMap((trip) => trip.heroIds))
  if (save.scout) away.add(save.scout.heroId)
  const busy = busyHeroIds(save)
  const baths = save.baths ?? []
  const heroes = save.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead' && !baths.some((bath) => bath.heroId === hero.id)).sort((a, b) => b.fatigue - a.fatigue)
  const meter = (hero: Hero) => {
    const tone = hero.fatigue >= lifeRules.fatigue.exhaustedAt ? 'bad' : hero.fatigue >= lifeRules.fatigue.tiredAt ? 'warn' : 'good'
    return (
      <span className="spring-meter">
        <span className="muted">{t('spring.fatigue', { value: Math.round(hero.fatigue) })}</span>
        <Bar value={hero.fatigue} max={100} tone={tone} />
      </span>
    )
  }
  return (
    <div className="column">
      <div className="banner spring-facts">
        <Chip tone={left > 0 ? 'good' : 'warn'}>{t('spring.left', { left, total: soaksPerDay(save) })}</Chip>
        <Chip>{t('spring.amount', { value: amount, time: waitLabel(soakTime(save)) })}</Chip>
        <Chip>{t('spring.rest', { value: Math.round(springRest(save) * 100) })}</Chip>
        <span className="spring-cost">
          <Res kind="gold" amount={cost.gold} light />
          <Res kind="herb" amount={cost.herb} light />
        </span>
      </div>
      {/* The day's soaks spent: an ad fills them again, three times a day (2026-12-10). */}
      {left < 1 && onWatch ? (
        <div className="spring-refill">
          <button type="button" className="btn gold" disabled={adBusy || adsRemaining(save, 'spring', now) < 1} onClick={onWatch}>
            {t('spring.adRefill', { count: soaksPerDay(save) })}
          </button>
          <span className="muted small">{t('spring.adLeft', { left: adsRemaining(save, 'spring', now), total: adRules.spring.daily })}</span>
        </div>
      ) : null}
      {full ? <p className="banner">{t('spring.full')}</p> : null}
      <p className="muted">{t('spring.hint')}</p>
      {baths.length ? (
        <section className="column">
          <h3>{t('spring.soakingTitle', { count: baths.length, total: springCapacity() })}</h3>
          <div className="hero-list">
            {baths.map((bath) => {
              const hero = save.roster.find((entry) => entry.id === bath.heroId)
              if (!hero) return null
              return (
                <div key={bath.heroId} className="hero-row spring-row soaking">
                  <Portrait hero={hero} />
                  <span className="hero-row-body">
                    <strong>{hero.name}</strong>
                    {meter(hero)}
                    <span className="muted small">{t('spring.soakingEffect', { value: Math.round(Math.min(hero.fatigue, bath.amount)) })}</span>
                  </span>
                  <Chip tone="info">{t('spring.soaking', { time: waitLabel(Math.min(soakTime(save), Math.max(0, bath.finishAt - now))) })}</Chip>
                </div>
              )
            })}
          </div>
        </section>
      ) : null}
      <div className="hero-list">
        {heroes.map((hero) => {
          const out = away.has(hero.id)
          return (
            <div key={hero.id} className="hero-row spring-row">
              <Portrait hero={hero} />
              <span className="hero-row-body">
                <strong>{hero.name}</strong>
                {meter(hero)}
                {out ? <Chip tone="info">{t('spring.away')}</Chip> : busy.has(hero.id) ? <Chip tone="info">{t('spring.busy')}</Chip> : null}
              </span>
              <button type="button" className="btn primary small" disabled={!canSoak(save, hero.id, busy) || left < 1 || full || poor}
                onClick={() => onAction({ type: 'soak', id: hero.id, now: gameNow() })}>
                {t('spring.soak')}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
