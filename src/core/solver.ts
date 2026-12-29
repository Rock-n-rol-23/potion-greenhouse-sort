/**
 * Solver. Two independent implementations on purpose:
 *
 * - `solve` is A* over packed integers. Fast enough for hints in the browser and for the
 *   generator that checks thousands of candidates. With `weight: 1` it returns a shortest solution.
 * - `solveBfs` is a plain breadth-first search over `rules.ts`. Slow, but it shares no code with
 *   `solve`, so tests use it to cross-check the fast version.
 *
 * Hidden layers are treated as known, as the spec requires.
 */

import { neighbours } from './mechanics';
import { applyPour, isWin, legalMoves, type Move } from './rules';
import type { Board, Flask } from './state';

export const MAX_STATES = 2_000_000;

export interface SolveResult {
  /** `limit` = the state limit ran out, nothing is proven. */
  status: 'solved' | 'unsolvable' | 'limit';
  moves: Move[];
  /** Number of distinct positions visited. */
  states: number;
}

export interface SolveOptions {
  maxStates?: number;
  /** 1 = shortest solution. Higher values find some solution much faster. */
  weight?: number;
}

// Packed flask: bits 0–15 layers (4 bits each, bottom first), 16–19 hidden mask,
// 20 closed curtain, 21 ice.
const HIDDEN_SHIFT = 16;
const CURTAIN = 1 << 20;
const FROZEN = 1 << 21;
const LOCKED = CURTAIN | FROZEN;
const FULL_PATTERN = [0, 0x1, 0x11, 0x111, 0x1111];

function pack(f: Flask): number {
  let v = 0;
  f.layers.forEach((c, i) => {
    v |= c << (i * 4);
    if (f.hidden[i]) v |= 1 << (HIDDEN_SHIFT + i);
  });
  if (f.curtain > 0) v |= CURTAIN;
  if (f.frozen) v |= FROZEN;
  return v;
}

function layerCount(v: number): number {
  return v & 0xf000 ? 4 : v & 0xf00 ? 3 : v & 0xf0 ? 2 : v & 0xf ? 1 : 0;
}

/** Number of colour groups in a flask. */
function runCount(v: number): number {
  let runs = 0;
  let prev = 0;
  for (let c = v & 0xffff; c !== 0; c >>>= 4) {
    const color = c & 0xf;
    if (color !== prev) runs++;
    prev = color;
  }
  return runs;
}

function growInt32(a: Int32Array<ArrayBuffer>, size: number): Int32Array<ArrayBuffer> {
  const next = new Int32Array(size);
  next.set(a);
  return next;
}

/** Hash table: 64-bit position hash → node index. */
class PositionTable {
  private mask: number;
  private lo: Int32Array;
  private hi: Int32Array;
  private node: Int32Array;
  private size = 0;

  constructor(bits = 12) {
    const cap = 1 << bits;
    this.mask = cap - 1;
    this.lo = new Int32Array(cap);
    this.hi = new Int32Array(cap);
    this.node = new Int32Array(cap).fill(-1);
  }

  /** Returns the stored node, or -1 after storing `node` as new. */
  getOrAdd(lo: number, hi: number, node: number): number {
    let i = lo & this.mask;
    while (this.node[i] !== -1) {
      if (this.lo[i] === lo && this.hi[i] === hi) return this.node[i]!;
      i = (i + 1) & this.mask;
    }
    this.lo[i] = lo;
    this.hi[i] = hi;
    this.node[i] = node;
    if (++this.size * 2 > this.mask) this.grow();
    return -1;
  }

  private grow(): void {
    const { lo, hi, node } = this;
    const cap = (this.mask + 1) * 2;
    this.mask = cap - 1;
    this.lo = new Int32Array(cap);
    this.hi = new Int32Array(cap);
    this.node = new Int32Array(cap).fill(-1);
    for (let k = 0; k < node.length; k++) {
      if (node[k] === -1) continue;
      let i = lo[k]! & this.mask;
      while (this.node[i] !== -1) i = (i + 1) & this.mask;
      this.lo[i] = lo[k]!;
      this.hi[i] = hi[k]!;
      this.node[i] = node[k]!;
    }
  }
}

