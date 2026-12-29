/** One flask: glass, liquid, cork, obstacles. Knows nothing about rules, only how to look and move. */

import { Container, Sprite } from 'pixi.js';
import { isComplete, type Flask } from '../core/state';
import { Animator, clamp, ease, timings } from './animations';
import {
  corkTexture,
  curtainRod,
  curtainTexture,
  glassBack,
  glassFront,
  iceTexture,
  PAD,
  questionTexture,
  sealTexture,
  selectionGlow,
  type FlaskMetrics,
} from './art/flask';
import { badgeTexture, symbolTexture } from './art/symbols';
import { Liquid } from './liquid';

const LIFT = 14;
/** The surface behaves like a damped pendulum, about two swings per second. */
const SLOSH_STIFFNESS = 200;
const SLOSH_DAMPING = 5.5;
const MAX_SLOSH = 0.3;

export class FlaskView extends Container {
  readonly liquid: Liquid;
  /** Things drawn inside the glass, in front of the liquid: the incoming stream. */
  readonly inside = new Container();
  private readonly glow: Sprite;
  private readonly marks = new Container();
  private readonly cork: Sprite;
  private readonly seal: Sprite;
  private readonly badge: Sprite | null = null;
  private ice: Sprite | null = null;
  private curtain: Container | null = null;

  layers: number[] = [];
  hidden: number[] = [];
  /** Filling in layers, fractional while liquid moves. */
  level = 0;
  completed = false;
  selected = false;

  homeX = 0;
  homeY = 0;
  private slosh = 0;
  private sloshSpeed = 0;
  private lastX: number | null = null;
  private lastSpeed = 0;
  /** Set while the liquid pours out: the surface is then held at the lip. */
  private pouring = false;
  private dirty = true;
  private bob = 0;

  constructor(
    readonly m: FlaskMetrics,
    flask: Flask,
    private readonly anim: Animator,
    private showSymbols: boolean,
  ) {
    super();
    const place = (s: Sprite): Sprite => {
      s.position.set(-m.w / 2 - PAD, -m.h - PAD);
      return s;
    };
    this.glow = new Sprite(selectionGlow(m));
    this.glow.position.set(-this.glow.width / 2, -m.h - 22);
    this.glow.alpha = 0;
    this.liquid = new Liquid(m.tube);
    this.liquid.y = -m.floor;
    this.cork = new Sprite(corkTexture(m.w));
    this.cork.anchor.set(0.5, 0);
    this.cork.visible = false;
    this.seal = new Sprite(sealTexture());
    this.seal.anchor.set(0.5);
    this.seal.position.set(0, -m.h * 0.5);
    this.seal.visible = false;

    this.addChild(this.glow, place(new Sprite(glassBack(m))), this.liquid, this.inside, this.marks);
    this.addChild(place(new Sprite(glassFront(m, flask.fixedColor))));
    if (flask.fixedColor > 0) {
      this.badge = new Sprite(badgeTexture(flask.fixedColor, 11));
      this.badge.anchor.set(0.5);
      this.badge.position.set(0, -m.h + m.rim / 2);
      this.addChild(this.badge);
    }
    this.addChild(this.seal, this.cork);
    this.sync(flask);
  }

  /** Shows the given state at once, without animation. */
  sync(flask: Flask): void {
    this.layers = [...flask.layers];
    this.hidden = flask.hidden.map((h) => (h ? 1 : 0));
    this.level = flask.layers.length;
    this.pouring = false;
    this.completed = isComplete(flask);
    this.cork.visible = this.seal.visible = this.completed;
    this.cork.y = this.corkRest;
    this.cork.alpha = 1;
    this.cork.scale.set(1);
    this.seal.scale.set(1);
    this.liquid.glow = this.completed ? 1 : 0;
    if (this.badge) this.badge.visible = !this.completed;
    this.setIce(flask.frozen);
    this.setCurtain(flask.curtain);
    this.rebuildMarks();
    this.dirty = true;
  }

  private get corkRest(): number {
    return -this.m.h - 11;
  }

  setSymbols(on: boolean): void {
    this.showSymbols = on;
    this.rebuildMarks();
    this.dirty = true;
  }

  /** Call after `layers` or `hidden` were changed by an animation. */
  rebuildMarks(): void {
    this.marks.removeChildren();
    this.layers.forEach((color, i) => {
      const mark = new Sprite(this.hidden[i]! > 0 ? questionTexture() : symbolTexture(color));
      mark.anchor.set(0.5);
      mark.visible = this.hidden[i]! > 0 || this.showSymbols;
      this.marks.addChild(mark);
    });
  }

