import { useTranslation } from 'react-i18next'
import { type GameAction, type GameState } from '../../core'
import { canHoldPost, postRules, type Post } from '../../core/growth'
import { isChild } from '../../core/hero'

// Picking a seasoned hero for a village post (Docs/growth.md, 2026-11-30).
export function PostPicker({ save, post, onAction }: { save: GameState; post: Post; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const rules = postRules[post]
  // The coach comes from the retired heroes (2026-12-01).
  const pool = post === 'coach' ? (save.retirees ?? []).map((retiree) => retiree.hero) : save.roster
  const choices = pool.filter((hero) => !isChild(hero) && canHoldPost(hero, post))
  const held = save.posts?.[post] ?? ''
  return (
    <div className="card post-picker">
      <label className="field">
        <span>{t(`posts.${post}.name`)}</span>
        <select value={held} onChange={(event) => onAction({ type: 'setPost', post, heroId: event.target.value || null })}>
          <option value="">{t('posts.none')}</option>
          {choices.map((hero) => (
            <option key={hero.id} value={hero.id}>
              {hero.name} · Lv {hero.level}
            </option>
          ))}
        </select>
      </label>
      <span className="muted">{t(`posts.${post}.effect`)} · {post === 'coach' ? t('posts.coachRule', { level: rules.minLevel }) : t('posts.rule', { level: rules.minLevel })}</span>
      {post === 'coach' ? <span className="muted">{t('posts.coachApart')}</span> : null}
      {post === 'coach' && choices.length === 0 ? <span className="muted">{t('posts.coachNone')}</span> : null}
    </div>
  )
}

// The party's captain: one of its members, Lv10 or more.
export function CaptainPicker({ save, presetId, onAction }: { save: GameState; presetId: string; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const preset = save.presets.find((entry) => entry.id === presetId)
  if (!preset) return null
  const members = preset.slots.flatMap((slot) => save.roster.find((hero) => hero.id === slot.id) ?? []).filter((hero) => canHoldPost(hero, 'captain'))
  return (
    <div className="card post-picker">
      <label className="field">
        <span>{t('posts.captain.name')}</span>
        <select value={preset.captainId ?? ''} onChange={(event) => onAction({ type: 'setCaptain', presetId, heroId: event.target.value || null })}>
          <option value="">{t('posts.none')}</option>
          {members.map((hero) => (
            <option key={hero.id} value={hero.id}>
              {hero.name} · Lv {hero.level}
            </option>
          ))}
        </select>
      </label>
      <span className="muted">{t('posts.captain.effect')} · {t('posts.rule', { level: postRules.captain.minLevel })}</span>
    </div>
  )
}