function mixLo(content: number, salt: number): number {
  let h = Math.imul(content ^ Math.imul(salt + 0x51ed, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return h ^ (h >>> 16);
}

function mixHi(content: number, salt: number): number {
  let h = Math.imul(content ^ Math.imul(salt + 0x2f0b, 0xc2b2ae3d), 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x165667b1);
  return h ^ (h >>> 14);
}

/**
 * A*. Heuristic: colour groups minus distinct bottom colours. One pour removes at most one group,
 * and every flask whose bottom colour repeats has to be emptied, so the estimate never exceeds
 * the real distance and drops by at most 1 per move: with `weight: 1` the answer is shortest.
 */
export function solve(board: Board, options: SolveOptions = {}): SolveResult {
  const maxStates = options.maxStates ?? MAX_STATES;
  const weight = options.weight ?? 1;
  const n = board.flasks.length;

  const caps = board.flasks.map((f) => f.capacity);
  const fixed = board.flasks.map((f) => f.fixedColor);
  const curtains = board.flasks.map((f) => f.curtain);
  const near = board.flasks.map((_, i) => neighbours(board.rows, i));
  const frozenIds = board.flasks.flatMap((f, i) => (f.frozen ? [i] : []));

  /**
   * Flasks with equal salt are interchangeable, so positions that differ by a permutation
   * of such flasks get the same hash. The hash is a sum over flasks: no sorting needed.
   */
  const saltOf = (pos: Int32Array, base: number, i: number): number => {
    let salt = caps[i]! | (fixed[i]! << 3);
    if (pos[base + i]! & CURTAIN) salt |= curtains[i]! << 7;
    for (let k = 0; k < frozenIds.length; k++) {
      const ice = frozenIds[k]!;
      if (pos[base + ice]! & FROZEN && near[ice]!.includes(i)) salt |= 1 << (11 + k);
    }
    return salt;
  };

  const heuristic = (pos: Int32Array, base: number): number => {
    let runs = 0;
    let bottoms = 0;
    for (let i = 0; i < n; i++) {
      const v = pos[base + i]!;
      if ((v & 0xf) === 0) continue;
      runs += runCount(v);
      bottoms |= 1 << (v & 0xf);
    }
    let distinct = 0;
    for (let b = bottoms; b !== 0; b &= b - 1) distinct++;
    return runs - distinct;
  };

  const isGoal = (pos: Int32Array, base: number): boolean => {
    for (let i = 0; i < n; i++) {
      const v = pos[base + i]! & 0xffff;
      if (v !== 0 && v !== FULL_PATTERN[caps[i]!]! * (v & 0xf)) return false;
    }
    return true;
  };

  let capacity = 1024;
  let pool = new Int32Array(capacity * n);
  let parent = new Int32Array(capacity);
  let via = new Int32Array(capacity);
  let depth = new Int32Array(capacity);
  let closed = new Uint8Array(capacity);
  let count = 0;

  const table = new PositionTable();
  const buckets: number[][] = [];
  const push = (node: number, f: number): void => {
    while (buckets.length <= f) buckets.push([]);
    buckets[f]!.push(node);
  };

  const pathTo = (node: number): Move[] => {
    const moves: Move[] = [];
    for (let k = node; parent[k]! >= 0; k = parent[k]!) {
      moves.push({ from: via[k]! >> 4, to: via[k]! & 0xf });
    }
    return moves.reverse();
  };

  board.flasks.forEach((f, i) => (pool[i] = pack(f)));
  parent[0] = -1;
  count = 1;
  if (isGoal(pool, 0)) return { status: 'solved', moves: [], states: 1 };

  const hashOf = (pos: Int32Array, base: number): [number, number] => {
    let lo = 0;
    let hi = 0;
    for (let i = 0; i < n; i++) {
      const salt = saltOf(pos, base, i);
      const v = pos[base + i]!;
      lo = (lo + mixLo(v, salt)) | 0;
      hi = (hi + mixHi(v, salt)) | 0;
    }
    return [lo, hi];
  };
  const [rootLo, rootHi] = hashOf(pool, 0);
  table.getOrAdd(rootLo, rootHi, 0);
  push(0, weight * heuristic(pool, 0));

  let limitHit = false;
  for (let f = 0; f < buckets.length; ) {
    const bucket = buckets[f]!;
    const node = bucket.pop();
    if (node === undefined) {
      f++;
      continue;
    }
    if (closed[node]) continue;
    closed[node] = 1;
    const base = node * n;
    if (isGoal(pool, base)) return { status: 'solved', moves: pathTo(node), states: count };

    for (let from = 0; from < n; from++) {
      const a = pool[base + from]!;
      if ((a & 0xf) === 0 || a & LOCKED) continue;
      const la = layerCount(a);
      const color = (a >>> ((la - 1) * 4)) & 0xf;
      if ((a & 0xffff) === FULL_PATTERN[caps[from]!]! * color) continue;
      let run = 1;
      for (let k = la - 2; k >= 0; k--) {
        if (((a >>> (k * 4)) & 0xf) !== color || (a >>> (HIDDEN_SHIFT + k)) & 1) break;
        run++;
      }

      for (let to = 0; to < n; to++) {
        if (to === from) continue;
        const b = pool[base + to]!;
        if (b & LOCKED || (fixed[to] !== 0 && fixed[to] !== color)) continue;
        const lb = layerCount(b);
        const free = caps[to]! - lb;
        if (free === 0) continue;
        if (lb > 0 && ((b >>> ((lb - 1) * 4)) & 0xf) !== color) continue;

        const amount = run < free ? run : free;
        const rest = la - amount;
        let na = a & ((1 << (rest * 4)) - 1);
        // Keep hidden bits below the new top; the new top itself becomes visible.
        if (rest > 1) na |= a & (((1 << (rest - 1)) - 1) << HIDDEN_SHIFT);
        let nb = b;
        for (let k = 0; k < amount; k++) nb |= color << ((lb + k) * 4);
        const done = (nb & 0xffff) === FULL_PATTERN[caps[to]!]! * color;
        if (done) nb &= 0xffff;

        if (count === capacity) {
          capacity *= 2;
          pool = growInt32(pool, capacity * n);
          parent = growInt32(parent, capacity);
          via = growInt32(via, capacity);
          depth = growInt32(depth, capacity);
          const nextClosed = new Uint8Array(capacity);
          nextClosed.set(closed);
          closed = nextClosed;
        }
        const child = count * n;
        for (let i = 0; i < n; i++) pool[child + i] = pool[base + i]!;
        pool[child + from] = na;
        pool[child + to] = nb;
        if (done) {
          for (let i = 0; i < n; i++) {
            const v = pool[child + i]!;
            if (v & CURTAIN && curtains[i] === color) pool[child + i] = v & ~CURTAIN;
          }
          for (const ice of frozenIds) {
            const v = pool[child + ice]!;
            if (v & FROZEN && (near[ice]!.length === 0 || near[ice]!.includes(to))) {
              pool[child + ice] = v & ~FROZEN;
            }
          }
        }

        const [lo, hi] = hashOf(pool, child);
        const g = depth[node]! + 1;
        const known = table.getOrAdd(lo, hi, count);
        let target = known;
        if (known === -1) {
          target = count++;
        } else if (closed[known] || depth[known]! <= g) {
          continue;
        } else {
          // Same position up to a permutation: keep the arrangement this path leads to.
          pool.copyWithin(known * n, child, child + n);
        }
        depth[target] = g;
        parent[target] = node;
        via[target] = (from << 4) | to;
        push(target, g + weight * heuristic(pool, target * n));
        if (count >= maxStates) {
          limitHit = true;
          break;
        }
      }
      if (limitHit) break;
    }
    if (limitHit) break;
    // With a weight the lowest bucket may move back; with weight 1 it never does.
    if (weight > 1) f = 0;
  }
  return { status: limitHit ? 'limit' : 'unsolvable', moves: [], states: count };
}

/** Canonical position key: flasks sorted within groups of interchangeable ones. */
export function canonicalKey(board: Board): string {
  return board.flasks
    .map((f, i) => {
      const ice = neighbours(board.rows, i).filter((k) => board.flasks[k]!.frozen);
      const layers = f.layers.map((c, k) => (f.hidden[k] ? `?${c}` : `${c}`)).join('.');
      return `${f.capacity}/${f.fixedColor}/${f.curtain}/${f.frozen ? 1 : 0}/${ice.join('+')}/${layers}`;
    })
    .sort()
    .join('|');
}

export function solveBfs(board: Board, maxStates = 200_000): SolveResult {
  if (isWin(board)) return { status: 'solved', moves: [], states: 1 };
  interface Node {
    board: Board;
    prev: Node | null;
    move: Move | null;
  }
  const seen = new Set([canonicalKey(board)]);
  let frontier: Node[] = [{ board, prev: null, move: null }];
  while (frontier.length > 0) {
    const next: Node[] = [];
    for (const node of frontier) {
      for (const move of legalMoves(node.board)) {
        const { board: after, outcome } = applyPour(node.board, move.from, move.to);
        const key = canonicalKey(after);
        if (seen.has(key)) continue;
        seen.add(key);
        const child: Node = { board: after, prev: node, move };
        if (outcome.win) {
          const moves: Move[] = [];
          for (let k: Node | null = child; k?.move; k = k.prev) moves.push(k.move);
          return { status: 'solved', moves: moves.reverse(), states: seen.size };
        }
        if (seen.size >= maxStates) return { status: 'limit', moves: [], states: seen.size };
        next.push(child);
      }
    }
    frontier = next;
  }
  return { status: 'unsolvable', moves: [], states: seen.size };
}

/** Replays moves through the game rules. Returns the final board or null if a move is illegal. */
export function replay(board: Board, moves: readonly Move[]): Board | null {
  let current = board;
  for (const m of moves) {
    try {
      current = applyPour(current, m.from, m.to).board;
    } catch {
      return null;
    }
  }
  return current;
}

/** Next move from the current position. Any solution will do, so the search is greedy. */
export function findHint(board: Board, maxStates = 120_000): SolveResult {
  return solve(board, { maxStates, weight: 3 });
}

/**
 * Checks whether the position is a dead end: the whole reachable space is explored and has no win.
 * `maxStates` keeps it cheap enough to run after every move.
 */
export function isDeadEnd(board: Board, maxStates = 2_500): boolean {
  return solve(board, { maxStates, weight: 3 }).status === 'unsolvable';
}
