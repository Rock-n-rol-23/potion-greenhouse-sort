/** Move rules from section 6.3 of the spec. Pure functions: no rendering, no randomness. */

import {
  acceptsColor,
  curtainsToOpen,
  flasksToThaw,
  neighbours,
  revealAll,
  revealTop,
} from './mechanics';
import {
  freeSpace,
  isComplete,
  isEmpty,
  isFull,
  isLocked,
  topColor,
  topRun,
  type Board,
  type Flask,
} from './state';

export interface Move {
  from: number;
  to: number;
}

/** Everything the view needs to animate one pour. */
export interface PourOutcome extends Move {
  color: number;
  amount: number;
  /** Colour of the hidden layer that opened in the source flask, 0 if none. */
  revealed: number;
  /** The target flask got completed. */
  completed: boolean;
  /** Flasks whose curtain opened. */
  opened: number[];
  /** Flasks whose ice melted. */
  thawed: number[];
  win: boolean;
}

export function canSelect(f: Flask): boolean {
  return !isEmpty(f) && !isLocked(f) && !isComplete(f);
}

/** How many layers go from → to. 0 means the move is not allowed. */
export function pourAmount(board: Board, from: number, to: number): number {
  if (from === to) return 0;
  const a = board.flasks[from];
  const b = board.flasks[to];
  if (!a || !b || !canSelect(a)) return 0;
  if (isLocked(b) || isFull(b)) return 0;
  const color = topColor(a);
  if (!acceptsColor(b, color)) return 0;
  if (!isEmpty(b) && topColor(b) !== color) return 0;
  return Math.min(topRun(a), freeSpace(b));
}

export function canPour(board: Board, from: number, to: number): boolean {
  return pourAmount(board, from, to) > 0;
}

/** Applies a legal pour and returns a new board; throws on an illegal one. */
export function applyPour(
  board: Board,
  from: number,
  to: number,
): { board: Board; outcome: PourOutcome } {
  const amount = pourAmount(board, from, to);
  if (amount === 0) throw new Error(`Illegal pour ${from} -> ${to}`);

  const flasks = board.flasks.slice();
  const a = flasks[from]!;
  const b = flasks[to]!;
  const color = topColor(a);
  const left = a.layers.length - amount;

  const drained: Flask = { ...a, layers: a.layers.slice(0, left), hidden: a.hidden.slice(0, left) };
  const source = revealTop(drained);
  flasks[from] = source;

  let target: Flask = {
    ...b,
    layers: [...b.layers, ...Array<number>(amount).fill(color)],
    hidden: [...b.hidden, ...Array<boolean>(amount).fill(false)],
  };
  const completed = isComplete(target);
  if (completed) target = revealAll(target);
  flasks[to] = target;

  let opened: number[] = [];
  let thawed: number[] = [];
  if (completed) {
    opened = curtainsToOpen(flasks, color);
    for (const i of opened) flasks[i] = { ...flasks[i]!, curtain: 0 };
    thawed = flasksToThaw(flasks, board.rows, to);
    for (const i of thawed) flasks[i] = { ...flasks[i]!, frozen: false };
  }

  const next: Board = { flasks, rows: board.rows };
  return {
    board: next,
    outcome: {
      from,
      to,
      color,
      amount,
      revealed: source === drained ? 0 : topColor(source),
      completed,
      opened,
      thawed,
      win: isWin(next),
    },
  };
}

export function legalMoves(board: Board): Move[] {
  const moves: Move[] = [];
  const n = board.flasks.length;
  for (let from = 0; from < n; from++) {
    if (!canSelect(board.flasks[from]!)) continue;
    for (let to = 0; to < n; to++) {
      if (canPour(board, from, to)) moves.push({ from, to });
    }
  }
  return moves;
}

export function isWin(board: Board): boolean {
  return board.flasks.every((f) => isEmpty(f) || isComplete(f));
}

function frozenNeighbours(board: Board, index: number): string {
  return neighbours(board.rows, index)
    .filter((i) => board.flasks[i]!.frozen)
    .sort((x, y) => x - y)
    .join();
}

/**
 * A move that only swaps two interchangeable flasks: the whole single-colour content goes
 * into an empty flask of the same kind. It is legal, but the position stays the same.
 * Flasks next to different ice are not interchangeable: completing them melts different ice.
 */
export function isIdleMove(board: Board, move: Move): boolean {
  const a = board.flasks[move.from]!;
  const b = board.flasks[move.to]!;
  return (
    isEmpty(b) &&
    topRun(a) === a.layers.length &&
    a.capacity === b.capacity &&
    a.fixedColor === b.fixedColor &&
    frozenNeighbours(board, move.from) === frozenNeighbours(board, move.to)
  );
}

/** No win and nothing left to do except idle moves (see `isIdleMove`). */
export function isDeadlock(board: Board): boolean {
  return !isWin(board) && legalMoves(board).every((m) => isIdleMove(board, m));
}
