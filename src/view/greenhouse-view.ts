/** Row of plants above the board. One plant per colour; a finished flask makes it bloom. */

import { Container, Sprite } from 'pixi.js';
import { shelfTexture } from './art/board';
import { Animator, ease, timings } from './animations';
import { POTION, toNumber } from './art/colors';
import { glowTexture } from './art/paint';
import { PLANT_SIZE, plantTexture } from './art/plants';
import type { Rect } from './layout';
import type { Particles } from './particles';

interface Plant {
  color: number;
  root: Container;
  body: Sprite;
  glow: Sprite;
  bloomed: boolean;
}

export class GreenhouseView extends Container {
  private plants: Plant[] = [];
  private area: Rect = { x: 0, y: 0, w: 375, h: 120 };

  constructor(
    private readonly anim: Animator,
    private readonly particles: Particles,
  ) {
    super();
    this.eventMode = 'none';
  }

  /** `bloomed` lists colours whose flasks are already finished. */
  show(colors: readonly number[], bloomed: ReadonlySet<number>, area: Rect): void {
    this.area = area;
    this.removeChildren().forEach((child) => child.destroy({ children: true }));
    const shelfW = Math.min(area.w - 24, Math.max(120, colors.length * 56));
    const shelf = new Sprite(shelfTexture(shelfW));
    shelf.position.set(area.x + (area.w - shelfW) / 2, area.y + area.h - 14);
    this.addChild(shelf);
    this.plants = colors.map((color) => {
      const root = new Container();
      const glow = new Sprite(glowTexture(POTION[color]!, 28));
      glow.anchor.set(0.5);
      glow.blendMode = 'add';
      glow.alpha = bloomed.has(color) ? 0.55 : 0;
      const body = new Sprite(plantTexture(color, bloomed.has(color)));
      body.anchor.set(0.5, 1);
      root.addChild(glow, body);
      this.addChild(root);
      return { color, root, body, glow, bloomed: bloomed.has(color) };
    });
    this.place();
  }

  private place(): void {
    const n = this.plants.length;
    if (n === 0) return;
    const { area } = this;
    const scale = Math.min(1.15, (area.w - 16) / (n * (PLANT_SIZE.w * 0.62)), (area.h - 4) / PLANT_SIZE.h);
    const step = Math.min(PLANT_SIZE.w * scale + 4, (area.w - 12) / n);
    const y = area.y + area.h - 12;
    this.plants.forEach((plant, i) => {
      plant.root.scale.set(scale);
      plant.root.position.set(area.x + area.w / 2 + (i - (n - 1) / 2) * step, y);
      plant.glow.position.set(0, -PLANT_SIZE.h * 0.62);
    });
  }

  plantPoint(color: number): { x: number; y: number } | null {
    const plant = this.plants.find((p) => p.color === color);
    if (!plant) return null;
    return { x: plant.root.x, y: plant.root.y - PLANT_SIZE.h * plant.root.scale.y * 0.55 };
  }

  /** Stem grows, then the flower opens. Resolves when the bloom is done. */
  async bloom(color: number): Promise<void> {
    const plant = this.plants.find((p) => p.color === color);
    if (!plant || plant.bloomed) return;
    plant.bloomed = true;
    const withered = plant.body;
    const open = new Sprite(plantTexture(color, true));
    open.anchor.set(0.5, 1);
    open.scale.set(1, 0.15);
    open.alpha = 0;
    plant.root.addChild(open);
    await this.anim.run(
      timings.bloomStem,
      (k) => {
        open.scale.y = 0.15 + 0.85 * k;
        open.alpha = k;
        withered.alpha = 1 - k;
      },
      ease.outCubic,
    );
    withered.visible = false;
    plant.body = open;
    const at = this.plantPoint(color);
    if (at) {
      this.particles.petals(at.x, at.y, toNumber(POTION[color]!), 8);
      this.particles.sparks(at.x, at.y, 6, toNumber(POTION[color]!), 0.7);
    }
    await this.anim.run(
      timings.bloomFlower,
      (k) => {
        open.scale.set(1 + Math.sin(k * Math.PI) * 0.12);
        plant.glow.alpha = 0.55 * k;
      },
      ease.outBack,
    );
    open.scale.set(1);
  }

  /** Victory wave: plants light up one after another. */
  async victoryWave(): Promise<void> {
    const step = this.plants.length > 1 ? timings.victoryWave / (this.plants.length + 2) : 200;
    await Promise.all(
      this.plants.map((plant, i) =>
        this.anim.run(
          420,
          (k) => {
            const pulse = Math.sin(k * Math.PI);
            plant.root.scale.set(plant.root.scale.x, plant.root.scale.x * (1 + pulse * 0.08));
            plant.glow.alpha = 0.55 + pulse * 0.45;
          },
          ease.outQuad,
          i * step,
        ),
      ),
    );
  }

  update(time: number): void {
    for (const plant of this.plants) {
      if (!plant.bloomed) continue;
      plant.body.rotation = Math.sin(time * 1.4 + plant.color) * 0.03;
    }
  }
}
