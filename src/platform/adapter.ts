import type { Lang, SaveData } from '../core/save';

export type PlatformId = 'poki' | 'yandex' | 'crazygames' | 'local';

export interface PlatformAdapter {
  id: PlatformId;
  init(): Promise<void>;
  loadingFinished(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  showInterstitial(): Promise<boolean>;
  /** true = the reward was earned. */
  showRewarded(): Promise<boolean>;
  loadData(): Promise<SaveData | null>;
  saveData(data: SaveData): Promise<void>;
  getLang(): Lang;
  purchasesEnabled: boolean;
  /** CrazyGames can force mute from its own settings. */
  forcedMute?: boolean;
}

export function browserLang(): Lang {
  const lang = (navigator.language || 'en').toLowerCase();
  return lang.startsWith('ru') ? 'ru' : 'en';
}

export function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const el = document.createElement('script');
    el.src = src;
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(el);
  });
}
