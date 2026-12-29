import { browserLang, loadScript, type PlatformAdapter } from './adapter';
import type { SaveData } from '../core/save';

interface GdSdk {
  showAd(kind?: string): Promise<void>;
}

declare global {
  interface Window {
    gdsdk?: GdSdk;
    GD_OPTIONS?: {
      gameId: string;
      onEvent: (event: { name: string }) => void;
    };
  }
}

/**
 * Game id is filled by the owner after registering the game.
 * Until then the SDK is not loaded and ads stay off.
 */
const GAME_ID = '';

export class GameDistributionAdapter implements PlatformAdapter {
  readonly id = 'gamedistribution' as const;
  readonly purchasesEnabled = false;
  private pauseHandler: ((paused: boolean) => void) | null = null;
  private rewardedDone = false;
  private waiting: ((ok: boolean) => void) | null = null;

  async init(): Promise<void> {
    if (!GAME_ID) return;
    window.GD_OPTIONS = {
      gameId: GAME_ID,
      onEvent: (event) => this.onEvent(event.name),
    };
    await loadScript('https://html5.api.gamedistribution.com/main.min.js').catch(() => undefined);
  }

  private onEvent(name: string): void {
    if (name === 'SDK_GAME_PAUSE') this.pauseHandler?.(true);
    if (name === 'SDK_GAME_START') {
      this.pauseHandler?.(false);
      this.waiting?.(this.rewardedDone);
      this.waiting = null;
      this.rewardedDone = false;
    }
    if (name === 'SDK_REWARDED_WATCH_COMPLETE') this.rewardedDone = true;
  }

  onPlatformPause(handler: (paused: boolean) => void): void {
    this.pauseHandler = handler;
  }

  loadingFinished(): void {}
  gameplayStart(): void {}
  gameplayStop(): void {}

  private request(rewarded: boolean): Promise<boolean> {
    if (typeof window === 'undefined' || !window.gdsdk?.showAd) return Promise.resolve(false);
    return new Promise((resolve) => {
      this.rewardedDone = false;
      this.waiting = resolve;
      window.gdsdk!.showAd(rewarded ? 'rewarded' : undefined).catch(() => {
        this.waiting = null;
        resolve(false);
      });
    });
  }

  showInterstitial(): Promise<boolean> {
    return this.request(false);
  }

  showRewarded(): Promise<boolean> {
    return this.request(true);
  }

  async loadData(): Promise<SaveData | null> {
    return null;
  }

  async saveData(): Promise<void> {}

  getLang() {
    return browserLang();
  }
}
