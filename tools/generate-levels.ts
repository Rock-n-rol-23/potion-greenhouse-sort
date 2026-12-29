/**
 * Generates src/config/levels.json and docs/levels.md.
 *
 *   npm run gen:levels                 all levels
 *   npm run gen:levels -- --check 12 33   regenerate these levels and compare with the file
 *
 * The output depends only on the code and on seed = 1000 + level id.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  countRuns,
  generateFlasks,
  pickPalette,
  recolor,
  type GenSpec,
} from '../src/core/generator';
import { casualWinRate, countBottlenecks, hasEarlyDeadlock } from '../src/core/playtest';
import { mixSeed, Rng } from '../src/core/rng';
import { solve } from '../src/core/solver';
import {
  boardColors,
  createBoard,
  MECHANIC_IDS,
  type FlaskDef,
  type LevelDef,
  type LevelsFile,
  type MechanicId,
} from '../src/core/state';
import { HANDCRAFTED } from './handcrafted-levels';
import { INTRO_LEVELS, LENGTH_RANGE, LEVEL_PLAN, type PlanRow } from './level-plan';

const LEVELS_PATH = fileURLToPath(new URL('../src/config/levels.json', import.meta.url));
const REPORT_PATH = fileURLToPath(new URL('../docs/levels.md', import.meta.url));

const MAX_ATTEMPTS = 20_000;
const CANDIDATES = 200;
const QUICK_PLAYS = 20;
const FINALISTS = 14;
const FINAL_PLAYS = 300;
const PAR_SLACK = 3;

interface Candidate {
  flasks: FlaskDef[];
  length: number;
  bottlenecks: number;
  score: number;
}

export function usedMechanics(flasks: readonly FlaskDef[]): MechanicId[] {
  const has: Record<MechanicId, boolean> = {
    hidden: flasks.some((f) => f.hidden?.some(Boolean)),
    curtain: flasks.some((f) => !!f.curtain),
    ice: flasks.some((f) => !!f.frozen),
    fixed: flasks.some((f) => !!f.fixedColor),
  };
  return MECHANIC_IDS.filter((m) => has[m]);
}

function specFor(plan: PlanRow): GenSpec {
  const [lo, hi] = LENGTH_RANGE[plan.difficulty];
  const intro = Object.values(INTRO_LEVELS).includes(plan.id as 8);
  const relaxed = plan.difficulty === 'easy';
  return {
    colors: plan.colors,
    empties: plan.empties,
    minRuns: Math.round(lo + plan.colors * 0.7),
    maxRuns: Math.min(plan.colors * 4, Math.round(hi + plan.colors * 0.9) - (intro ? 4 : 0)),
    looseness: relaxed ? 0.5 : 1,
    hidden: plan.hidden ?? 0,
    curtains: plan.curtains ?? 0,
    ice: plan.ice ?? 0,
    fixedEmpty: plan.fixedEmpty ?? 0,
    fixedFull: plan.fixedFull ?? 0,
  };
}

function targetLength(plan: PlanRow): number {
  const t = (plan.id - 11) / 61;
  const [from, to] = {
    tutorial: [4, 8],
    easy: [12, 15.5],
    medium: [16, 22],
    hard: [21, 27],
    superhard: [27, 32],
  }[plan.difficulty] as [number, number];
  return from + (to - from) * t;
}

function generateLevel(plan: PlanRow, previousPalette: readonly number[]): LevelDef {
  const seed = 1000 + plan.id;
  const spec = specFor(plan);
  const [minLength, maxLength] = LENGTH_RANGE[plan.difficulty];
  const wantLength = targetLength(plan);
  const wantsTension = plan.difficulty === 'hard' || plan.difficulty === 'superhard';

  const score = (winRate: number, length: number, bottlenecks: number): number =>
    -Math.abs(winRate - plan.winRate) * 10 -
    Math.abs(length - wantLength) * 0.2 +
    (wantsTension ? Math.min(bottlenecks, 3) * 0.35 : 0);

  const pool: Candidate[] = [];
  for (let attempt = 0; attempt < MAX_ATTEMPTS && pool.length < CANDIDATES; attempt++) {
    const flasks = generateFlasks(new Rng(mixSeed(seed, attempt)), spec);
    if (!flasks) continue;
    const board = createBoard(flasks);
    const solution = solve(board, { maxStates: 400_000 });
    if (solution.status !== 'solved') continue;
    const length = solution.moves.length;
    if (length < minLength || length > maxLength) continue;
    if (plan.id <= 20 && hasEarlyDeadlock(board)) continue;
    const bottlenecks = countBottlenecks(board, solution.moves);
    const quick = casualWinRate(board, mixSeed(seed, attempt), QUICK_PLAYS);
    pool.push({ flasks, length, bottlenecks, score: score(quick, length, bottlenecks) });
  }
  if (pool.length === 0) throw new Error(`Level ${plan.id}: no candidate fits the plan`);

  // Array.prototype.sort is stable, so equal scores keep the generation order.
  const finalists = pool.sort((a, b) => b.score - a.score).slice(0, FINALISTS);
  for (const c of finalists) {
    const winRate = casualWinRate(createBoard(c.flasks), seed, FINAL_PLAYS);
    c.score = score(winRate, c.length, c.bottlenecks);
  }
  const best = finalists.sort((a, b) => b.score - a.score)[0]!;

  const palette = pickPalette(new Rng(mixSeed(seed, 777)), plan.colors, previousPalette);
  const flasks = recolor(best.flasks, palette);
  return {
    id: plan.id,
    difficulty: plan.difficulty,
    seed,
    handcrafted: false,
    mechanics: usedMechanics(flasks),
    flasks,
    solutionLength: best.length,
    par: best.length + PAR_SLACK,
  };
}

function handcraftedLevels(): LevelDef[] {
  return HANDCRAFTED.map(({ id, difficulty, flasks }) => {
    const solution = solve(createBoard(flasks));
    if (solution.status !== 'solved') throw new Error(`Handcrafted level ${id} is not solvable`);
    return {
      id,
      difficulty,
      seed: 1000 + id,
      handcrafted: true,
      mechanics: usedMechanics(flasks),
      flasks,
      solutionLength: solution.moves.length,
      par: solution.moves.length + PAR_SLACK,
    };
  });
}

/** One flask per line: diffs stay readable. */
export function formatLevels(file: LevelsFile): string {
  const levels = file.levels.map((level) => {
    const { flasks, ...rest } = level;
    const head = Object.entries(rest)
      .filter(([key]) => key !== 'solutionLength' && key !== 'par')
      .map(([key, value]) => `      ${JSON.stringify(key)}: ${JSON.stringify(value)}`);
    const body = flasks.map((f) => `        ${JSON.stringify(f)}`).join(',\n');
    return [
      '    {',
      [
        ...head,
        `      "flasks": [\n${body}\n      ]`,
        `      "solutionLength": ${level.solutionLength}`,
        `      "par": ${level.par}`,
      ].join(',\n'),
      '    }',
    ].join('\n');
  });
  return `{\n  "version": ${file.version},\n  "levels": [\n${levels.join(',\n')}\n  ]\n}\n`;
}

