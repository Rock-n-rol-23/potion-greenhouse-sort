/** Twelve potion plants. Each colour has its own flower, so the greenhouse reads at a glance. */

import type { Texture } from 'pixi.js';
import { darken, lighten, mix, POTION } from './colors';
import {
  at,
  circle,
  ellipse,
  fill,
  leafPath,
  paint,
  radial,
  shape,
  stroke,
  vertical,
  type Ctx,
} from './paint';

const W = 72;
const H = 118;

function stem(c: Ctx, color: string, lean = 0): void {
  c.beginPath();
  c.moveTo(0, -18);
  c.quadraticCurveTo(lean * 8, -52, lean * 4, -78);
  c.lineWidth = 5;
  c.strokeStyle = '#1B2430';
  c.stroke();
  c.lineWidth = 3;
  c.strokeStyle = color;
  c.stroke();
}

function leaves(c: Ctx, color: string): void {
  for (const [x, y, a, len] of [
    [-2, -36, -1.15, 22],
    [2, -48, 1.05, 20],
    [-1, -62, -0.7, 16],
  ] as const) {
    leafPath(c, x, y, len, len * 0.55, a);
    shape(c, color, 1.6);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.sin(a) * len * 0.7, y - Math.cos(a) * len * 0.7);
    stroke(c, 1, darken(color, 0.25));
  }
}

function pot(c: Ctx): void {
  c.beginPath();
  c.moveTo(-16, -16);
  c.lineTo(16, -16);
  c.lineTo(12, 0);
  c.lineTo(-12, 0);
  c.closePath();
  shape(c, vertical(c, -16, 0, '#E7A36A', '#C77B45', '#8A4B2A'), 2);
  c.beginPath();
  c.moveTo(-18, -18);
  c.lineTo(18, -18);
  c.lineTo(16, -12);
  c.lineTo(-16, -12);
  c.closePath();
  shape(c, '#D9914F', 2);
  ellipse(c, 0, -16, 14, 4);
  fill(c, '#5A3A28');
}

function petals(c: Ctx, n: number, r: number, color: string, inner: number): void {
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    at(c, Math.cos(a) * inner, Math.sin(a) * inner, a + Math.PI / 2, () => {
      leafPath(c, 0, 0, r, r * 0.62, 0);
      shape(c, color, 1.6);
    });
  }
}

function centre(c: Ctx, color: string, r: number): void {
  circle(c, 0, 0, r);
  shape(c, radial(c, -r * 0.3, -r * 0.3, r * 1.4, lighten(color, 0.45), color, darken(color, 0.2)), 1.6);
}

const FLOWERS: readonly ((c: Ctx, color: string) => void)[] = [
  () => {},
  // 1 poppy
  (c, color) => {
    petals(c, 5, 16, color, 7);
    centre(c, '#3A2418', 5);
  },
  // 2 bell
  (c, color) => {
    c.beginPath();
    c.moveTo(-11, -6);
    c.quadraticCurveTo(-14, 10, -6, 16);
    c.quadraticCurveTo(0, 20, 6, 16);
    c.quadraticCurveTo(14, 10, 11, -6);
    c.quadraticCurveTo(0, -14, -11, -6);
    c.closePath();
    shape(c, color, 1.8);
    ellipse(c, -3, 2, 3, 6, -0.3);
    fill(c, 'rgba(255,255,255,0.35)');
  },
  // 3 clover bloom
  (c, color) => {
    for (const [x, y] of [
      [0, -8],
      [-8, 2],
      [8, 2],
    ] as const) {
      circle(c, x, y, 8);
      shape(c, color, 1.6);
    }
    centre(c, lighten(color, 0.35), 4);
  },
  // 4 sunflower
  (c, color) => {
    petals(c, 12, 18, color, 8);
    centre(c, '#6B3E1E', 8);
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * i) / 4;
      circle(c, Math.cos(a) * 3.4, Math.sin(a) * 3.4, 1.1);
      fill(c, '#3A2418');
    }
  },
  // 5 marigold
  (c, color) => {
    petals(c, 8, 15, darken(color, 0.08), 6);
    petals(c, 8, 10, color, 4);
    centre(c, '#7A3E12', 4.5);
  },
  // 6 iris
  (c, color) => {
    for (const a of [-0.7, 0, 0.7]) {
      at(c, 0, 2, a, () => {
        leafPath(c, 0, 0, 20, 12, 0);
        shape(c, a === 0 ? lighten(color, 0.12) : color, 1.6);
      });
    }
    centre(c, '#F6C51A', 3.4);
  },
  // 7 cherry
  (c, color) => {
    petals(c, 5, 14, color, 6);
    centre(c, '#FFF4DC', 4);
  },
  // 8 water lily
  (c, color) => {
    petals(c, 8, 16, color, 5);
    petals(c, 6, 10, lighten(color, 0.18), 3);
    centre(c, '#F6C51A', 3.6);
  },
  // 9 cocoa blossom
  (c, color) => {
    petals(c, 6, 13, color, 6);
    centre(c, '#F2B544', 4);
  },
  // 10 lime star
  (c, color) => {
    petals(c, 6, 16, color, 5);
    centre(c, '#FFF4DC', 4);
  },
  // 11 white lily
  (c, color) => {
    petals(c, 6, 17, color, 5);
    centre(c, '#F6C51A', 3.5);
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI * 2 * i) / 5;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.cos(a) * 7, Math.sin(a) * 7);
      stroke(c, 1.2, '#C9A227');
    }
  },
  // 12 night bloom
  (c, color) => {
    petals(c, 7, 15, color, 6);
    centre(c, '#8EB6FF', 4.5);
  },
];

function drawPlant(c: Ctx, color: number, bloom: boolean): void {
  const potion = POTION[color] ?? '#43A047';
  const leaf = bloom ? '#3E8A4A' : '#6E7A62';
  const stemColor = bloom ? '#2F6B3C' : '#5C6854';
  pot(c);
  if (!bloom) {
    c.save();
    c.globalAlpha = 0.85;
    stem(c, stemColor, 0.4);
    leaves(c, leaf);
    at(c, 6, -74, 0.5, () => {
      ellipse(c, 0, 0, 6, 8);
      shape(c, mix(potion, '#8A9078', 0.55), 1.6);
    });
    c.restore();
    return;
  }
  stem(c, stemColor);
  leaves(c, leaf);
  at(c, 4, -84, 0, () => FLOWERS[color]?.(c, potion));
}

export function plantTexture(color: number, bloom: boolean): Texture {
  return paint(`plant:${color}:${bloom ? 1 : 0}`, W, H, (c) => {
    c.translate(W / 2, H - 2);
    drawPlant(c, color, bloom);
  });
}

export const PLANT_SIZE = { w: W, h: H };

/** Small seed icon. */
export function seedTexture(size = 22): Texture {
  return paint(`seed:${size}`, size, size, (c) => {
    c.translate(size / 2, size / 2);
    c.rotate(-0.5);
    ellipse(c, 0, 0, size * 0.28, size * 0.4);
    shape(c, radial(c, -2, -3, size * 0.4, '#FFF1B0', '#FFD45A', '#E0A02E'), 1.6);
    c.beginPath();
    c.moveTo(0, -size * 0.18);
    c.quadraticCurveTo(size * 0.08, 0, 0, size * 0.22);
    stroke(c, 1.2, '#C9842A');
  });
}
