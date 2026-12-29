import { adResult, attempt, language, loadScript, notify } from './adapter'
import { Local } from './local'

type AdMethod = 'VKWebAppCheckNativeAds' | 'VKWebAppShowNativeAds'
type Format = 'interstitial' | 'reward'
interface Bridge {
  send(method: 'VKWebAppInit' | AdMethod, params?: { ad_format: Format }): Promise<{ result?: boolean }>
  subscribe(callback: (event: { detail: { type: string } }) => void): void
  supportsAsync?(method: AdMethod): Promise<boolean>
  supports?(method: AdMethod): boolean
}

declare global {
  interface Window { vkBridge?: Bridge }
}

// VK Games uses VK Bridge. Keep the SDK out of the standalone and other portal builds.
export class VK extends Local {
  readonly id = 'vk'
  private bridge?: Bridge
  private hidden = false
  private listener?: (paused: boolean) => void

  async init() {
    if (!window.vkBridge) {
      await loadScript(this.id, 'https://unpkg.com/@vkontakte/vk-bridge@2.14.2/dist/browser.min.js')
    }
    const bridge = window.vkBridge
    if (!bridge) return
    notify(() => bridge.subscribe(({ detail }) => {
      if (detail.type !== 'VKWebAppViewHide' && detail.type !== 'VKWebAppViewRestore') return
      const hidden = detail.type === 'VKWebAppViewHide'
      if (this.hidden === hidden) return
      this.hidden = hidden
      this.listener?.(hidden)
    }))
    const initialized = await attempt(() => bridge.send('VKWebAppInit'), null)
    if (!initialized || initialized.result === false) return
    this.bridge = bridge
    const supports = (method: AdMethod) => bridge.supportsAsync?.(method) ?? bridge.supports?.(method) ?? false
    this.adsAvailable = await attempt(async () =>
      await supports('VKWebAppCheckNativeAds') && await supports('VKWebAppShowNativeAds'), false)
  }

  getLang() {
    return language(new URLSearchParams(window.location.search).get('vk_language') ?? undefined)
  }

  onPause(listener: (paused: boolean) => void) {
    this.listener = listener
    if (this.hidden) listener(true)
  }

  showInterstitial() { return this.show('interstitial') }
  showRewarded() { return this.show('reward') }

  private async show(format: Format) {
    const bridge = this.bridge
    if (!bridge || !this.adsAvailable || this.hidden) return false
    const args = { ad_format: format }
    const check = await attempt(() => bridge.send('VKWebAppCheckNativeAds', args), null)
    if (check?.result !== true || this.hidden) return false
    return adResult(async (opened, done) => {
      // VK returns a single promise including playback. There is no onOpen callback.
      const playback = bridge.send('VKWebAppShowNativeAds', args)
      opened()
      done((await playback).result === true)
    })
  }
}
