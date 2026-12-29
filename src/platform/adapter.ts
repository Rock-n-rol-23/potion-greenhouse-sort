import { isRussianHost, resolveLanguage } from '../core/language';
import type { Lang, SaveData } from '../core/save';

export type PlatformId = 'poki' | 'yandex' | 'crazygames' | 'gamedistribution' | 'vk' | 'ok' | 'local';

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
  /** Raw language from the platform SDK, if it reported one. */
  sdkLang?: string | null;
  /** Platform asks the game to pause (ad, overlay, lost view). */
  onPlatformPause?: (handler: (paused: boolean) => void) => void;
  /** Poki wants gameplayStart on the first player input, not on level load. */
  gameplayStartsOnInput?: boolean;
}

/** Russian when the browser locale is ru or ru-*; otherwise English. Unknown locale stays Russian only on a Russian site. */
export function langFromLocales(locales: readonly (string | undefined | null)[], russianContext = false): Lang {
  return resolveLanguage({ saved: null, browserLocales: locales, russianContext });
}

export function browserLang(): Lang {
  const host = typeof location === 'undefined' ? '' : location.hostname;
  return resolveLanguage({
    saved: null,
    browserLocales: [...(navigator.languages ?? []), navigator.language],
    russianContext: isRussianHost(host),
  });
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
