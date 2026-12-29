/** Particle pool. Sprites are created once; nothing is allocated while particles fly. */

import { Container, Sprite, type Texture } from 'pixi.js';
import { POTION, toNumber, lighten } from './art/colors';
import { at, circle, fill, leafPath, paint, radial } from './art/paint';

const POOL = 220;

const textures = {
  dot: (): Texture =>
    paint('p-dot', 12, 12, (c) => {
      circle(c, 6, 6, 5);
      fill(c, '#fff');
    }),
  spark: (): Texture =>
    paint('p-spark', 24, 24, (c) =>
      at(c, 12, 12, 0, () => {
        circle(c, 0, 0, 11);
        fill(c, radial(c, 0, 0, 9, 'rgba(255,255,255,0.75)', 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0)'));
        c.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (Math.PI * i) / 4;
          const r = i % 2 === 0 ? 10 : 2.2;
          c.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
        }
        c.closePath();
        fill(c, '#fff');
      }),
    ),
  petal: (): Texture =>
    paint('p-petal', 14, 18, (c) => {
      leafPath(c, 7, 17, 16, 11, 0);
      fill(c, '#fff');
    }),
  shard: (): Texture =>
    paint('p-shard', 16, 16, (c) => {
      c.beginPath();
      c.moveTo(3, 14);
      c.lineTo(6, 2);
      c.lineTo(14, 9);
      c.closePath();
      fill(c, 'rgba(226,247,255,0.95)');
      c.lineWidth = 1.4;
      c.strokeStyle = 'rgba(70,120,160,0.7)';
      c.stroke();
    }),
  ring: (): Texture =>
    paint('p-ring', 64, 64, (c) => {
      circle(c, 32, 32, 28);
      c.lineWidth = 5;
      c.strokeStyle = 'rgba(255,255,255,0.9)';
      c.stroke();
    }),
};

export type ParticleKind = keyof typeof textures;

export interface ParticleSpec {
  kind: ParticleKind;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  /** px/s² */
  gravity?: number;
  /** Share of speed lost per second. */
  drag?: number;
  life: number;
  delay?: number;
  from: number;
  to: number;
  spin?: number;
  tint?: number;
  glow?: boolean;
  /** Sideways sway of falling petals. */
  flutter?: number;
  alpha?: number;
}

interface Slot {
  sprite: Sprite;
  active: boolean;
  age: number;
  delay: number;
  life: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  from: number;
  to: number;
  spin: number;
  flutter: number;
  phase: number;
  alpha: number;
}

const rnd = (a: number, b: number): number => a + Math.random() * (b - a);

export class Particles extends Container {
  private readonly pool: Slot[] = [];
  private nextSlot = 0;

  constructor() {
    super();
    this.eventMode = 'none';
    for (let i = 0; i < POOL; i++) {
      const sprite = new Sprite();
      sprite.anchor.set(0.5);
      sprite.visible = false;
      this.addChild(sprite);
      this.pool.push({
        sprite, active: false, age: 0, delay: 0, life: 1, vx: 0, vy: 0, gravity: 0, drag: 0,
        from: 1, to: 1, spin: 0, flutter: 0, phase: 0, alpha: 1,
      });
    }
  }

  spawn(spec: ParticleSpec): void {
    // Takes the next slot; under heavy load the oldest particle is reused.
    const p = this.pool[this.nextSlot]!;
    this.nextSlot = (this.nextSlot + 1) % POOL;
    const { sprite } = p;
    p.active = true;
    p.age = 0;
    p.delay = spec.delay ?? 0;
    p.life = spec.life;
    p.vx = spec.vx ?? 0;
    p.vy = spec.vy ?? 0;
    p.gravity = spec.gravity ?? 0;
    p.drag = spec.drag ?? 0;
    p.from = spec.from;
    p.to = spec.to;
    p.spin = spec.spin ?? 0;
    p.flutter = spec.flutter ?? 0;
    p.phase = rnd(0, 6);
    p.alpha = spec.alpha ?? 1;
    sprite.texture = textures[spec.kind]();
    sprite.tint = spec.tint ?? 0xffffff;
    sprite.blendMode = spec.glow ? 'add' : 'normal';
    sprite.position.set(spec.x, spec.y);
    sprite.rotation = spec.spin ? rnd(0, 6) : 0;
    sprite.scale.set(spec.from);
    sprite.visible = p.delay <= 0;
    sprite.alpha = p.alpha;
  }

