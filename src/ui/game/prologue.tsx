import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { GameState } from '../../core'
import { play } from '../sound'
import onceTall from '../../assets/prologue/once-tall.webp'
import onceWide from '../../assets/prologue/once-wide.webp'
import fadedTall from '../../assets/prologue/faded-tall.webp'
import fadedWide from '../../assets/prologue/faded-wide.webp'
import bloodTall from '../../assets/prologue/blood-tall.webp'
import bloodWide from '../../assets/prologue/blood-wide.webp'

// A short opening for a brand new village (Docs/onboarding.md, 2026-12-26):
// heroes age, and only their blood goes on. Three taps, or one to skip.

const KEY = 'herotown.prologue'

// Drawn from the game's own models by tools/prologue-art.ts: one picture for
// tall screens and one for wide ones.
const SCENES = [
  { id: 'once', tall: onceTall, wide: onceWide },
  { id: 'faded', tall: fadedTall, wide: fadedWide },
  { id: 'blood', tall: bloodTall, wide: bloodWide },
] as const

// Leaves on the night wind, petals in the morning: left, delay and length of each fall.
const DRIFT: readonly [number, number, number][] = [[8, 0, 11], [22, -6, 13], [37, -3, 10], [51, -9, 14], [64, -1, 12], [78, -7, 11], [91, -4, 13]]

export function prologueDue(save: GameState): boolean {
  if (save.roster.length || save.history.length || save.graveyard.length || save.retirees.length) return false
  try {
    return localStorage.getItem(KEY) !== String(save.seed)
  } catch {
    return true
  }
}

export function Prologue({ save, onDone }: { save: GameState; onDone: (meet: boolean) => void }) {
  const { t } = useTranslation()
  const [at, setAt] = useState(0)
  const scene = SCENES[at]!
  const last = at === SCENES.length - 1
  const finish = (meet: boolean) => {
    try {
      localStorage.setItem(KEY, String(save.seed))
    } catch {
      // Private mode can refuse storage; the opening then returns on the next visit.
    }
    onDone(meet)
  }
  return (
    <div className="prologue" role="dialog" aria-modal="true" aria-label={t('app.title')}>
      {/* All three load at once, so the next one is ready to fade in; the words never wait for them. */}
      <div className="prologue-art" aria-hidden="true">
        {SCENES.map((entry, index) => (
          <picture key={entry.id} className={index === at ? 'on' : index < at ? 'seen' : undefined}>
            <source media="(orientation: landscape)" srcSet={entry.wide} />
            <img src={entry.tall} alt="" draggable={false} />
          </picture>
        ))}
        {scene.id === 'once' ? null : DRIFT.map(([left, delay, length]) => <i key={`${scene.id}-${left}`} className={scene.id} style={{ left: `${left}%`, animationDelay: `${delay}s`, animationDuration: `${length}s` }} />)}
      </div>
      <button type="button" className="prologue-skip" onClick={() => { play('close'); finish(false) }}>{t('prologue.skip')}</button>
      <div className="prologue-scene" key={scene.id}>
        <p aria-live="polite">{t(`prologue.${scene.id}`)}</p>
      </div>
      <div className="prologue-foot">
        <span className="prologue-dots" aria-hidden="true">{SCENES.map((entry, index) => <i key={entry.id} className={index === at ? 'on' : undefined} />)}</span>
        <button type="button" className="btn primary" autoFocus onClick={() => (last ? finish(true) : setAt(at + 1))}>{t(last ? 'prologue.go' : 'prologue.next')}</button>
      </div>
    </div>
  )
}
