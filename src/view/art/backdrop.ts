/** Night laboratory backdrop and the two rooms of the alchemist's tower. */

import type { Texture } from 'pixi.js';
import { alpha } from './colors';
import { circle, fill, paint, radial, shape, stroke, vertical, type Ctx } from './paint';

function star(c: Ctx, x: number, y: number, r: number, a: number): void {
  circle(c, x, y, r);
  fill(c, `rgba(255, 244, 214, ${a})`);
}

/** Painted once per size. The caller scales the sprite to the window. */
export function backdropTexture(w: number, h: number): Texture {
  const W = Math.max(2, Math.round(w));
  const H = Math.max(2, Math.round(h));
  return paint(`lab:${W}x${H}`, W, H, (c) => {
    c.fillStyle = vertical(c, 0, H, '#12081F', '#24124A', '#3A1A4E', '#1A1028');
    c.fillRect(0, 0, W, H);

    // Moon and its halo.
    const mx = W * 0.78;
    const my = H * 0.12;
    const halo = c.createRadialGradient(mx, my, 8, mx, my, Math.min(W, H) * 0.28);
    halo.addColorStop(0, 'rgba(255, 226, 160, 0.45)');
    halo.addColorStop(1, 'rgba(255, 226, 160, 0)');
    c.fillStyle = halo;
    c.fillRect(0, 0, W, H * 0.45);
    circle(c, mx, my, Math.min(W, H) * 0.055);
    fill(c, '#FFE7B0');
    circle(c, mx - 8, my - 4, Math.min(W, H) * 0.012);
    fill(c, 'rgba(210, 170, 110, 0.45)');

    // Stars, stable for a given size.
    for (let i = 0; i < 48; i++) {
      const x = ((i * 97) % 1000) / 1000 * W;
      const y = ((i * 53) % 420) / 1000 * H;
      star(c, x, y, i % 7 === 0 ? 1.6 : 0.8, 0.35 + (i % 5) * 0.1);
    }

    // Distant tower silhouette.
    c.fillStyle = '#1A0E2C';
    c.beginPath();
    c.moveTo(W * 0.08, H * 0.42);
    c.lineTo(W * 0.08, H * 0.22);
    c.lineTo(W * 0.16, H * 0.16);
    c.lineTo(W * 0.24, H * 0.22);
    c.lineTo(W * 0.24, H * 0.42);
    c.closePath();
    c.fill();
    c.fillStyle = '#2A1840';
    c.fillRect(W * 0.13, H * 0.26, W * 0.05, H * 0.06);

    // Arched window frame, kept dark so flasks stay readable.
    c.strokeStyle = alpha('#E0A15A', 0.55);
    c.lineWidth = Math.max(6, W * 0.012);
    c.beginPath();
    c.moveTo(W * 0.06, H);
    c.lineTo(W * 0.06, H * 0.34);
    c.quadraticCurveTo(W * 0.5, H * 0.08, W * 0.94, H * 0.34);
    c.lineTo(W * 0.94, H);
    c.stroke();

    // Light shaft from the moon, soft and off to the side of the board.
    c.save();
    c.globalAlpha = 0.07;
    c.fillStyle = '#FFE2A0';
    c.beginPath();
    c.moveTo(mx - 6, my);
    c.lineTo(W * 0.7, H);
    c.lineTo(W * 0.92, H);
    c.closePath();
    c.fill();
    c.restore();

    // Stone floor.
    c.fillStyle = vertical(c, H * 0.78, H, 'rgba(28, 16, 36, 0)', '#2A1830', '#160E1C');
    c.fillRect(0, H * 0.78, W, H * 0.22);
    c.strokeStyle = alpha('#C9844A', 0.25);
    c.lineWidth = 2;
    for (let i = 1; i < 5; i++) {
      c.beginPath();
      c.moveTo(0, H * 0.82 + i * 8);
      c.lineTo(W, H * 0.82 + i * 8);
      c.stroke();
    }

    // Copper pipes along the sides.
    for (const x of [W * 0.04, W * 0.96]) {
      c.strokeStyle = '#C9844A';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(x, H * 0.4);
      c.lineTo(x, H * 0.86);
      c.stroke();
      circle(c, x, H * 0.52, 7);
      shape(c, '#E0A15A', 1.5);
    }

    // Warm hearth glow at the bottom, away from the flasks.
    const hearth = c.createRadialGradient(W * 0.5, H * 0.98, 10, W * 0.5, H * 0.9, W * 0.4);
    hearth.addColorStop(0, 'rgba(255, 140, 60, 0.28)');
    hearth.addColorStop(1, 'rgba(255, 140, 60, 0)');
    c.fillStyle = hearth;
    c.fillRect(0, H * 0.7, W, H * 0.3);
  });
}

