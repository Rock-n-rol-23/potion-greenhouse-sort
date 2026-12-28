import type { SaveData } from '../core/save'
import { adResult, attempt, language, loadScript, notify } from './adapter'
import { Local } from './local'

const key = 'pgs_save_v1'
type Cloud = { [key]?: SaveData }
interface Player {
  getData(keys: string[]): Promise<Cloud>
  setData(data: Cloud, flush: boolean): Promise<void>
}
interface Callbacks {
  onOpen: () => void
  onClose: (shown: boolean) => void
  onRewarded?: () => void
  onError: () => void
}
interface YSDK {
  features?: { LoadingAPI?: { ready(): void }, GameplayAPI?: { start(): void, stop(): void } }
  environment?: { i18n?: { lang?: string } }
  getPlayer(): Promise<Player>
  adv: {
    showFullscreenAdv(args: { callbacks: Callbacks }): void
    showRewardedVideo(args: { callbacks: Callbacks }): void
  }
  on?(event: 'game_api_pause' | 'game_api_resume', listener: () => void): void
}

declare global {
  interface Window { YaGames?: { init(): Promise<YSDK> } }
}

export class Yandex extends Local {
  readonly id = 'yandex'
  private sdk?: YSDK
  private player?: Player
  private paused = false
  private listener?: (paused: boolean) => void
  private pending?: SaveData
  private writing?: Promise<void>
  private lastWrite = -Infinity

  async init() {
    if (!window.YaGames) await loadScript(this.id, '/sdk.js')
    const ya = window.YaGames
    if (!ya) return
    this.sdk = await attempt(() => ya.init(), undefined)
    this.adsAvailable = !!this.sdk?.adv
    const pause = (state: boolean) => {
      this.paused = state
      this.listener?.(state)
    }
    notify(() => this.sdk?.on?.('game_api_pause', () => pause(true)))
    notify(() => this.sdk?.on?.('game_api_resume', () => pause(false)))
  }

  onPause(listener: (paused: boolean) => void) {
    this.listener = listener
    if (this.paused) listener(true)
  }

  loadingFinished() { notify(() => this.sdk?.features?.LoadingAPI?.ready()) }
  gameplayStart() { notify(() => this.sdk?.features?.GameplayAPI?.start()) }
  gameplayStop() { notify(() => this.sdk?.features?.GameplayAPI?.stop()) }
  getLang() { return language(this.sdk?.environment?.i18n?.lang) }

  async loadData() {
    const sdk = this.sdk
    if (!sdk) return null
    const loaded = await attempt(async () => {
      const player = await sdk.getPlayer()
      return { player, data: await player.getData([key]) }
    }, null)
    // Never replace cloud progress with a fresh local game after a failed read.
    this.player = loaded?.player
    return loaded?.data?.[key] ?? null
  }

  async saveData(data: SaveData) {
    const player = this.player
    if (!player) return
    this.pending = structuredClone(data)
    // SDK limit: 100 writes in 5 minutes. Coalesce rapid changes and preserve
    // ordering even when callers do not await the previous save.
    this.writing ??= this.flush(player).finally(() => { this.writing = undefined })
    return this.writing
  }

  private async flush(player: Player) {
    while (this.pending) {
      const delay = 3100 - (performance.now() - this.lastWrite)
      if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay))
      const snapshot = this.pending
      this.pending = undefined
      this.lastWrite = performance.now()
      await attempt(() => player.setData({ [key]: snapshot }, true), undefined, 6000)
    }
  }

  async showInterstitial() {
    const sdk = this.sdk
    return sdk ? adResult((started, done) => sdk.adv.showFullscreenAdv({
      callbacks: { onOpen: started, onClose: done, onError: () => done(false) }
    })) : false
  }

  async showRewarded() {
    const sdk = this.sdk
    let earned = false
    return sdk ? adResult((started, done) => sdk.adv.showRewardedVideo({
      callbacks: {
        onOpen: started,
        onRewarded: () => { earned = true },
        onClose: () => done(earned),
        onError: () => done(false)
      }
    })) : false
  }
}
