// The hot spring screen (Docs/spring.md): who is tired, and a soak for one of
// them at a time.
import { useTranslation } from 'react-i18next'
import { canSoak, isChild, lifeRules, soakAmount, soakCost, soaksLeft, soaksPerDay, springRest, type GameAction, type GameState } from '../../core'
import { gameNow } from '../clock'
import { Bar, Chip, Portrait, Res, useNow } from './kit'

export function Spring({ save, onAction }: { save: GameState; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const now = useNow(true)
  if (save.buildings.spring < 1) return <p className="banner">{t('spring.unbuilt')}</p>
  const left = soaksLeft(save, now)
  const cost = soakCost()
  const poor = save.gold < cost.gold || save.materials.herb < cost.herb
  const amount = soakAmount(save)
  const away = new Set(save.expeditions.flatMap((trip) => trip.heroIds))
  if (save.scout) away.add(save.scout.heroId)
  const heroes = save.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead').sort((a, b) => b.fatigue - a.fatigue)
  return (
    <div className="column">
      <div className="banner spring-facts">
        <Chip tone={left > 0 ? 'good' : 'warn'}>{t('spring.left', { left, total: soaksPerDay(save) })}</Chip>
        <Chip>{t('spring.amount', { value: amount })}</Chip>
        <Chip>{t('spring.rest', { value: Math.round(springRest(save) * 100) })}</Chip>
        <span className="spring-cost">
          <Res kind="gold" amount={cost.gold} light />
          <Res kind="herb" amount={cost.herb} light />
        </span>
      </div>
      <p className="muted">{t('spring.hint')}</p>
      <div className="hero-list">
        {heroes.map((hero) => {
          const fatigue = Math.round(hero.fatigue)
          const tone = hero.fatigue >= lifeRules.fatigue.exhaustedAt ? 'bad' : hero.fatigue >= lifeRules.fatigue.tiredAt ? 'warn' : 'good'
          const out = away.has(hero.id)
          return (
            <div key={hero.id} className="hero-row spring-row">
              <Portrait hero={hero} />
              <span className="hero-row-body">
                <strong>{hero.name}</strong>
                <span className="spring-meter">
                  <span className="muted">{t('spring.fatigue', { value: fatigue })}</span>
                  <Bar value={hero.fatigue} max={100} tone={tone} />
                </span>
                {out ? <Chip tone="info">{t('spring.away')}</Chip> : null}
              </span>
              <button type="button" className="btn primary small" disabled={!canSoak(save, hero.id) || left < 1 || poor}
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
