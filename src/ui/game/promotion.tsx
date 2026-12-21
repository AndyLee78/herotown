import { ArrowRight, Crown, Star } from 'lucide-react'
import { useEffect, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { heroPower, type Hero } from '../../core'
import { growthRules, promotionGift } from '../../core/growth'
import { STAT_KEYS } from '../../core/types'
import { play } from '../sound'
import { Chip, Portrait, Window } from './kit'

// A hero's promotion (Docs/growth.md, 2026-12-21): the rank changes in a burst
// of light, then a window says what it gave. A tap skips the scene.

export type PromotionNews = { before: Hero; after: Hero }
const SCENE_MS = 3200
const REVEAL_MS = 1300
const SPARKS = 14

const stillWanted = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

export function PromotionWindow({ news, onClose }: { news: PromotionNews; onClose: () => void }) {
  const { t } = useTranslation()
  const { before, after } = news
  const [scene, setScene] = useState(() => !stillWanted())
  useEffect(() => {
    if (!scene) {
      play('complete')
      return
    }
    const reveal = window.setTimeout(() => play('levelUp'), REVEAL_MS)
    const end = window.setTimeout(() => setScene(false), SCENE_MS)
    return () => {
      window.clearTimeout(reveal)
      window.clearTimeout(end)
    }
  }, [scene])
  const name = after.nickname ?? after.name
  const oldRank = t(`class.${after.classId}`)
  const rank = t(`growth.rank.${after.classId}`)
  const face = (
    <span className="promo-face">
      <span className="promo-rays" aria-hidden="true" />
      <Portrait hero={after} large />
      <Crown className="promo-crown" size={30} aria-hidden="true" />
    </span>
  )
  return (
    <Window title={t('growth.done.title')} icon={<Crown size={22} color="#9a6a10" fill="#ffd45c" aria-hidden="true" />} onClose={onClose} small>
      {scene ? (
        <button type="button" className="promo-scene" onClick={() => setScene(false)} aria-label={t('growth.done.skip')}>
          <span className="promo-stage">
            {face}
            <span className="promo-sparks" aria-hidden="true">
              {Array.from({ length: SPARKS }, (_, index) => <i key={index} style={{ '--turn': `${(360 / SPARKS) * index}deg`, '--far': `${92 + (index % 3) * 22}px` } as CSSProperties} />)}
            </span>
          </span>
          <strong>{name}</strong>
          <span className="promo-ranks">
            <span className="promo-old">{oldRank}</span>
            <span className="promo-new">{rank}</span>
          </span>
        </button>
      ) : (
        <div className="column promo-result">
          {face}
          <div className="promo-names">
            <strong>{name}</strong>
            <span className="promo-step">{oldRank} <ArrowRight size={16} aria-hidden="true" /> <b>{rank}</b></span>
            <span className="muted">{t('chatter.promoted.1')}</span>
          </div>
          <section className="promo-gifts">
            <h3 className="section-title">{t('growth.done.gifts')}</h3>
            <p className="promo-gift"><Star size={18} aria-hidden="true" /> <span><strong>{promotionGift(t(`growth.effect.${after.classId}`))}</strong><small className="muted">{t('growth.done.rankGift')}</small></span></p>
            <p className="promo-gift"><Star size={18} aria-hidden="true" /> <span><strong>{t('growth.done.potential', { count: growthRules.promotion.potentials })}</strong><small className="muted">{t('growth.done.potentialHint')}</small></span></p>
          </section>
          <dl className="promo-stats">
            {STAT_KEYS.map((key) => (
              <div key={key}>
                <dt>{t(`stat.${key}`)}</dt>
                <dd>{before.stats[key]} → <b>{after.stats[key]}</b></dd>
              </div>
            ))}
          </dl>
          <div className="promo-power"><Chip tone="good">{t('growth.done.power', { before: Math.round(heroPower(before)), after: Math.round(heroPower(after)) })}</Chip></div>
          <button type="button" className="btn gold" onClick={onClose}>{t('growth.done.ok')}</button>
        </div>
      )}
    </Window>
  )
}
