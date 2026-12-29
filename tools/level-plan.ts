/**
 * Design plan for the generated levels 11–72: size, difficulty wave and mechanics.
 * The generator searches for a board that fits a row; to change a level, edit its row and run
 * `npm run gen:levels`.
 *
 * Wave (spec 8.1), counted from level 6: easy → easy → medium → easy → hard. Every 10th level from
 * 20 on is superhard. The levels that introduce a mechanic (18, 32, 46) are always easy.
 */

import type { Difficulty } from '../src/core/state';

export interface PlanRow {
  id: number;
  difficulty: Difficulty;
  colors: number;
  empties: number;
  hidden?: number;
  curtains?: number;
  ice?: number;
  fixedEmpty?: number;
  fixedFull?: number;
  /** Share of wins a casual player should get without undo (see src/core/playtest.ts). */
  winRate: number;
}

type Extras = Omit<PlanRow, 'id' | 'difficulty' | 'colors' | 'empties' | 'winRate'>;

const E: Difficulty = 'easy';
const M: Difficulty = 'medium';
const H: Difficulty = 'hard';
const X: Difficulty = 'superhard';

const row = (
  id: number,
  difficulty: Difficulty,
  colors: number,
  empties: number,
  winRate: number,
  extras: Extras = {},
): PlanRow => ({ id, difficulty, colors, empties, winRate, ...extras });

export const LEVEL_PLAN: readonly PlanRow[] = [
  // 11–17: hidden layers.
  row(11, E, 5, 2, 1.0),
  row(12, E, 6, 2, 0.95, { hidden: 4 }),
  row(13, M, 6, 2, 0.75, { hidden: 8 }),
  row(14, E, 6, 2, 0.95),
  row(15, H, 7, 2, 0.45, { hidden: 8 }),
  row(16, E, 6, 2, 0.95, { hidden: 3 }),
  row(17, E, 7, 2, 0.9),
  // 18–31: curtains.
  row(18, E, 6, 2, 0.95, { curtains: 1 }),
  row(19, E, 6, 2, 0.9, { curtains: 1, hidden: 3 }),
  row(20, X, 8, 2, 0.28, { curtains: 1, hidden: 5 }),
  row(21, E, 6, 2, 0.95),
  row(22, E, 7, 2, 0.88, { curtains: 1 }),
  row(23, M, 7, 2, 0.6, { curtains: 2 }),
  row(24, E, 7, 2, 0.88, { hidden: 12 }),
  row(25, H, 8, 1, 0.3, { hidden: 4 }),
  row(26, E, 6, 2, 0.92, { curtains: 1 }),
  row(27, E, 8, 2, 0.88),
  row(28, M, 8, 2, 0.55, { curtains: 1, hidden: 8 }),
  row(29, E, 7, 2, 0.86, { curtains: 1, hidden: 3 }),
  row(30, X, 8, 2, 0.2, { curtains: 2, hidden: 6 }),
  row(31, E, 6, 2, 0.95, { hidden: 6 }),
  // 32–45: ice.
  row(32, E, 7, 2, 0.95, { ice: 1 }),
  row(33, M, 7, 2, 0.6, { ice: 1, hidden: 4 }),
  row(34, E, 8, 2, 0.86, { ice: 1 }),
  row(35, H, 8, 1, 0.28, { ice: 1 }),
  row(36, E, 7, 2, 0.92, { curtains: 1 }),
  row(37, E, 8, 2, 0.84, { ice: 1, hidden: 4 }),
  row(38, M, 8, 2, 0.5, { ice: 1, curtains: 1 }),
  row(39, E, 8, 2, 0.84, { hidden: 10 }),
  row(40, X, 9, 2, 0.18, { ice: 2, hidden: 6 }),
  row(41, E, 7, 2, 0.92),
  row(42, E, 8, 2, 0.84, { ice: 2 }),
  row(43, M, 9, 2, 0.5, { curtains: 2, hidden: 4 }),
  row(44, E, 8, 2, 0.82, { ice: 1, curtains: 1 }),
  row(45, H, 9, 1, 0.24, { hidden: 6 }),
  // 46–72: fixed flasks, then everything together.
  row(46, E, 8, 1, 0.92, { fixedEmpty: 1 }),
  row(47, E, 8, 2, 0.88, { fixedFull: 1 }),
  row(48, M, 9, 1, 0.5, { fixedEmpty: 1, hidden: 4 }),
  row(49, E, 8, 2, 0.84, { ice: 1, hidden: 4 }),
  row(50, X, 10, 2, 0.15, { fixedFull: 2, curtains: 1, hidden: 6 }),
  row(51, E, 8, 2, 0.92, { fixedFull: 1 }),
  row(52, E, 9, 2, 0.82, { curtains: 1, hidden: 6 }),
  row(53, M, 9, 1, 0.48, { fixedEmpty: 1, ice: 1 }),
  row(54, E, 9, 2, 0.82, { hidden: 8 }),
  row(55, H, 9, 1, 0.22, { fixedFull: 1, curtains: 1 }),
  row(56, E, 8, 2, 0.9, { ice: 1 }),
  row(57, E, 9, 1, 0.8, { fixedEmpty: 1 }),
  row(58, M, 10, 2, 0.46, { curtains: 2, hidden: 6 }),
  row(59, E, 9, 2, 0.8, { fixedFull: 1, ice: 1 }),
  row(60, X, 10, 1, 0.12, { fixedEmpty: 1, hidden: 6 }),
  row(61, E, 8, 2, 0.92, { hidden: 6 }),
  row(62, E, 9, 2, 0.8, { ice: 2, hidden: 3 }),
  row(63, M, 10, 2, 0.45, { fixedEmpty: 1, curtains: 2, hidden: 6 }),
  row(64, E, 10, 2, 0.8, { curtains: 1 }),
  row(65, H, 10, 1, 0.18, { fixedEmpty: 1, ice: 1 }),
  row(66, E, 9, 2, 0.88, { hidden: 8 }),
  row(67, E, 10, 2, 0.78, { fixedFull: 2 }),
  row(68, M, 10, 2, 0.42, { ice: 2, hidden: 8 }),
  row(69, E, 10, 2, 0.78, { curtains: 1, ice: 1 }),
  row(70, X, 10, 2, 0.1, { fixedEmpty: 1, curtains: 2, ice: 2, hidden: 8 }),
  row(71, E, 9, 2, 0.9, { hidden: 4 }),
  // Finale: every mechanic at once, but gentle.
  row(72, E, 10, 2, 0.8, { fixedFull: 1, curtains: 1, ice: 1, hidden: 4 }),
];