function vial(c: Ctx, x: number, y: number, color: string): void {
  c.beginPath();
  c.moveTo(x - 6, y - 16);
  c.lineTo(x - 6, y - 4);
  c.quadraticCurveTo(x - 6, y + 6, x, y + 6);
  c.quadraticCurveTo(x + 6, y + 6, x + 6, y - 4);
  c.lineTo(x + 6, y - 16);
  c.closePath();
  shape(c, alpha('#DDF3FF', 0.85), 1.4);
  c.beginPath();
  c.moveTo(x - 4, y - 2);
  c.lineTo(x - 4, y + 2);
  c.quadraticCurveTo(x, y + 5, x + 4, y + 2);
  c.lineTo(x + 4, y - 2);
  c.closePath();
  fill(c, color);
  c.fillStyle = '#C9844A';
  c.fillRect(x - 4, y - 20, 8, 4);
}

/** Meta room picture. `steps` is how many steps of this room are already restored. */
export function zoneTexture(zone: number, steps: number, w: number, h: number): Texture {
  const W = Math.round(w);
  const H = Math.round(h);
  return paint(`room:${zone}:${steps}:${W}x${H}`, W, H, (c) => {
    const vault = zone === 1;
    c.fillStyle = vertical(c, 0, H, vault ? '#1A1030' : '#2A1840', vault ? '#241838' : '#3A2248');
    c.fillRect(0, 0, W, H);
    c.strokeStyle = alpha('#E0A15A', 0.5);
    c.lineWidth = 3;
    c.strokeRect(8, 8, W - 16, H - 16);
    c.fillStyle = vault ? '#1C1228' : '#2A1A30';
    c.fillRect(10, H * 0.68, W - 20, H * 0.28);

    const built = (n: number): boolean => steps >= n;
    if (!vault) {
      if (built(1)) hearth(c, W * 0.22, H * 0.72);
      if (built(2)) lanterns(c, W, H * 0.2);
      if (built(3)) shelf(c, W * 0.62, H * 0.42);
      if (built(4)) alembic(c, W * 0.38, H * 0.66);
      if (built(5)) mortar(c, W * 0.74, H * 0.7);
      if (built(6)) book(c, W * 0.18, H * 0.58);
      if (built(7)) crystals(c, W * 0.5, H * 0.72);
      if (built(8)) moonWindow(c, W * 0.5, H * 0.28);
    } else {
      if (built(1)) orbs(c, W * 0.28, H * 0.5);
      if (built(2)) stair(c, W * 0.78, H * 0.62);
      if (built(3)) telescope(c, W * 0.62, H * 0.64);
      if (built(4)) runes(c, W * 0.5, H * 0.78);
      if (built(5)) cabinet(c, W * 0.22, H * 0.58);
      if (built(6)) nest(c, W * 0.84, H * 0.74);
      if (built(7)) cauldron(c, W * 0.42, H * 0.7);
      if (built(8)) moonstone(c, W * 0.5, H * 0.4);
    }
    if (steps === 0) {
      c.fillStyle = alpha('#8A6A48', 0.35);
      c.fillRect(W * 0.3, H * 0.7, W * 0.4, 8);
    }
  });
}

function hearth(c: Ctx, x: number, y: number): void {
  c.fillStyle = '#3A2A28';
  c.fillRect(x - 18, y - 16, 36, 20);
  c.beginPath();
  c.moveTo(x - 8, y);
  c.quadraticCurveTo(x, y - 22, x + 8, y);
  fill(c, '#FF8A3A');
  circle(c, x, y - 8, 10);
  fill(c, 'rgba(255, 180, 80, 0.25)');
}

function lanterns(c: Ctx, w: number, y: number): void {
  c.beginPath();
  c.moveTo(24, y);
  c.quadraticCurveTo(w / 2, y + 14, w - 24, y);
  stroke(c, 1.6, '#E0A15A');
  for (let i = 0; i < 5; i++) {
    const x = 40 + ((w - 80) * i) / 4;
    const ly = y + Math.sin((i / 4) * Math.PI) * 10;
    c.fillStyle = '#FFD45A';
    c.beginPath();
    c.roundRect(x - 5, ly, 10, 12, 3);
    c.fill();
    circle(c, x, ly + 6, 9);
    fill(c, 'rgba(255, 212, 90, 0.2)');
  }
}

function shelf(c: Ctx, x: number, y: number): void {
  c.fillStyle = '#8A5A32';
  c.fillRect(x - 36, y, 72, 6);
  vial(c, x - 18, y, '#E53935');
  vial(c, x, y, '#1E88E5');
  vial(c, x + 18, y, '#8E44D0');
}

function alembic(c: Ctx, x: number, y: number): void {
  c.beginPath();
  c.ellipse(x, y - 8, 16, 12, 0, 0, Math.PI * 2);
  shape(c, '#C9844A', 1.8);
  c.beginPath();
  c.moveTo(x + 10, y - 16);
  c.quadraticCurveTo(x + 28, y - 28, x + 22, y - 8);
  stroke(c, 3, '#E0A15A');
  circle(c, x - 4, y - 10, 4);
  fill(c, '#8E44D0');
}

