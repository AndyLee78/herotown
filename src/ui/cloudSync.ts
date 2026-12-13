import { townLevelOf, type GameState } from '../core/game'
import { isChild } from '../core/hero'
import config from '../data/cloud.json'

// Cloud save (Docs/cloud-save.md): one save per account in Supabase. This
// device uploads now and then; a save another device wrote since our last
// sync asks the player which one to keep.

export type SaveSummary = { town: number; heroes: number; gold: number; savedAt: number; device: string }
export type CloudHead = { updatedAt: string; deviceId: string; summary: SaveSummary }
export type SyncMeta = { deviceId: string; lastCloudAt?: string }

export type CloudBackend = {
  session(): Promise<{ email: string } | null>
  onAuth(listener: (user: { email: string } | null) => void): () => void
  signIn(email: string, redirectTo: string): Promise<void>
  verify(email: string, code: string): Promise<void>
  google(redirectTo: string): Promise<void>
  // Signs in with the code a sign-in page handed back to the app.
  finish(code: string): Promise<void>
  remove(): Promise<void>
  // Deletes the sign-in account; its save goes with it.
  deleteAccount(): Promise<void>
  signOut(): Promise<void>
  head(): Promise<CloudHead | null>
  pull(): Promise<{ text: string; head: CloudHead } | null>
  push(text: string, summary: SaveSummary, deviceId: string): Promise<string>
}

// The emailed code needs an editable template, which Supabase allows only
// with a custom SMTP sender (Docs/cloud-save.md).
export const codeLogin = config.codeLogin === true
// Google sign-in, once the provider is on in Supabase (Docs/cloud-save.md).
export const googleLogin = config.googleLogin === true

// Browsers word a request that never reached the server differently.
export function unreachable(message: string): boolean {
  return /failed to fetch|load failed|networkerror|network request failed/i.test(message)
}

export function cloudConfig(): { url: string; anonKey: string } | null {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {}
  const url = env.VITE_SUPABASE_URL || config.url
  const anonKey = env.VITE_SUPABASE_ANON_KEY || config.anonKey
  return url && anonKey ? { url, anonKey } : null
}

// Upload when the cloud holds nothing, our own last write, or what we last
// saw; otherwise another device has moved on and the player chooses.
export function decide(meta: SyncMeta, head: CloudHead | null): 'upload' | 'conflict' {
  if (!head) return 'upload'
  if (head.deviceId === meta.deviceId) return 'upload'
  if (meta.lastCloudAt && head.updatedAt === meta.lastCloudAt) return 'upload'
  return 'conflict'
}

export function deviceName(agent: string): string {
  if (/iPhone|iPad|iPod/i.test(agent)) return 'iOS'
  if (/Android/i.test(agent)) return 'Android'
  if (/Windows/i.test(agent)) return 'Windows'
  if (/Mac OS X|Macintosh/i.test(agent)) return 'Mac'
  if (/Linux/i.test(agent)) return 'Linux'
  return 'Web'
}

export function summarize(state: GameState, savedAt: number, device: string): SaveSummary {
  return {
    town: townLevelOf(state).level,
    heroes: state.roster.filter((hero) => !isChild(hero) && hero.condition !== 'dead').length,
    gold: Math.floor(state.gold),
    savedAt,
    device,
  }
}

export type SyncResult = { kind: 'uploaded'; at: string } | { kind: 'conflict'; head: CloudHead }

// One sync: look at the cloud, then upload unless another device got there first.
export async function syncOnce(backend: CloudBackend, meta: SyncMeta, text: string, summary: SaveSummary, force = false): Promise<SyncResult> {
  const head = await backend.head()
  if (!force && decide(meta, head) === 'conflict') {
    return { kind: 'conflict', head: head! }
  }
  const at = await backend.push(text, summary, meta.deviceId)
  return { kind: 'uploaded', at }
}

const META_KEY = 'herotown.cloud'

export function loadMeta(): SyncMeta {
  try {
    const raw = JSON.parse(localStorage.getItem(META_KEY) ?? 'null') as Partial<SyncMeta> | null
    if (raw && typeof raw.deviceId === 'string') return { deviceId: raw.deviceId, ...(typeof raw.lastCloudAt === 'string' ? { lastCloudAt: raw.lastCloudAt } : {}) }
  } catch {
    // A broken record starts over with a new device id.
  }
  const meta = { deviceId: `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}` }
  saveMeta(meta)
  return meta
}

export function saveMeta(meta: SyncMeta): void {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta))
  } catch {
    // Storage may be blocked; the next start asks again.
  }
}
