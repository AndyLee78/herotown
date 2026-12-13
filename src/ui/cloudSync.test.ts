import { describe, expect, it } from 'vitest'
import { exportSave, freshState, importSave } from '../core/game'
import { decide, deviceName, summarize, syncOnce, type CloudBackend, type CloudHead, type SaveSummary } from './cloudSync'

const now = 1_700_000_000_000

function fakeCloud() {
  let row: { text: string; head: CloudHead } | null = null
  let clock = 0
  const backend: CloudBackend = {
    session: async () => ({ email: 'a@b.c' }),
    onAuth: () => () => {},
    signIn: async () => {},
    verify: async () => {},
    finish: async () => {},
    deleteAccount: async () => { row = null },
    google: async () => {},
    remove: async () => { row = null },
    signOut: async () => {},
    head: async () => row?.head ?? null,
    pull: async () => row,
    push: async (text: string, summary: SaveSummary, deviceId: string) => {
      clock += 1
      const updatedAt = `t${clock}`
      row = { text, head: { updatedAt, deviceId, summary } }
      return updatedAt
    },
  }
  return { backend, row: () => row }
}

describe('cloud save sync', () => {
  const head = (deviceId: string, updatedAt = 't1'): CloudHead => ({ updatedAt, deviceId, summary: { town: 1, heroes: 0, gold: 0, savedAt: now, device: 'Web' } })

  it('uploads over nothing, its own save, or the save it last saw', () => {
    expect(decide({ deviceId: 'a' }, null)).toBe('upload')
    expect(decide({ deviceId: 'a' }, head('a'))).toBe('upload')
    expect(decide({ deviceId: 'a', lastCloudAt: 't1' }, head('b', 't1'))).toBe('upload')
  })

  it('asks when another device saved since', () => {
    expect(decide({ deviceId: 'a', lastCloudAt: 't1' }, head('b', 't2'))).toBe('conflict')
    expect(decide({ deviceId: 'a' }, head('b'))).toBe('conflict')
  })

  it('moves a save between two devices without losing it', async () => {
    const cloud = fakeCloud()
    const state = { ...freshState(4, now), gold: 321 }
    const first = await syncOnce(cloud.backend, { deviceId: 'phone' }, exportSave(state), summarize(state, now, 'Android'))
    expect(first.kind).toBe('uploaded')
    // A second device that never synced is asked first.
    const second = await syncOnce(cloud.backend, { deviceId: 'pc' }, exportSave(freshState(9, now)), summarize(freshState(9, now), now, 'Windows'))
    expect(second.kind).toBe('conflict')
    expect(cloud.row()!.head.deviceId).toBe('phone')
    const pulled = await cloud.backend.pull()
    expect(importSave(pulled!.text, now).gold).toBe(321)
    // After taking the cloud save, the second device uploads freely.
    const third = await syncOnce(cloud.backend, { deviceId: 'pc', lastCloudAt: pulled!.head.updatedAt }, pulled!.text, summarize(state, now, 'Windows'))
    expect(third.kind).toBe('uploaded')
    // The first device now sees the other one's save and is asked.
    const back = await syncOnce(cloud.backend, { deviceId: 'phone', lastCloudAt: first.kind === 'uploaded' ? first.at : '' }, exportSave(state), summarize(state, now, 'Android'))
    expect(back.kind).toBe('conflict')
    // Keeping its own overwrites.
    expect((await syncOnce(cloud.backend, { deviceId: 'phone' }, exportSave(state), summarize(state, now, 'Android'), true)).kind).toBe('uploaded')
    expect(cloud.row()!.head.deviceId).toBe('phone')
  })

  it('names the device and sums up a save', () => {
    expect(deviceName('Mozilla/5.0 (Linux; Android 14)')).toBe('Android')
    expect(deviceName('Mozilla/5.0 (Windows NT 10.0)')).toBe('Windows')
    expect(deviceName('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)')).toBe('iOS')
    const summary = summarize({ ...freshState(2, now), gold: 12.7 }, now, 'Web')
    expect(summary).toMatchObject({ town: 1, gold: 12, savedAt: now, device: 'Web' })
  })
})
