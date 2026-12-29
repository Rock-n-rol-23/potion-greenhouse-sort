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

/** Russian when the browser locale is ru or ru-*; otherwise English. */
export function langFromLocales(locales: readonly (string | undefined | null)[]): Lang {
  const primary = locales.find((item) => !!item);
  if (!primary) return 'ru';
  return primary.toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

export function browserLang(): Lang {
  return langFromLocales([...(navigator.languages ?? []), navigator.language]);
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
