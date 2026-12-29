import type { Lang } from './save';

export interface LanguageInput {
  /** Language the player picked in settings. Wins over everything else. */
  saved: Lang | null;
  /** Language reported by the platform SDK, if it gave one. */
  sdkLang?: string | null;
  /** navigator.languages, then navigator.language. */
  browserLocales: readonly (string | undefined | null)[];
  /**
   * True on a Russian platform or a Russian site when the locale is missing.
   * Yandex Games, VK and OK count as Russian platforms.
   */
  russianContext: boolean;
}

function tag(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase();
}

/** Russian for ru and ru-*; English for any other known locale. */
export function langFromTag(value: string | null | undefined): Lang | null {
  const locale = tag(value);
  if (!locale) return null;
  return locale === 'ru' || locale.startsWith('ru-') || locale.startsWith('ru_') ? 'ru' : 'en';
}

/**
 * Saved choice, then the platform SDK, then the browser locale.
 * An unknown locale becomes Russian on a Russian platform or site, otherwise English.
 */
export function resolveLanguage(input: LanguageInput): Lang {
  if (input.saved === 'ru' || input.saved === 'en') return input.saved;
  const sdk = langFromTag(input.sdkLang);
  if (sdk) return sdk;
  for (const locale of input.browserLocales) {
    const lang = langFromTag(locale);
    if (lang) return lang;
  }
  return input.russianContext ? 'ru' : 'en';
}

export function isRussianHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host.includes('yandex') ||
    host === 'ya.ru' ||
    host.endsWith('.ya.ru') ||
    host.includes('vk.com') ||
    host.includes('vk.ru') ||
    host.includes('ok.ru') ||
    host.includes('odnoklassniki')
  );
}
