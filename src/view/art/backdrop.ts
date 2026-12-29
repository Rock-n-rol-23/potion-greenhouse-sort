/** Full-window greenhouse backdrop and the meta scene of the two zones. */

import type { Texture } from 'pixi.js';
import { alpha, darken, lighten, UI } from './colors';
import { circle, fill, leafPath, paint, radial, shape, stroke, vertical, type Ctx } from './paint';

function glassPane(c: Ctx, x: number, y: number, w: number, h: number): void {
  c.fillStyle = alpha('#DDF3FF', 0.07);
  c.fillRect(x, y, w, h);
  c.strokeStyle = alpha('#F0B27A', 0.35);
  c.lineWidth = 2;
  c.strokeRect(x, y, w, h);
}

/** Painted once per size. The caller scales the sprite to the window. */
export function backdropTexture(w: number, h: number): Texture {
  const W = Math.max(2, Math.round(w));
  const H = Math.max(2, Math.round(h));
  return paint(`backdrop:${W}x${H}`, W, H, (c) => {
    c.fillStyle = vertical(c, 0, H, '#173044', UI.skyTop, '#245844', UI.green);
    c.fillRect(0, 0, W, H);

    // Distant glass roof.
    c.fillStyle = alpha('#9FD4C4', 0.08);
    c.beginPath();
    c.moveTo(0, H * 0.18);
    c.lineTo(W * 0.5, H * 0.02);
    c.lineTo(W, H * 0.18);
    c.closePath();
    c.fill();

    const cols = Math.max(3, Math.round(W / 140));
    const rows = Math.max(3, Math.round(H / 160));
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        glassPane(c, (col * W) / cols, (r * H) / rows, W / cols, H / rows);
      }
    }

    // Floor.
    c.fillStyle = vertical(c, H * 0.72, H, alpha('#1C3A2C', 0), '#1A3328', '#14281F');
    c.fillRect(0, H * 0.72, W, H * 0.28);

    // Side foliage.
    for (const side of [0, 1]) {
      const x = side === 0 ? 0 : W;
      const dir = side === 0 ? 1 : -1;
      for (let i = 0; i < 7; i++) {
        const y = H * 0.28 + i * (H * 0.08);
        leafPath(c, x, y, 46 + (i % 3) * 10, 22, dir * (0.9 + (i % 2) * 0.3));
        fill(c, i % 2 === 0 ? '#1E5A3C' : '#276B48');
      }
    }

    // Warm light from above.
    const g = c.createRadialGradient(W * 0.5, H * 0.08, 10, W * 0.5, H * 0.2, W * 0.55);
    g.addColorStop(0, 'rgba(255, 214, 140, 0.22)');
    g.addColorStop(1, 'rgba(255, 214, 140, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H * 0.6);
  });
}

function bush(c: Ctx, x: number, y: number, s: number, color: string): void {
  for (const [dx, dy, r] of [
    [0, 0, 16],
    [-12, 4, 12],
    [12, 3, 13],
    [0, -10, 12],
  ] as const) {
    circle(c, x + dx * s, y + dy * s, r * s);
    fill(c, color);
  }
}

/** Meta greenhouse picture for one zone. `steps` is how many steps are already built. */
export function zoneTexture(zone: number, steps: number, w: number, h: number): Texture {
  const W = Math.round(w);
  const H = Math.round(h);
  return paint(`zone:${zone}:${steps}:${W}x${H}`, W, H, (c) => {
    const pond = zone === 1;
    c.fillStyle = vertical(c, 0, H, pond ? '#1A3348' : '#21485A', pond ? '#1E4A3A' : '#2A5A40');
    c.fillRect(0, 0, W, H);
    // Glass wall.
    c.strokeStyle = alpha('#F0B27A', 0.45);
    c.lineWidth = 3;
    c.strokeRect(8, 8, W - 16, H - 16);
    c.beginPath();
    c.moveTo(W / 2, 8);
    c.lineTo(W / 2, H - 8);
    c.moveTo(8, H * 0.42);
    c.lineTo(W - 8, H * 0.42);
    stroke(c, 2, alpha('#F0B27A', 0.28));

    c.fillStyle = pond ? '#1A3E48' : '#234833';
    c.fillRect(10, H * 0.62, W - 20, H * 0.34);

    if (pond) {
      ellipsePond(c, W * 0.5, H * 0.72, W * 0.34, H * 0.12);
    }

    const built = (n: number): boolean => steps >= n;
    // Each step adds one object. Positions are stable so the scene grows in place.
    if (built(1)) arch(c, W * 0.18, H * 0.62);
    if (built(2)) lanterns(c, W, H * 0.22);
    if (built(3)) flowerBed(c, W * 0.32, H * 0.7, ['#E53935', '#F6C51A', '#F06292']);
    if (built(4)) fountain(c, W * 0.5, H * 0.66);
    if (built(5)) mushrooms(c, W * 0.72, H * 0.74);
    if (built(6)) baskets(c, W * 0.82, H * 0.34);
    if (built(7)) tree(c, W * 0.16, H * 0.6, '#E07A20');
    if (built(8)) roseWindow(c, W * 0.5, H * 0.28);
    if (pond) {
      if (built(1)) lilies(c, W * 0.5, H * 0.72);
      if (built(2)) bridge(c, W * 0.5, H * 0.66);
      if (built(3)) tree(c, W * 0.82, H * 0.58, '#3E8A4A');
      if (built(4)) ferns(c, W * 0.22, H * 0.7);
      if (built(5)) telescope(c, W * 0.7, H * 0.62);
      if (built(6)) den(c, W * 0.78, H * 0.74);
      if (built(7)) cauldron(c, W * 0.34, H * 0.7);
      if (built(8)) moonflower(c, W * 0.5, H * 0.58);
    }
    if (steps === 0) {
      bush(c, W * 0.3, H * 0.68, 0.8, '#2A4A38');
      bush(c, W * 0.7, H * 0.7, 0.7, '#243E32');
    }
  });
}