  private setIce(frozen: boolean): void {
    if (frozen === (this.ice !== null)) return;
    if (frozen) {
      this.ice = new Sprite(iceTexture(this.m, 0));
      this.ice.position.set(-this.m.w / 2 - PAD, -this.m.h - PAD);
      this.addChild(this.ice);
    } else {
      this.ice?.destroy();
      this.ice = null;
    }
  }

  private setCurtain(color: number): void {
    if (color > 0 === (this.curtain !== null)) return;
    if (color === 0) {
      this.curtain?.destroy({ children: true });
      this.curtain = null;
      return;
    }
    const cloth = new Sprite(curtainTexture(this.m, color));
    cloth.position.set(-this.m.w / 2 - PAD, 0);
    const hanger = new Container();
    hanger.label = 'cloth';
    hanger.y = -this.m.h - PAD;
    hanger.addChild(cloth);
    const rod = new Sprite(curtainRod(this.m));
    rod.anchor.set(0.5);
    rod.y = -this.m.h;
    const badge = new Sprite(badgeTexture(color, 14));
    badge.label = 'badge';
    badge.anchor.set(0.5);
    badge.y = -this.m.h * 0.52;
    this.curtain = new Container();
    this.curtain.addChild(hanger, rod, badge);
    this.addChild(this.curtain);
  }

  // --- Movement ---------------------------------------------------------------------------------

  setHome(x: number, y: number): void {
    this.homeX = x;
    this.homeY = y;
    this.position.set(x, y);
    this.lastX = null;
  }

  /** Pushes the liquid: positive = towards the right wall. */
  nudge(speed: number): void {
    this.sloshSpeed += speed;
  }

  ripple(height: number): void {
    this.liquid.wave = Math.max(this.liquid.wave, height);
    this.dirty = true;
  }

  select(): void {
    this.selected = true;
    this.bob = 0;
    this.nudge(0.9);
    this.ripple(1.2);
    void this.anim.to(this.position, { y: this.homeY - LIFT }, timings.select, ease.outBack);
    void this.anim.to(this.glow, { alpha: 1 }, timings.select);
  }

  deselect(): void {
    this.selected = false;
    this.nudge(-0.7);
    void this.anim.to(this.position, { y: this.homeY }, timings.select, ease.outQuad);
    void this.anim.to(this.glow, { alpha: 0 }, timings.select);
  }

  /** ±6 px, two swings. */
  shake(): void {
    this.nudge(1.4);
    void this.anim.run(
      timings.invalid,
      (k) => (this.x = this.homeX + Math.sin(k * Math.PI * 4) * 6 * (1 - k * 0.4)),
      ease.linear,
      0,
      this,
    ).then(() => (this.x = this.homeX));
  }

  /** Lip on the given side, in the coordinates of the parent, for a flask standing at (x, y). */
  private lipOffset(side: number, rotation: number): [number, number] {
    const lx = side * this.m.tube.halfWidth;
    const ly = -this.m.h;
    const sin = Math.sin(rotation);
    const cos = Math.cos(rotation);
    return [lx * cos - ly * sin, lx * sin + ly * cos];
  }

  /** Tilts the flask around its lip, which stays at (x, y). */
  hangFromLip(x: number, y: number, side: number, tilt: number): void {
    const [dx, dy] = this.lipOffset(side, side * tilt);
    this.rotation = side * tilt;
    this.position.set(x - dx, y - dy);
  }

  /** Position of the flask base when its lip is at (x, y). */
  poseForLip(x: number, y: number, side: number, tilt: number): { x: number; y: number } {
    const [dx, dy] = this.lipOffset(side, side * tilt);
    return { x: x - dx, y: y - dy };
  }

  /** Holds the surface at the lip while pouring. `surface` is the angle to the flask axis. */
  holdSurface(surface: number | null): void {
    this.pouring = surface !== null;
    if (surface !== null) this.liquid.tilt = surface;
    this.dirty = true;
  }

  // --- Effects ----------------------------------------------------------------------------------

  async revealTop(): Promise<void> {
    const i = this.layers.length - 1;
    if (i < 0) return;
    const mark = this.marks.children[i];
    this.hidden[i] = 1;
    await this.anim.run(
      timings.reveal,
      (k) => {
        this.hidden[i] = 1 - k;
        if (mark) {
          mark.alpha = 1 - k;
          mark.scale.set(1 + k * 0.7);
        }
        this.dirty = true;
      },
      ease.outQuad,
    );
    this.hidden[i] = 0;
    this.rebuildMarks();
    this.dirty = true;
  }

