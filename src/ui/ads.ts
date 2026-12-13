import { Capacitor } from '@capacitor/core'

export type AdPlacement = 'absence' | 'construction' | 'temple' | 'training' | 'inn' | 'tavern' | 'spring'
export type AdResult = 'rewarded' | 'skipped' | 'unavailable'

export interface RewardedAds {
  showRewarded(placement: AdPlacement): Promise<AdResult>
}

export class FakeAds implements RewardedAds {
  constructor(private readonly waitMs = 1000) {}

  showRewarded(placement: AdPlacement): Promise<AdResult> {
    void placement
    return new Promise((resolve) => {
      setTimeout(() => resolve('rewarded'), this.waitMs)
    })
  }
}

// The AdMob code loads only inside the Android app (Docs/android.md).
class AppAds implements RewardedAds {
  private readonly ads = import('./admobAds').then(({ AdMobAds }) => {
    const ads = new AdMobAds()
    ads.preload()
    return ads
  })

  showRewarded(placement: AdPlacement): Promise<AdResult> {
    return this.ads.then((ads) => ads.showRewarded(placement)).catch(() => 'unavailable' as const)
  }
}

// The web game still gives the reward after a short wait: no web ad network yet.
export const rewardedAds: RewardedAds = Capacitor.isNativePlatform() ? new AppAds() : new FakeAds()
