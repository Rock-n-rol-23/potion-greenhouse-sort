import { describe, expect, it } from 'vitest';
import { langFromLocales } from '../../src/platform/adapter';

describe('browser language', () => {
  it('uses Russian when the locale is ru', () => {
    expect(langFromLocales(['ru'])).toBe('ru');
    expect(langFromLocales(['ru-RU'])).toBe('ru');
    expect(langFromLocales(['RU-ru'])).toBe('ru');
  });

  it('uses English for other locales', () => {
    expect(langFromLocales(['en-US'])).toBe('en');
    expect(langFromLocales(['de-DE'])).toBe('en');
  });

  it('falls back to Russian only on a Russian site when the browser reports no locale', () => {
    expect(langFromLocales([], true)).toBe('ru');
    expect(langFromLocales([undefined, null], true)).toBe('ru');
    expect(langFromLocales([], false)).toBe('en');
  });
});