  /** Cork falls in, the potion lights up. */
  async complete(onSeal: () => void): Promise<void> {
    this.completed = true;
    this.hidden = this.hidden.map(() => 0);
    this.rebuildMarks();
    if (this.badge) this.badge.visible = false;
    const { cork, seal } = this;
    cork.visible = true;
    cork.alpha = 0;
    await this.anim.run(
      timings.corkDrop,
      (k) => {
        cork.y = this.corkRest - 46 * (1 - k);
        cork.alpha = Math.min(1, k * 4);
        cork.rotation = 0.35 * (1 - k);
      },
      ease.inQuad,
    );
    onSeal();
    this.ripple(1.6);
    seal.visible = true;
    void this.anim.run(320, (k) => seal.scale.set(k), ease.outBack);
    void this.anim.run(420, (k) => (this.liquid.glow = k));
    await this.anim.run(timings.corkSparks, (k) => {
      const squash = Math.sin(k * Math.PI);
      this.scale.set(1 + squash * 0.07, 1 - squash * 0.05);
      cork.y = this.corkRest + squash * 3;
      this.liquid.flash = (1 - k) * 0.8;
    });
    this.scale.set(1);
    this.liquid.flash = 0;
  }

  async openCurtain(): Promise<void> {
    const curtain = this.curtain;
    if (!curtain) return;
    this.curtain = null;
    const cloth = curtain.getChildByLabel('cloth')!;
    const badge = curtain.getChildByLabel('badge')!;
    void this.anim.run(
      240,
      (k) => {
        badge.scale.set(1 + k * 0.5);
        badge.alpha = 1 - k;
      },
      ease.outQuad,
    );
    await this.anim.run(
      420,
      (k) => {
        cloth.scale.set(1 + Math.sin(k * Math.PI) * 0.05, 1 - 0.93 * k);
        curtain.alpha = k < 0.8 ? 1 : (1 - k) * 5;
      },
      ease.inOutCubic,
      110,
    );
    curtain.destroy({ children: true });
  }

  /** Cracks spread, then the ice is gone; the caller adds the shards. */
  async thaw(onBreak: () => void): Promise<void> {
    const ice = this.ice;
    if (!ice) return;
    for (const cracks of [1, 2]) {
      ice.texture = iceTexture(this.m, cracks);
      await this.anim.run(130, (k) => (this.x = this.homeX + Math.sin(k * 12) * 2 * (1 - k)));
    }
    this.x = this.homeX;
    onBreak();
    this.ice = null;
    ice.destroy();
    this.nudge(1.5);
    this.ripple(2);
  }

  /** Glow under the flask that the hint points at. */
  setHighlight(alpha: number): void {
    if (!this.selected) this.glow.alpha = alpha;
  }

  update(dt: number, time: number): void {
    const s = Math.min(dt, 50) / 1000;
    this.liquid.time = time;
    if (this.selected) {
      this.bob += s;
      this.pivot.y = Math.sin(this.bob * 4.5) * 1.3;
    } else if (this.pivot.y !== 0) {
      this.pivot.y = 0;
    }

    if (s > 0) {
      // Horizontal acceleration of the flask swings the liquid the other way.
      const speed = this.lastX === null ? 0 : (this.x - this.lastX) / s;
      this.lastX = this.x;
      const push = clamp((speed - this.lastSpeed) * 0.0035, -3, 3);
      this.lastSpeed = speed;
      this.sloshSpeed += push;
      this.sloshSpeed += (-SLOSH_STIFFNESS * this.slosh - SLOSH_DAMPING * this.sloshSpeed) * s;
      this.slosh = clamp(this.slosh + this.sloshSpeed * s, -MAX_SLOSH, MAX_SLOSH);
      const moving = Math.abs(this.slosh) > 0.002 || Math.abs(this.sloshSpeed) > 0.02;
      if (!moving) this.slosh = this.sloshSpeed = 0;
      if (this.liquid.wave > 0) {
        this.liquid.wave = this.liquid.wave > 0.05 ? this.liquid.wave * Math.exp(-s * 4) : 0;
        this.dirty = true;
      }
      if (moving || this.rotation !== 0) this.dirty = true;
    }

    if (!this.dirty) return;
    this.dirty = this.slosh !== 0 || this.liquid.wave !== 0 || this.rotation !== 0;
    if (!this.pouring) this.liquid.tilt = this.rotation + this.slosh;
    this.liquid.apply(this);
    this.placeMarks();
  }

  private placeMarks(): void {
    const steep = Math.abs(this.liquid.tilt);
    const fade = clamp(1 - (steep - 0.35) * 3, 0, 1);
    this.marks.alpha = fade;
    if (fade === 0) return;
    this.marks.children.forEach((mark, i) => {
      if (i >= this.level) {
        mark.renderable = false;
        return;
      }
      mark.renderable = true;
      mark.y = -this.m.floor - this.liquid.layerCenter(i);
      mark.rotation = -this.rotation;
    });
  }
}
