import { ArrowRight, Axe, BookOpen, BowArrow, Drum, Fan, Music, Shield, Shirt, Sword, WandSparkles, type LucideIcon } from 'lucide-react'
import { useEffect, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import type { GameAction, GameState } from '../../core/game'
import { enhanceChance, enhanceCostFor, enhanceLimit } from '../../core/game'
import { piecePower } from '../../core/smithFit'
import type { Gear } from '../../core/types'
import { gameNow } from '../clock'
import { play } from '../sound'
import { Chip, CostList, Window, affordable, gearNameClass, itemLabel } from './kit'

// Enhancing (Docs/smith.md, 2026-12-31): three strokes of the hammer, then the
// piece flares up or smokes, and the next level can be tried right there. A
// tap skips to the outcome, which was settled before the first stroke.

export type EnhanceNews = { before: Gear; after: Gear; heroId?: string; turn: number }

const STROKES = [260, 620, 980]
const REVEAL_MS = 1300
const SPARKS = 16
const ICONS: Record<string, LucideIcon> = {
  axe: Axe, shieldsword: Shield, bow: BowArrow, crossbow: BowArrow, staff: WandSparkles, scepter: WandSparkles,
  tome: BookOpen, lute: Music, drum: Drum, fan: Fan, plate: Shield, leather: Shirt, robe: Shirt,
}

const stillWanted = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
const round = (value: number) => Math.round(value * 10) / 10

export function EnhanceWindow({ news, save, onAction, onClose }: { news: EnhanceNews; save: GameState; onAction: (action: GameAction) => void; onClose: () => void }) {
  const { t } = useTranslation()
  const { before, after, heroId } = news
  const [striking, setStriking] = useState(() => !stillWanted())
  const up = after.enhance > before.enhance
  useEffect(() => {
    if (!striking) {
      play(up ? 'forgeUp' : 'forgeFail')
      return
    }
    const timers = STROKES.map((at) => window.setTimeout(() => play('strike'), at))
    timers.push(window.setTimeout(() => setStriking(false), REVEAL_MS))
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [striking, up])
  const hero = heroId ? save.roster.find((entry) => entry.id === heroId) : undefined
  const Icon = ICONS[after.type ?? ''] ?? (after.slot === 'armor' ? Shield : Sword)
  const cost = enhanceCostFor(after)
  const full = after.enhance >= enhanceLimit(after)
  // The higher the level, the richer the light.
  const glow = after.enhance >= 7 ? 'high' : after.enhance >= 4 ? 'mid' : 'low'
  const state = striking ? 'striking' : up ? 'up' : 'fail'
  return (
    <Window title={t('enhanceGuide.title')} onClose={onClose} small>
      <div className={`forge ${state} ${glow}`}>
        <button type="button" className="forge-stage" onClick={() => setStriking(false)} disabled={!striking} aria-label={t('enhanceGuide.skip')}>
          <span className="forge-rays" aria-hidden="true" />
          <span className="forge-piece" aria-hidden="true"><Icon size={64} strokeWidth={1.8} /></span>
          <svg className="forge-anvil" viewBox="0 0 160 70" width="160" height="70" aria-hidden="true">
            <path d="M22 6h116v14c-14 0-26 5-34 14v10h16v18H40V44h16V34C44 34 24 26 22 6z" fill="#59606e" />
            <path d="M22 6h116v6H22z" fill="#8b94a5" />
            <path d="M40 56h80v6H40z" fill="#3d434f" />
          </svg>
          <svg className="forge-hammer" viewBox="0 0 90 90" width="90" height="90" aria-hidden="true">
            <path d="M40 34h10v52H40z" fill="#9a6535" />
            <path d="M18 12h54v24H18z" fill="#707989" />
            <path d="M18 12h54v7H18z" fill="#a4adbd" />
          </svg>
          <span className="forge-sparks" aria-hidden="true">
            {Array.from({ length: SPARKS }, (_, index) => <i key={index} style={{ '--turn': `${(360 / SPARKS) * index}deg`, '--far': `${74 + (index % 3) * 24}px` } as CSSProperties} />)}
          </span>
          <span className="forge-smoke" aria-hidden="true"><i /><i /><i /></span>
        </button>
        <div className="forge-result" aria-live="polite">
          <strong className="forge-title">{t(striking ? 'enhanceGuide.striking' : up ? 'enhanceGuide.win' : 'enhanceGuide.lose')}</strong>
          <span className="forge-level">{striking || !up ? <b>+{before.enhance}</b> : <>+{before.enhance} <ArrowRight size={20} aria-hidden="true" /> <b>+{after.enhance}</b></>}</span>
          <span>{hero ? `${hero.nickname ?? hero.name} · ` : ''}<span className={gearNameClass(after)}>{itemLabel(t, striking ? before : after, hero?.classId ?? 'warrior')}</span></span>
          {striking ? null : up
            ? <Chip tone="good">{t(after.slot === 'weapon' ? 'smithFit.attack' : 'smithFit.defense', { from: round(piecePower(before)), to: round(piecePower(after)) })}</Chip>
            : <span className="muted small">{t('enhanceGuide.unharmed')}</span>}
        </div>
        {/* Kept in place but unseen until the outcome, so the window does not jump. */}
        <div className="forge-next">
          {full ? <span className="muted">{t('enhanceGuide.full')}</span> : <>
            <span className="muted small">{t('enhanceGuide.next', { level: after.enhance + 1, chance: Math.round(enhanceChance(save, after) * 100) })}</span>
            <CostList cost={cost} save={save} />
          </>}
        </div>
        <div className="actions forge-actions">
          <button type="button" className="btn" onClick={onClose}>{t('action.close')}</button>
          {/* The label must not give the outcome away. */}
          {full && !striking ? null : <button type="button" className="btn gold" disabled={striking || !affordable(cost, save)}
            onClick={() => onAction({ type: 'enhance', gearId: after.id, ...(heroId ? { heroId } : {}), now: gameNow() })}>{striking ? t('ui.enhance') : t('lateSmith.enhance', { level: after.enhance + 1 })}</button>}
        </div>
      </div>
    </Window>
  )
}
