import { chooseSave, loadLocal, type SaveData } from '../core/save'
import config from '../config/ads.json'
import { supported, type Language } from '../core/language'
import { adResult, attempt, hostAudio, language, notify } from './adapter'
import { Local } from './local'

// GamePush SDK: https://docs.gamepush.com/docs/get-start/getting-started/
type Listen = (event: string, listener: (value?: unknown) => void) => void
interface GP {
  language?: string
  isPaused?: boolean
  platform?: { type?: string, tag?: string }
  player?: {
    on?: Listen
    ready?: Promise<unknown>
    get(field: string): unknown
    set(field: string, value: string): void
    sync(): Promise<unknown>
  }
  ads?: {
    isFullscreenAvailable?: boolean
    isRewardedAvailable?: boolean
    showFullscreen(): Promise<unknown>
    showRewardedVideo(): Promise<unknown>
    on?: Listen
  }
  sounds?: { isMuted?: boolean, isSFXMuted?: boolean, isMusicMuted?: boolean, on?: Listen }
  on?: Listen
  gameStart?(): void
  gameplayStart?(): void
  gameplayStop?(): void
}
// scripts/gamepush.mjs puts this bridge and the loader into index.html. The SDK calls
// onGPInit whenever it is ready, before or after the game module.
interface GpBridge { gp?: GP, ready?: (gp: GP) => void }

declare global {
  interface Window { gpBridge?: GpBridge }
}

export const FIELD = 'progress'   // Player field, created in the GamePush panel
export const INIT_MS = 3500
const PLAYER_MS = 4000
const SYNC_MS = 2000
const STUCK_PAUSE_MS = 1000       // a pause the SDK no longer reports after an ad
const CLOSED_TAIL_MS = 3000       // the ad is closed, but its promise has not settled
const SYNC_RETRY_MS = 15_000
const SYNC_RETRIES = 3
const OK_INTERVAL_MS = 180_000    // OK: one interstitial in three minutes
// Pikabu has no code of its own in gp.platform.type, see pikabu() below.
const RUSSIAN = ['VK', 'OK', 'VK_PLAY', 'MOI_MIR', 'SMARTMARKET', 'FOTOSTRANA', 'BEELINE', 'RUSTORE']

export class GamePush extends Local {
  readonly id = 'gamepush'
  private gp?: GP
  private sdkPaused = false
  private adOpen = false
  private paused = false
  private showing = false
  private opened?: () => void
  private abandon?: () => void
  private earned?: () => void
  private typed = false
  private settleTimer?: ReturnType<typeof setTimeout>
  private sounds = { all: false, sfx: false, music: false }
  private loadFailed = false
  private syncFailed = false
  private retries = 0
  private lastFullscreen = -Infinity
  private lastAd = -Infinity
  private adTimer?: ReturnType<typeof setTimeout>
  private held?: SaveData
  private listener?: (paused: boolean) => void
  private languageListener?: (lang: Language) => void
  private late = false
  private finished = false
  private requestedPlay = false
  private playing = false
  private writable = false
  private latest?: SaveData
  private syncTimer?: ReturnType<typeof setTimeout>

  async init() {
    const bridge = window.gpBridge
    if (!bridge) return
    const ready = new Promise<void>(resolve => {
      bridge.ready = gp => {
        if (this.gp || !gp) return
        this.attach(gp)
        resolve()
      }
    })
    if (bridge.gp) bridge.ready?.(bridge.gp)
    // A slow or blocked SDK must not hold the loading screen. It is taken over whenever it arrives.
    await attempt(() => ready, undefined, INIT_MS)
    this.late = true
  }

