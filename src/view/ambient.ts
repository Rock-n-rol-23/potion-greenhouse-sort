/** Floating motes and a slow light pulse. Capped, and still when the player prefers reduced motion. */

import { Container, Sprite } from 'pixi.js';
import { glowTexture } from './art/paint';

interface Mote {
  sprite: Sprite;
  x: number;
  y: number;
  speed: number;
  phase: number;
}

export class Ambient extends Container {
  private motes: Mote[] = [];
  private reduced = false;
  private h = 1;

  constructor() {
    super();
    this.eventMode = 'none';
  }

  layout(w: number, h: number): void {
    this.h = h;
    void w;
    this.reduced =
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.removeChildren().forEach((child) => child.destroy());
    this.motes = [];
    if (this.reduced) return;
    const count = Math.min(22, Math.max(10, Math.round((w * h) / 62000)));
    for (let i = 0; i < count; i++) {
      const warm = i % 3 === 0;
      const sprite = new Sprite(glowTexture(warm ? '#FFB15A' : '#D6E4FF', warm ? 8 : 11));
      sprite.anchor.set(0.5);
      sprite.blendMode = 'add';
      sprite.alpha = 0.35;
      const mote = {
        sprite,
        x: ((i * 73) % 100) / 100 * w,
        y: (i % 3 === 0 ? 0.62 + ((i * 17) % 30) / 100 : ((i * 41) % 70) / 100) * h,
        speed: 8 + (i % 5) * 3,
        phase: i,
      };
      sprite.position.set(mote.x, mote.y);
      this.addChild(sprite);
      this.motes.push(mote);
    }
  }

  update(dt: number, time: number): void {
    if (this.reduced) return;
    for (const mote of this.motes) {
      mote.y -= mote.speed * dt;
      mote.x += Math.sin(time * 0.6 + mote.phase) * 8 * dt;
      if (mote.y < -12) mote.y = this.h + 8;
      mote.sprite.position.set(mote.x, mote.y);
      mote.sprite.alpha = 0.22 + Math.sin(time * 1.4 + mote.phase) * 0.12;
    }
  }
}
