import { describe, expect, it } from 'vitest';
import { isRussianHost, langFromTag, resolveLanguage } from '../../src/core/language';

describe('language selection', () => {
  it('keeps the language the player saved', () => {
    expect(
      resolveLanguage({
        saved: 'en',
        sdkLang: 'ru',
        browserLocales: ['ru-RU'],
        russianContext: true,
      }),
    ).toBe('en');
  });

  it('takes Russian from a ru locale and from the Yandex SDK', () => {
    expect(langFromTag('ru-RU')).toBe('ru');
    expect(langFromTag('ru')).toBe('ru');
    expect(
      resolveLanguage({
        saved: null,
        sdkLang: 'ru',
        browserLocales: ['en-US'],
        russianContext: false,
      }),
    ).toBe('ru');
  });

  it('uses English for a non-Russian locale', () => {
    expect(
      resolveLanguage({
        saved: null,
        sdkLang: 'en',
        browserLocales: ['ru-RU'],
        russianContext: true,
      }),
    ).toBe('en');
    expect(
      resolveLanguage({
        saved: null,
        browserLocales: ['de-DE'],
        russianContext: true,
      }),
    ).toBe('en');
  });

  it('defaults to Russian when the locale is unknown on a Russian platform', () => {
    expect(
      resolveLanguage({
        saved: null,
        sdkLang: '',
        browserLocales: [],
        russianContext: true,
      }),
    ).toBe('ru');
    expect(
      resolveLanguage({
        saved: null,
        browserLocales: [undefined],
        russianContext: false,
      }),
    ).toBe('en');
  });

  it('recognises Russian hosts', () => {
    expect(isRussianHost('yandex.ru')).toBe(true);
    expect(isRussianHost('games.yandex.com')).toBe(true);
    expect(isRussianHost('vk.com')).toBe(true);
    expect(isRussianHost('ok.ru')).toBe(true);
    expect(isRussianHost('rock-n-rol-23.github.io')).toBe(false);
  });
});