function ellipsePond(c: Ctx, x: number, y: number, rx: number, ry: number): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  shape(c, radial(c, x, y - ry * 0.3, rx, '#7ED0E0', '#2A7A98', '#1A4A68'), 2);
}

function arch(c: Ctx, x: number, y: number): void {
  c.beginPath();
  c.moveTo(x - 22, y);
  c.lineTo(x - 22, y - 36);
  c.quadraticCurveTo(x, y - 62, x + 22, y - 36);
  c.lineTo(x + 22, y);
  stroke(c, 5, '#3E8A4A');
  for (let i = 0; i < 5; i++) {
    leafPath(c, x - 16 + i * 8, y - 28 - (i % 2) * 8, 14, 8, -0.6 + i * 0.3);
    fill(c, '#4E9A52');
  }
}

function lanterns(c: Ctx, w: number, y: number): void {
  c.beginPath();
  c.moveTo(24, y);
  c.quadraticCurveTo(w / 2, y + 16, w - 24, y);
  stroke(c, 1.6, '#E0A02E');
  for (let i = 0; i < 6; i++) {
    const x = 40 + ((w - 80) * i) / 5;
    const ly = y + Math.sin((i / 5) * Math.PI) * 12;
    c.fillStyle = '#FFD45A';
    c.beginPath();
    c.roundRect(x - 5, ly, 10, 12, 3);
    c.fill();
    circle(c, x, ly + 6, 10);
    fill(c, 'rgba(255, 212, 90, 0.18)');
  }
}

function flowerBed(c: Ctx, x: number, y: number, colors: string[]): void {
  c.fillStyle = '#5A3A28';
  c.beginPath();
  c.ellipse(x, y, 36, 10, 0, 0, Math.PI * 2);
  c.fill();
  colors.forEach((color, i) => {
    const fx = x - 18 + i * 18;
    c.beginPath();
    c.moveTo(fx, y);
    c.lineTo(fx, y - 16);
    stroke(c, 2, '#2F6B3C');
    circle(c, fx, y - 20, 6);
    shape(c, color, 1.4);
  });
}

function fountain(c: Ctx, x: number, y: number): void {
  c.beginPath();
  c.ellipse(x, y, 28, 10, 0, 0, Math.PI * 2);
  shape(c, '#8EB6C8', 2);
  c.fillStyle = '#DDF3FF';
  c.fillRect(x - 3, y - 28, 6, 28);
  circle(c, x, y - 30, 5);
  fill(c, '#DDF3FF');
}

function mushrooms(c: Ctx, x: number, y: number): void {
  for (const [dx, s, cap] of [
    [-12, 1, '#E53935'],
    [4, 0.75, '#F2B544'],
    [16, 0.9, '#E53935'],
  ] as const) {
    c.fillStyle = '#F3E2C4';
    c.fillRect(x + dx - 2 * s, y - 12 * s, 4 * s, 12 * s);
    c.beginPath();
    c.ellipse(x + dx, y - 12 * s, 9 * s, 6 * s, 0, Math.PI, 0);
    shape(c, cap, 1.4);
  }
}

function baskets(c: Ctx, x: number, y: number): void {
  c.beginPath();
  c.moveTo(x, y - 16);
  c.lineTo(x, y);
  stroke(c, 1.5, '#C77B45');
  c.beginPath();
  c.moveTo(x - 12, y);
  c.lineTo(x + 12, y);
  c.lineTo(x + 8, y + 14);
  c.lineTo(x - 8, y + 14);
  c.closePath();
  shape(c, '#C77B45', 1.6);
  bush(c, x, y + 2, 0.45, '#3E8A4A');
}

