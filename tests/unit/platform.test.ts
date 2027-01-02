import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { newSave, SAVE_KEY, PREVIOUS_KEY } from '../../src/core/save'
import { adResult, hostAudio, language, launchLanguage } from '../../src/platform/adapter'
import { detect } from '../../src/platform/detect'
import { Ads } from '../../src/services/ads'
import { Analytics } from '../../src/services/analytics'
import { AudioEngine } from '../../src/services/audio'
import config from '../../src/config/ads.json'

beforeEach(() => {
  vi.useFakeTimers()
  const location = { search: '', hostname: 'example.github.io' }
  vi.stubGlobal('location', location)
  vi.stubGlobal('window', { location })
  vi.stubGlobal('navigator', { language: 'en-US' })
  vi.stubEnv('VITE_PLATFORM', '')
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Language precedence', () => {
  it('keeps a manual selection above the portal and a debug override', () => {
    const settings = { ...newSave('ru').settings, languageChosen: true }
    const platform = { getLang: vi.fn(() => 'en' as const) }
    expect(launchLanguage(platform, settings, 'en')).toBe('ru')
    expect(platform.getLang).not.toHaveBeenCalled()
  })

  it('re-evaluates an automatically detected language on Pages and never treats a preview as a user choice', () => {
    const settings = newSave('ru').settings
    const platform = detect()
    expect(location.hostname).toBe('example.github.io')
    expect(launchLanguage(platform, settings)).toBe('en')
    expect(launchLanguage(platform, settings, 'ru')).toBe('ru')
    expect(settings.languageChosen).toBeUndefined()
    expect(launchLanguage(platform, settings)).toBe('en')
  })

  it('prefers a supported SDK language, otherwise uses the browser, then English', () => {
    vi.stubGlobal('navigator', { language: 'ru-RU' })
    expect(language('EN_gb')).toBe('en')
    for (const locale of ['pt-BR','pt','PT_br','pt-PT']) expect(language(locale)).toBe('pt-BR')
    expect(language('it')).toBe('ru')
    expect(language()).toBe('ru')
    expect(launchLanguage({ getLang() { throw new Error('offline') } })).toBe('ru')
    vi.stubGlobal('navigator', { language: 'fr-FR' })
    expect(language(' RU_ru ')).toBe('ru')
    expect(language('fr')).toBe('en')
    vi.stubGlobal('navigator', undefined)
    expect(language()).toBe('en')
  })

  it('supports pt-BR from the browser, SDK, or a manual choice in order of priority',()=>{
    vi.stubGlobal('navigator', { language:'pt-BR' })
    expect(launchLanguage(detect())).toBe('pt-BR')
    const settings = newSave('pt-BR').settings
    const sdk = {getLang: () => 'ru' as const}
    expect(launchLanguage(sdk,settings)).toBe('ru')
    settings.languageChosen=true
    expect(launchLanguage(sdk,settings)).toBe('pt-BR')
  })

  it.each(['local', 'poki', 'yandex', 'vk', 'crazygames', 'itch'])(
    'uses the Russian browser when %s has no SDK locale', async id => {
      vi.stubGlobal('navigator', { language: 'ru-RU' })
      vi.stubEnv('VITE_PLATFORM', id)
      const sdk = detect()
      await sdk.init()
      expect(launchLanguage(sdk)).toBe('ru')
    })
})

