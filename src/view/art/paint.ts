/**
 * All art is drawn with Canvas 2D into textures: it gives soft gradients and clean edges on every
 * device, and the GPU then only moves sprites around. Nothing is loaded from the network.
 */

import { CanvasSource, Texture } from 'pixi.js';
import { UI } from './colors';

export type Ctx = CanvasRenderingContext2D;

const cache = new Map<string, Texture>();
let scale = 2;

/** Texture pixels per design unit. Set once at start, before anything is painted. */
export function setPaintScale(value: number): void {
  scale = Math.max(1, Math.min(4, value));
}

/** Draws once and returns the cached texture afterwards. Sizes are in design units. */
export function paint(key: string, w: number, h: number, draw: (c: Ctx) => void): Texture {
  const cached = cache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const c = canvas.getContext('2d')!;
  c.scale(scale, scale);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  draw(c);
  const texture = new Texture({ source: new CanvasSource({ resource: canvas, resolution: scale }) });
  cache.set(key, texture);
  return texture;
}

export function roundRect(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const k = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + k, y);
  c.arcTo(x + w, y, x + w, y + h, k);
  c.arcTo(x + w, y + h, x, y + h, k);
  c.arcTo(x, y + h, x, y, k);
  c.arcTo(x, y, x + w, y, k);
  c.closePath();
}

export function circle(c: Ctx, x: number, y: number, r: number): void {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
}

export function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, rot = 0): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

/** Closed smooth curve through the points (Catmull–Rom). */
export function blob(c: Ctx, points: readonly (readonly [number, number])[], tension = 1): void {
  const n = points.length;
  const at = (i: number): readonly [number, number] => points[(i + n) % n]!;
  c.beginPath();
  c.moveTo(...at(0));
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const k = tension / 6;
    c.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) * k,
      p1[1] + (p2[1] - p0[1]) * k,
      p2[0] - (p3[0] - p1[0]) * k,
      p2[1] - (p3[1] - p1[1]) * k,
      p2[0],
      p2[1],
    );
  }
  c.closePath();
}

/** Pointed oval from (x, y) in the direction of `angle` (0 = up, clockwise). */
export function leafPath(
  c: Ctx,
  x: number,
  y: number,
  length: number,
  width: number,
  angle: number,
): void {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const pt = (along: number, side: number): [number, number] => [
    x + along * sin + side * cos,
    y - along * cos + side * sin,
  ];
  c.beginPath();
  c.moveTo(x, y);
  c.bezierCurveTo(...pt(length * 0.25, width * 0.62), ...pt(length * 0.72, width * 0.5), ...pt(length, 0));
  c.bezierCurveTo(...pt(length * 0.72, -width * 0.5), ...pt(length * 0.25, -width * 0.62), x, y);
  c.closePath();
}

export function vertical(c: Ctx, y0: number, y1: number, ...stops: string[]): CanvasGradient {
  const g = c.createLinearGradient(0, y0, 0, y1);
  stops.forEach((s, i) => g.addColorStop(stops.length === 1 ? 0 : i / (stops.length - 1), s));
  return g;
}

export function horizontal(c: Ctx, x0: number, x1: number, ...stops: string[]): CanvasGradient {
  const g = c.createLinearGradient(x0, 0, x1, 0);
  stops.forEach((s, i) => g.addColorStop(stops.length === 1 ? 0 : i / (stops.length - 1), s));
  return g;
}

export function radial(
  c: Ctx,
  x: number,
  y: number,
  r: number,
  ...stops: string[]
): CanvasGradient {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach((s, i) => g.addColorStop(stops.length === 1 ? 0 : i / (stops.length - 1), s));
  return g;
}

export function fill(c: Ctx, style: string | CanvasGradient): void {
  c.fillStyle = style;
  c.fill();
}

export function stroke(c: Ctx, width = 2, style: string | CanvasGradient = UI.outline): void {
  c.lineWidth = width;
  c.strokeStyle = style;
  c.stroke();
}

/** Fill and outline the current path: the house style. */
export function shape(c: Ctx, style: string | CanvasGradient, width = 2): void {
  fill(c, style);
  stroke(c, width);
}

/** Runs `draw` clipped to the current path. */
export function clipped(c: Ctx, draw: () => void): void {
  c.save();
  c.clip();
  draw();
  c.restore();
}

export function at(c: Ctx, x: number, y: number, rotation: number, draw: () => void, s = 1): void {
  c.save();
  c.translate(x, y);
  c.rotate(rotation);
  c.scale(s, s);
  draw();
  c.restore();
}

/** Soft round light, used for glows and light spots. */
export function glowTexture(color: string, r = 32): Texture {
  return paint(`glow:${color}:${r}`, r * 2, r * 2, (c) => {
    const [red, green, blue] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    const g = c.createRadialGradient(r, r, 0, r, r, r);
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      g.addColorStop(t, `rgba(${red},${green},${blue},${((1 - t) * (1 - t)).toFixed(3)})`);
    }
    c.fillStyle = g;
    c.fillRect(0, 0, r * 2, r * 2);
  });
}
