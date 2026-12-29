/** Layered night laboratory: sky, shelves, hearth glow, and the two meta rooms. */

import type { Texture } from 'pixi.js';
import { alpha, POTION } from './colors';
import { circle, fill, paint, radial, shape, stroke, vertical, type Ctx } from './paint';

function jar(c: Ctx, x: number, y: number, s: number, color: string, lit: boolean): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  if (lit) {
    circle(c, 0, -4, 13);
    fill(c, alpha(color, 0.22));
  }
  c.beginPath();
  c.moveTo(-5, -18);
  c.lineTo(-5, -12);
  c.lineTo(-8, -8);
  c.lineTo(-8, 2);
  c.quadraticCurveTo(-8, 9, 0, 9);
  c.quadraticCurveTo(8, 9, 8, 2);
  c.lineTo(8, -8);
  c.lineTo(5, -12);
  c.lineTo(5, -18);
  c.closePath();
  shape(c, lit ? 'rgba(232, 246, 255, 0.95)' : 'rgba(48, 40, 64, 0.92)', 1.2);
  c.beginPath();
  c.moveTo(-6, lit ? -2 : 3);
  c.lineTo(-6, 2);
  c.quadraticCurveTo(0, 7, 6, 2);
  c.lineTo(6, lit ? -2 : 3);
  c.closePath();
  fill(c, lit ? color : 'rgba(78, 64, 96, 0.95)');
  c.fillStyle = 'rgba(255,255,255,0.45)';
  c.fillRect(-6, -8, 1.6, 8);
  c.fillStyle = lit ? '#E0A15A' : '#5A4638';
  c.fillRect(-4, -22, 8, 4);
  c.restore();
}

function shelf(c: Ctx, x: number, y: number, w: number): void {
  c.fillStyle = '#6E4629';
  c.fillRect(x, y, w, 6);
  c.fillStyle = '#C08C5A';
  c.fillRect(x, y, w, 2);
}

/** Cool night sky, moon, stars, distant towers. */
export function skyTexture(w: number, h: number): Texture {
  const W = Math.max(2, Math.round(w));
  const H = Math.max(2, Math.round(h));
  return paint(`sky:${W}x${H}`, W, H, (c) => {
    c.fillStyle = vertical(c, 0, H, '#070614', '#14102C', '#1C1638', '#24182E');
    c.fillRect(0, 0, W, H);
    const mx = W * 0.78;
    const my = H * 0.13;
    const halo = c.createRadialGradient(mx, my, 6, mx, my, Math.min(W, H) * 0.34);
    halo.addColorStop(0, 'rgba(186, 214, 255, 0.42)');
    halo.addColorStop(0.45, 'rgba(120, 150, 220, 0.12)');
    halo.addColorStop(1, 'rgba(120, 150, 220, 0)');
    c.fillStyle = halo;
    c.fillRect(0, 0, W, H * 0.55);
    circle(c, mx, my, Math.min(W, H) * 0.048);
    fill(c, '#F4F0D8');
    circle(c, mx - 7, my - 3, Math.min(W, H) * 0.01);
    fill(c, 'rgba(170, 180, 210, 0.45)');
    for (let i = 0; i < 70; i++) {
      const x = (((i * 97) % 1000) / 1000) * W;
      const y = (((i * 53) % 480) / 1000) * H;
      circle(c, x, y, i % 9 === 0 ? 1.5 : 0.7);
      fill(c, `rgba(230, 236, 255, ${0.28 + (i % 5) * 0.1})`);
    }
    c.fillStyle = '#0C0A18';
    const towers = [
      [0.02, 0.34, 0.1, 0.28],
      [0.12, 0.28, 0.08, 0.34],
      [0.86, 0.3, 0.12, 0.32],
    ] as const;
    for (const [x, y, tw, th] of towers) {
      c.fillRect(W * x, H * y, W * tw, H * th);
      c.beginPath();
      c.moveTo(W * x, H * y);
      c.lineTo(W * (x + tw / 2), H * (y - 0.05));
      c.lineTo(W * (x + tw), H * y);
      c.fill();
      c.fillStyle = 'rgba(255, 196, 110, 0.55)';
      c.fillRect(W * (x + tw * 0.35), H * (y + 0.06), W * tw * 0.22, H * 0.035);
      c.fillStyle = '#0C0A18';
    }
  });
}

