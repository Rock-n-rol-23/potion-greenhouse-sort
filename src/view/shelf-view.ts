/** Row of sealed vials above the board. One vial per colour; a finished flask lights it. */

import { Container, Sprite } from 'pixi.js';
import { shelfTexture } from './art/board';
import { Animator, ease, timings } from './animations';
import { POTION, toNumber } from './art/colors';
import { glowTexture, paint } from './art/paint';
import type { Rect } from './layout';
import type { Particles } from './particles';

const VIAL = { w: 36, h: 58 };

function vialTexture(color: number, lit: boolean) {
  const potion = POTION[color] ?? '#FFFFFF';
  return paint(`vial:${color}:${lit ? 1 : 0}`, VIAL.w, VIAL.h, (c) => {
    c.beginPath();
    c.moveTo(10, 12);
    c.lineTo(10, 36);
    c.quadraticCurveTo(10, 52, 18, 52);
    c.quadraticCurveTo(26, 52, 26, 36);
    c.lineTo(26, 12);
    c.closePath();
    c.fillStyle = lit ? 'rgba(232, 246, 255, 0.96)' : 'rgba(196, 214, 226, 0.7)';
    c.fill();
    c.strokeStyle = '#1B2430';
    c.lineWidth = 1.8;
    c.stroke();
    c.beginPath();
    c.moveTo(13, lit ? 22 : 38);
    c.lineTo(13, 38);
    c.quadraticCurveTo(18, 48, 23, 38);
    c.lineTo(23, lit ? 22 : 38);
    c.closePath();
    c.fillStyle = lit ? potion : 'rgba(120, 96, 140, 0.7)';
    c.fill();
    c.fillStyle = lit ? '#F0C27A' : '#8A6A48';
    c.fillRect(12, 4, 12, 8);
  });
}

interface Vial {
  color: number;
  root: Container;
  body: Sprite;
  glow: Sprite;
  lit: boolean;
}

export class ShelfView extends Container {
  private vials: Vial[] = [];
  private area: Rect = { x: 0, y: 0, w: 375, h: 120 };

  constructor(
    private readonly anim: Animator,
    private readonly particles: Particles,
  ) {
    super();
    this.eventMode = 'none';
  }

  show(colors: readonly number[], lit: ReadonlySet<number>, area: Rect): void {
    this.area = area;
    this.removeChildren().forEach((child) => child.destroy({ children: true }));
    const shelfW = Math.min(area.w - 24, Math.max(160, colors.length * 64));
    const shelf = new Sprite(shelfTexture(shelfW));
    shelf.position.set(area.x + (area.w - shelfW) / 2, area.y + area.h - 18);
    this.addChild(shelf);
    this.vials = colors.map((color) => {
      const root = new Container();
      const glow = new Sprite(glowTexture(POTION[color]!, 26));
      glow.anchor.set(0.5);
      glow.blendMode = 'add';
      glow.alpha = lit.has(color) ? 0.6 : 0;
      const body = new Sprite(vialTexture(color, lit.has(color)));
      body.anchor.set(0.5, 1);
      root.addChild(glow, body);
      this.addChild(root);
      return { color, root, body, glow, lit: lit.has(color) };
    });
    this.place();
  }

  private place(): void {
    const n = this.vials.length;
    if (n === 0) return;
    const { area } = this;
    const scale = Math.min(1.7, (area.w - 16) / (n * (VIAL.w + 12)), (area.h - 20) / VIAL.h);
    const step = Math.min(VIAL.w * scale + 8, (area.w - 12) / n);
    const y = area.y + area.h - 12;
    this.vials.forEach((vial, i) => {
      vial.root.scale.set(scale);
      vial.root.position.set(area.x + area.w / 2 + (i - (n - 1) / 2) * step, y);
      vial.glow.position.set(0, -VIAL.h * 0.55);
    });
  }

  plantPoint(color: number): { x: number; y: number } | null {
    const vial = this.vials.find((v) => v.color === color);
    if (!vial) return null;
    return { x: vial.root.x, y: vial.root.y - VIAL.h * vial.root.scale.y * 0.5 };
  }

  async bloom(color: number): Promise<void> {
    const vial = this.vials.find((v) => v.color === color);
    if (!vial || vial.lit) return;
    vial.lit = true;
    const dim = vial.body;
    const open = new Sprite(vialTexture(color, true));
    open.anchor.set(0.5, 1);
    open.alpha = 0;
    vial.root.addChild(open);
    await this.anim.run(
      timings.bloomStem,
      (k) => {
        open.alpha = k;
        dim.alpha = 1 - k;
        open.scale.set(1 + Math.sin(k * Math.PI) * 0.08);
      },
      ease.outCubic,
    );
    dim.visible = false;
    vial.body = open;
    const at = this.plantPoint(color);
    if (at) {
      this.particles.sparks(at.x, at.y, 8, toNumber(POTION[color]!), 0.8);
    }
    await this.anim.run(
      timings.bloomFlower,
      (k) => {
        vial.glow.alpha = 0.6 * k;
      },
      ease.outBack,
    );
  }

  async victoryWave(): Promise<void> {
    const step = this.vials.length > 1 ? timings.victoryWave / (this.vials.length + 2) : 200;
    await Promise.all(
      this.vials.map((vial, i) =>
        this.anim.run(
          420,
          (k) => {
            const pulse = Math.sin(k * Math.PI);
            vial.root.scale.set(vial.root.scale.x * (1 + pulse * 0.06));
            vial.glow.alpha = 0.6 + pulse * 0.4;
          },
          ease.outQuad,
          i * step,
        ),
      ),
    );
  }

  update(time: number): void {
    for (const vial of this.vials) {
      if (!vial.lit) continue;
      vial.body.rotation = Math.sin(time * 1.2 + vial.color) * 0.025;
    }
  }
}
