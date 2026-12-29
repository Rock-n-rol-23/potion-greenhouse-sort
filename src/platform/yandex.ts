import { browserLang, loadScript, type PlatformAdapter } from './adapter';
import { normalizeSave, type Lang, type SaveData } from '../core/save';

interface YandexPlayer {
  getData(): Promise<Record<string, unknown>>;
  setData(data: Record<string, unknown>, flush?: boolean): Promise<void>;
}

interface YandexSdk {
  environment?: { i18n?: { lang?: string } };
  features?: { LoadingAPI?: { ready(): void }; GameplayAPI?: { start(): void; stop(): void } };
  adv: {
    showFullscreenAdv(opts: { callbacks: { onClose(shown: boolean): void; onError(): void } }): void;
    showRewardedVideo(opts: {
      callbacks: { onRewarded(): void; onClose(): void; onError(): void };
    }): void;
  };
  getPlayer(): Promise<YandexPlayer>;
}

declare global {
  interface Window {
    YaGames?: { init(): Promise<YandexSdk> };
  }
}

export class YandexAdapter implements PlatformAdapter {
  readonly id = 'yandex' as const;
  readonly purchasesEnabled = true;
  private sdk: YandexSdk | null = null;
  private player: YandexPlayer | null = null;

  async init(): Promise<void> {
    if (!window.YaGames) await loadScript('/sdk.js').catch(() => undefined);
    this.sdk = (await window.YaGames?.init().catch(() => null)) ?? null;
    this.player = (await this.sdk?.getPlayer().catch(() => null)) ?? null;
  }

  loadingFinished(): void {
    this.sdk?.features?.LoadingAPI?.ready();
  }

  gameplayStart(): void {
    this.sdk?.features?.GameplayAPI?.start();
  }

  gameplayStop(): void {
    this.sdk?.features?.GameplayAPI?.stop();
  }

  showInterstitial(): Promise<boolean> {
    const sdk = this.sdk;
    if (!sdk) return Promise.resolve(false);
    return new Promise((resolve) => {
      sdk.adv.showFullscreenAdv({
        callbacks: {
          onClose: (shown) => resolve(shown),
          onError: () => resolve(false),
        },
      });
    });
  }

  showRewarded(): Promise<boolean> {
    const sdk = this.sdk;
    if (!sdk) return Promise.resolve(false);
    return new Promise((resolve) => {
      let earned = false;
      sdk.adv.showRewardedVideo({
        callbacks: {
          onRewarded: () => {
            earned = true;
          },
          onClose: () => resolve(earned),
          onError: () => resolve(false),
        },
      });
    });
  }

  async loadData(): Promise<SaveData | null> {
    if (!this.player) return null;
    const data = await this.player.getData().catch(() => null);
    return data ? normalizeSave(data.pgs) : null;
  }

  async saveData(data: SaveData): Promise<void> {
    await this.player?.setData({ pgs: data }, true).catch(() => undefined);
  }

  getLang(): Lang {
    const lang = this.sdk?.environment?.i18n?.lang?.toLowerCase() ?? '';
    if (lang.startsWith('ru')) return 'ru';
    if (lang) return 'en';
    return browserLang();
  }
}
