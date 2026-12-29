import { browserLang, type PlatformAdapter } from './adapter';
import { normalizeSave, type SaveData } from '../core/save';

const CLOUD = 'pgs_cloud_local';

/** GitHub Pages and local play. Ads are off unless demo mode draws them. */
export class LocalAdapter implements PlatformAdapter {
  readonly id = 'local' as const;
  readonly purchasesEnabled = true;

  async init(): Promise<void> {}
  loadingFinished(): void {}
  gameplayStart(): void {}
  gameplayStop(): void {}
  async showInterstitial(): Promise<boolean> {
    return false;
  }
  async showRewarded(): Promise<boolean> {
    return false;
  }
  async loadData(): Promise<SaveData | null> {
    try {
      const raw = localStorage.getItem(CLOUD);
      return raw ? normalizeSave(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  }
  async saveData(data: SaveData): Promise<void> {
    try {
      localStorage.setItem(CLOUD, JSON.stringify(data));
    } catch {
      // Ignore quota errors; the main save already went to localStorage.
    }
  }
  getLang() {
    return browserLang();
  }
}