/** Mid layer: arched window, side shelves, silhouetted jars. Transparent centre keeps flasks clear. */
export function midTexture(w: number, h: number): Texture {
  const W = Math.max(2, Math.round(w));
  const H = Math.max(2, Math.round(h));
  return paint(`mid:${W}x${H}`, W, H, (c) => {
    c.strokeStyle = alpha('#D7A15A', 0.7);
    c.lineWidth = Math.max(5, W * 0.01);
    c.beginPath();
    c.moveTo(W * 0.08, H);
    c.lineTo(W * 0.08, H * 0.36);
    c.quadraticCurveTo(W * 0.5, H * 0.1, W * 0.92, H * 0.36);
    c.lineTo(W * 0.92, H);
    c.stroke();

    const side = Math.min(W * 0.16, 120);
    for (const left of [true, false]) {
      const x = left ? 0 : W - side;
      c.fillStyle = 'rgba(18, 12, 28, 0.55)';
      c.fillRect(x, H * 0.34, side, H * 0.5);
      for (let row = 0; row < 3; row++) {
        const y = H * 0.42 + row * H * 0.12;
        shelf(c, x + 6, y, side - 12);
        for (let i = 0; i < 3; i++) {
          jar(c, x + 16 + i * ((side - 28) / 2), y, 0.85, POTION[1 + ((row + i) % 8)]!, row === 1);
        }
      }
    }

    // Cool shaft from the moon, kept to the right edge.
    c.save();
    c.globalAlpha = 0.08;
    c.fillStyle = '#D6E4FF';
    c.beginPath();
    c.moveTo(W * 0.76, H * 0.12);
    c.lineTo(W * 0.68, H);
    c.lineTo(W * 0.9, H);
    c.closePath();
    c.fill();
    c.restore();
  });
}

/** Warm hearth at the bottom and a soft vignette so the board stays the brightest thing. */
export function glowTextureLayer(w: number, h: number): Texture {
  const W = Math.max(2, Math.round(w));
  const H = Math.max(2, Math.round(h));
  return paint(`glowlayer:${W}x${H}`, W, H, (c) => {
    const hearth = c.createRadialGradient(W * 0.5, H * 1.02, 8, W * 0.5, H * 0.86, W * 0.55);
    hearth.addColorStop(0, 'rgba(255, 132, 48, 0.42)');
    hearth.addColorStop(0.45, 'rgba(180, 70, 30, 0.16)');
    hearth.addColorStop(1, 'rgba(180, 70, 30, 0)');
    c.fillStyle = hearth;
    c.fillRect(0, H * 0.62, W, H * 0.38);

    c.fillStyle = vertical(c, H * 0.8, H, 'rgba(20, 10, 16, 0)', '#1A1018');
    c.fillRect(0, H * 0.8, W, H * 0.2);

    const vig = c.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.18, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4, 2, 10, 0.38)');
    c.fillStyle = vig;
    c.fillRect(0, 0, W, H);
  });
}

/** Single composite kept for callers that still want one texture. */
export function backdropTexture(w: number, h: number): Texture {
  return skyTexture(w, h);
}

function roomBase(c: Ctx, W: number, H: number, vault: boolean): void {
  c.fillStyle = vertical(c, 0, H, vault ? '#12182C' : '#241428', vault ? '#1A2238' : '#3A2030');
  c.fillRect(0, 0, W, H);
  // Window.
  c.fillStyle = vault ? '#1A2848' : '#1A2040';
  c.beginPath();
  c.moveTo(W * 0.62, H * 0.12);
  c.lineTo(W * 0.62, H * 0.38);
  c.lineTo(W * 0.9, H * 0.38);
  c.lineTo(W * 0.9, H * 0.12);
  c.quadraticCurveTo(W * 0.76, H * 0.02, W * 0.62, H * 0.12);
  c.fill();
  circle(c, W * 0.78, H * 0.18, Math.min(W, H) * 0.06);
  fill(c, '#F4F0D8');
  // Floor.
  c.fillStyle = vault ? '#16101C' : '#2A1818';
  c.fillRect(0, H * 0.7, W, H * 0.3);
  c.strokeStyle = alpha('#E0A15A', 0.35);
  c.lineWidth = 2;
  c.strokeRect(4, 4, W - 8, H - 8);
}

