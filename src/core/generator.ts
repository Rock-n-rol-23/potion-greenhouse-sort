/**
 * Level generator: starts from the solved position and pours layers back (section 8.4).
 * Used by tools/generate-levels.ts for the campaign and by the daily challenge at runtime.
 * It does not guarantee anything on its own: every result has to go through the solver.
 */

import { Rng } from './rng';
import type { FlaskDef } from './state';

export const FLASK_CAPACITY = 4;
export const PALETTE_SIZE = 12;

export interface GenSpec {
  colors: number;
  empties: number;
  /** Allowed number of colour groups after scrambling: more groups = more moves. */
  minRuns: number;
  maxRuns: number;
  /**
   * 0 = only pours that can be undone by a legal move (the board stays solvable by construction,
   * but mixes weakly). Above 0 also allows pours that expose another colour: the board mixes
   * deeper, and the solver has to throw away the unsolvable ones.
   */
  looseness: number;
  /** Total number of hidden layers. */
  hidden: number;
  /** Put all hidden layers into this many flasks (0 = spread them freely). */
  hiddenFlasks?: number;
  curtains: number;
  ice: number;
  /** Extra empty flasks that take only one colour. */
  fixedEmpty: number;
  /** Full flasks that later take only one colour. */
  fixedFull: number;
}

type Stacks = number[][];

export function countRuns(layers: readonly number[]): number {
  let runs = 0;
  layers.forEach((c, i) => {
    if (i === 0 || layers[i - 1] !== c) runs++;
  });
  return runs;
}

const totalRuns = (stacks: Stacks): number => stacks.reduce((sum, s) => sum + countRuns(s), 0);

/** Random reverse pours until all full flasks are mixed enough and the empty ones are empty again. */
export function scramble(rng: Rng, spec: GenSpec, maxSteps = 800): Stacks | null {
  const stacks: Stacks = [];
  for (let c = 1; c <= spec.colors; c++) stacks.push(Array<number>(FLASK_CAPACITY).fill(c));
  for (let i = 0; i < spec.empties; i++) stacks.push([]);

  for (let step = 0; step < maxSteps; step++) {
    const runs = totalRuns(stacks);
    const empties = stacks.filter((s) => s.length === 0).length;
    if (runs >= spec.minRuns && runs <= spec.maxRuns && empties === spec.empties) return stacks;

    const options: { x: number; y: number; k: number; weight: number }[] = [];
    stacks.forEach((from, x) => {
      if (from.length === 0) return;
      const color = from[from.length - 1]!;
      let run = 0;
      for (let i = from.length - 1; i >= 0 && from[i] === color; i--) run++;

      for (let k = 1; k <= run; k++) {
        const drains = k === from.length;
        const exposes = k === run && !drains;
        if (exposes && spec.looseness === 0) continue;
        stacks.forEach((onto, y) => {
          if (y === x || FLASK_CAPACITY - onto.length < k) return;
          const top = onto.length > 0 ? onto[onto.length - 1]! : 0;
          let weight = exposes ? spec.looseness : 1;
          if (top === color) {
            // Reversible only if `from` was full: the forward pour then stops halfway.
            weight *= from.length === FLASK_CAPACITY || spec.looseness > 0 ? 0.05 : 0;
          } else if (top === 0) {
            weight *= drains ? 0 : 0.35;
          } else {
            weight *= 1 + onto.length;
          }
          if (drains) weight *= 3;
          if (k < run) weight *= runs >= spec.maxRuns ? 0.02 : k === 1 ? 1.5 : 1;
          if (weight > 0) options.push({ x, y, k, weight });
        });
      }
    });
    if (options.length === 0) return null;

    let ticket = rng.next() * options.reduce((sum, o) => sum + o.weight, 0);
    let chosen = options[options.length - 1]!;
    for (const o of options) {
      ticket -= o.weight;
      if (ticket <= 0) {
        chosen = o;
        break;
      }
    }
    const from = stacks[chosen.x]!;
    stacks[chosen.y]!.push(...from.splice(from.length - chosen.k, chosen.k));
  }
  return null;
}

/** Hiding one half of a same-colour pair would only add a pointless extra pour. */
function canHide(f: FlaskDef, layer: number): boolean {
  const { layers } = f;
  return (
    layer < layers.length - 1 &&
    layers[layer] !== layers[layer + 1] &&
    (layer === 0 || layers[layer] !== layers[layer - 1])
  );
}

