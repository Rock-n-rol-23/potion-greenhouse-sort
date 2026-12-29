/** Textures of a flask and everything that can be put on it. */

import type { Texture } from 'pixi.js';
import type { Tube } from '../liquid-math';
import { alpha, darken, lighten, mix, POTION, UI } from './colors';
import {
  at,
  circle,
  clipped,
  ellipse,
  fill,
  horizontal,
  paint,
  radial,
  roundRect,
  shape,
  stroke,
  vertical,
  type Ctx,
} from './paint';

const GLASS = 3;
/** Free margin around the flask in its textures. */
export const PAD = 8;

export interface FlaskMetrics {
  w: number;
  h: number;
  rim: number;
  tube: Tube;
  /** Distance from the outer bottom to the inner one. */
  floor: number;
}

export function flaskMetrics(w: number, h: number): FlaskMetrics {
  const rim = 9;
  const floor = GLASS + 0.5;
  const halfWidth = w / 2 - GLASS;
  return {
    w,
    h,
    rim,
    floor,
    tube: {
      halfWidth,
      lip: h - floor,
      radius: halfWidth * 0.94,
      unit: (h - rim - floor - h * 0.065) / 4,
    },
  };
}

/** Canvas with the origin at the bottom centre of the flask. */
function onFlask(key: string, m: FlaskMetrics, draw: (c: Ctx) => void): Texture {
  return paint(`${key}:${m.w}x${m.h}`, m.w + PAD * 2, m.h + PAD * 2, (c) => {
    c.translate(m.w / 2 + PAD, m.h + PAD);
    draw(c);
  });
}

function bodyPath(c: Ctx, m: FlaskMetrics, inset = 0): void {
  const hw = m.w / 2 - inset;
  const top = -(m.h - m.rim * 0.6);
  c.beginPath();
  c.moveTo(-hw, top);
  c.lineTo(-hw, -hw - inset);
  c.arc(0, -hw - inset, hw, Math.PI, 0, true);
  c.lineTo(hw, top);
  c.closePath();
}

export function glassBack(m: FlaskMetrics): Texture {
  return onFlask('glass-back', m, (c) => {
    bodyPath(c, m, 1);
    fill(
      c,
      horizontal(
        c,
        -m.w / 2,
        m.w / 2,
        alpha(UI.glass, 0.42),
        alpha(UI.glass, 0.2),
        alpha(UI.glass, 0.16),
        alpha(UI.glass, 0.34),
      ),
    );
    clipped(c, () => {
      ellipse(c, 0, -2, m.w * 0.42, 9);
      fill(c, alpha('#FFFFFF', 0.22));
    });
  });
}

/** Outline, highlights and the neck ring. `tint` is the potion colour of a fixed flask. */
export function glassFront(m: FlaskMetrics, tint = 0): Texture {
  return onFlask(`glass-front-${tint}`, m, (c) => {
    const { w, h, rim } = m;
    bodyPath(c, m, 1);
    stroke(c, 2.2);

    // Light on the glass.
    const top = -(h - rim - 9);
    c.lineWidth = 4;
    c.strokeStyle = vertical(c, top, -h * 0.28, alpha('#FFFFFF', 0.75), alpha('#FFFFFF', 0.28));
    c.beginPath();
    c.moveTo(-w / 2 + 8.5, top);
    c.lineTo(-w / 2 + 8.5, -h * 0.3);
    c.stroke();
    c.lineWidth = 3.4;
    c.strokeStyle = alpha('#FFFFFF', 0.42);
    c.beginPath();
    c.moveTo(-w / 2 + 8.5, -h * 0.24);
    c.lineTo(-w / 2 + 8.8, -h * 0.2);
    c.stroke();
    c.lineWidth = 1.8;
    c.strokeStyle = alpha('#FFFFFF', 0.3);
    c.beginPath();
    c.arc(0, -w / 2, w / 2 - 5.5, 0.25, 1.15);
    c.stroke();
    c.beginPath();
    c.moveTo(w / 2 - 5.5, top + 2);
    c.lineTo(w / 2 - 5.5, -h * 0.45);
    c.stroke();

    const metal = tint > 0 ? POTION[tint]! : '#D9914F';
    if (tint > 0) {
      // Foot in the potion colour: visible even when the flask holds other layers.
      c.save();
      c.beginPath();
      c.rect(-w / 2 - 6, -13, w + 12, 20);
      c.clip();
      bodyPath(c, m, -1.6);
      stroke(c, 7.4, UI.outline);
      stroke(c, 3.8, metal);
      c.restore();
    }

    const rw = w + 7;
    roundRect(c, -rw / 2, -h, rw, rim, 4.5);
    shape(
      c,
      horizontal(
        c,
        -rw / 2,
        rw / 2,
        lighten(metal, 0.15),
        lighten(metal, 0.55),
        metal,
        darken(metal, 0.3),
      ),
      2,
    );
    c.lineWidth = 1.4;
    c.strokeStyle = alpha('#FFFFFF', 0.6);
    c.beginPath();
    c.moveTo(-rw / 2 + 5, -h + 3);
    c.lineTo(rw / 2 - 12, -h + 3);
    c.stroke();
  });
}

