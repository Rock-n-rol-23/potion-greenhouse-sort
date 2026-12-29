import { adResult, attempt, language, loadScript, notify } from './adapter'
import { Local } from './local'

interface PokiSDK {
  init(): Promise<void>
  gameLoadingFinished(): void
  gameplayStart(): void
  gameplayStop(): void
  commercialBreak(onStart: () => void): Promise<void | boolean>
  rewardedBreak(onStart: () => void): Promise<boolean>
  movePill?(topPercent: number, topPx: number): void
  getLanguage?(): string
}

declare global {
  interface Window { PokiSDK?: PokiSDK }
}

export class Poki extends Local {
  readonly id = 'poki'
  private sdk?: PokiSDK
  private loaded = false
  private playing = false
  private inBreak = false

  async init() {
    if (!window.PokiSDK) await loadScript(this.id, 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js')
    const sdk = window.PokiSDK
    if (sdk && await attempt(async () => { await sdk.init(); return true }, false)) {
      this.sdk = sdk
      this.adsAvailable = !!sdk.commercialBreak && !!sdk.rewardedBreak
      // The default mobile placement overlaps the currency button in the HUD.
      notify(() => sdk.movePill?.(0, 74))
    }
  }

  loadingFinished() {
    if (this.loaded) return
    this.loaded = true
    notify(() => this.sdk?.gameLoadingFinished())
  }

  gameplayStart() {
    if (!this.loaded || this.playing || this.inBreak) return
    this.playing = true
    notify(() => this.sdk?.gameplayStart())
  }

  gameplayStop() {
    if (!this.playing) return
    this.playing = false
    notify(() => this.sdk?.gameplayStop())
  }

  getLang() { return language(this.sdk?.getLanguage?.()) }

  private async show(rewarded: boolean) {
    const sdk = this.sdk
    if (!sdk || !this.adsAvailable || this.inBreak) return false
    this.gameplayStop()
    this.inBreak = true
    try {
      return await adResult(async (started, done) => {
        if (rewarded) return done(await sdk.rewardedBreak(started))
        // commercialBreak resolves even when Poki skips the ad.
        let shown = false
        const result = await sdk.commercialBreak(() => { shown = true; started() })
        done(shown || result === true)
      })
    } finally {
      this.inBreak = false
    }
  }

  showInterstitial() { return this.show(false) }
  showRewarded() { return this.show(true) }
}
