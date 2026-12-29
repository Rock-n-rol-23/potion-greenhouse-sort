/** Three painted layers with a slow parallax. Still when the player prefers reduced motion. */

import { Container, Sprite } from 'pixi.js';
import { glowTextureLayer, midTexture, skyTexture } from './art/backdrop';

export class LabBackdrop extends Container {
  private sky = new Sprite();
  private mid = new Sprite();
  private glow = new Sprite();
  private reduced = false;
  private w = 1;
  private h = 1;

  constructor() {
    super();
    this.eventMode = 'none';
    this.sky.anchor.set(0.5);
    this.mid.anchor.set(0.5);
    this.glow.anchor.set(0.5);
    this.addChild(this.sky, this.mid, this.glow);
  }

  layout(w: number, h: number): void {
    this.w = w;
    this.h = h;
    this.reduced =
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.sky.texture = skyTexture(w, h);
    this.mid.texture = midTexture(w, h);
    this.glow.texture = glowTextureLayer(w, h);
    for (const layer of [this.sky, this.mid, this.glow]) {
      layer.width = w + 16;
      layer.height = h + 16;
      layer.position.set(w / 2, h / 2);
    }
  }

  update(time: number): void {
    if (this.reduced) {
      this.sky.position.set(this.w / 2, this.h / 2);
      this.mid.position.set(this.w / 2, this.h / 2);
      this.glow.alpha = 1;
      return;
    }
    this.sky.position.set(this.w / 2 + Math.sin(time * 0.07) * 4, this.h / 2 + Math.cos(time * 0.05) * 2);
    this.mid.position.set(this.w / 2 + Math.sin(time * 0.11) * 7, this.h / 2);
    this.glow.alpha = 0.88 + Math.sin(time * 0.8) * 0.12;
  }
}
