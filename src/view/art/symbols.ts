/** Potion symbols for colour-blind mode (section 10.2), drawn around (0, 0) with radius ~r. */

import type { Texture } from 'pixi.js';
import { POTION, toRgb } from './colors';
import { at, circle, ellipse, leafPath, paint, roundRect, type Ctx } from './paint';

function star(c: Ctx, r: number, points: number, inner: number): void {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (Math.PI * i) / points;
    const k = i % 2 === 0 ? r : r * inner;
    c.lineTo(Math.sin(a) * k, -Math.cos(a) * k);
  }
  c.closePath();
}

const SHAPES: readonly ((c: Ctx, r: number) => void)[] = [
  () => {},
  (c, r) => circle(c, 0, 0, r * 0.82),
  (c, r) => roundRect(c, -r * 0.75, -r * 0.75, r * 1.5, r * 1.5, r * 0.2),
  (c, r) => {
    c.beginPath();
    c.moveTo(0, -r * 0.92);
    c.lineTo(r * 0.92, r * 0.7);
    c.lineTo(-r * 0.92, r * 0.7);
    c.closePath();
  },
  (c, r) => {
    c.beginPath();
    c.moveTo(0, -r);
    c.lineTo(r * 0.76, 0);
    c.lineTo(0, r);
    c.lineTo(-r * 0.76, 0);
    c.closePath();
  },
  (c, r) => star(c, r, 5, 0.46),
  (c, r) => {
    const a = r * 0.3;
    c.beginPath();
    for (const [x, y] of [
      [-a, -r], [a, -r], [a, -a], [r, -a], [r, a], [a, a],
      [a, r], [-a, r], [-a, a], [-r, a], [-r, -a], [-a, -a],
    ] as const) {
      c.lineTo(x * 0.9, y * 0.9);
    }
    c.closePath();
  },
  (c, r) => {
    c.beginPath();
    c.moveTo(0, r * 0.88);
    c.bezierCurveTo(-r * 1.5, -r * 0.15, -r * 0.72, -r * 1.15, 0, -r * 0.42);
    c.bezierCurveTo(r * 0.72, -r * 1.15, r * 1.5, -r * 0.15, 0, r * 0.88);
    c.closePath();
  },
  (c, r) => {
    c.beginPath();
    c.moveTo(0, -r);
    c.bezierCurveTo(r * 0.25, -r * 0.45, r * 0.78, -r * 0.1, r * 0.72, r * 0.32);
    c.arc(0, r * 0.28, r * 0.72, 0, Math.PI);
    c.bezierCurveTo(-r * 0.78, -r * 0.1, -r * 0.25, -r * 0.45, 0, -r);
    c.closePath();
  },
  (c, r) => leafPath(c, -r * 0.72, r * 0.72, r * 2.05, r * 1.3, Math.PI / 4),
  (c, r) => {
    c.beginPath();
    c.arc(0, 0, r * 0.92, Math.PI * 0.32, Math.PI * 1.68, false);
    c.arc(r * 0.42, 0, r * 0.74, Math.PI * 1.55, Math.PI * 0.45, true);
    c.closePath();
  },
  (c, r) => circle(c, 0, 0, r * 0.42),
  (c, r) => roundRect(c, -r * 0.95, -r * 0.3, r * 1.9, r * 0.6, r * 0.3),
];

export function drawSymbol(c: Ctx, color: number, r: number): void {
  SHAPES[color]?.(c, r);
}

/** White or dark, whichever is easier to see on the potion. */
function inkFor(color: number): string {
  const [r, g, b] = toRgb(POTION[color]!);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? 'rgba(27,36,48,0.72)' : 'rgba(255,255,255,0.88)';
}

export function symbolTexture(color: number): Texture {
  return paint(`symbol:${color}`, 22, 22, (c) =>
    at(c, 11, 11, 0, () => {
      drawSymbol(c, color, 8);
      c.fillStyle = inkFor(color);
      c.fill();
    }),
  );
}

/** Round badge with a potion colour and its symbol: curtains and fixed flasks. */
export function badgeTexture(color: number, r: number): Texture {
  const size = r * 2 + 6;
  return paint(`badge:${color}:${r}`, size, size, (c) =>
    at(c, size / 2, size / 2, 0, () => {
      circle(c, 0, 0, r);
      c.fillStyle = '#FFF4DC';
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = '#1B2430';
      c.stroke();
      circle(c, 0, 0, r - 3.2);
      c.fillStyle = POTION[color]!;
      c.fill();
      ellipse(c, -r * 0.25, -r * 0.38, r * 0.34, r * 0.2, -0.5);
      c.fillStyle = 'rgba(255,255,255,0.45)';
      c.fill();
      drawSymbol(c, color, r * 0.5);
      c.fillStyle = inkFor(color);
      c.fill();
    }),
  );
}
