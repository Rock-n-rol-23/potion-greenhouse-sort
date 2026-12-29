/** Shelves under the flasks and the stream of poured liquid. */

import { Graphics, type Texture } from 'pixi.js';
import { darken, lighten, POTION, toNumber, UI } from './colors';
import { clipped, paint, roundRect, shape, vertical } from './paint';

const BOARD_H = 11;

/** Wooden plank on copper brackets. */
export function shelfTexture(width: number): Texture {
  const w = Math.round(width);
  return paint(`shelf:${w}`, w + 4, 30, (c) => {
    c.translate(2, 2);
    for (const x of [22, w - 22]) {
      c.beginPath();
      c.moveTo(x - 7, BOARD_H - 1);
      c.lineTo(x + 7, BOARD_H - 1);
      c.quadraticCurveTo(x + 5, BOARD_H + 5, x, BOARD_H + 13);
      c.quadraticCurveTo(x - 5, BOARD_H + 5, x - 7, BOARD_H - 1);
      c.closePath();
      shape(c, vertical(c, BOARD_H, BOARD_H + 13, UI.copperLight, UI.copper, UI.copperDark), 1.8);
    }
    roundRect(c, 0, 0, w, BOARD_H, 4.5);
    shape(c, vertical(c, 0, BOARD_H, UI.woodLight, UI.wood, UI.woodDark), 2);
    clipped(c, () => {
      c.fillStyle = 'rgba(255,240,210,0.35)';
      c.fillRect(0, 0, w, 2.6);
      c.strokeStyle = 'rgba(70,40,22,0.35)';
      c.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        const x = ((i * 137) % w) + 8;
        c.beginPath();
        c.moveTo(x, 6 + (i % 3));
        c.quadraticCurveTo(x + 22, 4.6 + (i % 3), x + 46, 6.6 + (i % 2));
        c.stroke();
      }
    });
  });
}

const STEPS = 12;

/**
 * Curved stream from the lip (x0, y0) to the surface (x1, y1).
 * `head` and `tail` run from 0 to 1 along the path: the stream starts falling and then runs out.
 */
export function drawStream(
  g: Graphics,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  head: number,
  tail: number,
  color: number,
  time: number,
): void {
  g.clear();
  if (head <= tail || y1 <= y0) return;
  const base = POTION[color]!;
  const left: number[] = [];
  const right: number[] = [];
  const core: number[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = tail + (head - tail) * (i / STEPS);
    // Thrown sideways from the lip, then gravity takes over.
    const x = x0 + (x1 - x0) * (1 - (1 - t) ** 2.4);
    const y = y0 + (y1 - y0) * t ** 1.7;
    const thin = 3.7 - 1.3 * t + Math.sin(time * 26 - t * 9) * 0.45;
    const half = thin * (i === 0 && tail > 0 ? 0.35 : i === STEPS && head < 1 ? 0.6 : 1);
    left.push(x - half, y);
    right.unshift(x + half, y);
    core.push(x - half * 0.3, y);
  }
  g.poly([...left, ...right]).fill(toNumber(base));
  g.poly([...left, ...right]).stroke({ width: 1, color: toNumber(darken(base, 0.35)), alpha: 0.45 });
  g.moveTo(core[0]!, core[1]!);
  for (let i = 2; i < core.length; i += 2) g.lineTo(core[i]!, core[i + 1]!);
  g.stroke({ width: 1.7, color: toNumber(lighten(base, 0.55)), alpha: 0.75, cap: 'round' });
  if (head >= 1) {
    g.ellipse(x1, y1, 8, 2.1).fill({ color: toNumber(lighten(base, 0.5)), alpha: 0.6 });
  }
}
