import { useCallback, useEffect, useRef, useState } from 'react'
import { exportSave, importSave, type GameState } from '../core/game'
import { gameNow } from './clock'
import { inApp, onSignInReturn, signInReturn } from './nativeApp'
import { cloudConfig, deviceName, loadMeta, saveMeta, summarize, syncOnce, type CloudBackend, type CloudHead, type SaveSummary } from './cloudSync'

const EVERY_MS = 5 * 60_000
const returnTo = () => (inApp ? signInReturn : `${location.origin}${import.meta.env.BASE_URL}`)

export type CloudConflict = { cloud: SaveSummary; local: SaveSummary; head: CloudHead }
export type CloudStatus = {
  configured: boolean
  email: string | null
  busy: boolean
  lastSyncAt: number | null
  error: string | null
  sent: boolean
  conflict: CloudConflict | null
  // The choice window can wait; nothing uploads until the player picks.
  conflictOpen: boolean
  showConflict: (open: boolean) => void
  signIn: (email: string) => void
  verify: (email: string, code: string) => void
  google: () => void
  remove: () => void
  deleteAccount: () => void
  deleted: boolean
  signOut: () => void
  syncNow: () => void
  resolve: (keep: 'local' | 'cloud') => void
}

// Keeps the save in the player's Supabase account (Docs/cloud-save.md).
export function useCloudSync(save: GameState | null, onLoad: (state: GameState) => void): CloudStatus {
  const config = cloudConfig()
  const backend = useRef<CloudBackend | null>(null)
  const latest = useRef(save)
  latest.current = save
  const [email, setEmail] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [deleted, setDeleted] = useState(false)
  const [conflict, setConflict] = useState<CloudConflict | null>(null)
  const [conflictOpen, setConflictOpen] = useState(true)
  const conflicted = useRef(false)
  conflicted.current = conflict != null
  const running = useRef(false)
  const device = deviceName(typeof navigator === 'undefined' ? '' : navigator.userAgent)

  const sync = useCallback(async (force = false) => {
    const client = backend.current
    const state = latest.current
    if (!client || !state || running.current || (conflicted.current && !force)) return
    running.current = true
    setBusy(true)
    try {
      const meta = loadMeta()
      const now = Date.now()
      const local = summarize(state, now, device)
      const result = await syncOnce(client, meta, exportSave(state), local, force)
      if (result.kind === 'conflict') {
        setConflict({ cloud: result.head.summary, local, head: result.head })
        setConflictOpen(true)
      } else {
        saveMeta({ ...meta, lastCloudAt: result.at })
        setLastSyncAt(now)
        setError(null)
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'failed')
    } finally {
      running.current = false
      setBusy(false)
    }
  }, [device])

  // Connect once and follow sign-in and sign-out.
  useEffect(() => {
    if (!config) return
    // A sign-in that came back with an error says so in the card (and leaves the address clean).
    const params = new URLSearchParams(location.search + '&' + location.hash.replace(/^#/, ''))
    const failed = params.get('error_description') ?? params.get('error')
    if (failed) {
      setError(failed)
      history.replaceState(null, '', location.pathname)
    }
    let stop = () => {}
    let cancelled = false
    void import('./supabaseBackend').then(async ({ supabaseBackend }) => {
      const client = await supabaseBackend(config.url, config.anonKey)
      if (cancelled) return
      backend.current = client
      const user = await client.session()
      setEmail(user?.email ?? null)
      const stopAuth = client.onAuth((next) => setEmail(next?.email ?? null))
      const stopReturn = onSignInReturn((result) => {
        if ('error' in result) {
          setError(result.error)
          return
        }
        setBusy(true)
        void client.finish(result.code).then(() => setError(null)).catch((failure) => setError(failure instanceof Error ? failure.message : 'failed')).finally(() => setBusy(false))
      })
      stop = () => {
        stopAuth()
        stopReturn()
      }
    }).catch((failure) => setError(failure instanceof Error ? failure.message : 'failed'))
    return () => {
      cancelled = true
      stop()
    }
    // The config is fixed at build time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const loaded = save != null
  // First sync when signed in with a loaded save, then every few minutes and when the app is hidden.
  useEffect(() => {
    if (!email || !loaded) return
    void sync()
    const timer = window.setInterval(() => void sync(), EVERY_MS)
    const hide = () => {
      if (document.visibilityState === 'hidden') void sync()
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [email, loaded, sync])

  const resolve = useCallback((keep: 'local' | 'cloud') => {
    const client = backend.current
    if (!client) return
    if (keep === 'local') {
      setConflict(null)
      conflicted.current = false
      void sync(true)
      return
    }
    setBusy(true)
    void client.pull().then((pulled) => {
      if (!pulled) {
        setConflict(null)
        return
      }
      const state = importSave(pulled.text, gameNow())
      saveMeta({ ...loadMeta(), lastCloudAt: pulled.head.updatedAt })
      setConflict(null)
      setLastSyncAt(Date.now())
      setError(null)
      onLoad(state)
    }).catch((failure) => setError(failure instanceof Error ? failure.message : 'failed')).finally(() => setBusy(false))
  }, [onLoad, sync])

  // Takes the player's data off the server, then forgets the sign-in here. The save on this device stays.
  const erase = (work: (client: CloudBackend) => Promise<void>, done = () => {}) => {
    const client = backend.current
    if (!client || running.current) return
    // Holds back an upload that would race the deletion.
    running.current = true
    setBusy(true)
    void work(client).then(() => {
      saveMeta({ deviceId: loadMeta().deviceId })
      setEmail(null)
      setSent(false)
      setLastSyncAt(null)
      setError(null)
      setConflict(null)
      done()
    }).catch((failure) => setError(failure instanceof Error ? failure.message : 'failed')).finally(() => {
      running.current = false
      setBusy(false)
    })
  }

  return {
    configured: config != null,
    email,
    busy,
    lastSyncAt,
    error,
    sent,
    deleted,
    conflict,
    conflictOpen,
    showConflict: setConflictOpen,
    signIn: (address) => {
      const client = backend.current
      if (!client) return
      setBusy(true)
      void client.signIn(address, returnTo()).then(() => {
        setSent(true)
        setError(null)
      }).catch((failure) => setError(failure instanceof Error ? failure.message : 'failed')).finally(() => setBusy(false))
    },
    verify: (address, code) => {
      const client = backend.current
      if (!client) return
      setBusy(true)
      void client.verify(address, code).then(() => setError(null)).catch((failure) => setError(failure instanceof Error ? failure.message : 'failed')).finally(() => setBusy(false))
    },
    google: () => {
      const client = backend.current
      if (!client) return
      setBusy(true)
      void client.google(returnTo()).then(() => {
        // The app stays open behind the browser; the player may come back without signing in.
        if (inApp) setBusy(false)
        setError(null)
      }).catch((failure) => {
        setError(failure instanceof Error ? failure.message : 'failed')
        setBusy(false)
      })
    },
    // Deletes the cloud copy and signs out, so nothing uploads it again.
    remove: () => erase(async (client) => {
      await client.remove()
      await client.signOut()
    }),
    deleteAccount: () => erase((client) => client.deleteAccount(), () => setDeleted(true)),
    signOut: () => {
      void backend.current?.signOut().then(() => {
        setEmail(null)
        setSent(false)
        setLastSyncAt(null)
      })
    },
    syncNow: () => void sync(),
    resolve,
  }
}