describe('Platform adapters', () => {
  it.each(['yandex', 'crazygames'])('resolves damaged and concurrent checkpoints within %s only', async id => {
    const v1 = { ...newSave('ru'), level: 26, sparks: 17, meta: 6, updatedAt: 300 }
    const { sparks, ...rest } = v1
    const previous = { ...rest, version: 1, seeds: sparks }
    let current = { ...newSave('en'), level: -1, sparks: 12, updatedAt: 300 }
    const local = vi.fn(() => JSON.stringify({ ...newSave('en'), level: 70 }))
    vi.stubGlobal('localStorage', { getItem: local })
    if (id === 'yandex') {
      window.YaGames = { init: async () => ({
        getPlayer: async () => ({
          getData: async keys => {
            expect(keys).toEqual([SAVE_KEY, PREVIOUS_KEY])
            return { [SAVE_KEY]: current, [PREVIOUS_KEY]: previous }
          },
          setData: vi.fn()
        }),
        adv: { showFullscreenAdv: vi.fn(), showRewardedVideo: vi.fn() }
      }) }
    } else {
      window.CrazyGames = { SDK: {
        init: async () => {},
        data: {
          getItem: key => key === PREVIOUS_KEY ? JSON.stringify(previous)
            : current.level < 0 ? '{bad' : JSON.stringify(current),
          setItem: vi.fn()
        },
        game: { loadingStart: vi.fn(), loadingStop: vi.fn(), gameplayStart: vi.fn(), gameplayStop: vi.fn() },
        ad: { requestAd: vi.fn() }
      } }
    }
    const sdk = detect()
    await sdk.init()
    expect(await sdk.loadData()).toEqual(v1)
    current = { ...current, level: 25, updatedAt: 350 }
    expect(await sdk.loadData()).toEqual(v1)
    current = { ...current, level: 26, updatedAt: 299 }
    expect(await sdk.loadData()).toEqual(v1)
    current = { ...current, updatedAt: 300 }
    expect(await sdk.loadData()).toEqual(current)
    expect(local).not.toHaveBeenCalled()
  })

  it('selects a platform without contacting a network on Pages', async () => {
    for (const id of ['local', 'poki', 'crazygames', 'yandex']) {
      vi.stubEnv('VITE_PLATFORM', id)
      location.search = '?platform=' + id
      const sdk = detect()
      expect(sdk.id).toBe(id)
      await sdk.init()
      expect(sdk.getLang()).toBe('en')
      expect(await sdk.showRewarded()).toBe(false)
      expect(await sdk.showInterstitial()).toBe(false)
      expect(sdk.purchasesEnabled).toBe(false)
    }
  })

  it('forwards Poki events and distinguishes an ad skip from playback', async () => {
    const poki = window.PokiSDK = {
      init: vi.fn(async () => {}), gameLoadingFinished: vi.fn(),
      gameplayStart: vi.fn(), gameplayStop: vi.fn(),
      commercialBreak: vi.fn(async (_start: () => void) => {}),
      rewardedBreak: vi.fn(async () => false)
    }
    const sdk = detect()
    expect(sdk.id).toBe('poki')
    await sdk.init()
    sdk.loadingFinished()
    sdk.gameplayStart()
    sdk.gameplayStop()
    expect(poki.gameLoadingFinished).toHaveBeenCalledOnce()
    expect(poki.gameplayStart).toHaveBeenCalledOnce()
    expect(poki.gameplayStop).toHaveBeenCalledOnce()
    expect(await sdk.showInterstitial()).toBe(false)
    poki.commercialBreak.mockImplementationOnce(async start => start())
    expect(await sdk.showInterstitial()).toBe(true)
    expect(await sdk.showRewarded()).toBe(false)
    poki.rewardedBreak.mockResolvedValueOnce(true)
    expect(await sdk.showRewarded()).toBe(true)
    location.search = '?platform=local'
    expect(detect().id).toBe('local')
  })

  describe('GamePix', () => {
    function install() {
      type Slot = (() => void) | false
      type Name = 'pause' | 'resume' | 'soundOn' | 'soundOff'
      const slots = (): Record<Name, Slot> => ({ pause: false, resume: false, soundOn: false, soundOff: false })
      const warnings: string[] = []
      // The real SDK: every slot starts as false, GamePix.on.<name> wins over GamePix.<name>.
      const sdk = window.GamePix = {
        lang: vi.fn(() => 'pt'),
        lifecycle: { loading: vi.fn(), loaded: vi.fn(async () => {}), gameStart: vi.fn(() => true) },
        on: slots(),
        ...slots(),
        // Fires together with the declared handlers in the real SDK, so the game must not subscribe.
        events: { on: vi.fn(() => () => {}) },
        ads: {
          interstitial: vi.fn(async (): Promise<{ success: boolean }> => ({ success: true })),
          reward: vi.fn(async (): Promise<{ success: boolean }> => ({ success: false }))
        }
      }
      const fire = (name: Name) => {
        const declared = [sdk.on?.[name], sdk[name]].find(slot => typeof slot === 'function')
        if (declared) declared(); else warnings.push(`GamePix.${name} has not been declared`)
      }
      const handlers = { pause: () => fire('pause'), resume: () => fire('resume'), soundOn: () => fire('soundOn'), soundOff: () => fire('soundOff') }
      return { sdk, handlers, warnings }
    }
    beforeEach(() => { vi.stubEnv('VITE_PLATFORM', 'gamepix') })

    it('exists only in its own build', () => {
      install()
      expect(detect().id).toBe('gamepix')
      vi.stubEnv('VITE_PLATFORM', '')
      location.search = '?platform=gamepix'
      expect(detect().id).toBe('local')
    })

    it('reports progress, waits for loaded before ads and starts once', async () => {
      const { sdk } = install()
      let accept = () => {}
      sdk.lifecycle.loaded.mockReturnValueOnce(new Promise<void>(resolve => { accept = resolve }))
      const platform = detect()
      await platform.init()
      expect(await platform.loadData()).toBeNull()
      platform.loadingFinished()
      platform.loadingFinished()
      platform.gameplayStart()
      expect(sdk.lifecycle.loading.mock.calls).toEqual([[35], [80], [100]])
      expect(sdk.lifecycle.loaded).toHaveBeenCalledOnce()
      expect(sdk.lifecycle.gameStart).not.toHaveBeenCalled()
      expect(platform.adsAvailable).toBe(false)
      expect(await platform.showInterstitial()).toBe(false)
      accept()
      await vi.advanceTimersByTimeAsync(0)
      platform.gameplayStop()
      platform.gameplayStart()
      expect(sdk.lifecycle.gameStart).toHaveBeenCalledOnce()
      expect(platform.adsAvailable).toBe(true)
    })

    it('forwards repeated pause and resume events once, including an early pause', async () => {
      const { handlers } = install()
      const platform = detect()
      await platform.init()
      handlers.resume()
      handlers.pause()
      const listener = vi.fn()
      platform.onPause!(listener)
      handlers.pause()
      handlers.resume()
      handlers.resume()
      expect(listener.mock.calls).toEqual([[true], [false]])
    })

    it('declares pause, resume, soundOn and soundOff where the SDK looks for them', async () => {
      const { sdk, handlers, warnings } = install()
      handlers.soundOff()
      expect(warnings).toEqual(['GamePix.soundOff has not been declared'])
      const listener = vi.fn()
      const platform = detect()
      await platform.init()
      platform.onPause!(listener)
      for (const name of ['pause', 'resume', 'soundOn', 'soundOff'] as const) {
        expect(sdk.on[name]).toBeTypeOf('function')
        expect(sdk[name]).toBe(sdk.on[name])
      }
      expect(sdk.events.on).not.toHaveBeenCalled()
      handlers.pause(); handlers.soundOff(); handlers.resume(); handlers.soundOn()
      expect(warnings).toHaveLength(1)
      expect(listener.mock.calls).toEqual([[true], [false]])
      expect(hostAudio.muted).toBe(false)
      // An SDK without the `on` object still gets its handlers.
      const bare = install().sdk as unknown as { on?: { soundOff: unknown }, soundOff: () => void }
      delete bare.on
      await detect().init()
      expect((window.GamePix?.on ?? {}).soundOff).toBeTypeOf('function')
      bare.soundOff()
      expect(hostAudio.muted).toBe(true)
      hostAudio.set(false)
    })

    it('replays the signals that arrived before the game bundle', async () => {
      install()
      window.GamePixEarly = ['soundOff', 'pause', 'resume', 'pause']
      const listener = vi.fn()
      const platform = detect()
      await platform.init()
      platform.onPause!(listener)
      expect(hostAudio.muted).toBe(true)
      expect(listener.mock.calls).toEqual([[true]])
      expect(window.GamePixEarly).toBeUndefined()
      hostAudio.set(false)
    })

    it('mutes and unmutes on the Player sound events', async () => {
      const { handlers } = install()
      await detect().init()
      handlers.soundOff()
      expect(hostAudio.muted).toBe(true)
      handlers.soundOn()
      expect(hostAudio.muted).toBe(false)
    })

    it('rewards only an explicit success and never overlaps two requests', async () => {
      const { sdk, handlers } = install()
      const platform = detect()
      await platform.init()
      platform.loadingFinished()
      await vi.advanceTimersByTimeAsync(0)
      expect(await platform.showInterstitial()).toBe(true)
      expect(await platform.showRewarded()).toBe(false)
      sdk.ads.reward.mockRejectedValueOnce(new Error('blocked'))
      expect(await platform.showRewarded()).toBe(false)
      let finish = (_result: { success: boolean }) => {}
      const slow = () => new Promise<{ success: boolean }>(resolve => { finish = resolve })
      sdk.ads.reward.mockImplementationOnce(slow)
      const watched = platform.showRewarded()
      expect(await platform.showInterstitial()).toBe(false)
      handlers.pause()
      await vi.advanceTimersByTimeAsync(30000)
      finish({ success: true })
      expect(await watched).toBe(true)
      // A request that never opens frees the board but still blocks the next ad.
      sdk.ads.reward.mockImplementationOnce(slow)
      const silent = platform.showRewarded()
      await vi.advanceTimersByTimeAsync(config.loadTimeoutSec * 1000)
      expect(await silent).toBe(false)
      expect(platform.adsAvailable).toBe(false)
      finish({ success: true })
      await vi.advanceTimersByTimeAsync(0)
      expect(platform.adsAvailable).toBe(true)
    })

    it('uses the Player language or English and survives a blocked SDK', async () => {
      vi.stubGlobal('navigator', { language: 'ru-RU' })
      const { sdk } = install()
      const platform = detect()
      await platform.init()
      expect(platform.getLang()).toBe('pt-BR')
      sdk.lang.mockReturnValue('fr')
      expect(platform.getLang()).toBe('en')
      delete window.GamePix
      const offline = detect()
      await offline.init()
      offline.loadingFinished()
      offline.gameplayStart()
      expect(offline.getLang()).toBe('en')
      expect(offline.adsAvailable).toBe(false)
      expect(await offline.showRewarded()).toBe(false)
    })

    it('keeps the event journal out of the synced storage', () => {
      const setItem = vi.fn()
      vi.stubGlobal('localStorage', { getItem: () => null, setItem })
      new Analytics('gamepix', () => ({ level: 1, difficulty: 'easy', moves: 0, duration_ms: 0, boosters_used: 0 }))
        .track('session_start')
      expect(setItem).not.toHaveBeenCalled()
    })
  })

  it('handles CrazyGames audio policy, language, ad errors and completion', async () => {
    window.CrazyGames = { SDK: {
      init: async () => {},
      game: {
        loadingStart: vi.fn(), loadingStop: vi.fn(), gameplayStart: vi.fn(),
        gameplayStop: vi.fn(), settings: { muteAudio: true }
      },
      user: { systemInfo: { locale: 'ru-RU' } },
      ad: { requestAd: (type, callbacks) => {
        callbacks.adStarted()
        if (type === 'midgame') callbacks.adError()
        callbacks.adFinished()
      } }
    } }
    const sdk = detect()
    expect(sdk.id).toBe('crazygames')
    await sdk.init()
    expect(hostAudio.muted).toBe(true)
    hostAudio.set(false)
    expect(sdk.getLang()).toBe('ru')
    expect(await sdk.showInterstitial()).toBe(false)
    expect(await sdk.showRewarded()).toBe(true)
  })

  it('grants Yandex rewards only on onRewarded, coalesces saves in order', async () => {
    const save = newSave('ru')
    const player = {
      getData: vi.fn(async () => ({ [SAVE_KEY]: save })),
      setData: vi.fn(async () => {})
    }
    let watched = false
    window.YaGames = { init: async () => ({
      environment: { i18n: { lang: 'ru' } }, getPlayer: async () => player,
      adv: {
        showFullscreenAdv: ({ callbacks }) => callbacks.onClose(false),
        showRewardedVideo: ({ callbacks }) => {
          callbacks.onOpen()
          if (watched) callbacks.onRewarded?.()
          callbacks.onClose(true)
        }
      }
    }) }
    const sdk = detect()
    expect(sdk.id).toBe('yandex')
    await sdk.init()
    expect(sdk.getLang()).toBe('ru')
    expect(await sdk.showRewarded()).toBe(false)
    watched = true
    expect(await sdk.showRewarded()).toBe(true)
    expect(await sdk.showInterstitial()).toBe(false)
    expect(await sdk.loadData()).toEqual(save)
    await sdk.saveData(save)
    const p1 = sdk.saveData({ ...save, level: 2 })
    const p2 = sdk.saveData({ ...save, level: 3 })
    await vi.advanceTimersByTimeAsync(3200)
    await Promise.all([p1, p2])
    expect(player.setData).toHaveBeenCalledTimes(2)
    expect(player.setData).toHaveBeenLastCalledWith({ [SAVE_KEY]: { ...save, level: 3 } }, true)
  })

  it('recovers from unsupported SDKs and hung ad requests', async () => {
    const pending = adResult(() => {})
    await vi.advanceTimersByTimeAsync(config.loadTimeoutSec * 1000)
    expect(await pending).toBe(false)
    expect(await adResult(() => Promise.reject(new Error('ad skipped')))).toBe(false)
    expect(await adResult(() => { throw new Error('blocked') })).toBe(false)
  })
})

