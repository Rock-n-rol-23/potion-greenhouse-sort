import { adResult, attempt, language, loadScript, notify } from './adapter'
import { Local } from './local'

interface PokiSDK {
  init(): Promise<void>
  gameLoadingFinished(): void
  gameplayStart(): void
  gameplayStop(): void
  commercialBreak(onStart: () => void): Promise<void | boolean>
  rewardedBreak(onStart: () => void): Promise<boolean>
  getLanguage?(): string
}

declare global {
  interface Window { PokiSDK?: PokiSDK }
}

export class Poki extends Local {
  readonly id = 'poki'
  private sdk?: PokiSDK

  async init() {
    if (!window.PokiSDK) await loadScript(this.id, 'https://game-cdn.poki.com/scripts/v2/poki-sdk.js')
    const sdk = window.PokiSDK
    if (sdk && await attempt(async () => { await sdk.init(); return true }, false)) {
      this.sdk = sdk
      this.adsAvailable = true
    }
  }

  loadingFinished() { notify(() => this.sdk?.gameLoadingFinished()) }
  gameplayStart() { notify(() => this.sdk?.gameplayStart()) }
  gameplayStop() { notify(() => this.sdk?.gameplayStop()) }
  getLang() { return language(this.sdk?.getLanguage?.()) }

  async showInterstitial() {
    const sdk = this.sdk
    if (!sdk) return false
    // commercialBreak resolves even when Poki skips the ad.
    return adResult(async (started, done) => {
      let shown = false
      const result = await sdk.commercialBreak(() => { shown = true; started() })
      done(shown || result === true)
    })
  }

  async showRewarded() {
    const sdk = this.sdk
    return sdk ? adResult(async (started, done) => done(await sdk.rewardedBreak(started))) : false
  }
}
