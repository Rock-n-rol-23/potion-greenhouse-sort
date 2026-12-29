/** Small tween engine. Durations come from config/animations.json. */

import timings from '../config/animations.json';

export { timings };

export type Ease = (t: number) => number;

export const ease = {
  linear: (t: number) => t,
  inQuad: (t: number) => t * t,
  outQuad: (t: number) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t: number) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)),
  outCubic: (t: number) => 1 - (1 - t) ** 3,
  inCubic: (t: number) => t ** 3,
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3),
  inOutSine: (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t),
  outBack: (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  outElastic: (t: number) =>
    t === 0 || t === 1 ? t : 2 ** (-9 * t) * Math.sin((t * 9 - 0.75) * ((2 * Math.PI) / 3)) + 1,
  outBounce: (t: number): number => {
    const n = 7.5625;
    const d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t - 1.5 / d) ** 2 + 0.75;
    if (t < 2.5 / d) return n * (t - 2.25 / d) ** 2 + 0.9375;
    return n * (t - 2.625 / d) ** 2 + 0.984375;
  },
} satisfies Record<string, Ease>;

interface Tween {
  elapsed: number;
  delay: number;
  duration: number;
  ease: Ease;
  update: (k: number) => void;
  done: () => void;
  owner: object | null;
}

type Numeric<T> = { [K in keyof T as T[K] extends number ? K : never]?: number };

/**
 * Runs tweens for one screen. When the screen goes away, `clear()` drops them all: pending
 * promises simply never resolve, so no callback touches destroyed objects.
 */
export class Animator {
  private tweens: Tween[] = [];

  /** Calls `update` with eased progress 0..1. */
  run(
    duration: number,
    update: (k: number) => void,
    easing: Ease = ease.linear,
    delay = 0,
    owner: object | null = null,
  ): Promise<void> {
    return new Promise((resolve) => {
      this.tweens.push({ elapsed: 0, delay, duration, ease: easing, update, done: resolve, owner });
    });
  }

  /** Moves numeric properties of `target`; replaces earlier tweens of the same target. */
  to<T extends object>(
    target: T,
    props: Numeric<T>,
    duration: number,
    easing: Ease = ease.outQuad,
    delay = 0,
  ): Promise<void> {
    this.stop(target);
    const t = target as Record<string, number>;
    const keys = Object.keys(props);
    let from: number[] | null = null;
    const goal = keys.map((k) => (props as Record<string, number>)[k]!);
    return this.run(
      duration,
      (k) => {
        from ??= keys.map((key) => t[key]!);
        keys.forEach((key, i) => (t[key] = from![i]! + (goal[i]! - from![i]!) * k));
      },
      easing,
      delay,
      target,
    );
  }

  wait(ms: number): Promise<void> {
    return this.run(ms, () => {});
  }

  stop(owner: object): void {
    this.tweens = this.tweens.filter((t) => t.owner !== owner);
  }

  clear(): void {
    this.tweens = [];
  }

  get idle(): boolean {
    return this.tweens.length === 0;
  }

  update(dt: number): void {
    if (this.tweens.length === 0) return;
    // New tweens may be added while iterating; they start on the next frame.
    const current = this.tweens;
    const finished: Tween[] = [];
    for (const t of current) {
      if (t.delay > 0) {
        t.delay -= dt;
        if (t.delay > 0) continue;
        t.elapsed = -t.delay;
        t.delay = 0;
      } else {
        t.elapsed += dt;
      }
      const k = t.duration <= 0 ? 1 : Math.min(1, t.elapsed / t.duration);
      t.update(t.ease(k));
      if (k >= 1) finished.push(t);
    }
    if (finished.length > 0) {
      this.tweens = this.tweens.filter((t) => !finished.includes(t));
      for (const t of finished) t.done();
    }
  }
}

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
