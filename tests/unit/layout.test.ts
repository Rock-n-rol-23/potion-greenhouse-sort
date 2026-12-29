import { describe, expect, it } from 'vitest';
import { appendToRows, computeRows } from '../../src/core/mechanics';
import { frameFor, levelLayout, type LevelLayout } from '../../src/view/layout';

const SCREENS = [
  [375, 667],
  [320, 568],
  [360, 640],
  [390, 844],
  [412, 915],
  [768, 1024],
  [1440, 900],
  [1920, 1080],
] as const;

function eachLayout(check: (l: LevelLayout, name: string, scale: number) => void): void {
  for (const [w, h] of SCREENS) {
    const frame = frameFor(w, h);
    for (let n = 2; n <= 15; n++) {
      check(levelLayout(frame, computeRows(n)), `${w}x${h}, ${n} flasks`, frame.scale);
      if (n <= 13) {
        const rows = appendToRows(appendToRows(computeRows(n), n), n + 1);
        check(levelLayout(frame, rows), `${w}x${h}, ${n} + 2 flasks`, frame.scale);
      }
    }
  }
}

describe('frame', () => {
  it('fills a 375x667 phone exactly', () => {
    expect(frameFor(375, 667)).toMatchObject({ scale: 1, x: 0, w: 375, h: 667 });
  });

  it('is at most 520 px wide and centred on desktop (DES-06)', () => {
    for (const [w, h] of [[1440, 900], [1920, 1080], [2560, 1440]] as const) {
      const f = frameFor(w, h);
      expect(f.w * f.scale).toBeLessThanOrEqual(520.01);
      expect(f.x).toBeCloseTo((w - f.w * f.scale) / 2);
    }
  });

  it('never needs a scrollbar', () => {
    for (const [w, h] of SCREENS) {
      const f = frameFor(w, h);
      expect(f.x).toBeGreaterThanOrEqual(-0.01);
      expect(f.h * f.scale).toBeCloseTo(h);
      expect(f.h).toBeGreaterThanOrEqual(666.9);
    }
  });
});

describe('level layout (DES-03)', () => {
  it('keeps the sizes of section 10.3', () => {
    eachLayout((l, name) => {
      expect(l.flask.w, name).toBeGreaterThanOrEqual(40);
      expect(l.flask.w, name).toBeLessThanOrEqual(48);
      expect(l.flask.h, name).toBeGreaterThanOrEqual(118);
      expect(l.flask.h, name).toBeLessThanOrEqual(170);
      expect(l.greenhouse.h, name).toBeGreaterThanOrEqual(110);
      expect(l.boosters.h, name).toBe(72);
    });
  });

  it('keeps at least 8 px between flasks and tap zones of 44 px', () => {
    eachLayout((l, name) => {
      expect(l.hit.w, name).toBeGreaterThanOrEqual(44);
      expect(l.hit.h, name).toBeGreaterThanOrEqual(44);
      l.slots.forEach((a, i) => {
        for (const b of l.slots.slice(i + 1)) {
          const dx = Math.abs(a.x - b.x);
          const dy = Math.abs(a.y - b.y);
          if (dy < 1) expect(dx - l.flask.w, name).toBeGreaterThanOrEqual(7.99);
          else expect(dy, name).toBeGreaterThanOrEqual(l.flask.h);
        }
      });
    });
  });

  it('does not let the board overlap the greenhouse, the boosters or the screen edge', () => {
    eachLayout((l, name) => {
      for (const s of l.slots) {
        expect(s.y - l.flask.h, name).toBeGreaterThanOrEqual(l.greenhouse.y + l.greenhouse.h);
        expect(s.y, name).toBeLessThanOrEqual(l.boosters.y);
        expect(s.x - l.flask.w / 2, name).toBeGreaterThanOrEqual(4);
        expect(s.x + l.flask.w / 2, name).toBeLessThanOrEqual(371);
      }
    });
  });
});
