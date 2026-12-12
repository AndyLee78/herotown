import { Trophy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { achievementProgress, sumRewards } from '../../core/codex'
import { play } from '../sound'
import { Res, VaultAmount, vaultKinds } from './kit'

// Achievements speak up (Docs/onboarding.md, 2026-12-12): players forgot they
// existed and left their rewards unclaimed.

export type AchievementEntry = ReturnType<typeof achievementProgress>[number]
const SHOW_MS = 8000
const SHOW_LINES = 3

export function RewardChips({ reward }: { reward: Partial<Record<string, number>> }) {
  return (
    <span className="chips">
      {reward.gold ? <Res kind="gold" amount={reward.gold} light /> : null}
      {reward.fame ? <Res kind="fame" amount={reward.fame} light /> : null}
      {vaultKinds.map((kind) => (reward[kind] ? <VaultAmount key={kind} kind={kind} amount={reward[kind]} /> : null))}
    </span>
  )
}

// The achievements reached since the game was opened, until shown. What was
// ready before that is not news; reset() starts over for another save.
export function useAchievementNews(progress: AchievementEntry[] | null) {
  const known = useRef<Set<string> | null>(null)
  const [fresh, setFresh] = useState<string[]>([])
  const key = progress?.filter((entry) => entry.ready || entry.claimed).map((entry) => entry.id).join('|')
  useEffect(() => {
    if (key == null) {
      known.current = null
      return
    }
    const ids = key ? key.split('|') : []
    if (known.current) {
      const added = ids.filter((id) => !known.current!.has(id))
      if (added.length) setFresh((list) => [...list, ...added])
    }
    // Once told, never told again, even if a count drops and comes back.
    known.current = new Set([...(known.current ?? []), ...ids])
  }, [key])
  const reset = () => { known.current = null; setFresh([]) }
  return { fresh, clear: () => setFresh([]), reset }
}

export function AchievementPop({ entries, onClaim, onOpen, onClose }: { entries: AchievementEntry[]; onClaim: () => void; onOpen: () => void; onClose: () => void }) {
  const { t } = useTranslation()
  const close = useRef(onClose)
  close.current = onClose
  const ids = entries.map((entry) => entry.id).join('|')
  useEffect(() => {
    if (!ids) return
    play('complete')
    const timer = window.setTimeout(() => close.current(), SHOW_MS)
    return () => window.clearTimeout(timer)
  }, [ids])
  if (!entries.length) return null
  return (
    <div className="toast achievement-pop" role="status">
      <button type="button" className="achievement-pop-body" onClick={onOpen}>
        <span className="guide-tag"><Trophy size={12} aria-hidden="true" /> {t(entries.length > 1 ? 'achievementNews.many' : 'achievementNews.one', { count: entries.length })}</span>
        {entries.slice(0, SHOW_LINES).map((entry) => <strong key={entry.id}>{t(`codex.goal.${entry.kind}`, { target: entry.target })}</strong>)}
        {entries.length > SHOW_LINES ? <span className="muted">{t('achievementNews.rest', { count: entries.length - SHOW_LINES })}</span> : null}
        <RewardChips reward={sumRewards(entries)} />
      </button>
      <button type="button" className="btn small gold" onClick={onClaim}>{t(entries.length > 1 ? 'achievementNews.claimAll' : 'guide.claim')}</button>
      <button type="button" className="btn tiny" aria-label={t('action.close')} onClick={onClose}>×</button>
    </div>
  )
}

// The very first reward: where it is and how to take it. Stays until taken or closed.
export function FirstAchievementCard({ entry, onGo, onLater }: { entry: AchievementEntry; onGo: () => void; onLater: () => void }) {
  const { t } = useTranslation()
  return (
    <aside className="guide first-try">
      <button type="button" className="guide-body" onClick={onGo}>
        <span className="guide-tag"><Trophy size={11} aria-hidden="true" /> {t('achievementNews.firstTag')}</span>
        <strong>{t(`codex.goal.${entry.kind}`, { target: entry.target })}</strong>
        <span className="first-achievement-how">{t('achievementNews.firstHow')}</span>
        <RewardChips reward={entry.reward} />
      </button>
      <button type="button" className="btn gold tiny first-try-go" onClick={onGo}>{t('achievementNews.go')}</button>
      <button type="button" className="btn tiny advice-close" aria-label={t('unlock.later')} title={t('unlock.later')} onClick={onLater}>×</button>
    </aside>
  )
}
