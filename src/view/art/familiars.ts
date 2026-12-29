/** Four familiars. Simple silhouettes with faces, readable at 48 px. */

import type { Texture } from 'pixi.js';
import { at, circle, ellipse, fill, paint, shape, stroke, type Ctx } from './paint';

function face(c: Ctx, eyeY: number, smile = true): void {
  circle(c, -4.5, eyeY, 1.7);
  fill(c, '#1B2430');
  circle(c, 4.5, eyeY, 1.7);
  fill(c, '#1B2430');
  circle(c, -4, eyeY - 0.6, 0.6);
  fill(c, '#fff');
  circle(c, 5, eyeY - 0.6, 0.6);
  fill(c, '#fff');
  if (smile) {
    c.beginPath();
    c.arc(0, eyeY + 3, 3.2, 0.25, Math.PI - 0.25);
    stroke(c, 1.4, '#1B2430');
  }
}

function firefly(c: Ctx): void {
  ellipse(c, -10, -2, 9, 5, -0.4);
  shape(c, 'rgba(210,240,255,0.75)', 1.5);
  ellipse(c, 10, -2, 9, 5, 0.4);
  shape(c, 'rgba(210,240,255,0.75)', 1.5);
  ellipse(c, 0, 4, 8, 11);
  shape(c, '#FFE08A', 1.8);
  ellipse(c, 0, 8, 5, 5);
  fill(c, '#FFF6C8');
  circle(c, 0, -8, 6);
  shape(c, '#F2C14E', 1.6);
  face(c, -8);
}

function hedgehog(c: Ctx): void {
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI + (Math.PI * i) / 8;
    c.beginPath();
    c.moveTo(Math.cos(a) * 8, Math.sin(a) * 6 - 2);
    c.lineTo(Math.cos(a) * 16, Math.sin(a) * 14 - 4);
    c.lineTo(Math.cos(a + 0.18) * 8, Math.sin(a + 0.18) * 6 - 2);
    c.closePath();
    shape(c, '#8A5A32', 1.3);
  }
  ellipse(c, 0, 2, 14, 11);
  shape(c, '#C48A52', 1.8);
  ellipse(c, 2, 6, 8, 6);
  fill(c, '#F0D2A8');
  face(c, 2);
  circle(c, 0, 6, 1.6);
  fill(c, '#1B2430');
}

function owl(c: Ctx): void {
  ellipse(c, 0, 2, 14, 16);
  shape(c, '#8A6A48', 1.8);
  ellipse(c, 0, 6, 9, 10);
  fill(c, '#F3E2C4');
  circle(c, -6, -2, 6);
  shape(c, '#FFF8EC', 1.5);
  circle(c, 6, -2, 6);
  shape(c, '#FFF8EC', 1.5);
  circle(c, -6, -2, 2.4);
  fill(c, '#1B2430');
  circle(c, 6, -2, 2.4);
  fill(c, '#1B2430');
  c.beginPath();
  c.moveTo(0, 1);
  c.lineTo(-3, 5);
  c.lineTo(3, 5);
  c.closePath();
  shape(c, '#E0A02E', 1.2);
  c.beginPath();
  c.moveTo(-12, -12);
  c.lineTo(-8, -4);
  c.lineTo(-16, -6);
  c.closePath();
  shape(c, '#6E5236', 1.4);
  c.beginPath();
  c.moveTo(12, -12);
  c.lineTo(8, -4);
  c.lineTo(16, -6);
  c.closePath();
  shape(c, '#6E5236', 1.4);
}

function fox(c: Ctx): void {
  ellipse(c, 10, 8, 10, 5, 0.5);
  shape(c, '#E07A32', 1.6);
  ellipse(c, 0, 4, 13, 11);
  shape(c, '#E8883A', 1.8);
  ellipse(c, 0, 8, 7, 6);
  fill(c, '#FFF1DC');
  c.beginPath();
  c.moveTo(-12, -6);
  c.lineTo(-8, -18);
  c.lineTo(-2, -8);
  c.closePath();
  shape(c, '#E8883A', 1.5);
  c.beginPath();
  c.moveTo(12, -6);
  c.lineTo(8, -18);
  c.lineTo(2, -8);
  c.closePath();
  shape(c, '#E8883A', 1.5);
  face(c, -1);
  circle(c, 0, 3, 1.5);
  fill(c, '#1B2430');
}

const DRAW: Record<string, (c: Ctx) => void> = { firefly, hedgehog, owl, fox };

export function familiarTexture(id: string, size = 64): Texture {
  return paint(`familiar:${id}:${size}`, size, size, (c) => {
    c.translate(size / 2, size / 2 + 2);
    at(c, 0, 0, 0, () => DRAW[id]?.(c), size / 64);
  });
}
