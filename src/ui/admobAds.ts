import { AdMob, AdmobConsentStatus, MaxAdContentRating, RewardAdPluginEvents } from '@capacitor-community/admob'
import { Capacitor } from '@capacitor/core'
import config from '../data/admob.json'
import type { AdPlacement, AdResult, RewardedAds } from './ads'

// Ads stay loaded for about an hour; an older one is fetched again.
const FRESH_MS = 50 * 60_000
const LOAD_TIMEOUT_MS = 20_000

// Clicking one's own real ads can close the AdMob account, so a debug build never asks for them.
const testing = Capacitor.DEBUG === true
export const adId = testing ? config.testRewarded : config.rewarded

// Rewarded ads in the Android app (Docs/android.md). One ad is kept ready so a
// button opens it at once, and the reward counts only when AdMob says so.
export class AdMobAds implements RewardedAds {
  private ready: Promise<void> | null = null
  private loadedAt = 0
  private loading: Promise<boolean> | null = null

  // Consent first, then the SDK. A failed start (offline) is tried again next time.
  private start(): Promise<void> {
    this.ready ??= (async () => {
      let consent = await AdMob.requestConsentInfo()
      if (consent.isConsentFormAvailable && consent.status === AdmobConsentStatus.REQUIRED) {
        consent = await AdMob.showConsentForm()
      }
      if (!consent.canRequestAds) throw new Error('no consent')
      await AdMob.initialize({ initializeForTesting: testing, maxAdContentRating: MaxAdContentRating.General })
    })().catch((error: unknown) => {
      this.ready = null
      throw error
    })
    return this.ready
  }

  private load(): Promise<boolean> {
    if (this.loadedAt && Date.now() - this.loadedAt < FRESH_MS) return Promise.resolve(true)
    this.loading ??= (async () => {
      try {
        await this.start()
        await AdMob.prepareRewardVideoAd({ adId, isTesting: testing })
        this.loadedAt = Date.now()
        return true
      } catch {
        return false
      } finally {
        this.loading = null
      }
    })()
    return this.loading
  }

  preload(): void {
    void this.load()
  }

  async showRewarded(placement: AdPlacement): Promise<AdResult> {
    void placement
    let timer: ReturnType<typeof setTimeout> | undefined
    const loaded = await Promise.race([
      this.load(),
      new Promise<boolean>((resolve) => { timer = setTimeout(() => resolve(false), LOAD_TIMEOUT_MS) }),
    ])
    clearTimeout(timer)
    if (!loaded) return 'unavailable'
    this.loadedAt = 0
    const result = await this.play()
    this.preload()
    return result
  }

  // Waits for the ad to close, so the reward lands when the player is back in the village.
  private async play(): Promise<AdResult> {
    let rewarded = false
    let finish: (result: AdResult) => void = () => {}
    const done = new Promise<AdResult>((resolve) => { finish = resolve })
    const listeners = await Promise.all([
      AdMob.addListener(RewardAdPluginEvents.Rewarded, () => { rewarded = true }),
      AdMob.addListener(RewardAdPluginEvents.Dismissed, () => finish(rewarded ? 'rewarded' : 'skipped')),
      AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => finish('unavailable')),
    ])
    // Closing early rejects this call and then fires Dismissed; any other
    // rejection means no ad opened.
    AdMob.showRewardVideoAd().then(() => { rewarded = true }, (error: { code?: string }) => {
      if (error?.code !== 'REWARDED_AD_CANCELLED') finish('unavailable')
    })
    const result = await done
    for (const listener of listeners) void listener.remove()
    return result
  }
}

// Where the law asks for it, the player can change the ad consent again.
export async function adPrivacyNeeded(): Promise<boolean> {
  try {
    const info = await AdMob.requestConsentInfo()
    return info.privacyOptionsRequirementStatus === 'REQUIRED'
  } catch {
    return false
  }
}

export function openAdPrivacy(): void {
  AdMob.showPrivacyOptionsForm().catch(() => {})
}