  private attach(gp: GP) {
    this.gp = gp
    this.adsAvailable = typeof gp.ads?.showFullscreen === 'function' && typeof gp.ads.showRewardedVideo === 'function'
    notify(() => gp.on?.('pause', () => {
      this.sdkPaused = true
      this.update()
      // A "resume" may be lost without any ad on screen as well.
      if (typeof gp.isPaused === 'boolean') this.settle()
    }))
    notify(() => gp.on?.('resume', () => { this.sdkPaused = false; this.update() }))
    const started = () => {
      this.adOpen = true
      this.lastAd = performance.now()
      this.opened?.()
      this.update()
      // A close event that never comes must not keep the board locked for good.
      clearTimeout(this.adTimer)
      this.adTimer = setTimeout(() => this.adClosed(), config.playbackTimeoutSec * 1000)
    }
    const closed = () => this.adClosed()
    // A pause that began before the game took the SDK over.
    this.sdkPaused = gp.isPaused === true
    this.update()
    if (this.sdkPaused) this.settle()
    // The plain "start" also belongs to formats the game never requests, so it counts only for its own break.
    notify(() => gp.ads?.on?.('start', () => { if (this.showing) started() }))
    for (const name of ['fullscreen:start', 'rewarded:start', 'preloader:start']) notify(() => gp.ads?.on?.(name, () => {
      this.typed = true
      // OK counts every interstitial, including one the platform started on its own.
      if (name === 'fullscreen:start') this.lastFullscreen = performance.now()
      started()
    }))
    for (const name of ['fullscreen:close', 'rewarded:close', 'preloader:close']) notify(() => gp.ads?.on?.(name, closed))
    // The plain "close" may belong to another format: it ends a break only when the platform sends no typed events.
    notify(() => gp.ads?.on?.('close', () => { if (this.showing && !this.typed) closed() }))
    notify(() => gp.ads?.on?.('rewarded:reward', () => this.earned?.()))
    const sounds = gp.sounds
    const events = { mute: ['all', true], unmute: ['all', false], 'mute:sfx': ['sfx', true], 'unmute:sfx': ['sfx', false],
      'mute:music': ['music', true], 'unmute:music': ['music', false] } as const
    for (const [name, [channel, muted]] of Object.entries(events))
      notify(() => sounds?.on?.(name, () => { this.sounds[channel] = muted; this.audio() }))
    this.readSounds()
    this.audio()
    // The SDK reports a failed profile load or sync through these events.
    notify(() => gp.player?.on?.('load', ok => { this.loadFailed = ok === false }))
    notify(() => gp.player?.on?.('sync', ok => { if (ok === false) this.syncFailed = true }))
    globalThis.document?.addEventListener?.('visibilitychange', () => {
      if (document.hidden) this.flush()
      else this.settle()
    })
    if (this.finished) notify(() => gp.gameStart?.())
    this.syncGameplay()
    if (!this.late) return
    // The game is already running: only the language and the cloud copy are left to take over.
    this.languageListener?.(this.getLang())
    void this.readCloud(gp, true)
  }

  private get type() { return String(this.gp?.platform?.type ?? '').toUpperCase() }

  // The documented list of gp.platform.type has no Pikabu entry. Accept a future code,
  // a partner tag and the address of the page that frames the game.
  private pikabu() {
    const place = globalThis.location as Location | undefined
    let ancestors: string[] = []
    try { ancestors = Array.from(place?.ancestorOrigins ?? []) } catch { /* not supported */ }
    return [this.type, this.gp?.platform?.tag, place?.hostname, globalThis.document?.referrer, ...ancestors]
      .some(value => /pikabu/i.test(String(value ?? '')))
  }

  // On OK every text of the interface has to be Russian.
  get lockedLang(): Language | undefined { return this.type === 'OK' ? 'ru' : undefined }

  getLang() {
    const gp = this.gp
    if (!gp) return language()
    if (RUSSIAN.includes(this.type) || this.pikabu()) return 'ru'
    return supported(gp.language) ?? 'en'
  }

  onLanguage(listener: (lang: Language) => void) { this.languageListener = listener }

  onPause(listener: (paused: boolean) => void) {
    this.listener = listener
    if (this.paused) listener(true)
  }

  // Game.sync() stops the board and suspends audio while any reason for a pause remains.
  private update() {
    const paused = this.sdkPaused || this.adOpen
    if (this.paused === paused) return
    this.paused = paused
    this.listener?.(paused)
  }

  private adClosed() {
    clearTimeout(this.adTimer)
    if (this.adOpen) this.lastAd = performance.now()
    this.adOpen = false
    this.typed = false
    this.abandon?.()
    this.update()
    this.settle()
  }

  private readSounds() {
    const sounds = this.gp?.sounds
    if (typeof sounds?.isMuted === 'boolean') this.sounds.all = sounds.isMuted
    if (typeof sounds?.isSFXMuted === 'boolean') this.sounds.sfx = sounds.isSFXMuted
    if (typeof sounds?.isMusicMuted === 'boolean') this.sounds.music = sounds.isMusicMuted
  }

  private audio() {
    const { all, sfx, music } = this.sounds
    if (hostAudio.muted !== all) hostAudio.set(all)
    if (hostAudio.sfx !== sfx || hostAudio.music !== music) hostAudio.channels(sfx, music)
  }

  // "resume" normally follows an ad or a return to the tab. If it did not and the SDK
  // no longer reports a pause, the board must not stay locked.
  private settle() {
    clearTimeout(this.settleTimer)
    this.settleTimer = setTimeout(() => {
      // A sound event may have been lost together with "resume".
      this.readSounds()
      this.audio()
      if (!this.sdkPaused || this.adOpen || globalThis.document?.hidden) return
      if (this.gp?.isPaused === true) { this.settle(); return }
      this.sdkPaused = false
      this.update()
    }, STUCK_PAUSE_MS)
  }

  loadingFinished() {
    if (this.finished) return
    this.finished = true
    notify(() => this.gp?.gameStart?.())
  }

  gameplayStart() { this.requestedPlay = true; this.syncGameplay() }
  gameplayStop() { this.requestedPlay = false; this.syncGameplay() }

  private syncGameplay() {
    const gp = this.gp
    if (!gp || this.playing === this.requestedPlay) return
    this.playing = this.requestedPlay
    notify(() => this.playing ? gp.gameplayStart?.() : gp.gameplayStop?.())
  }

