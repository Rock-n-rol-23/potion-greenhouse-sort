import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { newSave, SAVE_KEY, type SaveData } from '../../src/core/save'
import { hostAudio, launchLanguage } from '../../src/platform/adapter'
import { detect } from '../../src/platform/detect'
import { GamePush, INIT_MS } from '../../src/platform/gamepush'
import { Ads } from '../../src/services/ads'
import { AudioEngine } from '../../src/services/audio'
import config from '../../src/config/ads.json'

type Run = (value?: unknown) => void
function emitter() {
  const listeners = new Map<string, Run[]>()
  return {
    on: (name: string, run: Run) => { listeners.set(name, [...listeners.get(name) ?? [], run]) },
    emit: (name: string, value?: unknown) => listeners.get(name)?.forEach(run => run(value))
  }
}

// Stand-in for the object the SDK passes to onGPInit.
function sdk(options: { type?: string, tag?: string, language?: string, progress?: unknown, ready?: Promise<unknown> } = {}) {
  const main = emitter(), ads = emitter(), sounds = emitter(), players = emitter()
  const fields: Record<string, unknown> = { progress: options.progress ?? '' }
  const gp = {
    language: options.language ?? 'en', isPaused: false,
    platform: { type: options.type ?? 'CUSTOM', tag: options.tag ?? '' },
    player: {
      ready: options.ready ?? Promise.resolve(), on: players.on,
      get: vi.fn((field: string) => fields[field]),
      set: vi.fn((field: string, value: string) => { fields[field] = value }),
      sync: vi.fn(async (): Promise<unknown> => undefined)
    },
    ads: {
      isFullscreenAvailable: true, isRewardedAvailable: true, on: ads.on,
      showFullscreen: vi.fn((): Promise<unknown> => new Promise(() => {})),
      showRewardedVideo: vi.fn((): Promise<unknown> => new Promise(() => {}))
    },
    sounds: { isMuted: false, isSFXMuted: false, isMusicMuted: false, on: sounds.on },
    on: main.on,
    gameStart: vi.fn(), gameplayStart: vi.fn(), gameplayStop: vi.fn()
  }
  return { gp, fields, emit: main.emit, ad: ads.emit, sound: sounds.emit, player: players.emit }
}
type Sdk = ReturnType<typeof sdk>

let bridge: { gp?: unknown, ready?: (gp: unknown) => void }
let place: { search: string, hostname: string }
let page: EventTarget & { hidden: boolean, referrer: string }
let storage: Map<string, string>

beforeEach(() => {
  vi.useFakeTimers()
  bridge = {}
  place = { search: '?platform=poki', hostname: 'games.example' }
  page = Object.assign(new EventTarget(), { hidden: false, referrer: '' })
  storage = new Map()
  vi.stubGlobal('location', place)
  vi.stubGlobal('window', { location: place, gpBridge: bridge })
  vi.stubGlobal('document', page)
  vi.stubGlobal('navigator', { language: 'de-DE' })
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => { storage.set(key, value) }
  })
  hostAudio.set(false)
  hostAudio.channels(false, false)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

async function ready(mock: Sdk = sdk()) {
  const platform = new GamePush()
  const paused: boolean[] = []
  bridge = { gp: mock.gp }
  page = Object.assign(new EventTarget(), { hidden: page.hidden, referrer: page.referrer })
  vi.stubGlobal('document', page)
  vi.stubGlobal('window', { location: place, gpBridge: bridge })
  await platform.init()
  platform.onPause(state => paused.push(state))
  return { platform, paused, ...mock }
}
const progress = (level: number, updatedAt = 1000): SaveData => ({ ...newSave('en'), level, updatedAt })

