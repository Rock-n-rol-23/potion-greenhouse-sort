/** When an interstitial or a rewarded ad may be offered. Numbers live in ads.json. */

import ads from '../config/ads.json';
import type { PlatformId } from '../platform/adapter';

export class AdGate {
  private lastInterstitial = 0;
  private lastRewarded = 0;
  private readonly rewardedByType = new Map<string, number>();
  readonly sessionStart = performance.now();

  constructor(private readonly platform: PlatformId) {}

  sessionSeconds(): number {
    return (performance.now() - this.sessionStart) / 1000;
  }

  canInterstitial(completedLevel: number, noAds: boolean): boolean {
    if (noAds) return false;
    if (completedLevel < ads.interstitialMinLevel) return false;
    if (this.sessionSeconds() < ads.interstitialMinSessionSec) return false;
    const now = performance.now() / 1000;
    if (this.lastRewarded && now - this.lastRewarded < ads.interstitialAfterRewardedSec) return false;
    const platformPaced = (ads.platformDecidesCooldown as string[]).includes(this.platform);
    if (!platformPaced && this.lastInterstitial && now - this.lastInterstitial < ads.interstitialCooldownSec) {
      return false;
    }
    return true;
  }

  markInterstitial(): void {
    this.lastInterstitial = performance.now() / 1000;
  }

  markRewarded(): void {
    this.lastRewarded = performance.now() / 1000;
  }

  canRewardedBooster(type: string): boolean {
    return (this.rewardedByType.get(type) ?? 0) < ads.rewardedLimits.boosterPerSessionPerType;
  }

  markRewardedBooster(type: string): void {
    this.rewardedByType.set(type, (this.rewardedByType.get(type) ?? 0) + 1);
    this.markRewarded();
  }
}
