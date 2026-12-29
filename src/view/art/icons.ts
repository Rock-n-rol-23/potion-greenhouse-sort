/** UI icons, drawn once and cached. */

import type { Texture } from 'pixi.js';
import { UI } from './colors';
import { at, circle, fill, paint, roundRect, shape, stroke, type Ctx } from './paint';

function icon(key: string, draw: (c: Ctx) => void, size = 32): Texture {
  return paint(`icon:${key}`, size, size, (c) => {
    c.translate(size / 2, size / 2);
    draw(c);
  });
}

export const icons = {
  pause: () =>
    icon('pause', (c) => {
      roundRect(c, -8, -9, 5, 18, 1.6);
      shape(c, UI.panel, 1.8);
      roundRect(c, 3, -9, 5, 18, 1.6);
      shape(c, UI.panel, 1.8);
    }),
  undo: () =>
    icon('undo', (c) => {
      c.beginPath();
      c.arc(1, 1, 9, Math.PI * 0.15, Math.PI * 1.55);
      stroke(c, 3.2, UI.text);
      c.beginPath();
      c.moveTo(-8, -2);
      c.lineTo(-12, -9);
      c.lineTo(-3, -8);
      c.closePath();
      shape(c, UI.text, 1.4);
    }),
  hint: () =>
    icon('hint', (c) => {
      circle(c, 0, -2, 8);
      shape(c, '#FFE08A', 1.8);
      roundRect(c, -4, 6, 8, 5, 1.5);
      shape(c, '#E0A02E', 1.6);
      c.beginPath();
      c.moveTo(-2, -4);
      c.quadraticCurveTo(0, -8, 3, -3);
      stroke(c, 1.6, '#FFF8DC');
    }),
  flask: () =>
    icon('flask', (c) => {
      c.beginPath();
      c.moveTo(-6, -10);
      c.lineTo(-6, 4);
      c.arc(0, 4, 6, Math.PI, 0, true);
      c.lineTo(6, -10);
      c.closePath();
      shape(c, '#DDF3FF', 1.8);
      c.beginPath();
      c.moveTo(-5, 1);
      c.lineTo(-5, 4);
      c.arc(0, 4, 5, Math.PI, 0, true);
      c.lineTo(5, 1);
      c.closePath();
      fill(c, '#5CCB5F');
      roundRect(c, -8, -13, 16, 4, 1.5);
      shape(c, '#D9914F', 1.5);
    }),
  shuffle: () =>
    icon('shuffle', (c) => {
      c.beginPath();
      c.moveTo(-10, -6);
      c.lineTo(4, 6);
      c.moveTo(-10, 6);
      c.lineTo(4, -6);
      stroke(c, 2.6, UI.text);
      c.beginPath();
      c.moveTo(2, -10);
      c.lineTo(10, -6);
      c.lineTo(2, -2);
      c.closePath();
      shape(c, UI.text, 1.2);
      c.beginPath();
      c.moveTo(2, 2);
      c.lineTo(10, 6);
      c.lineTo(2, 10);
      c.closePath();
      shape(c, UI.text, 1.2);
    }),
  gear: () =>
    icon('gear', (c) => {
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * i) / 4;
        c.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
        c.lineTo(Math.cos(a + 0.22) * 7.2, Math.sin(a + 0.22) * 7.2);
      }
      c.closePath();
      shape(c, UI.panel, 1.6);
      circle(c, 0, 0, 3.4);
      shape(c, UI.text, 1.4);
    }),
  home: () =>
    icon('home', (c) => {
      c.beginPath();
      c.moveTo(0, -11);
      c.lineTo(12, 0);
      c.lineTo(8, 0);
      c.lineTo(8, 10);
      c.lineTo(-8, 10);
      c.lineTo(-8, 0);
      c.lineTo(-12, 0);
      c.closePath();
      shape(c, UI.panel, 1.8);
    }),
  restart: () =>
    icon('restart', (c) => {
      c.beginPath();
      c.arc(0, 1, 8, -0.4, Math.PI * 1.4);
      stroke(c, 3, UI.text);
      c.beginPath();
      c.moveTo(6, -8);
      c.lineTo(12, -4);
      c.lineTo(4, -1);
      c.closePath();
      shape(c, UI.text, 1.2);
    }),
  close: () =>
    icon('close', (c) => {
      c.beginPath();
      c.moveTo(-7, -7);
      c.lineTo(7, 7);
      c.moveTo(7, -7);
      c.lineTo(-7, 7);
      stroke(c, 3, UI.text);
    }),
  check: () =>
    icon('check', (c) => {
      c.beginPath();
      c.moveTo(-8, 0);
      c.lineTo(-2, 7);
      c.lineTo(9, -7);
      stroke(c, 3.2, '#1E6B2A');
    }),
  lock: () =>
    icon('lock', (c) => {
      roundRect(c, -7, -1, 14, 11, 2);
      shape(c, '#F2B544', 1.6);
      c.beginPath();
      c.arc(0, -2, 5, Math.PI, 0);
      stroke(c, 2.2, UI.text);
    }),
  play: () =>
    icon('play', (c) => {
      c.beginPath();
      c.moveTo(-5, -8);
      c.lineTo(9, 0);
      c.lineTo(-5, 8);
      c.closePath();
      shape(c, '#1E6B2A', 1.4);
    }),
  sound: (on: boolean) =>
    icon(`sound:${on}`, (c) => {
      c.beginPath();
      c.moveTo(-8, -3);
      c.lineTo(-3, -3);
      c.lineTo(3, -8);
      c.lineTo(3, 8);
      c.lineTo(-3, 3);
      c.lineTo(-8, 3);
      c.closePath();
      shape(c, UI.text, 1.5);
      if (on) {
        c.beginPath();
        c.arc(4, 0, 5, -0.8, 0.8);
        stroke(c, 1.8, UI.text);
        c.beginPath();
        c.arc(4, 0, 8, -0.8, 0.8);
        stroke(c, 1.8, UI.text);
      } else {
        c.beginPath();
        c.moveTo(6, -5);
        c.lineTo(12, 5);
        c.moveTo(12, -5);
        c.lineTo(6, 5);
        stroke(c, 2, '#A33');
      }
    }),
  music: (on: boolean) =>
    icon(`music:${on}`, (c) => {
      c.beginPath();
      c.moveTo(-2, 6);
      c.lineTo(-2, -8);
      c.lineTo(8, -11);
      c.lineTo(8, 3);
      stroke(c, 2.2, on ? UI.text : '#8A8074');
      circle(c, -5, 7, 3.2);
      shape(c, on ? UI.text : '#8A8074', 1.4);
      circle(c, 5, 4, 3.2);
      shape(c, on ? UI.text : '#8A8074', 1.4);
    }),
};