/** Soft light around a selected flask. */
export function selectionGlow(m: FlaskMetrics): Texture {
  const pad = 22;
  return paint(`select:${m.w}x${m.h}`, m.w + pad * 2, m.h + pad * 2, (c) => {
    c.translate(m.w / 2 + pad, m.h + pad);
    c.shadowColor = 'rgba(255,224,130,0.95)';
    c.shadowBlur = 26;
    bodyPath(c, m, 0);
    for (let i = 0; i < 2; i++) fill(c, 'rgba(255,224,130,0.35)');
    c.shadowBlur = 0;
    c.globalCompositeOperation = 'destination-out';
    bodyPath(c, m, 2);
    fill(c, '#000');
  });
}

export function shelfShadow(w: number): Texture {
  return paint(`shadow:${w}`, w + 20, 14, (c) => {
    c.scale(1, 0.25);
    const r = w / 2 + 8;
    circle(c, w / 2 + 10, 28, r);
    fill(c, radial(c, w / 2 + 10, 28, r, 'rgba(10,16,26,0.55)', 'rgba(10,16,26,0.28)', 'rgba(10,16,26,0)'));
  });
}

export function corkTexture(w: number): Texture {
  const cw = w - 5;
  const ch = 19;
  return paint(`cork:${w}`, cw + 8, ch + 8, (c) => {
    c.translate((cw + 8) / 2, 4);
    c.beginPath();
    c.moveTo(-cw / 2, 2.5);
    c.quadraticCurveTo(-cw / 2, 0, -cw / 2 + 3, 0);
    c.lineTo(cw / 2 - 3, 0);
    c.quadraticCurveTo(cw / 2, 0, cw / 2, 2.5);
    c.lineTo(cw / 2 - 3.4, ch - 1.5);
    c.quadraticCurveTo(0, ch + 1.5, -cw / 2 + 3.4, ch - 1.5);
    c.closePath();
    shape(c, horizontal(c, -cw / 2, cw / 2, '#E9BE86', '#D9A266', '#B57C48'), 2);
    clipped(c, () => {
      for (const [x, y, r] of [
        [-9, 6, 1.4], [3, 4.5, 1.1], [10, 8, 1.5], [-3, 11, 1.2], [6, 13, 1], [-12, 13, 1],
      ] as const) {
        ellipse(c, x * (cw / 40), y, r * 1.3, r, 0.4);
        fill(c, 'rgba(120,72,36,0.55)');
      }
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.fillRect(-cw / 2, 0, cw, 2.6);
    });
  });
}