describe('Ad pacing', () => {
  beforeEach(() => { location.search = '?demo=1' })

  it('checks minimum level, session time, active gameplay time and last reward', async () => {
    const overlay = vi.fn(async () => true)
    const ads = new Ads(detect(), overlay)
    ads.setPlaying(true)
    vi.advanceTimersByTime(179999)
    expect(await ads.interstitial(6)).toBe(false)
    vi.advanceTimersByTime(1)
    expect(await ads.interstitial(5)).toBe(false)
    expect(await ads.interstitial(6)).toBe(true)
    ads.setPlaying(false)
    vi.advanceTimersByTime(180000)
    expect(await ads.interstitial(7)).toBe(false)
    ads.setPlaying(true)
    vi.advanceTimersByTime(119999)
    expect(await ads.interstitial(8)).toBe(false)
    vi.advanceTimersByTime(1)
    expect(await ads.reward('hint')).toBe(true)
    vi.advanceTimersByTime(59999)
    expect(await ads.interstitial(9)).toBe(false)
    vi.advanceTimersByTime(1)
    expect(await ads.interstitial(9)).toBe(true)
    expect(overlay.mock.calls).toEqual([[false], [true], [false]])
  })

  it('limits all five placements and never charges a skipped ad', async () => {
    const overlay = vi.fn(async () => true)
    const ads = new Ads(detect(), overlay)
    overlay.mockResolvedValueOnce(false)
    expect(await ads.reward('win', 1)).toBe(false)
    for (const type of ['win', 'daily', 'chest'] as const) {
      expect(await ads.reward(type, 1)).toBe(true)
      expect(await ads.reward(type, 1)).toBe(false)
      expect(await ads.reward(type, 2)).toBe(true)
    }
    expect(await ads.reward('deadlock', 2)).toBe(true)
    expect(await ads.reward('deadlock', 2)).toBe(true)
    expect(await ads.reward('deadlock', 2)).toBe(false)
    expect(await ads.reward('deadlock', 3)).toBe(true)
    for (const type of ['hint', 'undo', 'extraFlask'] as const) {
      for (let i = 0; i < 3; i++) expect(await ads.reward(type, i)).toBe(true)
      expect(await ads.reward(type, 4)).toBe(false)
    }
  })

  it('rejects a second request during playback and recovers from overlay errors', async () => {
    const overlay = vi.fn(async () => true)
    const ads = new Ads(detect(), overlay)
    overlay.mockRejectedValueOnce(new Error('blocked'))
    const first = ads.reward('hint')
    expect(ads.canReward('undo')).toBe(false)
    expect(await first).toBe(false)
    expect(await ads.reward('undo')).toBe(true)
    location.search = ''
    expect(new Ads(detect(), overlay).available).toBe(false)
  })
})

