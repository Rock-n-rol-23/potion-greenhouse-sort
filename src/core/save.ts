/**
 * Save data: format, validation, migration, merge with the cloud copy.
 * Storage is injected, so the module works in tests and with a blocked localStorage.
 */

import balance from '../config/balance.json';
import meta from '../config/meta.json';
import { MECHANIC_IDS, type MechanicId } from './state';

export const SAVE_KEY = 'pgs_save_v1';
export const BACKUP_KEY = 'pgs_save_backup';
export const SAVE_VERSION = 1;

export type BoosterId = 'undo' | 'hint' | 'extraFlask';
export const BOOSTER_IDS: readonly BoosterId[] = ['undo', 'hint', 'extraFlask'];
export type Lang = 'ru' | 'en';

export interface Settings {
  /** null = the player has not chosen, use the platform language. */
  lang: Lang | null;
  music: boolean;
  sound: boolean;
  vibration: boolean;
  symbols: boolean;
}

export interface SaveData {
  version: number;
  /** Next campaign level to play. */
  level: number;
  seeds: number;
  boosters: Record<BoosterId, number>;
  /** Greenhouse steps bought, by zone. */
  meta: number[];
  familiars: string[];
  /** `afterLevel` of the letters that were opened. */
  letters: number[];
  streak: number;
  /** Day of the last streak reward, YYYY-MM-DD. */
  lastVisitDate: string;
  dailyDoneDate: string;
  settings: Settings;
  seenMechanics: MechanicId[];
  /** Last level whose chest was opened. */
  chestLevel: number;
  homeSeen: boolean;
  /** "No ads" from the demo shop. */
  noAds: boolean;
  updatedAt: number;
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function createSave(): SaveData {
  return {
    version: SAVE_VERSION,
    level: 1,
    seeds: 0,
    boosters: { ...balance.startBoosters },
    meta: meta.zones.map(() => 0),
    familiars: [],
    letters: [],
    streak: 0,
    lastVisitDate: '',
    dailyDoneDate: '',
    settings: { lang: null, music: true, sound: true, vibration: true, symbols: false },
    seenMechanics: [],
    chestLevel: 0,
    homeSeen: false,
    noAds: false,
    updatedAt: 0,
  };
}

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

const count = (v: unknown, fallback: number, min = 0): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.floor(v)) : fallback;

const flag = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);

const date = (v: unknown): string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';

/**
 * Turns anything that was parsed from JSON into a valid save. Unknown fields are dropped, broken
 * ones fall back to defaults. Returns null when it is not a save at all.
 */
export function normalizeSave(raw: unknown): SaveData | null {
  if (!isObject(raw) || typeof raw.level !== 'number') return null;
  const base = createSave();
  const boosters = isObject(raw.boosters) ? raw.boosters : {};
  const settings = isObject(raw.settings) ? raw.settings : {};
  const steps = Array.isArray(raw.meta) ? raw.meta : [];
  const perZone = meta.zones.map((z) => meta.steps.filter((s) => s.zone === z.id).length);
  return {
    version: SAVE_VERSION,
    level: count(raw.level, 1, 1),
    seeds: count(raw.seeds, 0),
    boosters: {
      undo: count(boosters.undo, base.boosters.undo),
      hint: count(boosters.hint, base.boosters.hint),
      extraFlask: count(boosters.extraFlask, base.boosters.extraFlask),
    },
    meta: perZone.map((max, i) => Math.min(max, count(steps[i], 0))),
    familiars: Array.isArray(raw.familiars)
      ? meta.familiars.map((f) => f.id).filter((id) => (raw.familiars as unknown[]).includes(id))
      : [],
    letters: Array.isArray(raw.letters)
      ? meta.letters.map((l) => l.afterLevel).filter((n) => (raw.letters as unknown[]).includes(n))
      : [],
    streak: count(raw.streak, 0),
    lastVisitDate: date(raw.lastVisitDate),
    dailyDoneDate: date(raw.dailyDoneDate),
    settings: {
      lang: settings.lang === 'ru' || settings.lang === 'en' ? settings.lang : null,
      music: flag(settings.music, true),
      sound: flag(settings.sound, true),
      vibration: flag(settings.vibration, true),
      symbols: flag(settings.symbols, false),
    },
    seenMechanics: Array.isArray(raw.seenMechanics)
      ? MECHANIC_IDS.filter((m) => (raw.seenMechanics as unknown[]).includes(m))
      : [],
    chestLevel: count(raw.chestLevel, 0),
    homeSeen: flag(raw.homeSeen, false),
    noAds: flag(raw.noAds, false),
    updatedAt: count(raw.updatedAt, 0),
  };
}

/** More levels passed wins; on a tie the later save wins. */
export function pickSave(a: SaveData | null, b: SaveData | null): SaveData | null {
  if (!a || !b) return a ?? b;
  if (a.level !== b.level) return a.level > b.level ? a : b;
  return b.updatedAt > a.updatedAt ? b : a;
}

/** Reads the save. A broken one is copied to a backup key and replaced with null. */
export function readSave(storage: KeyValueStorage): SaveData | null {
  let text: string | null = null;
  try {
    text = storage.getItem(SAVE_KEY);
    if (text === null) return null;
    const save = normalizeSave(JSON.parse(text));
    if (save) return save;
  } catch {
    // Unreadable storage or malformed JSON: fall through to the backup.
  }
  if (text !== null) {
    try {
      storage.setItem(BACKUP_KEY, text);
    } catch {
      // Storage is full or blocked; losing the backup must not stop the game.
    }
  }
  return null;
}

export function writeSave(storage: KeyValueStorage, save: SaveData): boolean {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