  async loadData() {
    return this.gp ? this.readCloud(this.gp, false) : null
  }

  // The cloud copy is a second checkpoint next to localStorage: core/save picks the further one.
  private async readCloud(gp: GP, late: boolean): Promise<SaveData | null> {
    const player = gp.player
    if (!player) return null
    const ready = Promise.resolve(player.ready).then(() => true, () => false)
    if (!late && !await attempt(() => ready, false, PLAYER_MS)) {
      void ready.then(ok => { if (ok) void this.readCloud(gp, true) })
      return null
    }
    if (!await ready || this.loadFailed) return null
    let raw: unknown
    // A field that cannot be read is not an empty field: leave it alone.
    try { raw = player.get(FIELD) } catch { return null }
    let cloud: SaveData | null = null
    try { cloud = chooseSave(null, typeof raw === 'string' && raw ? JSON.parse(raw) : raw) } catch { /* malformed JSON */ }
    // Content the game does not understand, for example from a newer version, is kept as it is.
    if (!cloud && raw != null && raw !== '' && raw !== 0 && raw !== false) return null
    if (late && cloud) {
      // The game started without this copy. It is overwritten only once the player
      // is further than it; until then it waits for the next launch.
      this.held = cloud
      this.release(this.latest ?? loadLocal())
      return null
    }
    this.writable = true
    if (late && this.latest) this.write(this.latest)
    return cloud
  }

  private release(local: SaveData | null | undefined) {
    const held = this.held
    if (!held || !local || (local.endlessLevel ?? local.level) <= (held.endlessLevel ?? held.level)) return
    this.held = undefined
    this.writable = true
    if (this.latest) this.write(this.latest)
  }

  async saveData(data: SaveData) {
    this.latest = data
    if (this.writable) this.write(data)
    else this.release(data)
  }

  private write(data: SaveData) {
    const player = this.gp?.player
    if (!player) return
    try { player.set(FIELD, JSON.stringify(data)) } catch { return }
    clearTimeout(this.syncTimer)
    this.syncTimer = setTimeout(() => this.flush(), SYNC_MS)
  }

  private flush() {
    if (this.syncTimer === undefined) return
    clearTimeout(this.syncTimer)
    this.syncTimer = undefined
    const player = this.gp?.player
    if (!player) return
    this.syncFailed = false
    const failed = () => {
      // The field already holds the latest checkpoint: only the upload is repeated.
      if (this.syncTimer !== undefined || this.retries >= SYNC_RETRIES) return
      this.retries++
      this.syncTimer = setTimeout(() => this.flush(), SYNC_RETRY_MS)
    }
    try {
      Promise.resolve(player.sync()).then(result => {
        if (result === false || this.syncFailed) failed()
        else this.retries = 0
      }, failed)
    } catch { failed() }
  }

  private show(rewarded: boolean) {
    const ads = this.gp?.ads
    if (!ads || !this.adsAvailable || this.showing || this.adOpen) return Promise.resolve(false)
    if (!(rewarded ? ads.isRewardedAvailable : ads.isFullscreenAvailable)) return Promise.resolve(false)
    if (!rewarded) {
      const now = performance.now()
      // No interstitial straight after another ad, whoever showed it and however it ended.
      if (now - this.lastAd < config.interstitialAfterRewardedSec * 1000) return Promise.resolve(false)
      if (this.type === 'OK' && now - this.lastFullscreen < OK_INTERVAL_MS) return Promise.resolve(false)
    }
    // Stays closed until the SDK settles, even if the game stopped waiting earlier.
    this.showing = true
    this.adsAvailable = false
    return adResult(async (opened, done) => {
      let started = false, earned = false, tail: ReturnType<typeof setTimeout> | undefined
      const release = () => {
        clearTimeout(tail)
        if (this.abandon === closed) this.abandon = undefined
        this.opened = undefined
        this.earned = undefined
        this.showing = false
        this.adsAvailable = true
      }
      // The ad has left the screen. If its promise stays silent, the reward depends on the SDK's own reward event.
      const closed = () => {
        if (started) tail ??= setTimeout(() => { done(earned); release() }, CLOSED_TAIL_MS)
      }
      this.abandon = closed
      this.earned = () => { if (rewarded && started) earned = true }
      this.opened = () => {
        started = true
        if (!rewarded) this.lastFullscreen = performance.now()
        opened()
      }
      try {
        const result = await (rewarded ? ads.showRewardedVideo() : ads.showFullscreen())
        if (result === true) {
          this.lastAd = performance.now()
          if (!rewarded) this.lastFullscreen = this.lastAd
        }
        // A reward needs an explicit confirmation. showFullscreen documents no result.
        done(result === true || (!rewarded && result !== false && started))
      } finally {
        release()
        this.adClosed()
      }
    })
  }

  // Ads.interstitial() requests a break only from Continue on a victory screen,
  // Ads.reward() only from a button the player pressed.
  showInterstitial() { return this.show(false) }
  showRewarded() { return this.show(true) }
}
