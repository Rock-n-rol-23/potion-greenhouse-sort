/** Data model of a level: JSON definitions, runtime board and the helpers that read it. */

import { computeRows } from './mechanics';

export type Difficulty = 'tutorial' | 'easy' | 'medium' | 'hard' | 'superhard';
export type MechanicId = 'hidden' | 'curtain' | 'ice' | 'fixed';

export const MECHANIC_IDS: readonly MechanicId[] = ['hidden', 'curtain', 'ice', 'fixed'];

/** Flask as stored in levels.json. `layers` go from the bottom to the top. */
export interface FlaskDef {
  capacity: number;
  layers: number[];
  hidden?: boolean[];
  /** Colour that has to be completed to open the curtain; 0 or missing = no curtain. */
  curtain?: number;
  frozen?: boolean;
  /** Only this colour may be poured in; 0 or missing = regular flask. */
  fixedColor?: number;
}

export interface LevelDef {
  id: number;
  difficulty: Difficulty;
  seed: number;
  handcrafted: boolean;
  mechanics: MechanicId[];
  flasks: FlaskDef[];
  /** Length of the shortest solution found by the solver. */
  solutionLength: number;
  par: number;
}

export interface LevelsFile {
  version: number;
  levels: LevelDef[];
}

/** Runtime flask. Treated as immutable: rules return new objects for the flasks they change. */
export interface Flask {
  readonly capacity: number;
  readonly layers: readonly number[];
  readonly hidden: readonly boolean[];
  readonly curtain: number;
  readonly frozen: boolean;
  readonly fixedColor: number;
  /** Added by the "+1 flask" booster. */
  readonly extra: boolean;
}

export interface Board {
  readonly flasks: readonly Flask[];
  /** Flask indices by shelf. Ice looks at neighbours on the shelf, so rows are part of the rules. */
  readonly rows: readonly (readonly number[])[];
}

export function createFlask(def: FlaskDef, extra = false): Flask {
  const layers = def.layers.slice();
  const hidden = layers.map((_, i) => def.hidden?.[i] === true);
  // The top layer is always visible (rule M1: a layer opens as soon as it is on top).
  if (hidden.length > 0) hidden[hidden.length - 1] = false;
  return {
    capacity: def.capacity,
    layers,
    hidden,
    curtain: def.curtain ?? 0,
    frozen: def.frozen === true,
    fixedColor: def.fixedColor ?? 0,
    extra,
  };
}

export function createBoard(flasks: readonly FlaskDef[]): Board {
  return {
    flasks: flasks.map((f) => createFlask(f)),
    rows: computeRows(flasks.length),
  };
}

export function isEmpty(f: Flask): boolean {
  return f.layers.length === 0;
}

export function isFull(f: Flask): boolean {
  return f.layers.length >= f.capacity;
}

export function freeSpace(f: Flask): number {
  return f.capacity - f.layers.length;
}

/** Closed by a curtain or ice: cannot be poured from or into. */
export function isLocked(f: Flask): boolean {
  return f.curtain > 0 || f.frozen;
}

/** Filled to capacity with one colour. Hidden layers count by their real colour. */
export function isComplete(f: Flask): boolean {
  if (f.layers.length !== f.capacity) return false;
  const color = f.layers[0];
  return f.layers.every((c) => c === color);
}

export function topColor(f: Flask): number {
  return f.layers.length > 0 ? f.layers[f.layers.length - 1]! : 0;
}

/** Number of visible layers of the same colour on top. A hidden layer breaks the group. */
export function topRun(f: Flask): number {
  const n = f.layers.length;
  if (n === 0) return 0;
  const color = f.layers[n - 1];
  let run = 0;
  for (let i = n - 1; i >= 0; i--) {
    if (f.layers[i] !== color) break;
    if (f.hidden[i] && i !== n - 1) break;
    run++;
  }
  return run;
}

/** Colours present on the board, in order of first appearance. */
export function boardColors(flasks: readonly { layers: readonly number[] }[]): number[] {
  const seen: number[] = [];
  for (const f of flasks) {
    for (const c of f.layers) if (!seen.includes(c)) seen.push(c);
  }
  return seen;
}

export function completedColors(board: Board): number[] {
  return board.flasks.filter(isComplete).map((f) => f.layers[0]!);
}

export function boardsEqual(a: Board, b: Board): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
