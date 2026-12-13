import { useCallback, useEffect, useRef, type ReactNode } from 'react'

const HOLD_AFTER_MS = 400
const FIRST_GAP_MS = 160
const LAST_GAP_MS = 60

// The wait before the next repeat: it quickens the longer the button is held.
export function holdGap(repeats: number): number {
  return Math.max(LAST_GAP_MS, FIRST_GAP_MS - repeats * 5)
}

// A button that acts once on a press and keeps acting while it is held down
// (Docs/market.md, 2026-12-13). It stops when it is let go, when the finger
// slides off or starts to scroll, and when it goes disabled.
export function HoldButton({ className, disabled, onAct, children }: { className: string; disabled?: boolean; onAct: () => void; children: ReactNode }) {
  const act = useRef(onAct)
  const timer = useRef<number | undefined>(undefined)
  // A hold already acted, so the click that ends it must not act again.
  const held = useRef(false)
  useEffect(() => {
    act.current = onAct
  })
  const stop = useCallback(() => {
    window.clearTimeout(timer.current)
    timer.current = undefined
  }, [])
  useEffect(() => {
    if (disabled) stop()
  }, [disabled, stop])
  useEffect(() => {
    window.addEventListener('blur', stop)
    return () => {
      window.removeEventListener('blur', stop)
      stop()
    }
  }, [stop])
  const start = () => {
    stop()
    held.current = false
    let repeats = 0
    const again = () => {
      held.current = true
      timer.current = window.setTimeout(again, holdGap(repeats))
      repeats += 1
      act.current()
    }
    timer.current = window.setTimeout(again, HOLD_AFTER_MS)
  }
  return (
    <button
      type="button"
      className={`${className} hold`}
      disabled={disabled}
      onPointerDown={(event) => {
        if (event.button === 0 && event.isPrimary) start()
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onPointerLeave={stop}
      // A long press on a phone would open the browser's menu.
      onContextMenu={(event) => event.preventDefault()}
      onClick={(event) => {
        // The keyboard's click has no pointer behind it and always counts.
        if (held.current && event.detail > 0) {
          held.current = false
          return
        }
        onAct()
      }}
    >
      {children}
    </button>
  )
}
