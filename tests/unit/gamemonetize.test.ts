import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { detect } from '../../src/platform/detect'
import { launchLanguage } from '../../src/platform/adapter'
import { GameMonetize } from '../../src/platform/gamemonetize'
import { Ads } from '../../src/services/ads'
import config from '../../src/config/ads.json'

type Result = { rewarded: boolean, reason: string }
type Listener = (event: { name: string }) => void
let bridge: { queue: { name: string }[], listener?: Listener }
let tap: (() => void) | undefined
let keydown: ((event: { key: string, preventDefault(): void }) => void) | undefined
let showBanner: ReturnType<typeof vi.fn>
let showRewarded: ReturnType<typeof vi.fn>
let rewardedReady: ReturnType<typeof vi.fn>
let settle: ((result: Result) => void) | undefined
const emit = (name: string) => bridge.listener!({ name })
const location = { search: '?platform=poki', hostname: 'html5.gamemonetize.com' }

beforeEach(() => {
  vi.useFakeTimers()
  bridge = { queue: [] }
  tap = keydown = settle = undefined
  showBanner = vi.fn()
  rewardedReady = vi.fn(() => true)
  showRewarded = vi.fn(() => new Promise<Result>(resolve => { settle = resolve }))
  vi.stubGlobal('location', location)
  vi.stubGlobal('window', {
    location, gmBridge: bridge, sdk: { showBanner, showRewarded, rewardedReady },
    addEventListener: (name: string, run: typeof keydown) => { if (name === 'keydown') keydown = run }
  })
  vi.stubGlobal('navigator', { language: 'ru-RU' })
  vi.stubGlobal('document', { querySelector: () => ({ addEventListener: (_: string, run: () => void) => { tap = run } }) })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

async function ready() {
  const platform = new GameMonetize()
  const paused: boolean[] = []
  bridge.queue.push({ name: 'SDK_READY' })
  await platform.init()
  platform.onPause(state => paused.push(state))
  return { platform, paused }
}

describe('GameMonetize', () => {
  it('is selected only by its own build', () => {
    vi.stubEnv('VITE_PLATFORM', 'gamemonetize')
    expect(detect().id).toBe('gamemonetize')
    vi.stubEnv('VITE_PLATFORM', '')
    expect(detect().id).toBe('poki')
    vi.stubGlobal('location', { ...location, search: '?platform=gamemonetize' })
    vi.stubGlobal('window', { location: { search: '?platform=gamemonetize' } })
    expect(detect().id).toBe('local')
  })

  it('takes queued events and turns ads on when the SDK reports ready', async () => {
    const { platform } = await ready()
    expect(platform.adsAvailable).toBe(true)
    expect(platform.rewardedAvailable).toBe(true)
    expect(bridge.queue).toEqual([])
  })

  it('starts at once without ads while the SDK is slow, blocked or broken', async () => {
    const platform = new GameMonetize()
    // init() settles without any timer: the loading screen never waits for the SDK.
    await platform.init()
    expect(platform.adsAvailable).toBe(false)
    expect(platform.rewardedAvailable).toBe(false)
    expect(await platform.showInterstitial()).toBe(false)
    expect(await platform.showRewarded()).toBe(false)
    expect(showBanner).not.toHaveBeenCalled()
    expect(showRewarded).not.toHaveBeenCalled()
    // The SDK may report ready after the loading screen is gone.
    emit('SDK_READY')
    expect(platform.adsAvailable).toBe(true)
    // SDK_ERROR: ads are off again, and a pause it left behind is lifted.
    const paused: boolean[] = []
    platform.onPause(state => paused.push(state))
    emit('SDK_GAME_PAUSE')
    emit('SDK_ERROR')
    expect(platform.adsAvailable).toBe(false)
    expect(paused).toEqual([true, false])
    expect(await platform.showInterstitial()).toBe(false)
  })

  it('stays a plain local game when the page has no SDK bridge or the script never ran', async () => {
    vi.stubGlobal('window', { location, addEventListener: () => {} })
    let platform = new GameMonetize()
    await platform.init()
    expect(platform.adsAvailable).toBe(false)
    expect(await platform.showRewarded()).toBe(false)

    // The bridge is in the page, but sdk.js was blocked: SDK_READY without the global.
    vi.stubGlobal('window', { location, gmBridge: bridge, addEventListener: () => {} })
    platform = new GameMonetize()
    await platform.init()
    emit('SDK_READY')
    expect(platform.adsAvailable).toBe(false)
    expect(await platform.showInterstitial()).toBe(false)
  })

  it('defaults to English and keeps a language the player picked', async () => {
    const { platform } = await ready()
    expect(platform.getLang()).toBe('en')
    expect(launchLanguage(platform)).toBe('en')
    // A language detected by an earlier build is not a choice.
    expect(launchLanguage(platform, { lang: 'ru', languageChosen: false } as never)).toBe('en')
    expect(launchLanguage(platform, { lang: 'ru', languageChosen: true } as never)).toBe('ru')
    expect(launchLanguage(platform, { lang: 'pt-BR', languageChosen: true } as never)).toBe('pt-BR')
  })

  it('keeps arrow keys and Space from scrolling the page around the frame', async () => {
    await ready()
    const prevented = (key: string) => {
      const preventDefault = vi.fn()
      keydown!({ key, preventDefault })
      return preventDefault.mock.calls.length
    }
    expect([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].map(prevented)).toEqual([1, 1, 1, 1, 1])
    expect(['m', 'Escape', 'Tab'].map(prevented)).toEqual([0, 0, 0])
  })

  it('pauses and resumes on SDK events, also outside its own breaks, and ignores duplicates', async () => {
    const { platform, paused } = await ready()
    // SDK_GAME_START without a pause before it is harmless.
    emit('SDK_GAME_START')
    expect(paused).toEqual([])
    emit('SDK_GAME_PAUSE')
    emit('SDK_GAME_PAUSE')
    expect(paused).toEqual([true])
    emit('SDK_GAME_START')
    emit('SDK_GAME_START')
    expect(paused).toEqual([true, false])
    // Player progress events and reward events change nothing.
    for (const name of ['STARTED', 'COMPLETE', 'SKIPPED', 'CLICK', 'AD_ERROR', 'AD_CANCELED',
      'SDK_REWARDED_GRANTED', 'SDK_REWARDED_SKIPPED', '']) emit(name)
    bridge.listener!(undefined as never)
    expect(paused).toEqual([true, false])
    // A late subscriber learns about a pause that is already active.
    emit('SDK_GAME_PAUSE')
    const late: boolean[] = []
    platform.onPause(state => late.push(state))
    expect(late).toEqual([true])
  })

  it('releases a pause the SDK never ends once the player taps the board', async () => {
    const { paused } = await ready()
    emit('SDK_GAME_PAUSE')
    tap!()
    expect(paused).toEqual([true])
    await vi.advanceTimersByTimeAsync(3000)
    tap!()
    expect(paused).toEqual([true, false])
  })

  it('reports an interstitial as shown once the ad played and the game is resumed', async () => {
    const { platform, paused } = await ready()
    const result = platform.showInterstitial()
    expect(showBanner).toHaveBeenCalledTimes(1)
    // A second request during a break is refused without a second SDK call.
    expect(platform.rewardedAvailable).toBe(false)
    expect(await platform.showRewarded()).toBe(false)
    expect(await platform.showInterstitial()).toBe(false)
    expect(showBanner).toHaveBeenCalledTimes(1)
    expect(showRewarded).not.toHaveBeenCalled()
    emit('SDK_GAME_PAUSE')
    await vi.advanceTimersByTimeAsync(60_000)
    emit('SDK_GAME_START')
    expect(await result).toBe(true)
    expect(paused).toEqual([true, false])
  })

  it('treats a skipped, failed or silent interstitial as not shown and never leaves the game paused', async () => {
    const { platform, paused } = await ready()
    // Too soon after the last ad, or the request failed: SDK_GAME_START with no pause.
    let result = platform.showInterstitial()
    emit('SDK_GAME_START')
    expect(await result).toBe(false)

    showBanner.mockImplementationOnce(() => { throw new Error('broken') })
    expect(await platform.showInterstitial()).toBe(false)

    // No event at all: the game goes on after the load timeout.
    result = platform.showInterstitial()
    await vi.advanceTimersByTimeAsync(config.loadTimeoutSec * 1000 - 1)
    expect(platform.rewardedAvailable).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(await result).toBe(false)
    expect(paused).toEqual([])
    // If the abandoned ad opens anyway, the game still pauses and resumes.
    emit('SDK_GAME_PAUSE')
    emit('SDK_GAME_START')
    expect(paused).toEqual([true, false])

    // The ad opened but the SDK never resumed the game: the board is freed.
    result = platform.showInterstitial()
    emit('SDK_GAME_PAUSE')
    await vi.advanceTimersByTimeAsync(config.playbackTimeoutSec * 1000)
    expect(await result).toBe(false)
    expect(paused).toEqual([true, false, true, false])
    void platform.showInterstitial()
    expect(showBanner).toHaveBeenCalledTimes(5)
  })

  it('grants a reward only when the showRewarded() promise says so, exactly once', async () => {
    const { platform, paused } = await ready()
    const granted: boolean[] = []
    let result = platform.showRewarded().then(ok => { granted.push(ok); return ok })
    // The SDK call is made before the adapter yields: still inside the click.
    expect(showRewarded).toHaveBeenCalledTimes(1)
    emit('SDK_GAME_PAUSE')
    // Events alone grant nothing.
    emit('SDK_REWARDED_GRANTED')
    emit('COMPLETE')
    await vi.advanceTimersByTimeAsync(1000)
    expect(granted).toEqual([])
    emit('SDK_GAME_START')
    settle!({ rewarded: true, reason: 'completed' })
    expect(await result).toBe(true)
    // Late and duplicate callbacks after the break add nothing.
    settle!({ rewarded: true, reason: 'completed' })
    emit('SDK_REWARDED_GRANTED')
    emit('SDK_GAME_START')
    await vi.advanceTimersByTimeAsync(5000)
    expect(granted).toEqual([true])
    expect(paused).toEqual([true, false])

    // The promise may settle before the resume event.
    result = platform.showRewarded()
    emit('SDK_GAME_PAUSE')
    settle!({ rewarded: true, reason: 'completed' })
    expect(await result).toBe(true)
    emit('SDK_GAME_START')
    expect(paused).toEqual([true, false, true, false])
  })

  it('grants nothing for a skipped, missing, limited or refused rewarded ad', async () => {
    const { platform, paused } = await ready()
    for (const reason of ['skipped', 'no_ad', 'timeout', 'no_click', 'limit', 'busy', 'bot', 'not_ready', 'disabled']) {
      const result = platform.showRewarded()
      if (reason === 'skipped') emit('SDK_GAME_PAUSE')
      emit('SDK_REWARDED_SKIPPED')
      emit('SDK_GAME_START')
      settle!({ rewarded: false, reason })
      expect(await result, reason).toBe(false)
      expect(platform.rewardedAvailable, reason).toBe(true)
    }
    expect(paused).toEqual([true, false])

    // Odd answers: a rejection, an empty value, a truthy value that is not true, a throw.
    showRewarded.mockRejectedValueOnce(new Error('broken'))
    expect(await platform.showRewarded()).toBe(false)
    showRewarded.mockResolvedValueOnce(undefined)
    expect(await platform.showRewarded()).toBe(false)
    showRewarded.mockResolvedValueOnce({ rewarded: 'yes' })
    expect(await platform.showRewarded()).toBe(false)
    showRewarded.mockImplementationOnce(() => { throw new Error('broken') })
    expect(await platform.showRewarded()).toBe(false)

    // Closed early and the promise never settles: no reward after the resume.
    let result = platform.showRewarded()
    emit('SDK_GAME_PAUSE')
    emit('SDK_GAME_START')
    await vi.advanceTimersByTimeAsync(2000)
    expect(await result).toBe(false)

    // Nothing ever happens: the game goes on, and a late answer grants nothing.
    const late = settle
    result = platform.showRewarded()
    const silent = settle!
    await vi.advanceTimersByTimeAsync(30_000)
    expect(await result).toBe(false)
    silent({ rewarded: true, reason: 'completed' })
    late!({ rewarded: true, reason: 'completed' })
    expect(platform.rewardedAvailable).toBe(true)
  })

  it('offers a reward only while sdk.rewardedReady() is true', async () => {
    const { platform } = await ready()
    const ads = new Ads(platform, async () => false)
    expect(ads.canReward('win', 7)).toBe(true)
    rewardedReady.mockReturnValue(false)
    expect(ads.canReward('win', 7)).toBe(false)
    expect(await ads.reward('win', 7)).toBe(false)
    expect(showRewarded).not.toHaveBeenCalled()
    rewardedReady.mockImplementation(() => { throw new Error('broken') })
    expect(ads.canReward('win', 7)).toBe(false)
    rewardedReady.mockReturnValue(true)
    expect(ads.canReward('win', 7)).toBe(true)
  })

  it('requests ads only through the game rules: no interstitial early or right after a reward', async () => {
    const { platform } = await ready()
    const ads = new Ads(platform, async () => false)
    expect(await ads.interstitial(config.interstitialMinLevel - 1)).toBe(false)
    expect(await ads.interstitial(config.interstitialMinLevel)).toBe(false)
    expect(showBanner).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(config.interstitialMinSessionSec * 1000)
    const shown = ads.interstitial(config.interstitialMinLevel)
    emit('SDK_GAME_PAUSE')
    emit('SDK_GAME_START')
    expect(await shown).toBe(true)
    expect(showBanner).toHaveBeenCalledTimes(1)

    // The SDK call happens in the same task as the click on the offer.
    const reward = ads.reward('win', 7)
    expect(showRewarded).toHaveBeenCalledTimes(1)
    emit('SDK_GAME_PAUSE')
    emit('SDK_GAME_START')
    settle!({ rewarded: true, reason: 'completed' })
    expect(await reward).toBe(true)
    // The per-level cap of the game still applies.
    expect(ads.canReward('win', 7)).toBe(false)
    // No interstitial on the heels of a rewarded ad.
    ads.setPlaying(true)
    await vi.advanceTimersByTimeAsync(config.interstitialCooldownSec * 1000)
    const second = ads.reward('chest', 7)
    settle!({ rewarded: true, reason: 'completed' })
    expect(await second).toBe(true)
    expect(await ads.interstitial(config.interstitialMinLevel + 1)).toBe(false)
    expect(showBanner).toHaveBeenCalledTimes(1)
  })
})
