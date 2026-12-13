import { beforeEach, describe, expect, it, vi } from 'vitest'

const listeners = new Map<string, () => void>()
const admob = vi.hoisted(() => ({
  requestConsentInfo: vi.fn(),
  showConsentForm: vi.fn(),
  initialize: vi.fn(),
  prepareRewardVideoAd: vi.fn(),
  showRewardVideoAd: vi.fn(),
  addListener: vi.fn(),
}))
vi.mock('@capacitor-community/admob', async (original) => ({ ...(await original<object>()), AdMob: admob }))

import { RewardAdPluginEvents as Events } from '@capacitor-community/admob'
import { AdMobAds } from './admobAds'

const fire = (event: string) => listeners.get(event)?.()

beforeEach(() => {
  listeners.clear()
  for (const mock of Object.values(admob)) mock.mockReset().mockResolvedValue(undefined)
  admob.requestConsentInfo.mockResolvedValue({ status: 'NOT_REQUIRED', canRequestAds: true })
  admob.addListener.mockImplementation(async (event: string, run: () => void) => {
    listeners.set(event, run)
    return { remove: async () => { listeners.delete(event) } }
  })
})

describe('AdMob rewarded ads', () => {
  it('rewards only when the ad was earned, once it closes', async () => {
    let settled = false
    admob.showRewardVideoAd.mockImplementation(async () => { fire(Events.Rewarded) })
    const shown = new AdMobAds().showRewarded('inn').then((result) => { settled = true; return result })
    await vi.waitFor(() => expect(admob.showRewardVideoAd).toHaveBeenCalled())
    await Promise.resolve()
    expect(settled).toBe(false)
    fire(Events.Dismissed)
    await expect(shown).resolves.toBe('rewarded')
    expect(listeners.size).toBe(0)
  })

  it('gives nothing for an ad closed early', async () => {
    admob.showRewardVideoAd.mockImplementation(async () => {
      queueMicrotask(() => fire(Events.Dismissed))
      throw { code: 'REWARDED_AD_CANCELLED' }
    })
    await expect(new AdMobAds().showRewarded('inn')).resolves.toBe('skipped')
  })

  it('says unavailable without an ad, and tries again next time', async () => {
    const ads = new AdMobAds()
    admob.prepareRewardVideoAd.mockRejectedValueOnce(new Error('no fill'))
    await expect(ads.showRewarded('inn')).resolves.toBe('unavailable')
    expect(admob.showRewardVideoAd).not.toHaveBeenCalled()
    admob.showRewardVideoAd.mockRejectedValue(new Error('not ready'))
    await expect(ads.showRewarded('inn')).resolves.toBe('unavailable')
    expect(admob.showRewardVideoAd).toHaveBeenCalled()
  })

  it('asks for the real ad only in a release build', async () => {
    const load = async (debug: boolean) => {
      vi.resetModules()
      const { Capacitor } = await import('@capacitor/core')
      Capacitor.DEBUG = debug
      return (await import('./admobAds')).adId
    }
    expect(await load(true)).toContain('ca-app-pub-3940256099942544/')
    expect(await load(false)).toContain('ca-app-pub-9500589511943904/')
  })

  it('asks for no ads without consent', async () => {
    admob.requestConsentInfo.mockResolvedValue({ status: 'REQUIRED', isConsentFormAvailable: true, canRequestAds: false })
    admob.showConsentForm.mockResolvedValue({ status: 'REQUIRED', canRequestAds: false })
    await expect(new AdMobAds().showRewarded('inn')).resolves.toBe('unavailable')
    expect(admob.initialize).not.toHaveBeenCalled()
    expect(admob.prepareRewardVideoAd).not.toHaveBeenCalled()
  })
})