function mortar(c: Ctx, x: number, y: number): void {
  c.beginPath();
  c.ellipse(x, y, 14, 8, 0, 0, Math.PI);
  shape(c, '#8A93A0', 1.6);
  c.beginPath();
  c.moveTo(x + 6, y - 16);
  c.lineTo(x + 12, y - 2);
  stroke(c, 3, '#C9B48A');
}

function book(c: Ctx, x: number, y: number): void {
  c.fillStyle = '#6B2E4A';
  c.beginPath();
  c.roundRect(x - 14, y - 10, 28, 18, 2);
  c.fill();
  c.fillStyle = '#F3E2C4';
  c.fillRect(x - 10, y - 6, 20, 10);
}

function crystals(c: Ctx, x: number, y: number): void {
  for (const [dx, h, color] of [
    [-10, 16, '#7ED0E0'],
    [2, 22, '#C9A0FF'],
    [12, 14, '#F6C51A'],
  ] as const) {
    c.beginPath();
    c.moveTo(x + dx, y - h);
    c.lineTo(x + dx + 6, y);
    c.lineTo(x + dx - 6, y);
    c.closePath();
    shape(c, color, 1.3);
  }
}

function moonWindow(c: Ctx, x: number, y: number): void {
  circle(c, x, y, 22);
  shape(c, '#2A1848', 2);
  circle(c, x + 4, y - 2, 10);
  fill(c, '#FFE7B0');
}

function orbs(c: Ctx, x: number, y: number): void {
  for (const [dx, color] of [
    [-16, '#1E88E5'],
    [0, '#8E44D0'],
    [16, '#F06292'],
  ] as const) {
    circle(c, x + dx, y, 9);
    shape(c, radial(c, x + dx - 2, y - 2, 9, '#FFFFFF', color, color), 1.4);
  }
}

function stair(c: Ctx, x: number, y: number): void {
  c.strokeStyle = '#C9844A';
  c.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.moveTo(x - 16, y - i * 8);
    c.lineTo(x + 16, y - i * 8 - 4);
    c.stroke();
  }
}

function telescope(c: Ctx, x: number, y: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(-0.6);
  c.fillStyle = '#C9844A';
  c.fillRect(-4, -28, 8, 28);
  c.restore();
  c.beginPath();
  c.moveTo(x - 8, y);
  c.lineTo(x, y - 10);
  c.lineTo(x + 8, y);
  stroke(c, 2, '#8A4B2A');
}

function runes(c: Ctx, x: number, y: number): void {
  for (let i = 0; i < 5; i++) {
    const a = (Math.PI * 2 * i) / 5;
    circle(c, x + Math.cos(a) * 22, y + Math.sin(a) * 8, 3);
    fill(c, '#7ED0E0');
  }
}

function cabinet(c: Ctx, x: number, y: number): void {
  c.fillStyle = '#6E4629';
  c.fillRect(x - 16, y - 28, 32, 36);
  c.strokeStyle = '#E0A15A';
  c.lineWidth = 1.5;
  c.strokeRect(x - 16, y - 28, 32, 36);
  vial(c, x - 6, y - 8, '#43A047');
  vial(c, x + 6, y - 8, '#F6C51A');
}

function nest(c: Ctx, x: number, y: number): void {
  c.beginPath();
  c.ellipse(x, y, 16, 8, 0, 0, Math.PI * 2);
  shape(c, '#8A5A32', 1.5);
  circle(c, x, y - 6, 5);
  fill(c, '#F3E2C4');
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

function moonstone(c: Ctx, x: number, y: number): void {
  circle(c, x, y, 14);
  shape(c, radial(c, x - 3, y - 3, 14, '#FFFFFF', '#C9D6FF', '#8EB6FF'), 1.6);
  circle(c, x, y, 22);
  fill(c, 'rgba(180, 200, 255, 0.12)');
}

export function logoMark(size: number): Texture {
  return paint(`logo:${size}`, size, size, (c) => {
    c.translate(size / 2, size * 0.58);
    const s = size / 96;
    c.scale(s, s);
    circle(c, 0, -28, 22);
    fill(c, 'rgba(255, 226, 160, 0.25)');
    circle(c, 4, -32, 12);
    fill(c, '#FFE7B0');
    c.beginPath();
    c.ellipse(0, 8, 18, 14, 0, 0, Math.PI * 2);
    shape(c, '#C9844A', 2.2);
    c.beginPath();
    c.moveTo(12, -2);
    c.quadraticCurveTo(28, -16, 22, 4);
    stroke(c, 3.2, '#E0A15A');
    c.beginPath();
    c.ellipse(0, 4, 12, 6, 0, 0, Math.PI * 2);
    fill(c, '#8E44D0');
    circle(c, -4, -6, 2.2);
    fill(c, 'rgba(220, 190, 255, 0.9)');
  });
}
