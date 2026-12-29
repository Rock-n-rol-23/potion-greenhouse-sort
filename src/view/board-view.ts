/**
 * The flask board. Taps go to the level session; this class only animates the result.
 * A pour: the source flies to the target, tilts, the stream falls, both levels move, then it returns.
 */

import { Container, Graphics, Rectangle, Sprite } from 'pixi.js';
import type { PourOutcome } from '../core/rules';
import type { Board } from '../core/state';
import { Animator, clamp, ease, lerp, timings } from './animations';
import { drawStream, shelfTexture } from './art/board';
import { POTION, toNumber } from './art/colors';
import { flaskMetrics } from './art/flask';
import { FlaskView } from './flask-view';
import { pourAngle } from './liquid-math';
import type { LevelLayout } from './layout';
import type { Particles } from './particles';

const MAX_TILT = (timings.pourMaxTiltDeg * Math.PI) / 180;

export interface BoardHooks {
  onPourSound(color: number): void;
  onCompleteSound(combo: number): void;
  onBloom(color: number): void;
}

export class BoardView extends Container {
  readonly flasks: FlaskView[] = [];
  private readonly shelves = new Container();
  private readonly stream = new Graphics();
  private busy = false;
  private busySince = 0;
  private queued: number | null = null;
  private time = 0;
  private streamState: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    head: number;
    tail: number;
    color: number;
  } | null = null;

  constructor(
    private readonly anim: Animator,
    private readonly particles: Particles,
    private readonly hooks: BoardHooks,
  ) {
    super();
    this.addChild(this.shelves, this.stream);
    this.stream.eventMode = 'none';
  }

  get animating(): boolean {
    return this.busy;
  }

  build(board: Board, layout: LevelLayout, symbols: boolean): void {
    this.flasks.splice(0).forEach((f) => f.destroy({ children: true }));
    this.shelves.removeChildren().forEach((s) => s.destroy());
    const m = flaskMetrics(layout.flask.w, layout.flask.h);
    for (const shelf of layout.shelves) {
      const sprite = new Sprite(shelfTexture(shelf.w));
      sprite.position.set(shelf.x - 2, shelf.y - 2);
      this.shelves.addChild(sprite);
    }
    board.flasks.forEach((flask, i) => {
      const view = new FlaskView(m, flask, this.anim, symbols);
      const slot = layout.slots[i]!;
      view.setHome(slot.x, slot.y);
      view.liquid.setPixelSize(1.1);
      view.eventMode = 'static';
      view.cursor = 'pointer';
      view.hitArea = new Rectangle(-layout.hit.w / 2, -layout.flask.h - 8, layout.hit.w, layout.hit.h);
      view.on('pointertap', () => this.onTap?.(i));
      this.flasks.push(view);
      this.addChild(view);
    });
  }

  onTap: ((index: number) => void) | null = null;

  /** Spec 6.5: a tap in the first 150 ms of an animation is ignored, a later one waits. */
  requestTap(index: number): void {
    if (!this.busy) {
      this.onTap?.(index);
      return;
    }
    if (performance.now() - this.busySince < timings.tapIgnoreWindow) return;
    this.queued = index;
  }

  setSymbols(on: boolean): void {
    for (const flask of this.flasks) flask.setSymbols(on);
  }

  sync(board: Board): void {
    board.flasks.forEach((flask, i) => this.flasks[i]?.sync(flask));
  }

  highlight(move: { from: number; to: number } | null): void {
    this.flasks.forEach((f, i) => f.setHighlight(move && (i === move.from || i === move.to) ? 0.85 : 0));
  }

  async playPour(outcome: PourOutcome, combo: number): Promise<void> {
    this.busy = true;
    this.busySince = performance.now();
    const from = this.flasks[outcome.from]!;
    const to = this.flasks[outcome.to]!;
    const side = from.homeX <= to.homeX ? 1 : -1;
    const startLevel = from.level;
    const endLevel = startLevel - outcome.amount;
    const targetStart = to.level;
    const tilt = clamp(pourAngle(from.m.tube, Math.max(endLevel, 0.15)) + 0.12, 0.7, MAX_TILT);

    // Mouth of the target, a little above the rim.
    const mouthX = to.homeX - side * 2;
    const mouthY = to.homeY - to.m.h - 6;
    const pose = from.poseForLip(mouthX, mouthY, side, tilt * 0.35);

    this.addChild(from);
    await this.anim.run(
      timings.pourFly,
      (k) => {
        from.position.set(lerp(from.homeX, pose.x, k), lerp(from.homeY - (from.selected ? 14 : 0), pose.y, k));
        from.rotation = side * tilt * 0.35 * k;
      },
      ease.outCubic,
    );
    from.selected = false;

    const flow = timings.pourFlow + timings.pourFlowPerLayer * outcome.amount;
    this.hooks.onPourSound(outcome.color);
    const lip = (): { x: number; y: number } => {
      const localX = side * from.m.tube.halfWidth;
      const localY = -from.m.h;
      const sin = Math.sin(from.rotation);
      const cos = Math.cos(from.rotation);
      return { x: from.x + localX * cos - localY * sin, y: from.y + localX * sin + localY * cos };
    };

    await this.anim.run(
      flow,
      (k) => {
        const tiltNow = lerp(tilt * 0.35, tilt, Math.min(1, k * 1.6));
        from.hangFromLip(mouthX, mouthY, side, tiltNow);
        from.holdSurface(side * tiltNow);
        from.level = lerp(startLevel, endLevel, k);
        if (from.layers.length > from.level) {
          from.layers = from.layers.slice(0, Math.ceil(from.level));
          from.hidden = from.hidden.slice(0, from.layers.length);
        }
        to.level = lerp(targetStart, targetStart + outcome.amount, k);
        while (to.layers.length < Math.ceil(to.level)) {
          to.layers.push(outcome.color);
          to.hidden.push(0);
        }
        to.rebuildMarks();
        from.rebuildMarks();
        const p = lip();
        const surface = to.homeY - to.m.floor - Math.max(0.4, to.level) * to.m.tube.unit;
        this.streamState = {
          x0: p.x,
          y0: p.y,
          x1: to.homeX,
          y1: surface,
          head: Math.min(1, k * 1.8),
          tail: k > 0.82 ? (k - 0.82) / 0.18 : 0,
          color: outcome.color,
        };
        if (k > 0.15 && Math.random() < 0.35) this.particles.splash(to.homeX, surface, outcome.color, 1);
        to.ripple(1.4);
      },
      ease.inOutSine,
    );

    from.level = endLevel;
    to.level = targetStart + outcome.amount;
    this.streamState = null;
    this.stream.clear();
    from.holdSurface(null);
    to.nudge(side * 1.6);
    to.ripple(2.2);

    await this.anim.run(
      timings.pourReturn,
      (k) => {
        from.rotation = side * tilt * (1 - k);
        from.position.set(lerp(from.x, from.homeX, k), lerp(from.y, from.homeY, k));
      },
      ease.inOutCubic,
    );
    from.rotation = 0;
    from.setHome(from.homeX, from.homeY);
    from.nudge(-side * 0.8);

    if (outcome.revealed) await from.revealTop();

    if (outcome.completed) {
      this.hooks.onCompleteSound(combo);
      await to.complete(() => {
        this.particles.sparks(to.homeX, to.homeY - to.m.h * 0.7, 10, toNumber(POTION[outcome.color]!), 1);
        this.particles.ring(to.homeX, to.homeY - to.m.h * 0.45, toNumber(POTION[outcome.color]!));
      });
      this.hooks.onBloom(outcome.color);
    }

    await Promise.all([
      ...outcome.opened.map((i) => this.flasks[i]?.openCurtain()),
      ...outcome.thawed.map((i) =>
        this.flasks[i]?.thaw(() => {
          const f = this.flasks[i]!;
          this.particles.shards(f.homeX, f.homeY - f.m.h * 0.4, f.m.w, f.m.h);
        }),
      ),
    ]);

    this.busy = false;
    const next = this.queued;
    this.queued = null;
    if (next !== null) this.onTap?.(next);
  }

  /** Puts every flask back where the board says, without animation. Used by undo and restart. */
  snap(board: Board, layout: LevelLayout, symbols: boolean): void {
    this.busy = false;
    this.queued = null;
    this.streamState = null;
    this.stream.clear();
    if (this.flasks.length !== board.flasks.length) this.build(board, layout, symbols);
    board.flasks.forEach((flask, i) => {
      const view = this.flasks[i];
      const slot = layout.slots[i];
      if (!view || !slot) return;
      view.sync(flask);
      view.rotation = 0;
      view.scale.set(1);
      view.setHome(slot.x, slot.y);
      view.selected = false;
    });
  }

  update(dt: number, time: number): void {
    this.time = time;
    for (const flask of this.flasks) flask.update(dt, time);
    const s = this.streamState;
    if (s) drawStream(this.stream, s.x0, s.y0, s.x1, s.y1, s.head, s.tail, s.color, this.time);
  }
}
