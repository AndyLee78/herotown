import { describe, expect, it, vi } from 'vitest'
import { holdWakeLock } from './screenAwake'

function setup() {
  const page = Object.assign(new EventTarget(), { visibilityState: 'visible' })
  const locks: { released: boolean; release: () => Promise<void> }[] = []
  const request = vi.fn(async () => {
    const lock = { released: false, release: async () => { lock.released = true } }
    locks.push(lock)
    return lock as unknown as WakeLockSentinel
  })
  const show = async (state: string) => {
    page.visibilityState = state
    page.dispatchEvent(new Event('visibilitychange'))
    await new Promise((done) => setTimeout(done))
  }
  return { page: page as unknown as Document, locks, request, show }
}

describe('keeping the screen on', () => {
  it('asks again after the page was hidden, and lets go when turned off', async () => {
    const { page, locks, request, show } = setup()
    const stop = holdWakeLock({ request }, page)
    await show('visible')
    expect(request).toHaveBeenCalledTimes(1)
    // The browser lets go by itself when the page is hidden.
    locks[0].released = true
    await show('hidden')
    expect(request).toHaveBeenCalledTimes(1)
    await show('visible')
    expect(request).toHaveBeenCalledTimes(2)
    stop()
    expect(locks[1].released).toBe(true)
    await show('visible')
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('lets go of a lock that arrives after it was turned off', async () => {
    const { page, locks, request, show } = setup()
    holdWakeLock({ request }, page)()
    await show('visible')
    expect(locks.every((lock) => lock.released)).toBe(true)
  })

  it('survives a refusal and tries again', async () => {
    const { page, request, show } = setup()
    request.mockRejectedValueOnce(new Error('low battery'))
    holdWakeLock({ request }, page)
    await show('visible')
    await show('visible')
    expect(request).toHaveBeenCalledTimes(2)
  })
})