describe('Analytics', () => {
  const context = () => ({ level: 8, difficulty: 'easy', duration_ms: 42, moves: 1, boosters_used: 0 })

  it('retains the latest 500 events, including across reloads', () => {
    let raw = 'invalid'
    vi.stubGlobal('localStorage', {
      getItem: () => raw, setItem: (_key: string, value: string) => { raw = value }
    })
    const analytics = new Analytics('local', context)
    for (let i = 0; i < 505; i++) analytics.track('level_start', { i })
    new Analytics('local', context)
    const events = window.__pgsExportAnalytics()
    expect(events).toHaveLength(500)
    expect(events[0]).toMatchObject({ i: 5, event: 'level_start', platform: 'local', ...context() })
    events.pop()
    expect(window.__pgsExportAnalytics()).toHaveLength(500)
  })

  it('continues in memory and forbids external tracking on Poki', () => {
    vi.stubEnv('VITE_METRIKA_ID', '123')
    vi.stubEnv('VITE_ALLOW_METRIKA', '1')
    window.ym = vi.fn()
    new Analytics('poki', context).track('session_start')
    expect(window.__pgsExportAnalytics()).toHaveLength(1)
    expect(window.ym).not.toHaveBeenCalled()
    new Analytics('yandex', context).track('session_start')
    expect(window.ym).toHaveBeenCalledOnce()
  })
})

