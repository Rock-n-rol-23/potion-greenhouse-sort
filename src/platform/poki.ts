import { browserLang, loadScript, type PlatformAdapter } from './adapter';
import type { SaveData } from '../core/save';

interface PokiSdk {
  init(): Promise<void>;
  gameLoadingFinished(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  commercialBreak(): Promise<void>;
  rewardedBreak(): Promise<boolean>;
}

declare global {
  interface Window {
    PokiSDK?: PokiSdk;
  }
}

export class PokiAdapter implements PlatformAdapter {
  readonly id = 'poki' as const;
  readonly purchasesEnabled = false;
  readonly gameplayStartsOnInput = true;
  private playing = false;

  async init(): Promise<void> {
    if (!window.PokiSDK) {
      await loadScript('https://game-cdn.poki.com/scripts/v2/poki-sdk.js').catch(() => undefined);
    }
    await window.PokiSDK?.init().catch(() => undefined);
  }

  loadingFinished(): void {
    window.PokiSDK?.gameLoadingFinished();
  }

  gameplayStart(): void {
    if (this.playing) return;
    this.playing = true;
    window.PokiSDK?.gameplayStart();
  }

  gameplayStop(): void {
    if (!this.playing) return;
    this.playing = false;
    window.PokiSDK?.gameplayStop();
  }

  async showInterstitial(): Promise<boolean> {
    if (!window.PokiSDK) return false;
    await window.PokiSDK.commercialBreak();
    return true;
  }

  async showRewarded(): Promise<boolean> {
    if (!window.PokiSDK) return false;
    return window.PokiSDK.rewardedBreak();
  }

  async loadData(): Promise<SaveData | null> {
    return null;
  }

  async saveData(): Promise<void> {}

  getLang() {
    return browserLang();
  }
}
