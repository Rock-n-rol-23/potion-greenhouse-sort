import { attempt, notify } from './adapter'
import { Local } from './local'

// GameDistribution HTML5 SDK: https://github.com/GameDistribution/GD-HTML5
type AdType = 'interstitial' | 'rewarded'
interface GdSdk {
  showAd(type?: AdType): Promise<unknown>
  preloadAd?(type: AdType): Promise<unknown>
  cancelAd?(): Promise<unknown>
}
interface GdEvent { name?: string }
// scripts/gamedistribution.mjs puts GD_OPTIONS and this bridge into index.html
// ahead of the SDK. Events fired before the game module runs wait in the queue.
interface GdBridge { queue: GdEvent[], listener?: (event: GdEvent) => void }
interface Break {
  rewarded: boolean
  opened: boolean
  earned: boolean
  over: boolean
  timers: ReturnType<typeof setTimeout>[]
  end(seen: boolean): void
}

declare global {
  interface Window { gdsdk?: GdSdk, gdBridge?: GdBridge }
}

// The SDK asks for a pause only once an ad has loaded, which can take a while.
const LOAD_MS = { interstitial: 20_000, rewarded: 30_000 }
const NO_FILL_MS = 300       // showAd settled, but the SDK never asked for a pause
const REWARD_TAIL_MS = 800   // the reward event may trail SDK_GAME_START
const HANG_MS = 5000         // the reward is earned, but SDK_GAME_START did not follow
const PLAYBACK_MS = 175_000  // hard limit for one break
const STUCK_PAUSE_MS = 3000  // a pause the SDK never ends yields to a tap on the board

export class GameDistribution extends Local {
  readonly id = 'gamedistribution'
  private paused = false
  private pausedAt = 0
  private listener?: (paused: boolean) => void
  private current?: Break
  private ready?: () => void

  async init() {
    const bridge = window.gdBridge
    if (!bridge) return
    const ready = new Promise<void>(resolve => { this.ready = resolve })
    bridge.listener = event => this.onEvent(event)
    bridge.queue.splice(0).forEach(event => this.onEvent(event))
    // An ad overlay covers the board. A tap that reaches it means the overlay is gone.
    document.querySelector('#stage')?.addEventListener('pointerdown', () => {
      if (this.paused && !this.current && performance.now() - this.pausedAt >= STUCK_PAUSE_MS) this.pause(false)
    }, true)
    // A slow or blocked SDK must not hold the loading screen. Ads turn on whenever it reports ready.
    await attempt(() => ready, undefined)
  }

  onPause(listener: (paused: boolean) => void) {
    this.listener = listener
    if (this.paused) listener(true)
  }

  // Game.sync() stops the board and suspends audio for as long as the host pause lasts.
  private pause(state: boolean) {
    if (this.paused === state) return
    this.paused = state
    this.pausedAt = performance.now()
    this.listener?.(state)
  }

  private onEvent(event: GdEvent) {
    const ad = this.current
    switch (event?.name) {
      case 'SDK_READY':
        this.adsAvailable = typeof window.gdsdk?.showAd === 'function'
        this.preload()
        this.ready?.()
        break
      case 'SDK_GAME_PAUSE':
        this.pause(true)
        if (ad && !ad.opened) {
          ad.opened = true
          this.plan(ad, () => this.release(ad), PLAYBACK_MS)
        }
        break
      case 'SDK_GAME_START':
        this.pause(false)
        if (!ad?.opened) break
        if (!ad.rewarded || ad.earned) this.finish(ad)
        else this.plan(ad, () => this.finish(ad), REWARD_TAIL_MS)
        break
      case 'SDK_REWARDED_WATCH_COMPLETE':
        if (!ad?.rewarded) break
        ad.earned = true
        if (!this.paused) ad.end(true)
        else this.plan(ad, () => this.release(ad), HANG_MS)
        break
    }
  }

  private plan(ad: Break, run: () => void, ms: number) {
    ad.timers.push(setTimeout(() => { if (!ad.over) run() }, ms))
  }

  // A reward is granted only after SDK_REWARDED_WATCH_COMPLETE.
  private finish(ad: Break) {
    ad.end(ad.rewarded ? ad.earned : true)
  }

  // The SDK failed to resume the game after this break. Never lock the board.
  private release(ad: Break) {
    this.pause(false)
    this.finish(ad)
  }

  private preload() {
    notify(() => window.gdsdk?.preloadAd?.('rewarded'))
  }

  private show(type: AdType) {
    const sdk = window.gdsdk
    if (!sdk || !this.adsAvailable || this.current) return Promise.resolve(false)
    const rewarded = type === 'rewarded'
    return new Promise<boolean>(resolve => {
      const ad: Break = this.current = {
        rewarded, opened: false, earned: false, over: false, timers: [],
        end: seen => {
          if (ad.over) return
          ad.over = true
          ad.timers.forEach(clearTimeout)
          this.current = undefined
          if (rewarded) this.preload()
          resolve(seen)
        }
      }
      this.plan(ad, () => {
        if (ad.opened) return
        // Do not let an abandoned request open over the next level.
        notify(() => sdk.cancelAd?.())
        ad.end(false)
      }, LOAD_MS[type])
      const settled = () => this.plan(ad, () => {
        // While the ad is open, wait for SDK_GAME_START: showAd may settle before the ad ends.
        if (!ad.opened) ad.end(false)
        else if (!this.paused) this.plan(ad, () => this.finish(ad), REWARD_TAIL_MS)
      }, NO_FILL_MS)
      let request: Promise<unknown>
      try { request = Promise.resolve(sdk.showAd(type)) } catch { request = Promise.resolve() }
      request.then(settled, settled)
    })
  }

  // Ads.interstitial() requests a break only from Continue on a victory screen,
  // Ads.reward() only from a button the player pressed.
  showInterstitial() { return this.show('interstitial') }
  showRewarded() { return this.show('rewarded') }
}
