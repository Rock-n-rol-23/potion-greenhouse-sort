/** Access to campaign levels, including the endless ones after the last level. */

import data from '../config/levels.json';
import { pickPalette, recolor } from './generator';
import { mixSeed, Rng } from './rng';
import { boardColors, type LevelDef, type LevelsFile } from './state';

export const LEVELS = (data as LevelsFile).levels;
export const LAST_LEVEL = LEVELS.length;

/** The endless part repeats the last 40 levels, so the difficulty wave stays in phase. */
const ENDLESS_SPAN = 40;

/**
 * Levels after the last one are the late levels in other colours.
 * Renaming colours does not change the solution, so they stay solvable.
 */
export function getLevel(id: number): LevelDef {
  if (id <= LAST_LEVEL) return LEVELS[Math.max(1, id) - 1]!;
  const base = LEVELS[LAST_LEVEL - ENDLESS_SPAN + ((id - LAST_LEVEL - 1) % ENDLESS_SPAN)]!;
  const rng = new Rng(mixSeed(base.seed, id));
  const colors = boardColors(base.flasks);
  const palette = pickPalette(rng, colors.length);
  // recolor() expects colours numbered from 1.
  const numbered = base.flasks.map((f) => ({
    ...f,
    layers: f.layers.map((c) => colors.indexOf(c) + 1),
    curtain: f.curtain ? colors.indexOf(f.curtain) + 1 : 0,
    fixedColor: f.fixedColor ? colors.indexOf(f.fixedColor) + 1 : 0,
  }));
  return { ...base, id, handcrafted: false, flasks: recolor(numbered, palette) };
}
