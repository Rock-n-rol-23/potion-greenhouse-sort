import { describe, expect, it } from 'vitest';
import levelsFile from '../src/config/levels.json';
import { generateFlasks } from '../src/core/generator';
import { getLevel, LAST_LEVEL, LEVELS } from '../src/core/levels';
import { Rng } from '../src/core/rng';
import { isWin } from '../src/core/rules';
import { findHint, replay, solve, solveBfs } from '../src/core/solver';
import { createBoard, type LevelsFile } from '../src/core/state';
import { generateAll } from '../tools/generate-levels';
import { validateLevels } from '../tools/validate-levels';

describe('campaign levels (LVL-01, LVL-02)', () => {
  it('has at least 72 of them', () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(72);
  });

  it.each(LEVELS.map((l) => [l.id, l] as const))('level %i is solvable without boosters', (_, l) => {
    const board = createBoard(l.flasks);
    const { status, moves } = solve(board);
    expect(status).toBe('solved');
    expect(moves).toHaveLength(l.solutionLength);
    // The proof: replay the solution through the same rules the game uses.
    const end = replay(board, moves);
    expect(end && isWin(end)).toBe(true);
  });

  it('passes the validator (LVL-03, LVL-04, LVL-06)', () => {
    expect(validateLevels(levelsFile as LevelsFile)).toEqual([]);
  });

  it('is reproducible from seeds (LVL-05)', () => {
    const sample = new Set([18, 23, 33]);
    const fresh = generateAll(sample).filter((l) => sample.has(l.id));
    for (const level of fresh) expect(level).toEqual(getLevel(level.id));
  }, 60_000);

  it('stays solvable in the endless part', () => {
    for (let id = LAST_LEVEL + 1; id <= LAST_LEVEL + 80; id++) {
      const level = getLevel(id);
      const { status, moves } = solve(createBoard(level.flasks));
      expect(status, `level ${id}`).toBe('solved');
      expect(moves).toHaveLength(level.solutionLength);
    }
  });
});

describe('A* against plain BFS', () => {
  it('gives the same shortest length on small campaign levels', () => {
    for (const level of LEVELS.slice(0, 9)) {
      const bfs = solveBfs(createBoard(level.flasks), 600_000);
      expect(bfs.status, `level ${level.id}`).toBe('solved');
      expect(bfs.moves).toHaveLength(level.solutionLength);
    }
  });

  it('agrees on random boards with every mechanic, solvable or not', () => {
    let unsolvable = 0;
    let checked = 0;
    for (let seed = 0; seed < 400; seed++) {
      const colors = 3 + (seed % 2);
      const flasks = generateFlasks(new Rng(seed), {
        colors,
        empties: 1 + (seed % 3 === 0 ? 1 : 0),
        minRuns: colors * 2,
        maxRuns: colors * 4,
        looseness: 1,
        hidden: seed % 4 === 1 ? 2 : 0,
        curtains: seed % 5 === 1 ? 1 : 0,
        ice: seed % 6 === 1 ? 1 : 0,
        fixedEmpty: seed % 7 === 1 ? 1 : 0,
        fixedFull: seed % 8 === 1 ? 1 : 0,
      });
      if (!flasks) continue;
      checked++;
      const board = createBoard(flasks);
      const fast = solve(board);
      const slow = solveBfs(board, 300_000);
      expect(fast.status, `seed ${seed}`).toBe(slow.status);
      expect(fast.moves.length, `seed ${seed}`).toBe(slow.moves.length);
      if (fast.status === 'unsolvable') unsolvable++;
    }
    expect(checked).toBeGreaterThan(150);
    expect(unsolvable).toBeGreaterThan(10);
  }, 60_000);
});

describe('hints', () => {
  it('stay fast enough for the main thread on every level', () => {
    for (const level of LEVELS) {
      const { status, states } = findHint(createBoard(level.flasks));
      expect(status).toBe('solved');
      expect(states, `level ${level.id}`).toBeLessThan(20_000);
    }
  });
});