function tree(c: Ctx, x: number, y: number, fruit: string): void {
  c.fillStyle = '#6E4629';
  c.fillRect(x - 4, y - 36, 8, 36);
  bush(c, x, y - 48, 1.15, '#2F6B3C');
  for (const [dx, dy] of [
    [-8, -50],
    [10, -44],
    [0, -58],
  ] as const) {
    circle(c, x + dx, y + dy, 3.2);
    fill(c, fruit);
  }
}

function roseWindow(c: Ctx, x: number, y: number): void {
  circle(c, x, y, 22);
  shape(c, '#F06292', 2);
  circle(c, x, y, 10);
  shape(c, '#F6C51A', 1.6);
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * i) / 3;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * 22, y + Math.sin(a) * 22);
    stroke(c, 1.4, '#FFF4DC');
  }
}

function lilies(c: Ctx, x: number, y: number): void {
  for (const [dx, dy] of [
    [-16, 0],
    [10, 4],
    [0, -4],
  ] as const) {
    c.beginPath();
    c.ellipse(x + dx, y + dy, 10, 5, 0.2, 0, Math.PI * 2);
    shape(c, '#3E8A4A', 1.3);
    circle(c, x + dx, y + dy - 2, 3);
    fill(c, '#F06292');
  }
}

function bridge(c: Ctx, x: number, y: number): void {
  c.beginPath();
  c.moveTo(x - 40, y);
  c.quadraticCurveTo(x, y - 22, x + 40, y);
  stroke(c, 5, '#C77B45');
  c.beginPath();
  c.moveTo(x - 40, y - 8);
  c.quadraticCurveTo(x, y - 28, x + 40, y - 8);
  stroke(c, 2, '#F0B27A');
}

function ferns(c: Ctx, x: number, y: number): void {
  for (let i = 0; i < 4; i++) {
    leafPath(c, x, y, 28, 10, -0.8 + i * 0.45);
    shape(c, i % 2 ? '#4E9A52' : '#3E8A4A', 1.4);
  }
}

function telescope(c: Ctx, x: number, y: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(-0.6);
  c.fillStyle = '#C77B45';
  c.fillRect(-4, -28, 8, 28);
  c.strokeStyle = UI_OUTLINE;
  c.lineWidth = 1.6;
  c.strokeRect(-4, -28, 8, 28);
  c.restore();
  c.beginPath();
  c.moveTo(x - 8, y);
  c.lineTo(x, y - 10);
  c.lineTo(x + 8, y);
  stroke(c, 2, '#8A4B2A');
}

const UI_OUTLINE = '#1B2430';

function den(c: Ctx, x: number, y: number): void {
  c.beginPath();
  c.ellipse(x, y, 16, 12, 0, Math.PI, 0);
  shape(c, '#3A2A22', 1.6);
  circle(c, x, y - 2, 4);
  fill(c, '#1B2430');
}

function cauldron(c: Ctx, x: number, y: number): void {
  c.beginPath();
  c.ellipse(x, y - 8, 16, 12, 0, 0, Math.PI * 2);
  shape(c, '#3A4450', 1.8);
  c.beginPath();
  c.ellipse(x, y - 14, 12, 4, 0, 0, Math.PI * 2);
  fill(c, '#8E44D0');
  circle(c, x - 4, y - 22, 2);
  fill(c, 'rgba(180,140,255,0.7)');
}

function moonflower(c: Ctx, x: number, y: number): void {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x, y - 22);
  stroke(c, 2.4, '#2F6B3C');
  circle(c, x, y - 28, 10);
  shape(c, '#DDF3FF', 1.6);
  circle(c, x, y - 28, 4);
  fill(c, '#8EB6FF');
}

export function logoMark(size: number): Texture {
  return paint(`logo:${size}`, size, size, (c) => {
    c.translate(size / 2, size * 0.62);
    const s = size / 96;
    c.scale(s, s);
    c.beginPath();
    c.moveTo(-16, -8);
    c.lineTo(-16, 10);
    c.arc(0, 10, 16, Math.PI, 0, true);
    c.lineTo(16, -8);
    c.closePath();
    shape(c, '#DDF3FF', 2.4);
    c.beginPath();
    c.moveTo(-13, 2);
    c.lineTo(-13, 10);
    c.arc(0, 10, 13, Math.PI, 0, true);
    c.lineTo(13, 2);
    c.closePath();
    fill(c, '#5CCB5F');
    c.beginPath();
    c.moveTo(0, -6);
    c.quadraticCurveTo(2, -22, 0, -34);
    stroke(c, 3, '#2F6B3C');
    leafPath(c, 0, -28, 16, 9, -0.8);
    shape(c, '#43A047', 1.5);
    leafPath(c, 0, -30, 14, 8, 0.7);
    shape(c, '#A4D65E', 1.5);
    circle(c, 0, -40, 7);
    shape(c, '#F06292', 1.5);
  });
}

export { darken, lighten };
