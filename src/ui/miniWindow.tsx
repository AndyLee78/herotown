import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { townLevelOf, type Expedition, type GameState } from '../core'
import { Bar, Res, useNow, waitLabel } from './game/kit'

// The small window (Docs/layout.md 5A, 2026-12-05): the village in a strip that
// stays on top of other windows while the player works, with the trips under
// way. Chrome's Document Picture-in-Picture opens it; other browsers show no
// button.

type PipApi = {
  requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>
  window: Window | null
}

function pipApi(): PipApi | undefined {
  return typeof window === 'undefined' ? undefined : (window as unknown as { documentPictureInPicture?: PipApi }).documentPictureInPicture
}

export function miniSupported(): boolean {
  return pipApi() != null
}

// The small window starts empty: bring over every stylesheet and the page's
// language so it looks like the game.
function copyLook(target: Document) {
  for (const sheet of [...document.styleSheets]) {
    try {
      const style = target.createElement('style')
      style.textContent = [...sheet.cssRules].map((rule) => rule.cssText).join('\n')
      target.head.appendChild(style)
    } catch {
      if (sheet.href) {
        const link = target.createElement('link')
        link.rel = 'stylesheet'
        link.href = sheet.href
        target.head.appendChild(link)
      }
    }
  }
  target.documentElement.lang = document.documentElement.lang
  target.documentElement.className = document.documentElement.className
  target.title = document.title
  target.body.className = 'mini-body'
}

export function useMiniWindow() {
  const [win, setWin] = useState<Window | null>(null)
  const winRef = useRef<Window | null>(null)
  winRef.current = win
  const open = useCallback(async () => {
    const api = pipApi()
    if (!api || winRef.current) return
    try {
      const next = await api.requestWindow({ width: 760, height: 260 })
      copyLook(next.document)
      next.addEventListener('pagehide', () => setWin(null), { once: true })
      setWin(next)
    } catch {
      // The browser refused (no user gesture, or turned off): stay as we are.
    }
  }, [])
  const close = useCallback(() => {
    winRef.current?.close()
    setWin(null)
  }, [])
  useEffect(() => () => winRef.current?.close(), [])
  return { win, open, close }
}

type Phase = 'out' | 'battle' | 'back'

function phaseAt(trip: Expedition, now: number): Phase {
  return now < trip.battleAt ? 'out' : now < trip.battleEndAt ? 'battle' : 'back'
}

// The strip itself: the village fills it; gold, the town level and the trips
// under way sit on top.
export function MiniStrip({ save, village, onBack }: { save: GameState; village: ReactNode; onBack: () => void }) {
  const { t } = useTranslation()
  const now = useNow(true)
  const trips = [...save.expeditions].sort((a, b) => a.returnAt - b.returnAt).slice(0, 3)
  return (
    <div className="mini">
      {village}
      <div className="mini-hud">
        <span className="town-level">{townLevelOf(save).level}</span>
        <Res kind="gold" amount={save.gold} />
      </div>
      {trips.length ? (
        <ul className="mini-trips" aria-label={t('expedition.title')}>
          {trips.map((trip) => {
            const span = Math.max(1, trip.returnAt - trip.departAt)
            return (
              <li key={trip.id}>
                <span className="mini-trip-name">{t(`dungeon.${trip.dungeonId}.name`)}</span>
                <span className="mini-trip-state">
                  {t(`expedition.phase.${phaseAt(trip, now)}`)} · {waitLabel(trip.returnAt - now)}
                </span>
                <Bar value={Math.min(1, Math.max(0, (now - trip.departAt) / span))} max={1} tone={phaseAt(trip, now) === 'battle' ? 'bad' : 'info'} />
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="mini-trips mini-quiet">{t('mini.noTrips')}</p>
      )}
      <button type="button" className="btn small mini-back" onClick={onBack}>
        {t('mini.back')}
      </button>
    </div>
  )
}