  update(dt: number): void {
    const s = Math.min(dt, 50) / 1000;
    for (const p of this.pool) {
      if (!p.active) continue;
      if (p.delay > 0) {
        p.delay -= dt;
        if (p.delay > 0) continue;
        p.sprite.visible = true;
      }
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const keep = Math.max(0, 1 - p.drag * s);
      p.vx *= keep;
      p.vy = p.vy * keep + p.gravity * s;
      const { sprite } = p;
      sprite.x += (p.vx + Math.sin(p.phase + p.age * 0.006) * p.flutter) * s;
      sprite.y += p.vy * s;
      sprite.rotation += p.spin * s;
      sprite.scale.set(p.from + (p.to - p.from) * k);
      sprite.alpha = p.alpha * (k < 0.7 ? 1 : (1 - k) / 0.3);
    }
  }

  clearAll(): void {
    for (const p of this.pool) {
      p.active = false;
      p.sprite.visible = false;
    }
  }

  // --- Presets ----------------------------------------------------------------------------------

  sparks(x: number, y: number, count: number, tint = 0xffe08a, power = 1): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + rnd(-0.25, 0.25);
      const v = rnd(60, 170) * power;
      this.spawn({
        kind: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, gravity: 120, drag: 2.4,
        life: rnd(280, 620), from: rnd(0.45, 0.95), to: 0, spin: rnd(-4, 4), tint, glow: true,
      });
    }
  }

  splash(x: number, y: number, color: number, count = 2): void {
    const tint = toNumber(lighten(POTION[color]!, 0.12));
    for (let i = 0; i < count; i++) {
      this.spawn({
        kind: 'dot', x: x + rnd(-4, 4), y, vx: rnd(-42, 42), vy: rnd(-90, -40), gravity: 420,
        life: rnd(180, 300), from: rnd(0.22, 0.45), to: 0.1, tint,
      });
    }
  }

  petals(x: number, y: number, tint: number, count = 8): void {
    for (let i = 0; i < count; i++) {
      const a = rnd(-Math.PI, 0);
      const v = rnd(30, 95);
      this.spawn({
        kind: 'petal', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity: 70, drag: 1.4,
        life: rnd(700, 1300), from: rnd(0.4, 0.75), to: 0.3, spin: rnd(-3, 3), tint, flutter: 26,
      });
    }
  }

  shards(x: number, y: number, w: number, h: number): void {
    for (let i = 0; i < 16; i++) {
      this.spawn({
        kind: 'shard', x: x + rnd(-w / 2, w / 2), y: y + rnd(-h, 0), vx: rnd(-90, 90), vy: rnd(-120, 10),
        gravity: 480, life: rnd(380, 720), from: rnd(0.45, 1.1), to: 0.4, spin: rnd(-7, 7),
      });
    }
    for (let i = 0; i < 8; i++) {
      this.spawn({
        kind: 'spark', x: x + rnd(-w / 2, w / 2), y: y + rnd(-h, 0), vy: rnd(-30, 0), life: rnd(300, 700),
        from: rnd(0.4, 0.8), to: 0, tint: 0xd8f4ff, glow: true,
      });
    }
  }

  ring(x: number, y: number, tint: number, size = 1): void {
    this.spawn({ kind: 'ring', x, y, life: 380, from: 0.2 * size, to: 1.5 * size, tint, glow: true, alpha: 0.8 });
  }

  /** Falling petals and sparks across the given width: level victory. */
  confetti(x: number, y: number, width: number, tints: readonly number[], count = 46): void {
    for (let i = 0; i < count; i++) {
      const glow = i % 4 === 0;
      this.spawn({
        kind: glow ? 'spark' : 'petal', x: x + rnd(0, width), y: y + rnd(-26, 6), vx: rnd(-16, 16),
        vy: rnd(30, 80), gravity: 26, drag: 0.4, life: rnd(1500, 2600), delay: rnd(0, 900),
        from: rnd(0.45, 0.95), to: glow ? 0 : 0.5, spin: rnd(-2.6, 2.6), flutter: 34, glow,
        tint: tints.length > 0 ? tints[i % tints.length]! : 0xffffff,
      });
    }
  }
}
