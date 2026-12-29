import { browserLang, loadScript, type PlatformAdapter } from './adapter';
import { normalizeSave, type SaveData } from '../core/save';

interface CrazySdk {
  init(): Promise<void>;
  environment: string;
  game: {
    loadingStart(): void;
    loadingStop(): void;
    gameplayStart(): void;
    gameplayStop(): void;
    settings?: { muteAudio?: boolean };
    addSettingsChangeListener?(fn: (s: { muteAudio?: boolean }) => void): void;
  };
  ad: {
    requestAd(
      kind: 'midgame' | 'rewarded',
      callbacks: { adFinished(): void; adError(): void; adStarted(): void },
    ): void;
  };
  data: {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
  };
}

declare global {
  interface Window {
    CrazyGames?: { SDK: CrazySdk };
  }
}

const KEY = 'pgs_save_v1';

export class CrazyGamesAdapter implements PlatformAdapter {
  readonly id = 'crazygames' as const;
  readonly purchasesEnabled = false;
  forcedMute = false;
  sdkLang: string | null = null;
  private sdk: CrazySdk | null = null;

  async init(): Promise<void> {
    if (!window.CrazyGames) {
      await loadScript('https://sdk.crazygames.com/crazygames-sdk-v3.js').catch(() => undefined);
    }
    const sdk = window.CrazyGames?.SDK;
    if (!sdk) return;
    await sdk.init().catch(() => undefined);
    if (sdk.environment === 'disabled') return;
    this.sdk = sdk;
    this.forcedMute = sdk.game.settings?.muteAudio === true;
    sdk.game.addSettingsChangeListener?.((s) => {
      this.forcedMute = s.muteAudio === true;
    });
    sdk.game.loadingStart();
    const locale = (sdk as CrazySdk & { user?: { systemInfo?: { locale?: string } } }).user?.systemInfo?.locale;
    this.sdkLang = locale ?? null;
  }

  loadingFinished(): void {
    this.sdk?.game.loadingStop();
  }

  gameplayStart(): void {
    this.sdk?.game.gameplayStart();
  }

  gameplayStop(): void {
    this.sdk?.game.gameplayStop();
  }

  private request(kind: 'midgame' | 'rewarded'): Promise<boolean> {
    const sdk = this.sdk;
    if (!sdk) return Promise.resolve(false);
    return new Promise((resolve) => {
      sdk.ad.requestAd(kind, {
        adStarted: () => undefined,
        adFinished: () => resolve(true),
        adError: () => resolve(false),
      });
    });
  }

  showInterstitial(): Promise<boolean> {
    return this.request('midgame');
  }

  showRewarded(): Promise<boolean> {
    return this.request('rewarded');
  }

  async loadData(): Promise<SaveData | null> {
    const raw = this.sdk?.data.getItem(KEY);
    if (!raw) return null;
    try {
      return normalizeSave(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  async saveData(data: SaveData): Promise<void> {
    this.sdk?.data.setItem(KEY, JSON.stringify(data));
  }

  getLang() {
    const lang = this.sdkLang?.toLowerCase() ?? '';
    if (lang.startsWith('ru')) return 'ru';
    if (lang) return 'en';
    return browserLang();
  }
}
