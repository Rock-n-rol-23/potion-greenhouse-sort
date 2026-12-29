import { describe, expect, it } from 'vitest';
import {
  applyPour,
  canPour,
  canSelect,
  isDeadlock,
  isWin,
  legalMoves,
  pourAmount,
} from '../../src/core/rules';
import { board, f, layers } from './helpers';

describe('pouring (CORE-01)', () => {
  it('pours the whole top group into an empty flask', () => {
    const b = board(f(1, 2, 2), f());
    expect(pourAmount(b, 0, 1)).toBe(2);
    expect(layers(applyPour(b, 0, 1).board)).toEqual([[1], [2, 2]]);
  });

  it('pours onto the same colour', () => {
    const b = board(f(1, 2), f(3, 2));
    expect(layers(applyPour(b, 0, 1).board)).toEqual([[1], [3, 2, 2]]);
  });

  it('does not pour onto another colour', () => {
    expect(canPour(board(f(1, 2), f(1)), 0, 1)).toBe(false);
  });

  it('does not pour into a full flask', () => {
    expect(canPour(board(f(2), f(1, 1, 3, 2)), 0, 1)).toBe(false);
  });

  it('pours only what fits', () => {
    const b = board(f(1, 2, 2, 2), f(3, 3, 2));
    const { board: after, outcome } = applyPour(b, 0, 1);
    expect(outcome.amount).toBe(1);
    expect(layers(after)).toEqual([
      [1, 2, 2],
      [3, 3, 2, 2],
    ]);
  });

  it('does not pour a flask into itself or from an empty one', () => {
    const b = board(f(1), f());
    expect(canPour(b, 0, 0)).toBe(false);
    expect(canPour(b, 1, 0)).toBe(false);
  });

  it('keeps the previous board untouched', () => {
    const b = board(f(1, 2), f(2));
    applyPour(b, 0, 1);
    expect(layers(b)).toEqual([[1, 2], [2]]);
  });

  it('throws on an illegal pour', () => {
    expect(() => applyPour(board(f(1), f(2)), 0, 1)).toThrow();
  });
});

describe('completed flasks', () => {
  it('reports completion and then locks the flask', () => {
    const { board: after, outcome } = applyPour(board(f(1, 1), f(1, 1), f(2)), 0, 1);
    expect(outcome.completed).toBe(true);
    expect(canSelect(after.flasks[1]!)).toBe(false);
    expect(legalMoves(after).some((m) => m.from === 1 || m.to === 1)).toBe(false);
  });

  it('does not count a full mixed flask as completed', () => {
    const { outcome } = applyPour(board(f(1, 2), f(3, 3, 2)), 0, 1);
    expect(outcome.completed).toBe(false);
  });
});

describe('win (CORE-03)', () => {
  it('needs every flask to be empty or completed', () => {
    expect(isWin(board(f(1, 1, 1, 1), f()))).toBe(true);
    expect(isWin(board(f(1, 1, 1), f(1)))).toBe(false);
    expect(isWin(board(f(1, 1, 1, 1), f(2, 2)))).toBe(false);
  });

  it('is reported by the last pour', () => {
    expect(applyPour(board(f(1, 1), f(1, 1)), 0, 1).outcome.win).toBe(true);
  });
});

describe('deadlock (CORE-04)', () => {
  it('is a position without legal moves', () => {
    const b = board(f(1, 2, 1, 2), f(2, 1, 2, 1));
    expect(legalMoves(b)).toEqual([]);
    expect(isDeadlock(b)).toBe(true);
  });

  it('ignores moves that only relocate a single colour to another empty flask', () => {
    const b = board(f(1, 2, 3, 2), f(3, 2, 1, 3), f(1, 1), f(), f(2, 3));
    expect(isDeadlock(b)).toBe(false);
    const stuck = board(f(3, 1, 2, 1), f(2, 3, 1, 3), f(2, 2), f());
    expect(isDeadlock(stuck)).toBe(false);
    const idle = board({ ...f(2, 1), frozen: true }, f(3, 3), f());
    expect(isDeadlock(idle)).toBe(false);
    const onlyIdle = board({ ...f(2, 1, 2, 1), curtain: 5 }, f(3, 3), f());
    expect(legalMoves(onlyIdle).length).toBeGreaterThan(0);
    expect(isDeadlock(onlyIdle)).toBe(true);
  });

  it('is not reported on a won board', () => {
    expect(isDeadlock(board(f(1, 1, 1, 1), f(2, 2, 2, 2)))).toBe(false);
  });
});
