import config from '../config/ads.json'
import { Local } from './local'

// GameMonetize HTML5 SDK: https://gamemonetize.com/guides/gamemonetize-sdk-reference
interface RewardedResult { rewarded?: boolean, reason?: string }
interface GmSdk {
  showBanner?(): void
  rewardedReady?(): boolean
  showRewarded?(): Promise<RewardedResult>
}
interface GmEvent { name?: string }
// vite.config.ts puts SDK_OPTIONS and this bridge into index.html ahead of the SDK loader.
// Events fired before the game module runs wait in the queue.
interface GmBridge { queue: GmEvent[], listener?: (event: GmEvent) => void }
interface Break {
  rewarded: boolean
  opened: boolean
  over: boolean
  timer?: ReturnType<typeof setTimeout>
  end(seen: boolean): void
}

declare global {
  interface Window { sdk?: GmSdk, gmBridge?: GmBridge }
}

// showBanner() returns nothing. Without any event the game goes on after this long.
const SILENT_MS = config.loadTimeoutSec * 1000
// The SDK gives up on a rewarded ad that has not started after 25 seconds.
const REWARDED_LOAD_MS = 30_000
const PLAYBACK_MS = config.playbackTimeoutSec * 1000
const REWARD_TAIL_MS = 2000  // the showRewarded() promise may trail SDK_GAME_START
const STUCK_PAUSE_MS = 3000  // a pause the SDK never ends yields to a tap on the board
const SCROLL_KEYS = [' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End']

export class GameMonetize extends Local {
  readonly id = 'gamemonetize'
  private paused = false
  private pausedAt = 0
  private listener?: (paused: boolean) => void
  private current?: Break

  async init() {
    // Inside the portal frame these keys would scroll the page around the game.
    window.addEventListener('keydown', event => {
      if (SCROLL_KEYS.includes(event.key)) event.preventDefault()
    })
    // The canvas cancels pointerdown, which also keeps the frame from taking focus:
    // without this the keyboard would stay with the portal page after a click on the game.
    window.addEventListener('pointerdown', () => {
      try { if (!document.hasFocus()) window.focus() } catch { /* detached frame */ }
    }, true)
    const bridge = window.gmBridge
    if (!bridge) return
    bridge.listener = event => this.onEvent(event)
    bridge.queue.splice(0).forEach(event => this.onEvent(event))
    // An ad overlay covers the board. A tap that reaches it means the overlay is gone.
    document.querySelector('#stage')?.addEventListener('pointerdown', () => {
      if (this.paused && !this.current && performance.now() - this.pausedAt >= STUCK_PAUSE_MS) this.pause(false)
    }, true)
    // The game never waits for the SDK: ads turn on whenever it reports ready.
  }

  // English unless the player picked a language in the game.
  getLang() { return 'en' as const }

  // Read on every frame of a screen with a reward button, so the offer follows the SDK.
  get rewardedAvailable() {
    if (!this.adsAvailable || this.current) return false
    try { return window.sdk?.rewardedReady?.() === true } catch { return false }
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

  private onEvent(event: GmEvent) {
    const ad = this.current
    switch (event?.name) {
      case 'SDK_READY':
        this.adsAvailable = typeof window.sdk?.showBanner === 'function'
        break
      case 'SDK_ERROR':
        this.adsAvailable = false
        this.pause(false)
        ad?.end(false)
        break
      case 'SDK_GAME_PAUSE':
        this.pause(true)
        if (ad && !ad.opened) {
          ad.opened = true
          this.plan(ad, () => this.release(ad), PLAYBACK_MS)
        }
        break
      // Also arrives without a pause: the ad failed, was cancelled or came too soon.
      case 'SDK_GAME_START':
        this.pause(false)
        if (!ad) break
        if (!ad.rewarded) ad.end(ad.opened)
        // A reward comes from the showRewarded() promise alone, never from an event.
        // A start that belongs to an earlier request must not cut short an ad that is still loading.
        else if (ad.opened) this.plan(ad, () => ad.end(false), REWARD_TAIL_MS)
        break
      // SDK_REWARDED_GRANTED, SDK_REWARDED_SKIPPED and player progress events need no action.
    }
  }

  private plan(ad: Break, run: () => void, ms: number) {
    clearTimeout(ad.timer)
    ad.timer = setTimeout(() => { if (!ad.over) run() }, ms)
  }

  // The SDK failed to resume the game after this break. Never lock the board.
  private release(ad: Break) {
    this.pause(false)
    ad.end(false)
  }

  private open(rewarded: boolean, resolve: (seen: boolean) => void) {
    const ad: Break = this.current = {
      rewarded, opened: false, over: false,
      end: seen => {
        if (ad.over) return
        ad.over = true
        clearTimeout(ad.timer)
        this.current = undefined
        resolve(seen)
      }
    }
    this.plan(ad, () => ad.end(false), rewarded ? REWARDED_LOAD_MS : SILENT_MS)
    return ad
  }

  // Ads.interstitial() requests a break only from Continue on a victory screen.
  showInterstitial() {
    const sdk = window.sdk
    if (!this.adsAvailable || this.current || typeof sdk?.showBanner !== 'function') return Promise.resolve(false)
    return new Promise<boolean>(resolve => {
      const ad = this.open(false, resolve)
      try { sdk.showBanner!() } catch { ad.end(false) }
    })
  }

  // Runs inside the player's click: the SDK refuses a call without a fresh gesture.
  showRewarded() {
    const sdk = window.sdk
    if (!this.rewardedAvailable || typeof sdk?.showRewarded !== 'function') return Promise.resolve(false)
    return new Promise<boolean>(resolve => {
      const ad = this.open(true, resolve)
      let request: Promise<RewardedResult>
      try { request = Promise.resolve(sdk.showRewarded!()) } catch { request = Promise.resolve({}) }
      request.then(result => ad.end(result?.rewarded === true), () => ad.end(false))
    })
  }
}
