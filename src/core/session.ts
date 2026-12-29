/**
 * One attempt at a level: selection, move history, boosters used, combo.
 * The game screen, the bot and the tests all drive levels through this class.
 */

import balance from '../config/balance.json';
import { appendToRows, MAX_FLASKS } from './mechanics';
import type { Rng } from './rng';
import {
  applyPour,
  canPour,
  canSelect,
  isDeadlock,
  isWin,
  type Move,
  type PourOutcome,
} from './rules';
import { findHint, isDeadEnd, solve } from './solver';
import { createBoard, createFlask, isComplete, isLocked, type Board, type LevelDef } from './state';

export type TapResult =
  | { type: 'ignored' }
  | { type: 'select'; index: number }
  | { type: 'deselect'; index: number }
  | { type: 'switch'; from: number; to: number }
  | { type: 'invalid'; index: number }
  | { type: 'pour'; outcome: PourOutcome; combo: number };

export type BoosterUse = 'undo' | 'hint' | 'extraFlask' | 'shuffle';

const SHUFFLE_ATTEMPTS = 20;
/** Positions with this few continuations and no win count as "no moves" for the player. */
const STUCK_REACHABLE = 6;

export class LevelSession {
  board: Board;
  selected: number | null = null;
  /** Pours in this attempt; undo takes them back. */
  moves = 0;
  /** Flasks completed by consecutive pours. */
  combo = 0;
  readonly used: Record<BoosterUse, number> = { undo: 0, hint: 0, extraFlask: 0, shuffle: 0 };
  private history: Board[] = [];

  constructor(readonly level: LevelDef) {
    this.board = createBoard(level.flasks);
  }

  get won(): boolean {
    return isWin(this.board);
  }

  get canUndo(): boolean {
    return this.history.length > 0;
  }

  get canAddFlask(): boolean {
    return (
      this.used.extraFlask < balance.extraFlaskMaxPerLevel && this.board.flasks.length < MAX_FLASKS
    );
  }

  get canShuffle(): boolean {
    return this.used.shuffle < balance.shuffleMaxPerLevel && !this.won;
  }

  get boostersUsed(): number {
    return this.used.undo + this.used.hint + this.used.extraFlask + this.used.shuffle;
  }

  /** Section 6.3, points 1–5. */
  tap(index: number): TapResult {
    const flask = this.board.flasks[index];
    if (!flask || this.won) return { type: 'ignored' };
    const from = this.selected;

    if (from === null) {
      if (!canSelect(flask)) return { type: 'invalid', index };
      this.selected = index;
      return { type: 'select', index };
    }
    if (from === index) {
      this.selected = null;
      return { type: 'deselect', index };
    }
    if (canPour(this.board, from, index)) {
      this.selected = null;
      return this.pour({ from, to: index });
    }
    if (canSelect(flask)) {
      this.selected = index;
      return { type: 'switch', from, to: index };
    }
    return { type: 'invalid', index };
  }

  pour(move: Move): TapResult & { type: 'pour' } {
    const { board, outcome } = applyPour(this.board, move.from, move.to);
    this.history.push(this.board);
    this.board = board;
    this.moves++;
    this.combo = outcome.completed ? this.combo + 1 : 0;
    return { type: 'pour', outcome, combo: this.combo };
  }

  /** Takes back the last pour. Depth is limited only by the history of the level. */
  undo(): boolean {
    const previous = this.history.pop();
    if (!previous) return false;
    this.board = previous;
    this.selected = null;
    this.moves--;
    this.combo = 0;
    return true;
  }

  restart(): void {
    this.board = createBoard(this.level.flasks);
    this.history = [];
    this.selected = null;
    this.moves = 0;
    this.combo = 0;
    this.used.undo = this.used.hint = this.used.extraFlask = this.used.shuffle = 0;
  }

  /** Adds an empty flask and returns its index. It also stays on the board after undo. */
  addFlask(): number | null {
    if (!this.canAddFlask) return null;
    const append = (b: Board): Board => ({
      flasks: [...b.flasks, createFlask({ capacity: 4, layers: [] }, true)],
      rows: appendToRows(b.rows, b.flasks.length),
    });
    this.board = append(this.board);
    this.history = this.history.map(append);
    this.used.extraFlask++;
    return this.board.flasks.length - 1;
  }

  /**
   * Mixes the layers of open, unfinished flasks. A solver checks every attempt, so the result
   * is always solvable; after 20 failures the board stays as it was.
   */
  shuffle(rng: Rng): boolean {
    if (!this.canShuffle) return false;
    const { flasks, rows } = this.board;
    const movable = flasks.flatMap((f, i) =>
      f.layers.length > 0 && !isLocked(f) && !isComplete(f) ? [i] : [],
    );
    const pool = movable.flatMap((i) => [...flasks[i]!.layers]);

    for (let attempt = 0; attempt < SHUFFLE_ATTEMPTS; attempt++) {
      const mixed = rng.shuffle(pool);
      const next = flasks.slice();
      let at = 0;
      for (const i of movable) {
        const f = flasks[i]!;
        const layers = mixed.slice(at, at + f.layers.length);
        at += f.layers.length;
        next[i] = { ...f, layers, hidden: layers.map(() => false) };
      }
      const board: Board = { flasks: next, rows };
      if (movable.some((i) => isComplete(next[i]!)) || isDeadlock(board)) continue;
      if (solve(board, { maxStates: 60_000, weight: 3 }).status !== 'solved') continue;
      this.board = board;
      this.history = [];
      this.selected = null;
      this.combo = 0;
      this.used.shuffle++;
      return true;
    }
    return false;
  }

  /** Next move of a solution, or null when the position has none. */
  hint(): Move | null {
    return findHint(this.board).moves[0] ?? null;
  }

  /**
   * Nothing useful is left: either no moves at all, or only a handful of positions
   * that pour the same layers back and forth.
   */
  get stuck(): boolean {
    if (this.won) return false;
    return isDeadlock(this.board) || isDeadEnd(this.board, STUCK_REACHABLE);
  }

  /** The level can no longer be won from here, although moves are still left. */
  get doomed(): boolean {
    return !this.won && isDeadEnd(this.board);
  }
}