export function handTexture(): Texture {
  return paint('hand', 46, 54, (c) => {
    c.translate(16, 8);
    c.beginPath();
    c.moveTo(4, 0);
    c.quadraticCurveTo(10, 0, 10, 8);
    c.lineTo(10, 22);
    c.quadraticCurveTo(22, 18, 24, 28);
    c.quadraticCurveTo(24, 40, 12, 42);
    c.lineTo(2, 42);
    c.quadraticCurveTo(-8, 40, -6, 28);
    c.lineTo(-2, 16);
    c.quadraticCurveTo(-2, 0, 4, 0);
    c.closePath();
    shape(c, '#FFE0B8', 2);
    circle(c, 6, 6, 3);
    fill(c, 'rgba(255,255,255,0.45)');
  });
}

export function chestTexture(open: boolean): Texture {
  return paint(`chest:${open}`, 120, 96, (c) => {
    c.translate(60, 78);
    roundRect(c, -42, -28, 84, 36, 6);
    shape(c, '#C77B45', 2.2);
    if (open) {
      c.beginPath();
      c.moveTo(-42, -28);
      c.quadraticCurveTo(0, -62, 42, -28);
      c.lineTo(36, -22);
      c.quadraticCurveTo(0, -48, -36, -22);
      c.closePath();
      shape(c, '#E0A02E', 2.2);
      circle(c, 0, -40, 8);
      shape(c, '#FFD45A', 1.6);
    } else {
      roundRect(c, -44, -48, 88, 24, 8);
      shape(c, '#E0A02E', 2.2);
      roundRect(c, -8, -36, 16, 14, 3);
      shape(c, '#8A4B2A', 1.6);
    }
    at(c, 0, -8, 0, () => {
      roundRect(c, -10, -6, 20, 12, 2);
      shape(c, '#FFD45A', 1.5);
    });
  });
}
