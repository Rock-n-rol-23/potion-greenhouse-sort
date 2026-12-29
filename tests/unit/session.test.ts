import { describe, expect, it } from 'vitest';
import { getLevel, LAST_LEVEL } from '../../src/core/levels';
import { Rng } from '../../src/core/rng';
import { isWin, legalMoves } from '../../src/core/rules';
import { LevelSession } from '../../src/core/session';
import { solve } from '../../src/core/solver';
import { boardColors, createBoard } from '../../src/core/state';
import { f, layers, level } from './helpers';

const start = (...flasks: Parameters<typeof level>[0]) => new LevelSession(level(flasks));

describe('taps (CORE-02)', () => {
  it('selects, deselects and pours', () => {
    const s = start(f(1, 2), f(2), f());
    expect(s.tap(0)).toEqual({ type: 'select', index: 0 });
    expect(s.tap(0)).toEqual({ type: 'deselect', index: 0 });
    s.tap(0);
    expect(s.tap(1).type).toBe('pour');
    expect(s.selected).toBeNull();
    expect(s.moves).toBe(1);
  });

  it('moves the selection when the pour is illegal and the new flask can be a source', () => {
    const s = start(f(1), f(2), f());
    s.tap(0);
    expect(s.tap(1)).toEqual({ type: 'switch', from: 0, to: 1 });
    expect(s.selected).toBe(1);
    expect(s.moves).toBe(0);
  });

  it('keeps the selection when the target is locked', () => {
    const s = start(f(1), { ...f(1), frozen: true }, f());
    s.tap(0);
    expect(s.tap(1)).toEqual({ type: 'invalid', index: 1 });
    expect(s.selected).toBe(0);
  });

  it('rejects empty and completed flasks as a source', () => {
    const s = start(f(), f(1, 1, 1, 1), f(2));
    expect(s.tap(0).type).toBe('invalid');
    expect(s.tap(1).type).toBe('invalid');
  });
});

describe('undo (CORE-05)', () => {
  it('returns to the start after 10 moves and 10 undos', () => {
    const s = new LevelSession(getLevel(20));
    const initial = JSON.stringify(s.board);
    for (let i = 0; i < 10; i++) s.pour(s.hint()!);
    expect(s.moves).toBe(10);
    for (let i = 0; i < 10; i++) expect(s.undo()).toBe(true);
    expect(JSON.stringify(s.board)).toBe(initial);
    expect(s.moves).toBe(0);
    expect(s.undo()).toBe(false);
  });

  it('keeps an extra flask that was added after the move', () => {
    const s = start(f(1, 2), f(3), f());
    s.pour({ from: 0, to: 2 });
    s.addFlask();
    s.undo();
    expect(s.board.flasks).toHaveLength(4);
    expect(layers(s.board)).toEqual([[1, 2], [3], [], []]);
  });
});

describe('restart (CORE-06)', () => {
  it('restores the starting board and clears boosters', () => {
    const s = start(f(1, 2), f(2, 1), f());
    s.pour({ from: 0, to: 2 });
    s.addFlask();
    s.restart();
    expect(s.board).toEqual(createBoard(s.level.flasks));
    expect(s.moves).toBe(0);
    expect(s.boostersUsed).toBe(0);
    expect(s.canUndo).toBe(false);
  });
});

describe('extra flask', () => {
  it('can be added at most twice per level', () => {
    const s = start(f(1, 2), f(2, 1));
    expect(s.addFlask()).toBe(2);
    expect(s.addFlask()).toBe(3);
    expect(s.addFlask()).toBeNull();
  });
});

describe('shuffle (LVL-07)', () => {
  it('keeps the layers and always leaves a solvable board', () => {
    for (let id = 8; id <= LAST_LEVEL; id += 7) {
      const s = new LevelSession(getLevel(id));
      const rng = new Rng(id);
      for (let i = 0; i < 6; i++) {
        const moves = legalMoves(s.board);
        if (moves.length === 0) break;
        s.pour(rng.pick(moves));
      }
      const before = s.board;
      const count = (c: number) => s.board.flasks.flatMap((x) => x.layers).filter((x) => x === c);
      const amounts = boardColors(before.flasks).map((c) => count(c).length);
      if (!s.shuffle(new Rng(id * 3))) {
        expect(s.board).toBe(before);
        continue;
      }
      expect(boardColors(before.flasks).map((c) => count(c).length)).toEqual(amounts);
      expect(solve(s.board, { weight: 3 }).status).toBe('solved');
    }
  });

  it('rolls back when no solvable arrangement exists', () => {
    const s = start({ ...f(1, 2, 1, 2), curtain: 3 }, f(1, 2, 1, 2), f(3, 3, 3), f(3, 3, 3));
    const before = s.board;
    expect(s.shuffle(new Rng(1))).toBe(false);
    expect(s.board).toBe(before);
    expect(s.used.shuffle).toBe(0);
  });

  it('works once per level', () => {
    const s = new LevelSession(getLevel(12));
    expect(s.shuffle(new Rng(1))).toBe(true);
    expect(s.shuffle(new Rng(2))).toBe(false);
  });
});

describe('hints and dead ends', () => {
  it('leads to a win from the start', () => {
    const s = new LevelSession(getLevel(30));
    for (let i = 0; i < 80 && !s.won; i++) s.pour(s.hint()!);
    expect(isWin(s.board)).toBe(true);
  });

  it('returns null when the position cannot be won', () => {
    const s = start(f(1, 2, 1, 2), f(2, 1, 2, 1));
    expect(s.hint()).toBeNull();
    expect(s.stuck).toBe(true);
    expect(s.doomed).toBe(true);
  });

  it('counts pouring the same layers back and forth as being stuck', () => {
    // The only moves are 0 → 1 and 1 → 0.
    const s = start(f(1, 2, 2, 2), f(3, 2), f(3, 1, 3, 1), f(1, 3));
    expect(legalMoves(s.board).length).toBeGreaterThan(0);
    expect(s.stuck).toBe(true);
  });

  it('is not stuck one move before the win', () => {
    expect(start(f(1, 1), f(1, 1)).stuck).toBe(false);
  });

  it('does not report a fresh level as stuck or doomed', () => {
    for (let id = 1; id <= LAST_LEVEL; id++) {
      const s = new LevelSession(getLevel(id));
      expect(s.stuck, `level ${id}`).toBe(false);
      expect(s.doomed, `level ${id}`).toBe(false);
    }
  });
});

describe('combo', () => {
  it('grows on consecutive completions and resets on other moves', () => {
    const s = start(f(1, 1), f(1, 1), f(2, 2), f(2, 2), f(3, 4), f(4), f(3, 3, 3));
    expect(s.pour({ from: 0, to: 1 }).combo).toBe(1);
    expect(s.pour({ from: 2, to: 3 }).combo).toBe(2);
    expect(s.pour({ from: 4, to: 5 }).combo).toBe(0);
    expect(s.pour({ from: 4, to: 6 }).combo).toBe(1);
  });
});