/** Shortest solution length by label (spec 8.1). */
export const LENGTH_RANGE: Record<Difficulty, readonly [number, number]> = {
  tutorial: [1, 8],
  easy: [8, 16],
  medium: [14, 24],
  hard: [20, 32],
  superhard: [26, 40],
};

export interface SizeRange {
  from: number;
  to: number;
  flasks: readonly [number, number];
  colors: readonly [number, number];
  empties: readonly [number, number];
  mechanics: readonly string[];
}

/** Board size by level (spec 8.2). Fixed empty flasks do not count as empty ones. */
export const SIZE_RANGES: readonly SizeRange[] = [
  { from: 1, to: 1, flasks: [2, 2], colors: [1, 1], empties: [0, 0], mechanics: [] },
  { from: 2, to: 2, flasks: [3, 3], colors: [2, 2], empties: [0, 1], mechanics: [] },
  { from: 3, to: 5, flasks: [4, 6], colors: [3, 4], empties: [1, 2], mechanics: [] },
  { from: 6, to: 7, flasks: [6, 7], colors: [4, 5], empties: [2, 2], mechanics: [] },
  { from: 8, to: 17, flasks: [7, 9], colors: [5, 7], empties: [2, 2], mechanics: ['hidden'] },
  {
    from: 18,
    to: 31,
    flasks: [8, 10],
    colors: [6, 8],
    empties: [1, 2],
    mechanics: ['hidden', 'curtain'],
  },
  {
    from: 32,
    to: 45,
    flasks: [9, 11],
    colors: [7, 9],
    empties: [1, 2],
    mechanics: ['hidden', 'curtain', 'ice'],
  },
  {
    from: 46,
    to: 72,
    flasks: [10, 13],
    colors: [8, 10],
    empties: [1, 2],
    mechanics: ['hidden', 'curtain', 'ice', 'fixed'],
  },
];

export const INTRO_LEVELS = { hidden: 8, curtain: 18, ice: 32, fixed: 46 } as const;

/** Label a level must have by the wave rule. */
export function expectedDifficulty(id: number): Difficulty {
  if (id <= 5) return 'tutorial';
  if (Object.values(INTRO_LEVELS).includes(id as 8)) return 'easy';
  // Level 10 stays "hard": 7 colours, the most this range allows, cannot give 26+ moves.
  if (id % 10 === 0) return id === 10 ? 'hard' : 'superhard';
  return (['easy', 'easy', 'medium', 'easy', 'hard'] as const)[(id - 6) % 5]!;
}
