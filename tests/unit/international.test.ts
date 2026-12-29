import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { balance } from '../../src/core/economy'
import { newSave, SAVE_KEY } from '../../src/core/save'
import config from '../../src/config/ads.json'
import { hostAudio } from '../../src/platform/adapter'
import { CrazyGames } from '../../src/platform/crazygames'
import { Poki } from '../../src/platform/poki'
import { Ads } from '../../src/services/ads'

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('location', { search: '?demo=1' })
  vi.stubGlobal('window', {})
  vi.stubGlobal('navigator', { language: 'ru-RU' })
})
afterEach(() => {
  hostAudio.set(false)
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

async function pokiSDK() {
  vi.stubEnv('VITE_PLATFORM', 'poki')
  const sdk = window.PokiSDK = {
    init: async () => {}, movePill: vi.fn(), gameLoadingFinished: vi.fn(),
    gameplayStart: vi.fn(), gameplayStop: vi.fn(),
    commercialBreak: vi.fn(async (start: () => void) => start()),
    rewardedBreak: vi.fn(async () => false)
  }
  const portal = new Poki()
  await portal.init()
  portal.loadingFinished()
  return { portal, sdk }
}

type SDK = NonNullable<Window['CrazyGames']>['SDK']

async function crazySDK(launch = 'full', offline = false, environment: SDK['environment'] = 'crazygames') {
  vi.stubEnv('VITE_PLATFORM', 'crazygames')
  vi.stubEnv('VITE_CRAZYGAMES_LAUNCH', launch)
  const game = {
    isOfflineMode: offline,
    addSettingsChangeListener: vi.fn<Required<SDK['game']>['addSettingsChangeListener']>(),
    loadingStart: vi.fn(), loadingStop: vi.fn(), gameplayStart: vi.fn(), gameplayStop: vi.fn(),
    reportGameCompletedPercentage: vi.fn()
  }
  const data = { getItem: vi.fn((_key: string): string | null => null), setItem: vi.fn() }
  const requestAd = vi.fn<SDK['ad']['requestAd']>()
  window.CrazyGames = { SDK: { init: async () => {}, environment, game, ad: { requestAd }, data } }
  const portal = new CrazyGames()
  await portal.init()
  return { portal, game, data, requestAd }
}

describe('Poki release', () => {
  it('reports genuine input and pauses just once and sends no events during a break', async () => {
    const { portal, sdk } = await pokiSDK()
    expect(sdk.movePill).toHaveBeenCalledWith(0, 74)
    portal.loadingFinished()
    expect(sdk.gameLoadingFinished).toHaveBeenCalledOnce()
    expect(sdk.gameplayStart).not.toHaveBeenCalled()
    portal.gameplayStart()
    portal.gameplayStart()
    portal.gameplayStop()
    portal.gameplayStop()
    const pending = portal.showInterstitial()
    portal.gameplayStart()
    expect(await portal.showRewarded()).toBe(false)
    expect(sdk.rewardedBreak).not.toHaveBeenCalled()
    expect(await pending).toBe(true)
    expect(sdk.gameplayStart).toHaveBeenCalledOnce()
    expect(sdk.gameplayStop).toHaveBeenCalledOnce()
    portal.gameplayStart()
    expect(sdk.gameplayStart).toHaveBeenCalledTimes(2)
  })

  it('ignores demo overrides and applies all pacing gates before requesting a Poki ad', async () => {
    const { portal, sdk } = await pokiSDK()
    const overlay = vi.fn()
    const ads = new Ads(portal, overlay)
    expect(ads.demo).toBe(false)
    ads.setPlaying(true)
    vi.advanceTimersByTime(179999)
    expect(await ads.interstitial(6)).toBe(false)
    vi.advanceTimersByTime(1)
    for (let level=1;level<=5;level++) expect(await ads.interstitial(level)).toBe(false)
    expect(sdk.commercialBreak).not.toHaveBeenCalled()
    expect(await ads.interstitial(6)).toBe(true)
    vi.advanceTimersByTime(119999)
    expect(await ads.interstitial(7)).toBe(false)
    vi.advanceTimersByTime(1)
    sdk.rewardedBreak.mockResolvedValueOnce(true)
    expect(await ads.reward('hint')).toBe(true)
    vi.advanceTimersByTime(59999)
    expect(await ads.interstitial(8)).toBe(false)
    vi.advanceTimersByTime(1)
    expect(await ads.interstitial(8)).toBe(true)
    expect(sdk.commercialBreak).toHaveBeenCalledTimes(2)
    expect(overlay).not.toHaveBeenCalled()
  })
})

describe('CrazyGames release', () => {
  it('falls back to local storage outside the supported SDK environments', async () => {
    const { portal, game } = await crazySDK('full', false, 'disabled')
    expect(portal.managesSaves).toBe(false)
    expect(portal.adsAvailable).toBe(false)
    expect(game.loadingStart).not.toHaveBeenCalled()
  })

  it('queues the playable state until loadingStop and falls back to the browser without a locale', async () => {
    const { portal, game } = await crazySDK()
    expect(portal.getLang()).toBe('ru')
    portal.gameplayStart()
    expect(game.gameplayStart).not.toHaveBeenCalled()
    portal.loadingFinished()
    portal.loadingFinished()
    portal.gameplayStart()
    portal.gameplayStop()
    portal.gameplayStop()
    expect(game.loadingStart).toHaveBeenCalledBefore(game.loadingStop)
    expect(game.loadingStop).toHaveBeenCalledBefore(game.gameplayStart)
    expect(game.gameplayStart).toHaveBeenCalledOnce()
    expect(game.gameplayStop).toHaveBeenCalledOnce()
  })

  it.each([['', false], ['basic', false], ['full', true]] as const)(
    'hides offers and prevents requests for launch=%s offline=%s', async (launch, offline) => {
      const { portal, requestAd } = await crazySDK(launch, offline)
      expect(new Ads(portal, vi.fn()).canReward('hint')).toBe(false)
      expect(await portal.showInterstitial()).toBe(false)
      expect(await portal.showRewarded()).toBe(false)
      expect(requestAd).not.toHaveBeenCalled()
    }
  )

  it('keeps the Data module as the only source of progress and reports each milestone once', async () => {
    const { portal, data, game } = await crazySDK()
    const save = newSave('ru')
    expect(portal.managesSaves).toBe(true)
    expect(await portal.loadData()).toBeNull()
    await portal.saveData(save)
    expect(data.setItem).toHaveBeenCalledWith(SAVE_KEY, JSON.stringify(save))
    const complete = { ...save, level: balance.campaignLevels + 1 }
    data.getItem.mockReturnValue(JSON.stringify(complete))
    expect(await portal.loadData()).toEqual(complete)
    await portal.saveData(complete)
    expect(game.reportGameCompletedPercentage.mock.calls).toEqual([[0], [100]])
  })

  it('never replaces unreadable progress with a fresh game', async () => {
    const { portal, data } = await crazySDK()
    data.getItem.mockImplementationOnce(() => { throw new Error('unavailable') })
      .mockReturnValueOnce('{').mockReturnValueOnce(null)
      .mockReturnValueOnce('{"level":99}').mockReturnValueOnce(null)
    for (let i = 0; i < 3; i++) {
      expect(await portal.loadData()).toBeNull()
      await portal.saveData(newSave('en'))
    }
    expect(data.setItem).not.toHaveBeenCalled()
  })

  it('mutes on playback and respects host changes during playback and after timeout', async () => {
    const { portal, game, requestAd } = await crazySDK()
    const update = game.addSettingsChangeListener.mock.calls[0][0]
    const pending = portal.showRewarded()
    expect(hostAudio.muted).toBe(false)
    const ad = requestAd.mock.calls[0][1]
    ad.adStarted()
    update({ muteAudio: false })
    expect(hostAudio.muted).toBe(true)
    update({ muteAudio: true })
    ad.adFinished()
    expect(await pending).toBe(true)
    expect(hostAudio.muted).toBe(true)
    update({ muteAudio: false })
    const skipped = portal.showRewarded()
    await vi.advanceTimersByTimeAsync(config.loadTimeoutSec * 1000)
    expect(await skipped).toBe(false)
    requestAd.mock.calls[1][1].adStarted()
    expect(hostAudio.muted).toBe(false)
  })

  it('allows retry after no fill but removes the offers if the SDK disables ads', async () => {
    const { portal, requestAd } = await crazySDK()
    requestAd.mockImplementationOnce((_, ad) => ad.adError({ code: 'unfilled' }))
      .mockImplementationOnce((_, ad) => ad.adError({ code: 'adsDisabled' }))
    expect(await portal.showRewarded()).toBe(false)
    expect(portal.adsAvailable).toBe(true)
    expect(await portal.showRewarded()).toBe(false)
    expect(portal.adsAvailable).toBe(false)
  })

  it('never requests a midgame ad on the transition after a rewarded rescue', async () => {
    const { portal, requestAd } = await crazySDK()
    const ads = new Ads(portal, vi.fn())
    requestAd.mockImplementation((_, ad) => ad.adFinished())
    ads.setPlaying(true)
    expect(await ads.reward('deadlock', '6')).toBe(true)
    vi.advanceTimersByTime(240000)
    expect(await ads.interstitial(6)).toBe(false)
    expect(await ads.interstitial(7)).toBe(true)
  })
})
