import { registerPlugin } from '@capacitor/core'
import { useEffect, useState } from 'react'
import { inApp } from './nativeApp'

// Keeps the phone's screen from turning itself off while the game is shown
// (Docs/idle.md). Off unless turned on in the settings. The Android app sets a
// flag on its window (KeepAwakePlugin.java); browsers use the Screen Wake Lock.
const KEY = 'herotown.keepAwake'
const KeepAwake = registerPlugin<{ set(options: { on: boolean }): Promise<void> }>('KeepAwake')

export const canKeepAwake = inApp || (typeof navigator !== 'undefined' && 'wakeLock' in navigator)

// Holds the browser's lock. It is lost whenever the page is hidden, so it is
// asked for again when the page comes back. Returns the way to let go.
export function holdWakeLock(wakeLock: Pick<WakeLock, 'request'>, page: Document): () => void {
  let stopped = false
  let asking = false
  let held: WakeLockSentinel | null = null
  const ask = async () => {
    if (stopped || asking || page.visibilityState !== 'visible' || (held && !held.released)) return
    asking = true
    try {
      const lock = await wakeLock.request('screen')
      if (stopped) void lock.release().catch(() => {})
      else held = lock
    } catch {
      // Refused, on a low battery for example; asked again on the next return.
    } finally {
      asking = false
    }
  }
  const back = () => void ask()
  page.addEventListener('visibilitychange', back)
  void ask()
  return () => {
    stopped = true
    page.removeEventListener('visibilitychange', back)
    void held?.release().catch(() => {})
  }
}

export function useKeepAwake(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(KEY) === 'on'
    } catch {
      return false
    }
  })
  useEffect(() => {
    if (!on || !canKeepAwake) return
    if (!inApp) return holdWakeLock(navigator.wakeLock, document)
    void KeepAwake.set({ on: true }).catch(() => {})
    return () => void KeepAwake.set({ on: false }).catch(() => {})
  }, [on])
  return [on, (next) => {
    setOn(next)
    try {
      localStorage.setItem(KEY, next ? 'on' : 'off')
    } catch {
      // Storage may be blocked; the choice lasts this visit.
    }
  }]
}
