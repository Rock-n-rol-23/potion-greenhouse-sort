import { describe, expect, it } from 'vitest';
import {
  BACKUP_KEY,
  createSave,
  normalizeSave,
  pickSave,
  readSave,
  SAVE_KEY,
  writeSave,
  type KeyValueStorage,
} from '../../src/core/save';

function memory(initial: Record<string, string> = {}): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
}

const blocked: KeyValueStorage = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
};

describe('saves (TECH-04)', () => {
  it('survives a round trip', () => {
    const storage = memory();
    const save = { ...createSave(), level: 12, seeds: 7, letters: [8], meta: [3, 0] };
    expect(writeSave(storage, save)).toBe(true);
    expect(readSave(storage)).toEqual(save);
  });

  it('returns null when there is no save', () => {
    const storage = memory();
    expect(readSave(storage)).toBeNull();
    expect(storage.data.size).toBe(0);
  });

  it('backs up broken JSON and starts over', () => {
    const storage = memory({ [SAVE_KEY]: '{"level": 12, "see' });
    expect(readSave(storage)).toBeNull();
    expect(storage.data.get(BACKUP_KEY)).toBe('{"level": 12, "see');
  });

  it('backs up valid JSON that is not a save', () => {
    const storage = memory({ [SAVE_KEY]: '[1,2,3]' });
    expect(readSave(storage)).toBeNull();
    expect(storage.data.get(BACKUP_KEY)).toBe('[1,2,3]');
  });

  it('works when localStorage throws', () => {
    expect(readSave(blocked)).toBeNull();
    expect(writeSave(blocked, createSave())).toBe(false);
  });

  it('repairs broken fields and keeps the good ones', () => {
    const save = normalizeSave({
      level: 9.7,
      seeds: -5,
      boosters: { undo: 'many', hint: 4 },
      meta: [99, 'x', 3],
      familiars: ['firefly', 'dragon'],
      letters: [8, 9],
      settings: { lang: 'de', music: false },
      lastVisitDate: 'yesterday',
      seenMechanics: ['ice', 'lava'],
      unknown: true,
    })!;
    expect(save).toMatchObject({
      level: 9,
      seeds: 0,
      boosters: { undo: 3, hint: 4, extraFlask: 1 },
      meta: [8, 0],
      familiars: ['firefly'],
      letters: [8],
      lastVisitDate: '',
      seenMechanics: ['ice'],
    });
    expect(save.settings).toMatchObject({ lang: null, music: false, sound: true });
    expect('unknown' in save).toBe(false);
  });
});

describe('merging with the cloud', () => {
  const at = (level: number, updatedAt: number) => ({ ...createSave(), level, updatedAt });

  it('prefers the save with more levels passed', () => {
    expect(pickSave(at(5, 200), at(9, 100))?.level).toBe(9);
    expect(pickSave(at(9, 100), at(5, 200))?.level).toBe(9);
  });

  it('prefers the later save on a tie', () => {
    expect(pickSave(at(5, 100), at(5, 200))?.updatedAt).toBe(200);
    expect(pickSave(at(5, 300), at(5, 200))?.updatedAt).toBe(300);
  });

  it('uses whichever exists', () => {
    expect(pickSave(null, at(3, 1))?.level).toBe(3);
    expect(pickSave(at(3, 1), null)?.level).toBe(3);
    expect(pickSave(null, null)).toBeNull();
  });
});
