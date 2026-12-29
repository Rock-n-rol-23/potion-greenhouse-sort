import { browserLang, loadScript, type PlatformAdapter, type PlatformId } from './adapter';
import { langFromTag } from '../core/language';
import type { Lang, SaveData } from '../core/save';

interface VkBridge {
  send(method: string, params?: Record<string, unknown>): Promise<Record<string, unknown>>;
  subscribe?(handler: (event: { detail?: { type?: string } }) => void): void;
}

declare global {
  interface Window {
    vkBridge?: VkBridge;
  }
}

/**
 * VK Mini Apps also covers new OK games: OK now publishes through the same bridge.
 * Ads and storage use VK Bridge events. If the bridge is missing, the game stays playable.
 */
export class VkAdapter implements PlatformAdapter {
  readonly purchasesEnabled = false;
  sdkLang: string | null = null;
  private pauseHandler: ((paused: boolean) => void) | null = null;

  constructor(readonly id: Extract<PlatformId, 'vk' | 'ok'>) {}

  async init(): Promise<void> {
    if (!window.vkBridge) {
      await loadScript('https://unpkg.com/@vkontakte/vk-bridge/dist/browser.min.js').catch(() => undefined);
    }
    const bridge = window.vkBridge;
    if (!bridge) return;
    await bridge.send('VKWebAppInit').catch(() => undefined);
    const params = await bridge.send('VKWebAppGetLaunchParams').catch(() => null);
    const lang = typeof params?.vk_language === 'string' ? params.vk_language : null;
    this.sdkLang = lang;
    bridge.subscribe?.((event) => {
      const type = event.detail?.type ?? '';
      if (type === 'VKWebAppViewHide') this.pauseHandler?.(true);
      if (type === 'VKWebAppViewRestore') this.pauseHandler?.(false);
    });
  }

  onPlatformPause(handler: (paused: boolean) => void): void {
    this.pauseHandler = handler;
  }

  loadingFinished(): void {}
  gameplayStart(): void {}
  gameplayStop(): void {}

  async showInterstitial(): Promise<boolean> {
    const bridge = window.vkBridge;
    if (!bridge) return false;
    const result = await bridge.send('VKWebAppShowNativeAds', { ad_format: 'interstitial' }).catch(() => null);
    return result?.result === true;
  }

  async showRewarded(): Promise<boolean> {
    const bridge = window.vkBridge;
    if (!bridge) return false;
    const result = await bridge.send('VKWebAppShowNativeAds', { ad_format: 'reward', use_waterfall: true }).catch(() => null);
    return result?.result === true;
  }

  async loadData(): Promise<SaveData | null> {
    return null;
  }

  async saveData(): Promise<void> {}

  getLang(): Lang {
    return langFromTag(this.sdkLang) ?? browserLang();
  }
}
