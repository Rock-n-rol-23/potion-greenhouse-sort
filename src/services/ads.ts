import config from '../config/ads.json'
import type { PlatformAdapter } from '../platform/adapter'

const caps = config.rewardedLimits
const limits = {
  win: caps.winPerLevel,
  daily: caps.dailyPerDay,
  chest: caps.bonusPerChest,
  deadlock: caps.extraFlaskPerLevel,
  undo: caps.boosterPerSessionPerType,
  hint: caps.boosterPerSessionPerType,
  extraFlask: caps.boosterPerSessionPerType
}

export type Placement = keyof typeof limits
type DemoOverlay = (rewarded: boolean) => Promise<boolean>

function scope(placement: Placement, key: string | number) {
  // Booster quotas apply to the whole session, even if a level key was supplied.
  switch (placement) {
    case 'undo': case 'hint': case 'extraFlask': return placement
    default: return placement + '/' + key
  }
}

export class Ads {
  readonly demo = !import.meta.env.VITE_PLATFORM &&
    new URLSearchParams(globalThis.location?.search).get('demo') === '1'
  private readonly sessionStart = performance.now()
  private readonly counts = new Map<string, number>()
  private busy = false
  private playingSince?: number
  private elapsed = 0
  private lastInterstitial = -Infinity
  private lastReward = -Infinity

  constructor(private platform: PlatformAdapter, private overlay: DemoOverlay) {}

  get available() { return this.demo || this.platform.adsAvailable }

  setPlaying(active: boolean) {
    if (active) {
      this.playingSince ??= performance.now()
    } else if (this.playingSince !== undefined) {
      this.elapsed += performance.now() - this.playingSince
      this.playingSince = undefined
    }
  }

  private playingMs() {
    return this.elapsed + (this.playingSince === undefined ? 0 : performance.now() - this.playingSince)
  }

  canReward(placement: Placement, key: string | number = '') {
    const count = this.counts.get(scope(placement, key)) ?? 0
    return this.available && !this.busy && count < limits[placement]
  }

  async reward(placement: Placement, key: string | number = '') {
    if (!this.canReward(placement, key) || !await this.request(true)) return false
    const id = scope(placement, key)
    this.counts.set(id, (this.counts.get(id) ?? 0) + 1)
    this.lastReward = performance.now()
    return true
  }

  // Called exclusively from Continue on a campaign victory.
  async interstitial(level: number) {
    if (!this.available || this.busy) return false
    // Poki alone decides whether an opportunity is due. Level 3 leads to the menu.
    if (this.platform.id === 'poki' && !this.demo) return level !== 3 && this.request(false)
    if (this.platform.id === 'crazygames' && !this.demo &&
      (this.counts.has(scope('deadlock', level)) || this.counts.has(scope('win', level)) ||
       this.counts.has(scope('chest', level)))) return false
    const now = performance.now()
    if (level < config.interstitialMinLevel ||
      now - this.sessionStart < config.interstitialMinSessionSec * 1000 ||
      this.playingMs() - this.lastInterstitial < config.interstitialCooldownSec * 1000 ||
      now - this.lastReward < config.interstitialAfterRewardedSec * 1000) return false
    if (!await this.request(false)) return false
    this.lastInterstitial = this.playingMs()
    return true
  }

  private async request(rewarded: boolean) {
    this.busy = true
    try {
      if (this.demo) return await this.overlay(rewarded)
      return await (rewarded ? this.platform.showRewarded() : this.platform.showInterstitial())
    } catch {
      return false
    } finally {
      this.busy = false
    }
  }
}
