import { describe, expect, it } from 'vitest';
import { appendToRows, computeRows, neighbours } from '../../src/core/mechanics';
import { applyPour, canPour, canSelect } from '../../src/core/rules';
import { createFlask } from '../../src/core/state';
import { board, f } from './helpers';

const hiddenFlask = (layers: number[], hidden: boolean[]) => ({ capacity: 4, layers, hidden });

describe('hidden layers (MECH-01)', () => {
  it('never hides the top layer', () => {
    const flask = createFlask(hiddenFlask([1, 2], [true, true]));
    expect(flask.hidden).toEqual([true, false]);
  });

  it('opens when the layer above is poured away', () => {
    const b = board(hiddenFlask([1, 2, 3], [true, true, false]), f());
    const { board: after, outcome } = applyPour(b, 0, 1);
    expect(outcome.revealed).toBe(2);
    expect(after.flasks[0]!.hidden).toEqual([true, false]);
  });

  it('is not poured together with the visible layer of the same colour', () => {
    const b = board(hiddenFlask([1, 2, 2], [false, true, false]), f());
    const { board: after, outcome } = applyPour(b, 0, 1);
    expect(outcome.amount).toBe(1);
    expect(after.flasks[0]!.layers).toEqual([1, 2]);
  });

  it('reports no reveal when the next layer was visible', () => {
    expect(applyPour(board(f(1, 2), f()), 0, 1).outcome.revealed).toBe(0);
  });

  it('opens hidden layers of a flask that gets completed', () => {
    const b = board(hiddenFlask([1, 1, 1], [true, false, false]), f(2, 1));
    const { board: after, outcome } = applyPour(b, 1, 0);
    expect(outcome.completed).toBe(true);
    expect(after.flasks[0]!.hidden).toEqual([false, false, false, false]);
  });
});

describe('curtain (MECH-02)', () => {
  const b = board({ ...f(2, 3), curtain: 1 }, f(1, 1), f(1, 1), f());

  it('blocks pouring from and into the flask', () => {
    expect(canSelect(b.flasks[0]!)).toBe(false);
    expect(canPour(b, 0, 3)).toBe(false);
    expect(canPour(board({ ...f(1), curtain: 2 }, f(3, 1)), 1, 0)).toBe(false);
  });

  it('opens when a flask of its colour is completed', () => {
    const { board: after, outcome } = applyPour(b, 1, 2);
    expect(outcome.opened).toEqual([0]);
    expect(canSelect(after.flasks[0]!)).toBe(true);
  });

  it('stays closed when another colour is completed', () => {
    const other = board({ ...f(2, 3), curtain: 2 }, f(1, 1), f(1, 1));
    expect(applyPour(other, 1, 2).outcome.opened).toEqual([]);
  });
});

describe('ice (MECH-03)', () => {
  it('blocks pouring from and into the flask', () => {
    const b = board({ ...f(1), frozen: true }, f(2, 1), f());
    expect(canPour(b, 0, 2)).toBe(false);
    expect(canPour(b, 1, 0)).toBe(false);
  });

  it('melts from a completed neighbour on the same shelf', () => {
    const b = board({ ...f(2, 3), frozen: true }, f(1, 1), f(1, 1));
    expect(applyPour(b, 2, 1).outcome.thawed).toEqual([0]);
  });

  it('does not melt from a flask that is not a neighbour', () => {
    const b = board({ ...f(2, 3), frozen: true }, f(1, 1), f(1, 1));
    expect(applyPour(b, 1, 2).outcome.thawed).toEqual([]);
  });

  it('does not melt from the next shelf', () => {
    // 7 flasks: shelves of 4 and 3. Flask 3 ends the first shelf, flask 4 starts the second.
    const b = board(f(2), f(3), f(4), { ...f(5, 6), frozen: true }, f(1, 1), f(1, 1), f());
    expect(b.rows).toEqual([
      [0, 1, 2, 3],
      [4, 5, 6],
    ]);
    expect(applyPour(b, 5, 4).outcome.thawed).toEqual([]);
  });

  it('melts from any flask when it stands alone', () => {
    const alone = {
      ...board({ ...f(2, 3), frozen: true }, f(1, 1), f(1, 1)),
      rows: [[0], [1, 2]],
    };
    expect(applyPour(alone, 1, 2).outcome.thawed).toEqual([0]);
  });
});

describe('fixed flask (MECH-04)', () => {
  it('takes only its own colour', () => {
    const b = board({ ...f(), fixedColor: 1 }, f(3, 2), f(3, 1));
    expect(canPour(b, 1, 0)).toBe(false);
    expect(canPour(b, 2, 0)).toBe(true);
  });

  it('rejects the matching top colour if it is not the fixed one', () => {
    const b = board({ ...f(2), fixedColor: 1 }, f(3, 2));
    expect(canPour(b, 1, 0)).toBe(false);
  });

  it('can be poured from as usual', () => {
    const b = board({ ...f(1, 2), fixedColor: 1 }, f());
    expect(canPour(b, 0, 1)).toBe(true);
  });
});

describe('shelves', () => {
  it('follow the layout rule: 1 row up to 6, 2 up to 12, 3 up to 15', () => {
    const sizes = (n: number) => computeRows(n).map((r) => r.length);
    expect(sizes(2)).toEqual([2]);
    expect(sizes(6)).toEqual([6]);
    expect(sizes(7)).toEqual([4, 3]);
    expect(sizes(12)).toEqual([6, 6]);
    expect(sizes(13)).toEqual([5, 4, 4]);
    expect(sizes(15)).toEqual([5, 5, 5]);
  });

  it('place an extra flask without changing existing neighbours', () => {
    for (let n = 2; n <= 14; n++) {
      const before = computeRows(n);
      const after = appendToRows(before, n);
      expect(after.flat().sort((a, b) => a - b)).toEqual(Array.from({ length: n + 1 }, (_, i) => i));
      expect(Math.max(...after.map((r) => r.length))).toBeLessThanOrEqual(6);
      for (let i = 0; i < n; i++) {
        const was = neighbours(before, i);
        expect(neighbours(after, i).filter((k) => k !== n)).toEqual(was);
      }
    }
  });
});
