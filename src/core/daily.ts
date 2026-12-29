/** Day streak and the daily challenge. Dates are local calendar days, YYYY-MM-DD. */

import balance from '../config/balance.json';
import meta from '../config/meta.json';
import { grant, type Reward } from './economy';
import { generateFlasks, pickPalette, recolor, type GenSpec } from './generator';
import { hashString, mixSeed, Rng } from './rng';
import type { SaveData } from './save';
import { solve } from './solver';
import { createBoard, type LevelDef } from './state';

export function dateKey(d: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Whole days from a to b; negative when b is earlier. */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

export const STREAK_REWARDS: readonly Reward[] = meta.streakRewards;

/**
 * Streak the player will have after claiming today's reward, or null when nothing is due:
 * already claimed today, or the clock was turned back.
 */
export function pendingStreak(save: SaveData, today: string): number | null {
  if (save.lastVisitDate === '') return 1;
  const gap = daysBetween(save.lastVisitDate, today);
  if (gap <= 0) return null;
  return gap === 1 ? save.streak + 1 : 1;
}

export function streakReward(streak: number): Reward {
  return STREAK_REWARDS[(streak - 1) % STREAK_REWARDS.length]!;
}

export function claimStreak(save: SaveData, today: string): { streak: number; reward: Reward } | null {
  const streak = pendingStreak(save, today);
  if (streak === null) return null;
  const reward = streakReward(streak);
  save.streak = streak;
  save.lastVisitDate = today;
  grant(save, reward);
  return { streak, reward };
}

export function isDailyUnlocked(save: SaveData): boolean {
  return save.level >= balance.dailyFromLevel;
}

export function isDailyDone(save: SaveData, today: string): boolean {
  return save.dailyDoneDate === today;
}

const DAILY_ATTEMPTS = 60;
const DAILY_MIN_MOVES = 15;

/**
 * The same level for everyone on the same day. The board grows towards the weekend.
 * Only hidden layers are used: every player who can open the daily already knows them.
 */
export function dailyLevel(today: string): LevelDef {
  const seed = hashString(`daily:${today}`);
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const colors = [8, 6, 7, 7, 7, 8, 8][weekday]!;
  const hidden = [8, 4, 0, 6, 10, 4, 6][weekday]!;
  const spec: GenSpec = {
    colors,
    empties: 2,
    minRuns: Math.round(colors * 2.9),
    maxRuns: Math.round(colors * 3.6),
    looseness: 1,
    hidden,
    curtains: 0,
    ice: 0,
    fixedEmpty: 0,
    fixedFull: 0,
  };
  for (let attempt = 0; ; attempt++) {
    const rng = new Rng(mixSeed(seed, attempt));
    const flasks = generateFlasks(rng, spec);
    if (!flasks) continue;
    const solution = solve(createBoard(flasks), { maxStates: 200_000 });
    if (solution.status !== 'solved') continue;
    const length = solution.moves.length;
    if (length < DAILY_MIN_MOVES && attempt < DAILY_ATTEMPTS) continue;
    return {
      id: 0,
      difficulty: 'medium',
      seed,
      handcrafted: false,
      mechanics: hidden > 0 ? ['hidden'] : [],
      flasks: recolor(flasks, pickPalette(rng, colors)),
      solutionLength: length,
      par: length + 3,
    };
  }
}