describe('WebAudio', () => {
  it('defers creation to the first gesture and keeps ad, focus and mute pauses independent', () => {
    const suspend = vi.fn(async () => { audio.state = 'suspended' })
    const resume = vi.fn(async () => { audio.state = 'running' })
    const audio = {
      state: 'suspended', currentTime: 0, suspend, resume,
      createGain: () => ({ gain: { value: 1, setTargetAtTime: vi.fn() }, connect: vi.fn() })
    }
    const makeAudio = vi.fn(function () { return audio })
    vi.stubGlobal('window', new EventTarget())
    vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }))
    vi.stubGlobal('AudioContext', makeAudio)
    const engine = new AudioEngine()
    engine.settings(false, true)
    engine.tap()
    expect(makeAudio).not.toHaveBeenCalled()
    engine.unlock()
    expect(makeAudio).toHaveBeenCalledOnce()
    expect(audio.state).toBe('running')
    engine.pause(true)
    expect(audio.state).toBe('suspended')
    window.dispatchEvent(new Event('blur'))
    engine.pause(false)
    expect(audio.state).toBe('suspended')
    window.dispatchEvent(new Event('focus'))
    expect(audio.state).toBe('running')
    engine.settings(false, false)
    expect(audio.state).toBe('suspended')
    engine.settings(false, true)
    expect(audio.state).toBe('running')
    engine.unlock()
    expect(makeAudio).toHaveBeenCalledOnce()
  })
})
