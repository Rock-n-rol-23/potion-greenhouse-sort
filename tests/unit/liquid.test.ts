import { describe, expect, it } from 'vitest';
import { pourAngle, surfaceOffset, volumeOf, type Tube } from '../../src/view/liquid-math';

const tube: Tube = { halfWidth: 18, lip: 150, radius: 16, unit: 34 };
const deg = (a: number): number => (a * 180) / Math.PI;

describe('liquid in a tilted flask', () => {
  it('fills an upright flask layer by layer', () => {
    for (const level of [0.5, 1, 2.25, 4]) {
      expect(surfaceOffset(tube, 0, volumeOf(tube, level))).toBeCloseTo(level * tube.unit, 1);
    }
  });

  it('loses a bit of volume in the rounded bottom only', () => {
    const slab = 2 * tube.halfWidth * tube.unit;
    expect(volumeOf(tube, 1)).toBeLessThan(slab);
    expect(volumeOf(tube, 3) - volumeOf(tube, 2)).toBeCloseTo(slab, 3);
  });

  it('needs a steeper tilt the less liquid is left', () => {
    const angles = [4, 3, 2, 1, 0.2].map((level) => deg(pourAngle(tube, level)));
    for (let i = 1; i < angles.length; i++) expect(angles[i]!).toBeGreaterThan(angles[i - 1]!);
    expect(angles[0]!).toBeGreaterThan(20);
    expect(angles.at(-1)!).toBeLessThan(95);
  });

  it('puts the surface exactly at the lip at the pour angle', () => {
    const angle = pourAngle(tube, 3);
    const lip = -Math.sin(angle) * tube.halfWidth + Math.cos(angle) * tube.lip;
    expect(surfaceOffset(tube, angle, volumeOf(tube, 3))).toBeCloseTo(lip, 1);
  });

  it('is symmetric for left and right tilts', () => {
    const v = volumeOf(tube, 2.5);
    expect(surfaceOffset(tube, 0.7, v)).toBeCloseTo(surfaceOffset(tube, -0.7, v), 2);
  });
});
