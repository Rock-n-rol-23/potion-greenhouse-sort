import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { newSave } from '../../src/core/save'
import { detect } from '../../src/platform/detect'
import { VK } from '../../src/platform/vk'
import { Yandex } from '../../src/platform/yandex'

beforeEach(() => {
  vi.useFakeTimers()
  const location = { search: '', hostname: 'example.github.io' }
  vi.stubGlobal('window', { location })
  vi.stubGlobal('location', location)
  vi.stubGlobal('navigator', { language: 'en' })
  vi.stubEnv('VITE_PLATFORM', '')
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

it.each([
  ['yandex', '/sdk.js'],
  ['vk', 'https://unpkg.com/@vkontakte/vk-bridge@2.14.2/dist/browser.min.js']
])('loads only the dedicated SDK in a %s build', async (id, url) => {
  location.hostname = 'game.example'
  location.search = '?platform=local'
  vi.stubEnv('VITE_PLATFORM', id)
  const append = vi.fn((script: HTMLScriptElement) => script.onerror?.(new Event('error')))
  vi.stubGlobal('document', { createElement: () => ({}), head: { append } })
  const sdk = detect()
  expect(sdk.id).toBe(id)
  await sdk.init()
  expect(append).toHaveBeenCalledOnce()
  expect(append).toHaveBeenCalledWith(expect.objectContaining({ src: url }))
  expect(sdk.adsAvailable).toBe(false)
  expect(await sdk.showRewarded()).toBe(false)
})

function yandex(lang: string) {
  const events = new Map<string, () => void>()
  const ready = vi.fn(), start = vi.fn(), stop = vi.fn()
  const setData = vi.fn()
  window.YaGames = { init: async () => ({
    environment: { i18n: { lang } },
    features: { LoadingAPI: { ready }, GameplayAPI: { start, stop } },
    on: (name, listener) => events.set(name, listener),
    getPlayer: async () => ({ getData: async () => { throw Error('offline') }, setData }),
    adv: {
      showFullscreenAdv: ({ callbacks }) => callbacks.onClose(true),
      showRewardedVideo: ({ callbacks }) => {
        callbacks.onOpen()
        callbacks.onError()
        callbacks.onRewarded?.()
        callbacks.onClose(true)
      }
    }
  }) }
  return { events, ready, start, stop, setData }
}

describe('Yandex Games', () => {
  it.each(['ru', 'be', 'uk', 'kk', 'uz', 'en', 'tr'])('uses the documented SDK fallback for %s', async lang => {
    yandex(lang)
    const sdk = new Yandex()
    await sdk.init()
    expect(sdk.getLang()).toBe(['en', 'tr'].includes(lang) ? 'en' : 'ru')
  })

  it('preserves preroll pause and leaves automatic gameplay events to the host', async () => {
    const { events, ready, start, stop } = yandex('ru')
    const sdk = new Yandex()
    await sdk.init()
    const pause = events.get('game_api_pause')!, resume = events.get('game_api_resume')!
    pause()
    const listener = vi.fn((paused: boolean) => paused ? sdk.gameplayStop() : sdk.gameplayStart())
    sdk.onPause(listener)
    expect(listener).toHaveBeenCalledWith(true)
    sdk.loadingFinished()
    sdk.loadingFinished()
    expect(ready).toHaveBeenCalledOnce()
    expect(start).not.toHaveBeenCalled()
    resume()
    pause()
    pause()
    resume()
    expect(listener.mock.calls.flat()).toEqual([true, false, true, false])
    expect(start).toHaveBeenCalledOnce()
    expect(stop).not.toHaveBeenCalled()
    sdk.gameplayStop()
    expect(stop).toHaveBeenCalledOnce()
  })

  it('preserves remote progress on failed read and ignores late rewards after errors', async () => {
    const { setData } = yandex('ru')
    const sdk = new Yandex()
    await sdk.init()
    expect(await sdk.loadData()).toBeNull()
    await sdk.saveData(newSave('ru'))
    expect(setData).not.toHaveBeenCalled()
    expect(await sdk.showRewarded()).toBe(false)
    expect(await sdk.showInterstitial()).toBe(true)
  })
})

function vk() {
  const send = vi.fn<NonNullable<Window['vkBridge']>['send']>().mockResolvedValue({ result: true })
  const subscribe = vi.fn<NonNullable<Window['vkBridge']>['subscribe']>()
  window.vkBridge = { send, subscribe, supports: () => true }
  const emit = (type: string) => subscribe.mock.calls[0][0]({ detail: { type } })
  return { send, emit, sdk: new VK() }
}

describe('VK Games', () => {
  it('uses the launch language and bridges hide/restore even before listener registration', async () => {
    location.search = '?vk_language=ru'
    const { sdk, emit, send } = vk()
    await sdk.init()
    expect(send).toHaveBeenCalledWith('VKWebAppInit')
    expect(sdk.getLang()).toBe('ru')
    emit('VKWebAppViewHide')
    const listener = vi.fn()
    sdk.onPause(listener)
    expect(await sdk.showRewarded()).toBe(false)
    emit('VKWebAppUpdateConfig')
    emit('VKWebAppViewRestore')
    expect(listener.mock.calls.flat()).toEqual([true, false])
    expect(send).toHaveBeenCalledOnce()
  })

  it('checks each format before opening it and grants only confirmed rewards', async () => {
    const { sdk, send } = vk()
    await sdk.init()
    send.mockResolvedValueOnce({ result: false })
    expect(await sdk.showRewarded()).toBe(false)
    expect(send).toHaveBeenCalledTimes(2)
    expect(send).toHaveBeenLastCalledWith('VKWebAppCheckNativeAds', { ad_format: 'reward' })
    send.mockResolvedValueOnce({ result: true }).mockResolvedValueOnce({ result: false })
    expect(await sdk.showRewarded()).toBe(false)
    expect(await sdk.showRewarded()).toBe(true)
    expect(send).toHaveBeenLastCalledWith('VKWebAppShowNativeAds', { ad_format: 'reward' })
    expect(await sdk.showInterstitial()).toBe(true)
    expect(send).toHaveBeenLastCalledWith('VKWebAppShowNativeAds', { ad_format: 'interstitial' })
  })

  it('does not start a late ad after a timed-out availability check', async () => {
    const { sdk, send } = vk()
    await sdk.init()
    let answer!: (reply: { result: boolean }) => void
    send.mockReturnValueOnce(new Promise(resolve => { answer = resolve }))
    const requested = sdk.showRewarded()
    await vi.advanceTimersByTimeAsync(2000)
    expect(await requested).toBe(false)
    answer({ result: true })
    await vi.advanceTimersByTimeAsync(1)
    expect(send).toHaveBeenCalledTimes(2)
  })

  it('falls back locally if the client rejects init or lacks ad support', async () => {
    const { sdk, send } = vk()
    send.mockRejectedValueOnce(new Error('unsupported'))
    await sdk.init()
    expect(sdk.adsAvailable).toBe(false)
    window.vkBridge!.supportsAsync = async () => false
    const next = new VK()
    await next.init()
    expect(next.adsAvailable).toBe(false)
    expect(await next.showInterstitial()).toBe(false)
  })
})