describe('GamePush', () => {
  it('is selected only by its own build', () => {
    vi.stubEnv('VITE_PLATFORM', 'gamepush')
    expect(detect().id).toBe('gamepush')
    vi.stubEnv('VITE_PLATFORM', '')
    place.search = '?platform=gamepush'
    expect(detect().id).toBe('local')
    vi.stubEnv('VITE_PLATFORM', 'itch')
    expect(detect().id).toBe('local')
  })

  it('takes the SDK from the bridge and reports the lifecycle once', async () => {
    const { platform, gp } = await ready()
    expect(platform.adsAvailable).toBe(true)
    expect(gp.gameStart).not.toHaveBeenCalled()
    platform.loadingFinished()
    platform.loadingFinished()
    expect(gp.gameStart).toHaveBeenCalledOnce()
    platform.gameplayStart()
    platform.gameplayStart()
    platform.gameplayStop()
    platform.gameplayStop()
    expect(gp.gameplayStart).toHaveBeenCalledOnce()
    expect(gp.gameplayStop).toHaveBeenCalledOnce()
  })

  it('stays a plain local game when the page has no bridge or the SDK is blocked', async () => {
    vi.stubGlobal('window', { location: place })
    const bare = new GamePush()
    await bare.init()
    expect(bare.adsAvailable).toBe(false)
    expect(await bare.showRewarded()).toBe(false)

    vi.stubGlobal('window', { location: place, gpBridge: bridge })
    vi.stubGlobal('navigator', { language: 'ru-RU' })
    const blocked = new GamePush()
    const init = blocked.init()
    await vi.advanceTimersByTimeAsync(INIT_MS)
    await init
    expect(blocked.adsAvailable).toBe(false)
    expect(await blocked.showInterstitial()).toBe(false)
    expect(await blocked.loadData()).toBeNull()
    expect(blocked.getLang()).toBe('ru')
    blocked.loadingFinished()
    blocked.gameplayStart()
    await blocked.saveData(progress(3))
  })

  it('does not hold a blocked SDK for five seconds', async () => {
    vi.stubGlobal('window', { location: place, gpBridge: bridge })
    const blocked = new GamePush()
    let settled = false
    const init = blocked.init().then(() => { settled = true })
    await vi.advanceTimersByTimeAsync(INIT_MS - 1)
    expect(settled).toBe(false)
    expect(INIT_MS).toBeLessThan(5000)
    await vi.advanceTimersByTimeAsync(1)
    await init
    expect(settled).toBe(true)
    expect(blocked.adsAvailable).toBe(false)
  })

  it('takes over an SDK that arrives after the game has started', async () => {
    const platform = new GamePush()
    const init = platform.init()
    await vi.advanceTimersByTimeAsync(INIT_MS)
    await init
    const languages: string[] = []
    platform.onLanguage(lang => languages.push(lang))
    platform.loadingFinished()
    platform.gameplayStart()
    const { gp } = sdk({ type: 'VK' })
    bridge.ready!(gp)
    bridge.ready!(gp)
    expect(platform.adsAvailable).toBe(true)
    expect(gp.gameStart).toHaveBeenCalledOnce()
    expect(gp.gameplayStart).toHaveBeenCalledOnce()
    expect(languages).toEqual(['ru'])
  })

  it('shows an interstitial only when one is available and reports skips and failures', async () => {
    const { platform, gp, ad, paused } = await ready()
    gp.ads.isFullscreenAvailable = false
    expect(await platform.showInterstitial()).toBe(false)
    expect(gp.ads.showFullscreen).not.toHaveBeenCalled()

    gp.ads.isFullscreenAvailable = true
    let finish!: (value: unknown) => void
    gp.ads.showFullscreen.mockImplementation(() => new Promise(resolve => { finish = resolve }))
    const shown = platform.showInterstitial()
    expect(platform.adsAvailable).toBe(false)
    expect(await platform.showRewarded()).toBe(false)
    ad('start'); ad('fullscreen:start')
    expect(paused).toEqual([true])
    // Playback may outlast the short timeout for a request that never opens.
    await vi.advanceTimersByTimeAsync(config.loadTimeoutSec * 1000 + 5000)
    ad('fullscreen:close', true); ad('close', true)
    finish(true)
    expect(await shown).toBe(true)
    expect(paused).toEqual([true, false])
    expect(platform.adsAvailable).toBe(true)

    // Straight after an ad no second one is requested.
    expect(await platform.showInterstitial()).toBe(false)
    expect(gp.ads.showFullscreen).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(config.interstitialAfterRewardedSec * 1000)
    gp.ads.showFullscreen.mockResolvedValueOnce(false)
    expect(await platform.showInterstitial()).toBe(false)
    gp.ads.showFullscreen.mockRejectedValueOnce(new Error('blocked'))
    expect(await platform.showInterstitial()).toBe(false)
    gp.ads.showFullscreen.mockImplementationOnce(() => { throw new Error('broken') })
    expect(await platform.showInterstitial()).toBe(false)
    expect(platform.adsAvailable).toBe(true)
    expect(paused).toEqual([true, false])
  })

  it('gives up on an ad that never opens and ignores its late result', async () => {
    const { platform, gp, ad, paused } = await ready()
    let finish!: (value: unknown) => void
    gp.ads.showRewardedVideo.mockImplementation(() => new Promise(resolve => { finish = resolve }))
    const request = platform.showRewarded()
    await vi.advanceTimersByTimeAsync(config.loadTimeoutSec * 1000)
    expect(await request).toBe(false)
    // The SDK has not settled: no second request on top of it.
    expect(platform.adsAvailable).toBe(false)
    expect(await platform.showInterstitial()).toBe(false)
    ad('rewarded:start')
    expect(paused).toEqual([true])
    ad('rewarded:close', true)
    finish(true)
    await vi.advanceTimersByTimeAsync(0)
    expect(paused).toEqual([true, false])
    expect(platform.adsAvailable).toBe(true)
  })

  it('lets the game go on when an ad closes but its promise never settles', async () => {
    const { platform, gp, ad, paused } = await ready()
    const request = platform.showRewarded()
    ad('rewarded:start')
    ad('rewarded:close', true); ad('close', true)
    await vi.advanceTimersByTimeAsync(3000)
    expect(await request).toBe(false)
    expect(paused).toEqual([true, false])
    expect(platform.adsAvailable).toBe(true)
    gp.ads.showRewardedVideo.mockResolvedValueOnce(true)
    expect(await platform.showRewarded()).toBe(true)
    // The close event is lost too: the playback limit ends the break.
    const second = platform.showRewarded()
    ad('rewarded:start')
    await vi.advanceTimersByTimeAsync(config.playbackTimeoutSec * 1000)
    expect(await second).toBe(false)
    await vi.advanceTimersByTimeAsync(3000)
    expect(platform.adsAvailable).toBe(true)
    expect(paused).toEqual([true, false, true, false])
  })

  it('grants a reward only after the SDK confirms it, exactly once', async () => {
    const { platform, gp, ad } = await ready()
    const ads = new Ads(platform, async () => false)
    gp.ads.showRewardedVideo.mockImplementationOnce(async () => { ad('rewarded:start'); ad('rewarded:close', true); ad('close', true); return true })
    const [first, second] = await Promise.all([ads.reward('win', 7), ads.reward('win', 7)])
    expect([first, second]).toEqual([true, false])
    expect(gp.ads.showRewardedVideo).toHaveBeenCalledOnce()
    expect(ads.canReward('win', 7)).toBe(false)

    // Closed early, an unexpected value, no fill.
    gp.ads.showRewardedVideo.mockResolvedValueOnce(false)
    expect(await ads.reward('chest', 7)).toBe(false)
    gp.ads.showRewardedVideo.mockResolvedValueOnce(undefined)
    expect(await ads.reward('chest', 7)).toBe(false)
    gp.ads.showRewardedVideo.mockRejectedValueOnce(new Error('no fill'))
    expect(await ads.reward('chest', 7)).toBe(false)
    gp.ads.isRewardedAvailable = false
    expect(await ads.reward('chest', 7)).toBe(false)
    expect(gp.ads.showRewardedVideo).toHaveBeenCalledTimes(4)
    // A failed attempt does not use up the offer.
    expect(ads.canReward('chest', 7)).toBe(true)
  })

  it('does not follow a rewarded video with an interstitial', async () => {
    const { platform, gp } = await ready()
    const ads = new Ads(platform, async () => false)
    ads.setPlaying(true)
    await vi.advanceTimersByTimeAsync(config.interstitialMinSessionSec * 1000)
    gp.ads.showRewardedVideo.mockResolvedValueOnce(true)
    expect(await ads.reward('win', 9)).toBe(true)
    expect(await ads.interstitial(9)).toBe(false)
    expect(gp.ads.showFullscreen).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(config.interstitialAfterRewardedSec * 1000)
    gp.ads.showFullscreen.mockResolvedValueOnce(true)
    expect(await ads.interstitial(9)).toBe(true)
  })

  it('shows at most one interstitial in three minutes on OK', async () => {
    const { platform, gp, ad } = await ready(sdk({ type: 'OK' }))
    gp.ads.showFullscreen.mockImplementation(async () => { ad('fullscreen:start'); ad('fullscreen:close', true); return true })
    expect(await platform.showInterstitial()).toBe(true)
    await vi.advanceTimersByTimeAsync(179_000)
    expect(await platform.showInterstitial()).toBe(false)
    expect(gp.ads.showFullscreen).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(1000)
    expect(await platform.showInterstitial()).toBe(true)
  })

  it('pauses and resumes once for repeated SDK and ad events', async () => {
    const { platform, paused, emit, ad } = await ready()
    emit('pause'); emit('pause')
    expect(paused).toEqual([true])
    emit('resume'); emit('resume')
    expect(paused).toEqual([true, false])
    // An ad the platform shows on its own, with the pause and the ad events overlapping.
    ad('fullscreen:start'); emit('pause'); ad('fullscreen:start')
    expect(paused).toEqual([true, false, true])
    ad('fullscreen:close', true)
    expect(paused).toEqual([true, false, true])
    emit('resume'); ad('close', true); emit('resume')
    expect(paused).toEqual([true, false, true, false])
    // A plain "start" outside the game's own request belongs to another format.
    ad('start')
    expect(paused).toEqual([true, false, true, false])
    const seen: boolean[] = []
    emit('pause')
    platform.onPause(state => seen.push(state))
    expect(seen).toEqual([true])
  })

  it('takes a pause that began before it and drops an ad that never closes', async () => {
    const mock = sdk()
    mock.gp.isPaused = true
    const { paused, emit, ad, gp, platform } = await ready(mock)
    expect(paused).toEqual([true])
    await vi.advanceTimersByTimeAsync(5000)
    expect(paused).toEqual([true])
    gp.isPaused = false
    emit('resume')
    expect(paused).toEqual([true, false])
    // An ad of the platform itself, whose close event is lost.
    ad('fullscreen:start')
    await vi.advanceTimersByTimeAsync(config.playbackTimeoutSec * 1000 - 1)
    expect(paused).toEqual([true, false, true])
    await vi.advanceTimersByTimeAsync(1)
    expect(paused).toEqual([true, false, true, false])
    // It still counts as an ad: no interstitial right behind it.
    expect(await platform.showInterstitial()).toBe(false)
    expect(gp.ads.showFullscreen).not.toHaveBeenCalled()
  })

  it('grants a watched reward from the reward event when the promise stays silent', async () => {
    const { platform, ad } = await ready()
    ad('rewarded:reward')
    const request = platform.showRewarded()
    ad('rewarded:reward')
    ad('rewarded:start'); ad('rewarded:reward'); ad('rewarded:reward')
    ad('rewarded:close', true)
    await vi.advanceTimersByTimeAsync(3000)
    expect(await request).toBe(true)
    // An event left over from that video does not pay for the next one.
    const next = platform.showRewarded()
    ad('rewarded:start'); ad('rewarded:close', false)
    await vi.advanceTimersByTimeAsync(3000)
    expect(await next).toBe(false)
  })

  it('does not end an open video on a plain close of another format', async () => {
    const { platform, gp, ad, paused } = await ready()
    let finish: (value: unknown) => void = () => {}
    gp.ads.showRewardedVideo.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
    let settled = false
    const request = platform.showRewarded().then(value => { settled = true; return value })
    ad('rewarded:start'); ad('close', true)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(settled).toBe(false)
    expect(paused).toEqual([true])
    finish(true)
    expect(await request).toBe(true)
    // A platform that sends only plain events still opens and closes the break.
    const plain = platform.showRewarded()
    ad('start'); ad('close', true)
    await vi.advanceTimersByTimeAsync(3000)
    expect(await plain).toBe(false)
    expect(paused.filter(Boolean).length).toBe(paused.filter(state => !state).length)
  })

  it('counts an interstitial the platform started itself towards the OK interval', async () => {
    const { platform, gp, ad } = await ready(sdk({ type: 'OK' }))
    ad('fullscreen:start'); ad('fullscreen:close', true)
    await vi.advanceTimersByTimeAsync(config.interstitialAfterRewardedSec * 1000 + 1000)
    expect(await platform.showInterstitial()).toBe(false)
    expect(gp.ads.showFullscreen).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(180_000)
    gp.ads.showFullscreen.mockResolvedValueOnce(true)
    expect(await platform.showInterstitial()).toBe(true)
  })

  it('releases a pause without an ad whose resume was lost and hears the next one', async () => {
    const { paused, emit, gp } = await ready()
    gp.isPaused = true
    emit('pause')
    await vi.advanceTimersByTimeAsync(5000)
    expect(paused).toEqual([true])
    gp.isPaused = false
    await vi.advanceTimersByTimeAsync(1000)
    expect(paused).toEqual([true, false])
    emit('pause')
    expect(paused).toEqual([true, false, true])
  })

  it('keeps a hidden tab paused and releases a pause the SDK forgot', async () => {
    const { paused, emit, ad, gp } = await ready()
    page.hidden = true
    gp.isPaused = true
    emit('pause')
    page.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(5000)
    expect(paused).toEqual([true])
    page.hidden = false
    page.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(5000)
    expect(paused).toEqual([true])
    emit('resume')
    expect(paused).toEqual([true, false])

    // After an ad the SDK reports no pause, but "resume" never came.
    ad('rewarded:start'); emit('pause')
    gp.isPaused = false
    ad('rewarded:close', false)
    expect(paused).toEqual([true, false, true])
    await vi.advanceTimersByTimeAsync(1000)
    expect(paused).toEqual([true, false, true, false])
  })

  it('keeps checking a pause the SDK still reports and corrects a lost sound event', async () => {
    const { paused, emit, ad, gp, sound } = await ready()
    gp.isPaused = true
    gp.sounds.isMuted = true
    emit('pause'); sound('mute')
    ad('close', false)
    await vi.advanceTimersByTimeAsync(5000)
    expect(paused).toEqual([true])
    expect(hostAudio.muted).toBe(true)
    // Both "resume" and "unmute" are lost; the state of the SDK is what counts.
    gp.isPaused = false
    gp.sounds.isMuted = false
    await vi.advanceTimersByTimeAsync(1000)
    expect(paused).toEqual([true, false])
    expect(hostAudio.muted).toBe(false)
  })

  it('follows the sound switches of the platform', async () => {
    const mock = sdk()
    mock.gp.sounds.isMusicMuted = true
    const { sound } = await ready(mock)
    expect([hostAudio.muted, hostAudio.sfx, hostAudio.music]).toEqual([false, false, true])
    sound('mute')
    expect(hostAudio.muted).toBe(true)
    sound('unmute'); sound('unmute')
    expect([hostAudio.muted, hostAudio.sfx, hostAudio.music]).toEqual([false, false, true])
    sound('mute:sfx'); sound('unmute:music')
    expect([hostAudio.muted, hostAudio.sfx, hostAudio.music]).toEqual([false, true, false])
    sound('unmute:sfx'); sound('mute:music')
    expect([hostAudio.muted, hostAudio.sfx, hostAudio.music]).toEqual([false, false, true])
  })

  it('silences each channel without touching the player settings', () => {
    const music = { value: 1, setTargetAtTime: vi.fn() }, effects = { value: 1, setTargetAtTime: vi.fn() }
    const gains = [music, effects]
    const context = {
      state: 'suspended', currentTime: 0,
      suspend: vi.fn(async () => { context.state = 'suspended' }), resume: vi.fn(async () => { context.state = 'running' }),
      createGain: () => ({ gain: gains.shift(), connect: vi.fn() })
    }
    const target = new EventTarget()
    vi.stubGlobal('window', target)
    vi.stubGlobal('dispatchEvent', (event: Event) => target.dispatchEvent(event))
    vi.stubGlobal('AudioContext', function () { return context })
    const engine = new AudioEngine()
    engine.settings(false, true)
    engine.unlock()
    expect(context.state).toBe('running')
    hostAudio.channels(true, false)
    expect(effects.setTargetAtTime).toHaveBeenLastCalledWith(0, 0, 0.008)
    expect(context.state).toBe('suspended')
    // The platform turns music back on, the player had it off: still no music.
    hostAudio.channels(false, false)
    expect(context.state).toBe('running')
    expect(music.setTargetAtTime).toHaveBeenLastCalledWith(0, 0, 0.025)
    expect(effects.setTargetAtTime).toHaveBeenLastCalledWith(1, 0, 0.008)
    hostAudio.set(true)
    expect(context.state).toBe('suspended')
    engine.pause(true)
    hostAudio.set(false)
    expect(context.state).toBe('suspended')
    engine.pause(false)
    expect(context.state).toBe('running')
  })

  it('starts in Russian on Russian platforms, elsewhere in the SDK language or English', async () => {
    const lang = async (options: Parameters<typeof sdk>[0]) => (await ready(sdk(options))).platform.getLang()
    for (const type of ['VK', 'OK', 'VK_PLAY', 'MOI_MIR', 'SMARTMARKET'])
      expect(await lang({ type, language: 'en' })).toBe('ru')
    expect(await lang({ type: 'PARTNER', tag: 'pikabu', language: 'en' })).toBe('ru')
    expect(await lang({ type: 'PIKABU', language: 'en' })).toBe('ru')
    page.referrer = 'https://games.pikabu.ru/game/lunovar'
    expect(await lang({ type: 'CUSTOM', language: 'en' })).toBe('ru')
    page.referrer = ''
    expect(await lang({ type: 'YANDEX', language: 'ru' })).toBe('ru')
    expect(await lang({ type: 'YANDEX', language: 'tr' })).toBe('en')
    expect(await lang({ type: 'CRAZY_GAMES', language: 'pt' })).toBe('pt-BR')
    expect(await lang({ type: 'CUSTOM', language: 'fr' })).toBe('en')
  })

  it('keeps an explicit language choice everywhere except OK', async () => {
    const chosen = { ...newSave('en').settings, languageChosen: true }
    const vk = (await ready(sdk({ type: 'VK' }))).platform
    expect(vk.lockedLang).toBeUndefined()
    expect(launchLanguage(vk, chosen)).toBe('en')
    expect(launchLanguage(vk, newSave('en').settings)).toBe('ru')
    const ok = (await ready(sdk({ type: 'OK', language: 'en' }))).platform
    expect(ok.lockedLang).toBe('ru')
    expect(launchLanguage(ok, chosen)).toBe('ru')
  })

  it('reads the cloud copy after player.ready and never lets an empty one erase progress', async () => {
    const stored = progress(12)
    const { platform, gp } = await ready(sdk({ progress: JSON.stringify(stored) }))
    expect((await platform.loadData())?.level).toBe(12)
    expect(gp.player.get).toHaveBeenCalledWith('progress')

    for (const value of ['', null, undefined, 0, false]) {
      const empty = await ready(sdk({ progress: value }))
      empty.fields.progress = value
      expect(await empty.platform.loadData()).toBeNull()
      // The local game goes on and is written over the empty field.
      await empty.platform.saveData(progress(5))
      expect(JSON.parse(empty.fields.progress as string).level).toBe(5)
    }
  })

  it('leaves alone a field it cannot read or understand', async () => {
    for (const value of ['{broken', '{"level":"x"}', JSON.stringify({ ...progress(40), version: 3 }), 42]) {
      const odd = await ready(sdk({ progress: value }))
      expect(await odd.platform.loadData()).toBeNull()
      await odd.platform.saveData(progress(5))
      expect(odd.gp.player.set).not.toHaveBeenCalled()
      expect(odd.fields.progress).toBe(value)
    }
    const failing = await ready()
    failing.gp.player.get.mockImplementationOnce(() => { throw new Error('offline') })
    expect(await failing.platform.loadData()).toBeNull()
    await failing.platform.saveData(progress(5))
    expect(failing.gp.player.set).not.toHaveBeenCalled()
  })

  it('writes progress as JSON and debounces sync', async () => {
    const { platform, gp, fields } = await ready()
    await platform.loadData()
    await platform.saveData(progress(2))
    await vi.advanceTimersByTimeAsync(1500)
    await platform.saveData(progress(3))
    await vi.advanceTimersByTimeAsync(1999)
    expect(gp.player.sync).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(gp.player.sync).toHaveBeenCalledOnce()
    expect(gp.player.set).toHaveBeenLastCalledWith('progress', JSON.stringify(progress(3)))
    expect(JSON.parse(fields.progress as string).level).toBe(3)
    // A hidden page sends the pending change at once.
    await platform.saveData(progress(4))
    page.hidden = true
    page.dispatchEvent(new Event('visibilitychange'))
    expect(gp.player.sync).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(5000)
    expect(gp.player.sync).toHaveBeenCalledTimes(2)
  })

  it('starts without a slow cloud and does not overwrite further progress that loads late', async () => {
    let open!: () => void
    const slow = new Promise<void>(resolve => { open = resolve })
    const { platform, gp, fields } = await ready(sdk({ progress: JSON.stringify(progress(30)), ready: slow }))
    const load = platform.loadData()
    await vi.advanceTimersByTimeAsync(4000)
    expect(await load).toBeNull()
    await platform.saveData(progress(2, 5000))
    expect(gp.player.set).not.toHaveBeenCalled()
    open()
    await vi.advanceTimersByTimeAsync(0)
    await platform.saveData(progress(3, 6000))
    expect(gp.player.set).not.toHaveBeenCalled()
    expect(JSON.parse(fields.progress as string).level).toBe(30)
    // The same level with a newer timestamp (a daily gift, a language change) is not further.
    await platform.saveData(progress(30, Date.now() + 9000))
    expect(gp.player.set).not.toHaveBeenCalled()
    await platform.saveData(progress(31, Date.now() + 9000))
    expect(JSON.parse(fields.progress as string).level).toBe(31)
  })

  it('sends the device copy to a cloud that loads late and is behind', async () => {
    let open!: () => void
    const slow = new Promise<void>(resolve => { open = resolve })
    storage.set(SAVE_KEY, JSON.stringify(progress(9, 4000)))
    const { platform, gp, fields } = await ready(sdk({ progress: JSON.stringify(progress(4)), ready: slow }))
    const load = platform.loadData()
    await vi.advanceTimersByTimeAsync(4000)
    expect(await load).toBeNull()
    open()
    await vi.advanceTimersByTimeAsync(0)
    expect(gp.player.set).not.toHaveBeenCalled()
    await platform.saveData(progress(10, 7000))
    expect(JSON.parse(fields.progress as string).level).toBe(10)
  })

  it('takes a late empty cloud and the latest checkpoint goes there', async () => {
    const platform = new GamePush()
    const init = platform.init()
    await vi.advanceTimersByTimeAsync(INIT_MS)
    await init
    expect(await platform.loadData()).toBeNull()
    await platform.saveData(progress(6))
    const { gp, fields } = sdk()
    bridge.ready!(gp)
    await vi.advanceTimersByTimeAsync(0)
    expect(JSON.parse(fields.progress as string).level).toBe(6)
  })

  it('does not take a profile that failed to load for an empty one and repeats a failed sync', async () => {
    const failed = await ready()
    failed.player('load', false)
    expect(await failed.platform.loadData()).toBeNull()
    await failed.platform.saveData(progress(5))
    expect(failed.gp.player.set).not.toHaveBeenCalled()

    const { platform, gp, player } = await ready()
    await platform.loadData()
    gp.player.sync.mockImplementationOnce(async () => { player('sync', false) })
    await platform.saveData(progress(2))
    await vi.advanceTimersByTimeAsync(2000)
    expect(gp.player.sync).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(15_000)
    expect(gp.player.sync).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(gp.player.sync).toHaveBeenCalledTimes(2)
  })

  it('keeps the game running when the cloud fails', async () => {
    const { platform, gp } = await ready(sdk({ ready: Promise.reject(new Error('offline')) }))
    expect(await platform.loadData()).toBeNull()
    await platform.saveData(progress(2))
    expect(gp.player.set).not.toHaveBeenCalled()

    const broken = await ready()
    broken.gp.player.set.mockImplementation(() => { throw new Error('no field') })
    broken.gp.player.sync.mockRejectedValue(new Error('offline'))
    expect(await broken.platform.loadData()).toBeNull()
    await broken.platform.saveData(progress(2))
    await vi.advanceTimersByTimeAsync(5000)
    broken.gp.player.set.mockImplementation(() => {})
    await broken.platform.saveData(progress(3))
    await vi.advanceTimersByTimeAsync(2000)
    expect(broken.gp.player.sync).toHaveBeenCalledOnce()
  })
})