/** Small golden leaf seal that appears on the glass of a finished potion. */
export function sealTexture(): Texture {
  return paint('seal', 26, 26, (c) =>
    at(c, 13, 13, 0, () => {
      c.beginPath();
      for (let i = 0; i < 24; i++) {
        const a = (Math.PI * i) / 12;
        const r = i % 2 === 0 ? 11 : 9.6;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.closePath();
      shape(c, radial(c, -3, -4, 14, '#FFF1B8', '#FFD45A', '#E0A02E'), 1.8);
      c.beginPath();
      c.moveTo(-4.6, 4.6);
      c.bezierCurveTo(-6, -2, -1, -6, 5.4, -5.4);
      c.bezierCurveTo(6, 1, 2, 6, -4.6, 4.6);
      c.closePath();
      fill(c, '#5B9A3B');
      c.beginPath();
      c.moveTo(-4.2, 4.2);
      c.lineTo(2.4, -2.4);
      stroke(c, 1.2, '#3F7327');
    }),
  );
}

export function questionTexture(): Texture {
  return paint('question', 24, 28, (c) => {
    c.font = '900 22px Nunito, system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 4;
    c.strokeStyle = 'rgba(16,20,34,0.85)';
    c.strokeText('?', 12, 15);
    c.fillStyle = '#DCE6FF';
    c.fillText('?', 12, 15);
  });
}

/** Block of ice over the flask. `cracks` 0–2: how close it is to breaking. */
export function iceTexture(m: FlaskMetrics, cracks: number): Texture {
  return onFlask(`ice-${cracks}`, m, (c) => {
    const { w, h } = m;
    const hw = w / 2 + 5;
    c.beginPath();
    c.moveTo(-hw, -h * 0.94);
    c.quadraticCurveTo(-hw + 2, -h - 3, -hw * 0.45, -h - 2);
    c.quadraticCurveTo(0, -h - 7, hw * 0.5, -h - 2);
    c.quadraticCurveTo(hw - 1, -h - 3, hw, -h * 0.93);
    c.lineTo(hw - 0.5, -h * 0.5);
    c.lineTo(hw, -10);
    c.quadraticCurveTo(hw, 3, hw * 0.6, 3);
    c.lineTo(-hw * 0.6, 3);
    c.quadraticCurveTo(-hw, 3, -hw, -10);
    c.closePath();
    const g = c.createLinearGradient(-hw, -h, hw, 0);
    g.addColorStop(0, 'rgba(214,244,255,0.82)');
    g.addColorStop(0.45, 'rgba(142,208,240,0.5)');
    g.addColorStop(1, 'rgba(120,186,232,0.72)');
    fill(c, g);
    stroke(c, 2.2);
    clipped(c, () => {
      c.fillStyle = 'rgba(255,255,255,0.4)';
      for (const [x, tilt, width] of [
        [-hw * 0.6, 30, 9],
        [hw * 0.15, 26, 4],
      ] as const) {
        c.beginPath();
        c.moveTo(x, -h * 0.9);
        c.lineTo(x + width, -h * 0.9);
        c.lineTo(x + width - tilt * 0.4, -h * 0.35);
        c.lineTo(x - tilt * 0.4, -h * 0.35);
        c.closePath();
        c.fill();
      }
      // Snow cap.
      c.beginPath();
      c.moveTo(-hw - 2, -h - 10);
      c.lineTo(hw + 2, -h - 10);
      c.lineTo(hw + 2, -h * 0.9);
      const steps = 5;
      for (let i = steps; i >= 0; i--) {
        const x = -hw + (2 * hw * i) / steps;
        const drop = [6, 14, 7, 17, 8, 12][i]!;
        c.quadraticCurveTo(x + hw / steps, -h * 0.93 + drop + 5, x, -h * 0.94 + drop * 0.4);
      }
      c.closePath();
      fill(c, '#FFFFFF');
      c.lineWidth = 1.4;
      c.strokeStyle = 'rgba(120,170,205,0.8)';
      c.stroke();
      if (cracks > 0) {
        c.strokeStyle = 'rgba(255,255,255,0.95)';
        c.lineWidth = 1.6;
        const web = [
          [[-2, -h * 0.55], [8, -h * 0.66], [4, -h * 0.76], [hw, -h * 0.82]],
          [[-2, -h * 0.55], [-12, -h * 0.48], [-9, -h * 0.4], [-hw, -h * 0.34]],
          [[-2, -h * 0.55], [6, -h * 0.42], [2, -h * 0.3], [10, -h * 0.16], [6, 2]],
          [[-2, -h * 0.55], [-10, -h * 0.66], [-6, -h * 0.74], [-hw, -h * 0.8]],
          [[6, -h * 0.42], [16, -h * 0.38], [hw, -h * 0.44]],
        ] as const;
        for (const line of web.slice(0, cracks * 3)) {
          c.beginPath();
          for (const [x, y] of line) c.lineTo(x, y);
          c.stroke();
        }
      }
    });
    // Snowflake: says "frozen" even without colour.
    at(c, 0, -h * 0.5, 0, () => {
      for (const [width, color] of [
        [5, 'rgba(60,110,160,0.55)'],
        [2.4, '#FFFFFF'],
      ] as const) {
        c.lineWidth = width;
        c.strokeStyle = color;
        for (let i = 0; i < 6; i++) {
          c.save();
          c.rotate((Math.PI * i) / 3);
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(0, -12);
          c.moveTo(-4, -10);
          c.lineTo(0, -6.5);
          c.lineTo(4, -10);
          c.stroke();
          c.restore();
        }
      }
    });
  });
}

/** Cloth of a closed curtain in the colour that opens it. */
export function curtainTexture(m: FlaskMetrics, color: number): Texture {
  return onFlask(`curtain-${color}`, m, (c) => {
    const { w, h } = m;
    const base = mix(POTION[color]!, '#5A3550', 0.18);
    const hw = w / 2 + 5;
    const bottom = -3;
    const folds = 5;
    c.beginPath();
    c.moveTo(-hw + 1, -h + 1);
    c.lineTo(hw - 1, -h + 1);
    c.lineTo(hw, bottom - 5);
    for (let i = folds; i > 0; i--) {
      const x1 = -hw + (2 * hw * (i - 1)) / folds;
      const x0 = -hw + (2 * hw * i) / folds;
      c.quadraticCurveTo((x0 + x1) / 2, bottom + 5, x1, bottom - 5);
    }
    c.closePath();
    fill(c, vertical(c, -h, 0, lighten(base, 0.1), base, darken(base, 0.22)));
    clipped(c, () => {
      for (let i = 0; i < folds; i++) {
        const x = -hw + (2 * hw * i) / folds;
        const fw = (2 * hw) / folds;
        c.fillStyle = horizontal(
          c,
          x,
          x + fw,
          'rgba(255,255,255,0.03)',
          'rgba(255,255,255,0.2)',
          'rgba(14,18,32,0.12)',
          'rgba(14,18,32,0.34)',
        );
        c.fillRect(x, -h, fw, h + 6);
      }
      c.fillStyle = 'rgba(255,214,110,0.92)';
      c.fillRect(-hw, bottom - 13, hw * 2, 3.4);
      c.fillStyle = 'rgba(27,36,48,0.35)';
      c.fillRect(-hw, bottom - 9.6, hw * 2, 1);
    });
    stroke(c, 2.2);
  });
}

/** Rod above the curtain. */
export function curtainRod(m: FlaskMetrics): Texture {
  const w = m.w + 18;
  return paint(`rod:${m.w}`, w + 6, 14, (c) => {
    c.translate(3, 7);
    roundRect(c, 3, -3.4, w - 6, 6.8, 3.4);
    shape(c, vertical(c, -3, 3, '#FFE08A', '#E3A53A', '#A96C22'), 2);
    for (const x of [3.6, w - 3.6]) {
      circle(c, x, 0, 4.4);
      shape(c, radial(c, x - 1.4, -1.6, 6, '#FFF0B8', '#E3A53A', '#A96C22'), 2);
    }
  });
}
