import en from './strings.en.json';
import ru from './strings.ru.json';
import type { Lang } from '../core/save';

const TABLES = { ru, en } as const;
export type StringKey = keyof typeof ru;

let current: Lang = 'ru';

export function setLang(lang: Lang): void {
  current = lang;
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}

export function getLang(): Lang {
  return current;
}

export function t(key: StringKey, vars: Record<string, string | number> = {}): string {
  let text: string = TABLES[current][key] ?? TABLES.en[key] ?? key;
  for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value));
  return text;
}

export function localized(ruText: string, enText: string): string {
  return current === 'ru' ? ruText : enText;
}
