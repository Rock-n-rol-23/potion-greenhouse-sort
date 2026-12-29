/** Obstacles from section 7 of the spec and the shelf layout they depend on. */

import type { Flask } from './state';

export const MAX_FLASKS = 15;
const MAX_PER_ROW = 6;

/** Up to 6 flasks: one shelf; 7–12: two; 13–15: three. */
export function computeRows(count: number): number[][] {
  const rowCount = count <= 6 ? 1 : count <= 12 ? 2 : 3;
  const rows: number[][] = [];
  let next = 0;
  for (let r = 0; r < rowCount; r++) {
    const size = Math.ceil((count - next) / (rowCount - r));
    rows.push(Array.from({ length: size }, (_, i) => next + i));
    next += size;
  }
  return rows;
}

/**
 * Puts an extra flask on a shelf without moving the others: neighbours matter for ice,
 * and flasks that jump around the board confuse the player.
 */
export function appendToRows(rows: readonly (readonly number[])[], index: number): number[][] {
  const next = rows.map((r) => r.slice());
  let target = -1;
  for (let r = next.length - 1; r >= 0; r--) {
    const size = next[r]!.length;
    if (size >= MAX_PER_ROW) continue;
    if (target < 0 || size < next[target]!.length) target = r;
  }
  if (target < 0) next.push([index]);
  else next[target]!.push(index);
  return next;
}

export function neighbours(rows: readonly (readonly number[])[], index: number): number[] {
  for (const row of rows) {
    const at = row.indexOf(index);
    if (at < 0) continue;
    const out: number[] = [];
    if (at > 0) out.push(row[at - 1]!);
    if (at < row.length - 1) out.push(row[at + 1]!);
    return out;
  }
  return [];
}

/** M1: opens the top layer if it is hidden. */
export function revealTop(f: Flask): Flask {
  const top = f.layers.length - 1;
  if (top < 0 || !f.hidden[top]) return f;
  const hidden = f.hidden.slice();
  hidden[top] = false;
  return { ...f, hidden };
}

export function revealAll(f: Flask): Flask {
  return f.hidden.some(Boolean) ? { ...f, hidden: f.hidden.map(() => false) } : f;
}

/** M2: indices of the curtains that open when a flask of `color` is completed. */
export function curtainsToOpen(flasks: readonly Flask[], color: number): number[] {
  const out: number[] = [];
  flasks.forEach((f, i) => {
    if (f.curtain === color) out.push(i);
  });
  return out;
}

/**
 * M3: indices of the frozen flasks that melt when the flask `completed` is finished.
 * A frozen flask melts from a neighbour on its shelf; if it stands alone, from any flask.
 */
export function flasksToThaw(
  flasks: readonly Flask[],
  rows: readonly (readonly number[])[],
  completed: number,
): number[] {
  const out: number[] = [];
  flasks.forEach((f, i) => {
    if (!f.frozen) return;
    const near = neighbours(rows, i);
    if (near.length === 0 || near.includes(completed)) out.push(i);
  });
  return out;
}

/** M4: a fixed flask takes only its own colour. */
export function acceptsColor(f: Flask, color: number): boolean {
  return f.fixedColor === 0 || f.fixedColor === color;
}
