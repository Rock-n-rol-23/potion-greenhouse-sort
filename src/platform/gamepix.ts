import { supported } from '../core/language'
import { adResult, attempt, hostAudio, notify } from './adapter'
import { Local } from './local'

interface AdResponse { success: boolean, message?: string }
type Signal = 'pause' | 'resume' | 'soundOn' | 'soundOff'
type Handlers = Partial<Record<Signal, (() => void) | false>>
interface GamePixSDK extends Handlers {
  lang(): string
  lifecycle: {
    loading(percent: number): void
    loaded(): Promise<unknown>
    gameStart(): boolean
  }
  on?: Handlers
  // Fires together with the declared handlers, so the game does not subscribe.
  events?: { on(event: Signal, listener: () => void): () => void }
  ads: { interstitial(): Promise<AdResponse>, reward(): Promise<AdResponse> }
}

declare global {
  interface Window { GamePix?: GamePixSDK, GamePixEarly?: Signal[] }
}

// The SDK is a blocking tag in index.html: it has to sync localStorage before the game reads it.
export class GamePix extends Local {
  readonly id = 'gamepix'
  private sdk?: GamePixSDK
  private finished = false
  private ready = false
  private requestedPlay = false
  private started = false
  private paused = false
  private opened?: () => void
  private listener?: (paused: boolean) => void

  async init() {
    const sdk = this.sdk = window.GamePix
    // The SDK calls GamePix.on.<name>, or GamePix.<name> when that is not a function, and logs
    // "has not been declared" when neither is. events.on fires alongside them, so it stays unused.
    const handlers: Record<Signal, () => void> = {
      pause: () => { this.opened?.(); this.pause(true) },
      resume: () => this.pause(false),
      soundOff: () => hostAudio.set(true),
      soundOn: () => hostAudio.set(false)
    }
    if (sdk) for (const name of Object.keys(handlers) as Signal[]) {
      notify(() => { (sdk.on ||= {})[name] = handlers[name] })
      notify(() => { sdk[name] = handlers[name] })
    }
    // Signals that arrived before this bundle, kept by the inline script in vite.config.ts.
    const early = window.GamePixEarly ?? []
    delete window.GamePixEarly
    for (const name of early) notify(() => handlers[name]?.())
    this.loading(35)
  }

  private loading(percent: number) { notify(() => this.sdk?.lifecycle.loading(percent)) }

  private pause(paused: boolean) {
    if (this.paused === paused) return
    this.paused = paused
    this.listener?.(paused)
  }

  onPause(listener: (paused: boolean) => void) {
    this.listener = listener
    if (this.paused) listener(true)
  }

  // Progress lives in the synced localStorage. This only marks the loading step.
  async loadData() {
    this.loading(80)
    return null
  }

  loadingFinished() {
    const sdk = this.sdk
    if (!sdk || this.finished) return
    this.finished = true
    this.loading(100)
    // The SDK gives up on a silent Player after 10 seconds.
    void attempt(async () => { await sdk.lifecycle.loaded(); return true }, false, 12000).then(loaded => {
      this.ready = true
      this.adsAvailable = loaded && !!sdk.ads?.interstitial && !!sdk.ads.reward
      this.begin()
    })
  }

  gameplayStart() { this.requestedPlay = true; this.begin() }

  private begin() {
    if (!this.ready || !this.requestedPlay || this.started) return
    this.started = true
    notify(() => this.sdk?.lifecycle.gameStart())
  }

  getLang() {
    try { return supported(this.sdk?.lang()) ?? 'en' } catch { return 'en' }
  }

  private async show(type: 'interstitial' | 'reward') {
    const sdk = this.sdk
    if (!sdk || !this.adsAvailable) return false
    // Stays closed until the SDK settles, even if the game stopped waiting earlier.
    this.adsAvailable = false
    return adResult(async (opened, done) => {
      this.opened = opened
      try {
        done((await sdk.ads[type]())?.success === true)
      } finally {
        this.opened = undefined
        this.adsAvailable = true
      }
    })
  }

  showInterstitial() { return this.show('interstitial') }
  showRewarded() { return this.show('reward') }
}
