/**
 * Difficulty measurement for the level generator. Solution length alone says little about how hard
 * a level feels: what matters is how easily a player who thinks one move ahead gets stuck.
 * `casualWinRate` plays the level many times with such a player and returns the share of wins.
 *
 * Only basic arithmetic is used, so results do not depend on the JS engine version.
 */

import { mixSeed, Rng } from './rng';
import { applyPour, isDeadlock, isIdleMove, isWin, legalMoves, type Move } from './rules';
import { isComplete, isEmpty, isLocked, topColor, topRun, type Board } from './state';

const MAX_STEPS = 90;

/** How attractive a position looks to a casual player. Hidden layers are not peeked at. */
function appeal(board: Board): number {
  let runs = 0;
  let empties = 0;
  let done = 0;
  let matches = 0;
  const bottoms = new Set<number>();
  const tops = new Set<number>();
  for (const f of board.flasks) {
    if (isEmpty(f)) {
      empties++;
      continue;
    }
    let prev = 0;
    f.layers.forEach((c, i) => {
      if (f.hidden[i]) {
        runs++;
        prev = 0;
      } else {
        if (c !== prev) runs++;
        prev = c;
      }
    });
    if (!f.hidden[0]) bottoms.add(f.layers[0]!);
    if (isComplete(f)) {
      done++;
    } else if (!isLocked(f)) {
      const top = topColor(f);
      if (tops.has(top)) matches++;
      tops.add(top);
    }
  }
  return -runs + bottoms.size * 0.6 + empties + done * 1.2 + matches * 0.35;
}

function playOnce(start: Board, rng: Rng): boolean {
  let board = start;
  let last: Move | null = null;
  for (let step = 0; step < MAX_STEPS; step++) {
    if (isWin(board)) return true;
    const options: { board: Board; move: Move; appeal: number }[] = [];
    let best = -Infinity;
    for (const move of legalMoves(board)) {
      if (isIdleMove(board, move)) continue;
      if (last && move.from === last.to && move.to === last.from) continue;
      const { board: after, outcome } = applyPour(board, move.from, move.to);
      let value = appeal(after);
      if (topRun(board.flasks[move.from]!) > outcome.amount) value -= 0.8;
      if (value > best) best = value;
      options.push({ board: after, move, appeal: value });
    }
    if (options.length === 0) return false;

    // Better-looking moves are picked much more often, but mistakes happen.
    const weights = options.map((o) => {
      const d = 1 + (best - o.appeal) * 0.6;
      return 1 / (d * d * d * d);
    });
    let ticket = rng.next() * weights.reduce((a, b) => a + b, 0);
    let i = 0;
    while (i < options.length - 1 && (ticket -= weights[i]!) > 0) i++;
    board = options[i]!.board;
    last = options[i]!.move;
  }
  return false;
}

export function casualWinRate(board: Board, seed: number, plays: number): number {
  let wins = 0;
  for (let p = 0; p < plays; p++) {
    if (playOnce(board, new Rng(mixSeed(seed, p)))) wins++;
  }
  return wins / plays;
}

/** A deadlock that can be reached in fewer than `withinMoves` moves from the start. */
export function hasEarlyDeadlock(board: Board, withinMoves = 3): boolean {
  if (isDeadlock(board)) return true;
  if (withinMoves <= 1) return false;
  return legalMoves(board).some((m) => {
    const { board: after } = applyPour(board, m.from, m.to);
    return hasEarlyDeadlock(after, withinMoves - 1);
  });
}

/**
 * Tight spots on a solution path: no empty flask and a single useful move left.
 * They create the "almost lost" feeling that hard levels aim for (section 8.3).
 */
export function countBottlenecks(board: Board, solution: readonly Move[]): number {
  let count = 0;
  let current = board;
  for (const move of solution) {
    const useful = legalMoves(current).filter((m) => !isIdleMove(current, m));
    if (useful.length === 1 && !current.flasks.some((f) => isEmpty(f) && !isLocked(f))) count++;
    current = applyPour(current, move.from, move.to).board;
  }
  return count;
}