function hideLayers(rng: Rng, flasks: FlaskDef[], total: number, maxFlasks: number): boolean {
  if (total === 0) return true;
  let candidates = rng.shuffle(
    flasks.filter((f) => f.layers.length > 0 && !f.curtain && !f.frozen),
  );
  if (maxFlasks > 0) {
    const perFlask = Math.ceil(total / maxFlasks);
    candidates = candidates
      .filter((f) => f.layers.filter((_, i) => canHide(f, i)).length >= perFlask)
      .slice(0, maxFlasks);
  }
  const slots = candidates.flatMap((f) =>
    f.layers.flatMap((_, i) => (canHide(f, i) ? [{ f, i }] : [])),
  );
  if (slots.length < total) return false;
  for (const { f, i } of rng.shuffle(slots).slice(0, total)) {
    f.hidden ??= f.layers.map(() => false);
    f.hidden[i] = true;
  }
  return true;
}

/** Builds one candidate. Returns null when the random draw does not fit the spec. */
export function generateFlasks(rng: Rng, spec: GenSpec): FlaskDef[] | null {
  const stacks = scramble(rng, spec);
  if (!stacks) return null;

  const full = rng
    .shuffle(stacks.filter((s) => s.length > 0))
    .map((layers): FlaskDef => ({ capacity: FLASK_CAPACITY, layers }));
  if (full.some((f) => countRuns(f.layers) === 1)) return null;

  const colors = Array.from({ length: spec.colors }, (_, i) => i + 1);

  const closed = rng.shuffle(full).slice(0, spec.curtains + spec.ice);
  if (closed.length < spec.curtains + spec.ice) return null;
  const curtainColors = rng.shuffle(colors);
  for (const f of closed.slice(0, spec.curtains)) {
    const color = curtainColors.find((c) => !f.layers.includes(c));
    if (!color) return null;
    curtainColors.splice(curtainColors.indexOf(color), 1);
    f.curtain = color;
  }
  for (const f of closed.slice(spec.curtains)) f.frozen = true;

  const fixedColors = rng.shuffle(colors);
  for (let i = 0; i < spec.fixedFull; i++) {
    const f = rng.pick(full.filter((x) => !x.curtain && !x.frozen && !x.fixedColor));
    if (!f) return null;
    // The bottom colour: the flask tells the player what it wants to become.
    f.fixedColor = f.layers[0]!;
    const taken = fixedColors.indexOf(f.fixedColor);
    if (taken < 0) return null;
    fixedColors.splice(taken, 1);
  }

  if (!hideLayers(rng, full, spec.hidden, spec.hiddenFlasks ?? 0)) return null;

  const flasks = full.slice();
  for (let i = 0; i < spec.fixedEmpty; i++) {
    flasks.push({ capacity: FLASK_CAPACITY, layers: [], fixedColor: fixedColors[i]! });
  }
  for (let i = 0; i < spec.empties; i++) flasks.push({ capacity: FLASK_CAPACITY, layers: [] });
  return flasks;
}

/** Colour pairs that are easy to mix up, with a penalty. */
const SIMILAR: readonly (readonly [number, number, number])[] = [
  [2, 12, 5],
  [3, 10, 4],
  [5, 9, 3],
  [6, 12, 3],
  [1, 7, 2],
  [1, 5, 2],
  [2, 8, 2],
  [4, 10, 2],
  [3, 8, 1],
  [4, 5, 1],
  [1, 9, 1],
  [6, 7, 1],
];

/** Picks `count` palette colours that are easy to tell apart. */
export function pickPalette(rng: Rng, count: number, avoid: readonly number[] = []): number[] {
  const all = Array.from({ length: PALETTE_SIZE }, (_, i) => i + 1);
  let best: number[] = [];
  let bestScore = Infinity;
  for (let attempt = 0; attempt < 40; attempt++) {
    const set = rng.shuffle(all).slice(0, count);
    let score = rng.next() * 3;
    for (const [a, b, penalty] of SIMILAR) {
      if (set.includes(a) && set.includes(b)) score += penalty;
    }
    // A slightly different set than on the previous level keeps the greenhouse varied.
    score += set.filter((c) => avoid.includes(c)).length * 0.4;
    if (score < bestScore) {
      best = set;
      bestScore = score;
    }
  }
  return best;
}

/** Replaces colours 1..n with colours from the palette everywhere on the board. */
export function recolor(flasks: readonly FlaskDef[], palette: readonly number[]): FlaskDef[] {
  const map = (c: number): number => palette[c - 1]!;
  return flasks.map((f) => {
    const out: FlaskDef = { capacity: f.capacity, layers: f.layers.map(map) };
    if (f.hidden) out.hidden = f.hidden.slice();
    if (f.curtain) out.curtain = map(f.curtain);
    if (f.frozen) out.frozen = true;
    if (f.fixedColor) out.fixedColor = map(f.fixedColor);
    return out;
  });
}

/** Sanity check used by the validator: a fixed flask must accept its own colour. */
export function fixedColorsAreReachable(flasks: readonly FlaskDef[]): boolean {
  return flasks.every(
    (f) => !f.fixedColor || flasks.some((o) => o.layers.some((c) => c === f.fixedColor)),
  );
}