function report(levels: readonly LevelDef[]): string {
  const lines = [
    '# Уровни кампании',
    '',
    'Файл собирает `npm run gen:levels`, руками его не правят.',
    '',
    '«Побед» — доля партий, которые выигрывает модель невнимательного игрока',
    '(`src/core/playtest.ts`): думает на один ход вперёд, иногда ошибается, не пользуется отменой.',
    'Живой игрок с отменой и рестартом проходит заметно чаще; число нужно, чтобы сравнивать уровни',
    'между собой.',
    '',
    '| Уровень | Сложность | Колб | Цветов | Пустых | Механики | Ходов в решении | Перемешанность | Побед |',
    '|---|---|---|---|---|---|---|---|---|',
  ];
  for (const level of levels) {
    const { flasks } = level;
    const empties = flasks.filter((f) => f.layers.length === 0 && !f.fixedColor).length;
    const win = casualWinRate(createBoard(flasks), 7, 200);
    lines.push(
      `| ${[
        `${level.id}${level.handcrafted ? ' ✎' : ''}`,
        level.difficulty,
        flasks.length,
        boardColors(flasks).length,
        empties,
        level.mechanics.join(', ') || '—',
        level.solutionLength,
        flasks.reduce((sum, f) => sum + countRuns(f.layers), 0),
        `${Math.round(win * 100)}%`,
      ].join(' | ')} |`,
    );
  }
  lines.push('', '✎ — уровень собран вручную (`tools/handcrafted-levels.ts`).', '');
  return lines.join('\n');
}

export function generateAll(only?: ReadonlySet<number>, log = false): LevelDef[] {
  const levels = handcraftedLevels();
  for (const plan of LEVEL_PLAN) {
    // The palette of a level avoids repeating the previous one, so it depends on that level only.
    const before = LEVEL_PLAN.find((p) => p.id === plan.id - 1);
    const previous = before
      ? pickPalette(new Rng(mixSeed(1000 + before.id, 777)), before.colors)
      : [];
    if (only && !only.has(plan.id)) continue;
    const started = performance.now();
    const level = generateLevel(plan, previous);
    levels.push(level);
    if (log) {
      const win = casualWinRate(createBoard(level.flasks), 7, 200);
      const ms = Math.round(performance.now() - started);
      console.log(
        `level ${level.id}: ${level.difficulty}, ${level.solutionLength} moves, ` +
          `win ${Math.round(win * 100)}% (plan ${Math.round(plan.winRate * 100)}%), ${ms} ms`,
      );
    }
  }
  return levels;
}

function main(): void {
  const args = process.argv.slice(2);
  if (args[0] === '--check') {
    const ids = new Set(args.slice(1).map(Number));
    const saved = JSON.parse(readFileSync(LEVELS_PATH, 'utf8')) as LevelsFile;
    const fresh = generateAll(ids.size > 0 ? ids : undefined);
    const changed = fresh.filter(
      (level) =>
        JSON.stringify(level) !== JSON.stringify(saved.levels.find((l) => l.id === level.id)),
    );
    if (changed.length > 0) {
      console.error(`Differs from levels.json: ${changed.map((l) => l.id).join(', ')}`);
      process.exit(1);
    }
    console.log(`${fresh.length} levels match levels.json`);
    return;
  }
  const levels = generateAll(undefined, true);
  writeFileSync(LEVELS_PATH, formatLevels({ version: 1, levels }));
  writeFileSync(REPORT_PATH, report(levels));
  console.log(`Saved ${levels.length} levels`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
