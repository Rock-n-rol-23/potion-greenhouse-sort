import { adResult, attempt, hostAudio, language, loadScript, notify } from './adapter'
import { Local } from './local'

interface Settings { muteAudio?: boolean }
interface CrazySDK {
  init(): Promise<void>
  user?: { systemInfo?: { locale?: string } }
  game: {
    settings?: Settings
    addSettingsChangeListener?(listener: (settings: Settings) => void): void
    loadingStart(): void
    loadingStop(): void
    gameplayStart(): void
    gameplayStop(): void
  }
  ad: {
    requestAd(type: 'midgame' | 'rewarded', callbacks: {
      adStarted: () => void
      adFinished: () => void
      adError: () => void
    }): void
  }
}

declare global {
  interface Window { CrazyGames?: { SDK: CrazySDK } }
}

export class CrazyGames extends Local {
  readonly id = 'crazygames'
  private sdk?: CrazySDK

  async init() {
    if (!window.CrazyGames?.SDK) await loadScript(this.id, 'https://sdk.crazygames.com/crazygames-sdk-v3.js')
    const sdk = window.CrazyGames?.SDK
    if (sdk && await attempt(async () => { await sdk.init(); return true }, false)) {
      this.sdk = sdk
      this.adsAvailable = !!sdk.ad
      notify(() => sdk.game.loadingStart())
      const apply = (settings: Settings) => hostAudio.set(!!settings.muteAudio)
      notify(() => apply(sdk.game.settings ?? {}))
      notify(() => sdk.game.addSettingsChangeListener?.(apply))
    }
  }

  loadingFinished() { notify(() => this.sdk?.game.loadingStop()) }
  gameplayStart() { notify(() => this.sdk?.game.gameplayStart()) }
  gameplayStop() { notify(() => this.sdk?.game.gameplayStop()) }
  getLang() { return language(this.sdk?.user?.systemInfo?.locale) }

  private async show(type: 'midgame' | 'rewarded') {
    const sdk = this.sdk
    return sdk ? adResult((started, done) => sdk.ad.requestAd(type, {
      adStarted: started,
      adFinished: () => done(true),
      adError: () => done(false)
    })) : false
  }

  showInterstitial() { return this.show('midgame') }
  showRewarded() { return this.show('rewarded') }
}
