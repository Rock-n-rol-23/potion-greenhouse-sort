import { describe, expect, it } from 'vitest';
import {
  claimStreak,
  dailyLevel,
  dateKey,
  daysBetween,
  isDailyDone,
  isDailyUnlocked,
  pendingStreak,
  STREAK_REWARDS,
} from '../../src/core/daily';
import { createSave } from '../../src/core/save';
import { solve } from '../../src/core/solver';
import { createBoard } from '../../src/core/state';

describe('dates', () => {
  it('uses the local calendar day', () => {
    expect(dateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('counts days across months, years and daylight saving changes', () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2);
    expect(daysBetween('2026-05-02', '2026-05-01')).toBe(-1);
  });
});

describe('day streak (META-06)', () => {
  it('has 7 rewards', () => {
    expect(STREAK_REWARDS).toHaveLength(7);
  });

  it('starts at 1 and grows day by day', () => {
    const save = createSave();
    expect(claimStreak(save, '2026-12-28')?.streak).toBe(1);
    expect(claimStreak(save, '2026-12-29')?.streak).toBe(2);
    expect(claimStreak(save, '2026-12-30')?.streak).toBe(3);
    expect(save.lastVisitDate).toBe('2026-12-30');
  });

  it('pays once a day', () => {
    const save = createSave();
    claimStreak(save, '2026-12-28');
    const seeds = save.seeds;
    expect(pendingStreak(save, '2026-12-28')).toBeNull();
    expect(claimStreak(save, '2026-12-28')).toBeNull();
    expect(save.seeds).toBe(seeds);
  });

  it('resets after a missed day but keeps everything else', () => {
    const save = createSave();
    claimStreak(save, '2026-12-01');
    claimStreak(save, '2026-12-02');
    save.seeds = 40;
    save.level = 20;
    expect(claimStreak(save, '2026-12-04')?.streak).toBe(1);
    expect(save.seeds).toBe(40 + (STREAK_REWARDS[0]!.seeds ?? 0));
    expect(save.level).toBe(20);
  });

  it('ignores a clock that was turned back', () => {
    const save = createSave();
    claimStreak(save, '2026-12-10');
    claimStreak(save, '2026-12-11');
    expect(claimStreak(save, '2026-12-05')).toBeNull();
    expect(save).toMatchObject({ streak: 2, lastVisitDate: '2026-12-11' });
  });

  it('repeats the cycle after a week', () => {
    const save = createSave();
    const rewards = Array.from(
      { length: 8 },
      (_, i) => claimStreak(save, `2026-12-${String(i + 1).padStart(2, '0')}`)!.reward,
    );
    expect(rewards.slice(0, 7)).toEqual(STREAK_REWARDS);
    expect(rewards[7]).toEqual(STREAK_REWARDS[0]);
    expect(save.streak).toBe(8);
  });
});

describe('daily challenge (META-07)', () => {
  it('opens at level 10', () => {
    const save = createSave();
    save.level = 9;
    expect(isDailyUnlocked(save)).toBe(false);
    save.level = 10;
    expect(isDailyUnlocked(save)).toBe(true);
  });

  it('is available once a day', () => {
    const save = createSave();
    save.dailyDoneDate = '2026-12-28';
    expect(isDailyDone(save, '2026-12-28')).toBe(true);
    expect(isDailyDone(save, '2026-12-29')).toBe(false);
  });

  it('is the same for the same date and different for the next one', () => {
    expect(dailyLevel('2026-12-28')).toEqual(dailyLevel('2026-12-28'));
    expect(dailyLevel('2026-12-28').flasks).not.toEqual(dailyLevel('2026-12-29').flasks);
  });

  it('is solvable on every day of two years', () => {
    const start = Date.UTC(2026, 11, 1);
    for (let i = 0; i < 730; i++) {
      const day = new Date(start + i * 86_400_000).toISOString().slice(0, 10);
      const level = dailyLevel(day);
      const { status, moves } = solve(createBoard(level.flasks));
      expect(status, day).toBe('solved');
      expect(moves.length, day).toBe(level.solutionLength);
      expect(moves.length, day).toBeGreaterThanOrEqual(12);
    }
  });
});