/** Meta room. Furniture is always drawn; each restored step lights another piece. */
export function zoneTexture(zone: number, steps: number, w: number, h: number): Texture {
  const W = Math.round(w);
  const H = Math.round(h);
  return paint(`room2:${zone}:${steps}:${W}x${H}`, W, H, (c) => {
    const vault = zone === 1;
    roomBase(c, W, H, vault);
    const lit = (n: number): boolean => steps >= n;

    // Two shelves of collection vials: one more lights up per step.
    shelf(c, W * 0.08, H * 0.4, W * 0.52);
    shelf(c, W * 0.08, H * 0.58, W * 0.52);
    for (let i = 0; i < 8; i++) {
      const row = i < 4 ? 0.4 : 0.58;
      const col = i % 4;
      jar(c, W * 0.14 + col * (W * 0.11), H * row, Math.min(W, H) / 130, POTION[1 + (i % 8)]!, lit(i + 1));
    }

    if (!vault) {
      // Hearth.
      c.fillStyle = '#3A2824';
      c.fillRect(W * 0.1, H * 0.74, W * 0.22, H * 0.16);
      if (lit(1)) {
        c.beginPath();
        c.moveTo(W * 0.16, H * 0.88);
        c.quadraticCurveTo(W * 0.21, H * 0.7, W * 0.26, H * 0.88);
        fill(c, '#FF8A3A');
      }
      if (lit(2)) {
        for (let i = 0; i < 4; i++) {
          circle(c, W * (0.18 + i * 0.16), H * 0.16, 4);
          fill(c, '#FFD45A');
        }
      }
      // Workbench and alembic stay in the room; restoring a step lights them.
      shelf(c, W * 0.34, H * 0.78, W * 0.56);
      c.beginPath();
      c.ellipse(W * 0.7, H * 0.66, W * 0.11, H * 0.09, 0, 0, Math.PI * 2);
      shape(c, lit(4) ? '#E0B06A' : '#6A5344', 1.6);
      c.beginPath();
      c.moveTo(W * 0.78, H * 0.6);
      c.quadraticCurveTo(W * 0.9, H * 0.5, W * 0.86, H * 0.66);
      stroke(c, 2.4, lit(4) ? '#F0C27A' : '#6A5344');
      if (lit(4)) {
        c.beginPath();
        c.ellipse(W * 0.7, H * 0.64, W * 0.06, H * 0.03, 0, 0, Math.PI * 2);
        fill(c, '#8E44D0');
      }
      c.beginPath();
      c.ellipse(W * 0.42, H * 0.74, 14, 7, 0, 0, Math.PI);
      shape(c, lit(5) ? '#C5CED6' : '#5C564E', 1.4);
      c.fillStyle = lit(6) ? '#8E3A5A' : '#4A3040';
      c.fillRect(W * 0.5, H * 0.68, 24, 16);
      jar(c, W * 0.6, H * 0.78, 1.15, '#7ED0E0', lit(7));
      jar(c, W * 0.78, H * 0.78, 1.05, '#F06292', lit(3));
      if (lit(8)) {
        circle(c, W * 0.76, H * 0.22, 10);
        fill(c, 'rgba(244, 240, 216, 0.35)');
      }
    } else {
      shelf(c, W * 0.1, H * 0.62, W * 0.36);
      jar(c, W * 0.16, H * 0.62, 1.2, '#1E6FE0', lit(1));
      jar(c, W * 0.26, H * 0.62, 1.2, '#8E44D0', lit(1));
      jar(c, W * 0.36, H * 0.62, 1.2, '#F06292', lit(1));
      c.strokeStyle = lit(2) ? '#E0B06A' : '#5A4638';
      c.lineWidth = 2.2;
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.moveTo(W * 0.62, H * (0.78 - i * 0.07));
        c.lineTo(W * 0.88, H * (0.74 - i * 0.07));
        c.stroke();
      }
      c.save();
      c.translate(W * 0.52, H * 0.7);
      c.rotate(-0.55);
      c.fillStyle = lit(3) ? '#E0B06A' : '#5A4638';
      c.fillRect(-3, -26, 6, 26);
      c.restore();
      for (let i = 0; i < 5; i++) {
        circle(c, W * 0.22 + i * 12, H * 0.86, 2.6);
        fill(c, lit(4) ? '#7ED0E0' : '#3A3450');
      }
      c.fillStyle = lit(5) ? '#8A5A32' : '#3A2A28';
      c.fillRect(W * 0.68, H * 0.5, W * 0.2, H * 0.18);
      c.beginPath();
      c.ellipse(W * 0.78, H * 0.84, 13, 6, 0, 0, Math.PI * 2);
      shape(c, lit(6) ? '#C08C5A' : '#4A3A30', 1.3);
      c.beginPath();
      c.ellipse(W * 0.4, H * 0.76, 16, 11, 0, 0, Math.PI * 2);
      shape(c, lit(7) ? '#4A5560' : '#2A3038', 1.5);
      if (lit(7)) {
        c.beginPath();
        c.ellipse(W * 0.4, H * 0.72, 11, 3.5, 0, 0, Math.PI * 2);
        fill(c, '#8E44D0');
      }
      circle(c, W * 0.5, H * 0.34, 11);
      shape(c, lit(8) ? radial(c, W * 0.48, H * 0.32, 11, '#FFFFFF', '#C9D6FF', '#8EB6FF') : '#3A4460', 1.4);
    }
  });
}

export function logoMark(size: number): Texture {
  return paint(`logo3:${size}`, size, size, (c) => {
    const cx = size / 2;
    const cy = size * 0.58;
    circle(c, cx + size * 0.16, size * 0.22, size * 0.16);
    fill(c, 'rgba(186, 214, 255, 0.28)');
    circle(c, cx + size * 0.18, size * 0.2, size * 0.09);
    fill(c, '#F4F0D8');
    c.beginPath();
    c.ellipse(cx, cy, size * 0.22, size * 0.16, 0, 0, Math.PI * 2);
    shape(c, '#E0B06A', Math.max(1.5, size * 0.025));
    c.beginPath();
    c.moveTo(cx + size * 0.16, cy - size * 0.08);
    c.quadraticCurveTo(cx + size * 0.34, cy - size * 0.22, cx + size * 0.26, cy);
    stroke(c, Math.max(2, size * 0.035), '#F0C27A');
    c.beginPath();
    c.ellipse(cx, cy - size * 0.02, size * 0.13, size * 0.05, 0, 0, Math.PI * 2);
    fill(c, '#8E44D0');
    jar(c, cx - size * 0.28, cy + size * 0.16, size / 70, '#F06292', true);
    jar(c, cx + size * 0.3, cy + size * 0.18, size / 78, '#1E6FE0', true);
  });
}
