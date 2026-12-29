/** Checks src/config/levels.json against sections 7, 8 and 14 of the spec. `npm run validate`. */

import { fileURLToPath } from 'node:url';
import levelsFile from '../src/config/levels.json';
import { fixedColorsAreReachable, PALETTE_SIZE } from '../src/core/generator';
import { hasEarlyDeadlock } from '../src/core/playtest';
import { solve } from '../src/core/solver';
import {
  boardColors,
  createBoard,
  isComplete,
  MECHANIC_IDS,
  type LevelDef,
  type LevelsFile,
} from '../src/core/state';
import { usedMechanics } from './generate-levels';
import { expectedDifficulty, INTRO_LEVELS, LENGTH_RANGE, SIZE_RANGES } from './level-plan';

const MIN_LEVELS = 72;
const HANDCRAFTED_UP_TO = 10;

const within = (value: number, [lo, hi]: readonly [number, number]): boolean =>
  value >= lo && value <= hi;

const isHard = (level: LevelDef | undefined): boolean =>
  level?.difficulty === 'hard' || level?.difficulty === 'superhard';

function checkFlasks(level: LevelDef): string[] {
  const errors: string[] = [];
  const amounts = new Map<number, number>();
  level.flasks.forEach((f, i) => {
    const where = `flask ${i}`;
    if (f.capacity !== 4) errors.push(`${where}: capacity must be 4 in the MVP`);
    if (f.layers.length > f.capacity) errors.push(`${where}: more layers than capacity`);
    if (f.hidden && f.hidden.length > f.layers.length) errors.push(`${where}: hidden is too long`);
    if (f.hidden?.[f.layers.length - 1]) errors.push(`${where}: the top layer cannot be hidden`);
    for (const c of f.layers) {
      if (!Number.isInteger(c) || c < 1 || c > PALETTE_SIZE) errors.push(`${where}: colour ${c}`);
      amounts.set(c, (amounts.get(c) ?? 0) + 1);
    }
    if (f.curtain) {
      if (f.layers.includes(f.curtain)) {
        errors.push(`${where}: the curtain needs a colour that is locked behind it`);
      }
      if (f.frozen) errors.push(`${where}: curtain and ice on the same flask`);
    }
  });
  for (const [color, n] of amounts) {
    if (n !== 4) errors.push(`colour ${color}: ${n} layers instead of 4`);
  }
  for (const f of level.flasks) {
    if (f.curtain && !amounts.has(f.curtain)) errors.push(`curtain colour ${f.curtain} is absent`);
  }
  if (!fixedColorsAreReachable(level.flasks)) errors.push('fixed colour is absent on the board');
  if (createBoard(level.flasks).flasks.some(isComplete)) errors.push('starts with a finished flask');
  return errors;
}

function checkRanges(level: LevelDef): string[] {
  const errors: string[] = [];
  const range = SIZE_RANGES.find((r) => level.id >= r.from && level.id <= r.to);
  if (!range) return [`no size range for level ${level.id}`];
  const colors = boardColors(level.flasks).length;
  const empties = level.flasks.filter((f) => f.layers.length === 0 && !f.fixedColor).length;
  if (!within(level.flasks.length, range.flasks)) errors.push(`${level.flasks.length} flasks`);
  if (!within(colors, range.colors)) errors.push(`${colors} colours`);
  if (!within(empties, range.empties)) errors.push(`${empties} empty flasks`);
  for (const m of level.mechanics) {
    if (!range.mechanics.includes(m)) errors.push(`${m} appears too early`);
  }
  if (!within(level.solutionLength, LENGTH_RANGE[level.difficulty])) {
    errors.push(`${level.solutionLength} moves is out of range for ${level.difficulty}`);
  }
  return errors;
}

function checkIntro(level: LevelDef, all: readonly LevelDef[]): string[] {
  const errors: string[] = [];
  for (const mechanic of MECHANIC_IDS) {
    if (INTRO_LEVELS[mechanic] !== level.id) continue;
    const instances = level.flasks.filter((f) =>
      mechanic === 'hidden'
        ? f.hidden?.some(Boolean)
        : mechanic === 'curtain'
          ? f.curtain
          : mechanic === 'ice'
            ? f.frozen
            : f.fixedColor,
    ).length;
    if (instances !== 1) errors.push(`introduces ${mechanic} with ${instances} flasks, expected 1`);
    if (level.mechanics.length !== 1) errors.push(`introduces ${mechanic} along with others`);
    if (all.some((l) => l.id < level.id && l.mechanics.includes(mechanic))) {
      errors.push(`${mechanic} was used before its intro level`);
    }
    for (const near of [all[level.id - 2], all[level.id]]) {
      if (near && near.solutionLength < level.solutionLength) {
        errors.push(`intro level is longer than level ${near.id}`);
      }
    }
  }
  return errors;
}

function checkWave(level: LevelDef, previous: LevelDef | undefined): string[] {
  const errors: string[] = [];
  const expected = expectedDifficulty(level.id);
  if (level.difficulty !== expected) errors.push(`label ${level.difficulty}, expected ${expected}`);
  if (isHard(level) && isHard(previous)) errors.push('two hard levels in a row');
  if (previous?.difficulty === 'superhard' && level.difficulty !== 'easy') {
    errors.push('a superhard level must be followed by an easy one');
  }
  return errors;
}

export function validateLevels(file: LevelsFile): string[] {
  const { levels } = file;
  const errors: string[] = [];
  if (levels.length < MIN_LEVELS) errors.push(`only ${levels.length} levels`);
  for (const m of MECHANIC_IDS) {
    if (!levels.some((l) => l.mechanics.includes(m))) errors.push(`no level uses ${m}`);
  }

  levels.forEach((level, i) => {
    const own: string[] = [];
    if (level.id !== i + 1) own.push(`id ${level.id} at position ${i + 1}`);
    if (level.seed !== 1000 + level.id) own.push('seed must be 1000 + id');
    if (level.handcrafted !== level.id <= HANDCRAFTED_UP_TO) own.push('wrong handcrafted flag');
    if (level.par !== level.solutionLength + 3) own.push('par must be solutionLength + 3');
    if (JSON.stringify(level.mechanics) !== JSON.stringify(usedMechanics(level.flasks))) {
      own.push('mechanics do not match the flasks');
    }
    own.push(...checkFlasks(level), ...checkRanges(level), ...checkIntro(level, levels));
    own.push(...checkWave(level, levels[i - 1]));

    const board = createBoard(level.flasks);
    const solution = solve(board);
    if (solution.status !== 'solved') own.push(`solver: ${solution.status}`);
    else if (solution.moves.length !== level.solutionLength) {
      own.push(`shortest solution is ${solution.moves.length}, file says ${level.solutionLength}`);
    }
    if (level.id <= 20 && hasEarlyDeadlock(board)) own.push('deadlock within the first 2 moves');
    errors.push(...own.map((e) => `level ${level.id}: ${e}`));
  });
  return errors;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = levelsFile as LevelsFile;
  const errors = validateLevels(file);
  if (errors.length > 0) {
    console.error(errors.join('\n'));
    process.exit(1);
  }
  const labels = file.levels.reduce<Record<string, number>>((acc, l) => {
    acc[l.difficulty] = (acc[l.difficulty] ?? 0) + 1;
    return acc;
  }, {});
  console.log(`OK: ${file.levels.length} levels`, labels);
}
