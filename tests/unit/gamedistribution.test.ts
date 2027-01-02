import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { detect } from '../../src/platform/detect'
import { GameDistribution } from '../../src/platform/gamedistribution'
import { Ads } from '../../src/services/ads'
import config from '../../src/config/ads.json'

type Listener = (event: { name: string }) => void
let bridge: { queue: { name: string }[], listener?: Listener }
let tap: (() => void) | undefined
let showAd: ReturnType<typeof vi.fn>
let preloadAd: ReturnType<typeof vi.fn>
let cancelAd: ReturnType<typeof vi.fn>
const emit = (name: string) => bridge.listener!({ name })

beforeEach(() => {
  vi.useFakeTimers()
  bridge = { queue: [] }
  tap = undefined
  showAd = vi.fn(() => new Promise(() => {}))
  preloadAd = vi.fn(async () => {})
  cancelAd = vi.fn(async () => {})
  const location = { search: '?platform=poki', hostname: 'html5.gamedistribution.com' }
  vi.stubGlobal('location', location)
  vi.stubGlobal('window', { location, gdBridge: bridge, gdsdk: { showAd, preloadAd, cancelAd } })
  vi.stubGlobal('navigator', { language: 'de-DE' })
  vi.stubGlobal('document', { querySelector: () => ({ addEventListener: (_: string, run: () => void) => { tap = run } }) })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

async function ready() {
  const platform = new GameDistribution()
  const paused: boolean[] = []
  bridge.queue.push({ name: 'SDK_READY' })
  await platform.init()
  platform.onPause(state => paused.push(state))
  return { platform, paused }
}

describe('GameDistribution', () => {
  it('is selected only by its own build', () => {
    vi.stubEnv('VITE_PLATFORM', 'gamedistribution')
    expect(detect().id).toBe('gamedistribution')
    vi.stubEnv('VITE_PLATFORM', '')
    expect(detect().id).toBe('poki')
    vi.stubEnv('VITE_PLATFORM', 'itch')
    expect(detect().id).toBe('local')
  })

  it('takes queued events, starts without ads and defaults to English', async () => {
    const platform = new GameDistribution()
    const init = platform.init()
    await vi.advanceTimersByTimeAsync(1600)
    await init
    expect(platform.adsAvailable).toBe(false)
    expect(await platform.showInterstitial()).toBe(false)
    expect(await platform.showRewarded()).toBe(false)
    expect(showAd).not.toHaveBeenCalled()
    expect(platform.getLang()).toBe('en')
    // The SDK may report ready after the loading screen is gone.
    emit('SDK_READY')
    expect(platform.adsAvailable).toBe(true)
    expect(preloadAd).toHaveBeenCalledWith('rewarded')
  })

  it('stays a plain local game when the page has no SDK bridge', async () => {
    vi.stubGlobal('window', { location })
    const platform = new GameDistribution()
    await platform.init()
    expect(platform.adsAvailable).toBe(false)
    expect(await platform.showRewarded()).toBe(false)
  })

  it('pauses and resumes on SDK_GAME_PAUSE and SDK_GAME_START, also outside its own breaks', async () => {
    const { platform, paused } = await ready()
    emit('SDK_GAME_PAUSE')
    emit('SDK_GAME_PAUSE')
    expect(paused).toEqual([true])
    emit('SDK_GAME_START')
    emit('SDK_GAME_START')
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

  it('reports an interstitial as shown once the game is resumed', async () => {
    const { platform, paused } = await ready()
    const result = platform.showInterstitial()
    expect(showAd).toHaveBeenCalledWith('interstitial')
    // A second request during a break is refused without a second SDK call.
    expect(await platform.showRewarded()).toBe(false)
    expect(showAd).toHaveBeenCalledTimes(1)
    emit('SDK_GAME_PAUSE')
    emit('SDK_GAME_START')
    expect(await result).toBe(true)
    expect(paused).toEqual([true, false])
  })

  it('grants a reward only after SDK_REWARDED_WATCH_COMPLETE', async () => {
    const { platform } = await ready()
    let result = platform.showRewarded()
    expect(showAd).toHaveBeenCalledWith('rewarded')
    emit('SDK_GAME_PAUSE')
    emit('SDK_REWARDED_WATCH_COMPLETE')
    emit('SDK_GAME_START')
    expect(await result).toBe(true)
    expect(preloadAd).toHaveBeenCalledTimes(2)

    // The reward event may trail the resume.
    result = platform.showRewarded()
    emit('SDK_GAME_PAUSE')
    emit('SDK_GAME_START')
    emit('SDK_REWARDED_WATCH_COMPLETE')
    expect(await result).toBe(true)

    // Closed early: no reward.
    result = platform.showRewarded()
    emit('SDK_GAME_PAUSE')
    emit('SDK_GAME_START')
    await vi.advanceTimersByTimeAsync(800)
    expect(await result).toBe(false)
  })

  it('treats a rejected, empty or silent request as not shown and never leaves the game paused', async () => {
    const { platform, paused } = await ready()
    showAd.mockRejectedValueOnce(new Error('no fill'))
    let result = platform.showRewarded()
    await vi.advanceTimersByTimeAsync(300)
    expect(await result).toBe(false)

    showAd.mockResolvedValueOnce(undefined)
    result = platform.showInterstitial()
    await vi.advanceTimersByTimeAsync(300)
    expect(await result).toBe(false)

    showAd.mockImplementationOnce(() => { throw new Error('broken') })
    result = platform.showInterstitial()
    await vi.advanceTimersByTimeAsync(300)
    expect(await result).toBe(false)
    expect(paused).toEqual([])

    // The real SDK resumes the game first and rejects afterwards.
    showAd.mockImplementationOnce(async () => { emit('SDK_GAME_START'); throw new Error('no fill') })
    result = platform.showRewarded()
    await vi.advanceTimersByTimeAsync(300)
    expect(await result).toBe(false)
    expect(paused).toEqual([])
    expect(cancelAd).not.toHaveBeenCalled()
  })

  it('waits for a slow ad, and cancels a request that never opens', async () => {
    const { platform, paused } = await ready()
    let result = platform.showInterstitial()
    await vi.advanceTimersByTimeAsync(15_000)
    emit('SDK_GAME_PAUSE')
    await vi.advanceTimersByTimeAsync(60_000)
    emit('SDK_GAME_START')
    expect(await result).toBe(true)

    result = platform.showRewarded()
    await vi.advanceTimersByTimeAsync(29_999)
    expect(cancelAd).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(await result).toBe(false)
    expect(cancelAd).toHaveBeenCalledTimes(1)
    // If the abandoned ad opens anyway, the game still pauses, and nothing is granted.
    emit('SDK_GAME_PAUSE')
    emit('SDK_REWARDED_WATCH_COMPLETE')
    emit('SDK_GAME_START')
    expect(paused).toEqual([true, false, true, false])
  })

  it('does not resume the game under another ad that starts right after its own break', async () => {
    const { platform, paused } = await ready()
    const result = platform.showRewarded()
    emit('SDK_GAME_PAUSE')
    emit('SDK_GAME_START')
    emit('SDK_GAME_PAUSE')
    await vi.advanceTimersByTimeAsync(800)
    expect(await result).toBe(false)
    expect(paused).toEqual([true, false, true])
  })

  it('keeps an earned reward and frees the board when the SDK never resumes the game', async () => {
    const { platform, paused } = await ready()
    let result = platform.showRewarded()
    emit('SDK_GAME_PAUSE')
    emit('SDK_REWARDED_WATCH_COMPLETE')
    await vi.advanceTimersByTimeAsync(5000)
    expect(await result).toBe(true)
    expect(paused).toEqual([true, false])

    // showAd settles while the ad is still open: the break goes on until the SDK resumes the game.
    showAd.mockResolvedValueOnce(undefined)
    result = platform.showInterstitial()
    emit('SDK_GAME_PAUSE')
    await vi.advanceTimersByTimeAsync(100_000)
    expect(paused).toEqual([true, false, true])
    await vi.advanceTimersByTimeAsync(75_000)
    expect(await result).toBe(true)
    expect(paused).toEqual([true, false, true, false])
    // The next break is not blocked by the one that hung.
    const calls = showAd.mock.calls.length
    void platform.showInterstitial()
    expect(showAd).toHaveBeenCalledTimes(calls + 1)
  })

  it('requests ads only through the game rules: no interstitial early, rewarded on demand', async () => {
    const { platform } = await ready()
    const ads = new Ads(platform, async () => false)
    expect(await ads.interstitial(config.interstitialMinLevel - 1)).toBe(false)
    expect(await ads.interstitial(config.interstitialMinLevel)).toBe(false)
    expect(showAd).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(config.interstitialMinSessionSec * 1000)
    const shown = ads.interstitial(config.interstitialMinLevel)
    emit('SDK_GAME_PAUSE')
    emit('SDK_GAME_START')
    expect(await shown).toBe(true)
    expect(showAd.mock.calls).toEqual([['interstitial']])

    const reward = ads.reward('win', 7)
    emit('SDK_GAME_PAUSE')
    emit('SDK_REWARDED_WATCH_COMPLETE')
    emit('SDK_GAME_START')
    expect(await reward).toBe(true)
    expect(showAd.mock.calls).toEqual([['interstitial'], ['rewarded']])
    // The per-level cap of the game still applies.
    expect(ads.canReward('win', 7)).toBe(false)
  })
})
