import { adResult, attempt, hostAudio, language, loadScript, notify } from './adapter'
import { Local } from './local'
import { balance } from '../core/economy'
import { chooseSave, SAVE_KEY, PREVIOUS_KEY, type SaveData } from '../core/save'

interface Settings { muteAudio?: boolean }
interface CrazySDK {
  init(): Promise<void>
  environment?: 'uninitialized' | 'disabled' | 'local' | 'crazygames'
  user?: { systemInfo?: { locale?: string } }
  data?: Pick<Storage, 'getItem' | 'setItem'>
  game: {
    settings?: Settings
    isOfflineMode?: boolean
    reportGameCompletedPercentage?(percentage: number): void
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
      adError: (error?: { code?: string }) => void
    }): void
  }
}

declare global {
  interface Window { CrazyGames?: { SDK: CrazySDK } }
}

export class CrazyGames extends Local {
  readonly id = 'crazygames'
  private sdk?: CrazySDK
  private loaded = false
  private playing = false
  private muted = false
  private adPlaying = false
  private adPending = false
  private canWrite = false
  private completion = -1

  async init() {
    if (!window.CrazyGames?.SDK) await loadScript(this.id, 'https://sdk.crazygames.com/crazygames-sdk-v3.js')
    const sdk = window.CrazyGames?.SDK
    if (sdk && await attempt(async () => { await sdk.init(); return true }, false)) {
      if (sdk.environment === 'disabled') return
      this.sdk = sdk
      // Production archives target Basic Launch unless explicitly built for Full Launch.
      const basic = import.meta.env.VITE_PLATFORM === this.id &&
        import.meta.env.VITE_CRAZYGAMES_LAUNCH !== 'full'
      this.adsAvailable = !basic && !sdk.game.isOfflineMode && !!sdk.ad?.requestAd
      notify(() => sdk.game.loadingStart())
      const apply = (settings: Settings) => {
        this.muted = !!settings.muteAudio
        hostAudio.set(this.muted || this.adPlaying)
      }
      notify(() => apply(sdk.game.settings ?? {}))
      notify(() => sdk.game.addSettingsChangeListener?.(apply))
    }
  }

  loadingFinished() {
    if (this.loaded) return
    this.loaded = true
    notify(() => this.sdk?.game.loadingStop())
    // The first board can already be playable during construction of Game.
    if (this.playing) notify(() => this.sdk?.game.gameplayStart())
  }

  gameplayStart() {
    if (this.playing || this.adPending) return
    this.playing = true
    if (this.loaded) notify(() => this.sdk?.game.gameplayStart())
  }

  gameplayStop() {
    if (!this.playing) return
    this.playing = false
    if (this.loaded) notify(() => this.sdk?.game.gameplayStop())
  }

  getLang() { return language(this.sdk?.user?.systemInfo?.locale) }

  // The Data module owns both guest and account saves. Never merge them with
  // a separate browser save from another player on the same device.
  get managesSaves() { return !!this.sdk?.data }

  async loadData() {
    const data = this.sdk?.data
    if (!data) return null
    this.canWrite = false
    try {
      const raw = data.getItem(SAVE_KEY) ?? data.getItem(PREVIOUS_KEY)
      const save = raw === null ? null : chooseSave(null, JSON.parse(raw))
      this.canWrite = raw === null || !!save
      if (save) this.progress(save.level)
      return save
    } catch {
      // Keep an unreadable cloud checkpoint intact, even if the first visit grants a gift.
      return null
    }
  }

  async saveData(save: SaveData) {
    if (!this.canWrite) return
    notify(() => this.sdk?.data?.setItem(SAVE_KEY, JSON.stringify(save)))
    this.progress(save.level)
  }

  private progress(level: number) {
    const percent = Math.floor((level - 1) * 100 / balance.campaignLevels)
    if (percent === this.completion) return
    this.completion = percent
    notify(() => this.sdk?.game.reportGameCompletedPercentage?.(percent))
  }

  private async show(type: 'midgame' | 'rewarded') {
    const sdk = this.sdk
    if (!sdk || !this.adsAvailable || this.adPending) return false
    this.gameplayStop()
    this.adPending = true
    let active = true
    try {
      return await adResult((started, done) => sdk.ad.requestAd(type, {
        adStarted: () => {
          if (!active || this.adPlaying) return
          started()
          this.muted = hostAudio.muted
          this.adPlaying = true
          hostAudio.set(true)
        },
        adFinished: () => { active = false; done(true) },
        adError: error => {
          if (!active) return
          active = false
          if (error?.code === 'adsDisabled' || error?.code === 'adsDisabledBasicLaunch') {
            this.adsAvailable = false
          }
          done(false)
        }
      }))
    } finally {
      active = false
      this.adPending = false
      if (this.adPlaying) hostAudio.set(this.muted)
      this.adPlaying = false
    }
  }

  showInterstitial() { return this.show('midgame') }
  showRewarded() { return this.show('rewarded') }
}
