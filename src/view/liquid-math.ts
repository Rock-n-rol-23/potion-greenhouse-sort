/**
 * Geometry of liquid in a tilted flask. The surface stays level and the volume stays the same,
 * which is what makes a pour look real.
 *
 * Coordinates: x to the right, y up, origin at the centre of the inner bottom.
 * `angle` is the angle between the flask axis and the surface normal; positive = tilted right.
 */

export interface Tube {
  /** Inner half width. */
  halfWidth: number;
  /** Height of the lip. */
  lip: number;
  /** Corner radius of the bottom. */
  radius: number;
  /** Height of one layer in an upright flask. */
  unit: number;
}

type Polygon = number[];

const ARC_STEPS = 7;
const BISECTIONS = 22;

const outlines = new WeakMap<Tube, Polygon>();

function outline(tube: Tube): Polygon {
  let poly = outlines.get(tube);
  if (!poly) {
    const { halfWidth: hw, lip, radius: r } = tube;
    poly = [hw, lip, -hw, lip];
    for (let i = 0; i <= ARC_STEPS; i++) {
      const a = Math.PI + (Math.PI / 2) * (i / ARC_STEPS);
      poly.push(-hw + r + r * Math.cos(a), r + r * Math.sin(a));
    }
    for (let i = 0; i <= ARC_STEPS; i++) {
      const a = Math.PI * 1.5 + (Math.PI / 2) * (i / ARC_STEPS);
      poly.push(hw - r + r * Math.cos(a), r + r * Math.sin(a));
    }
    outlines.set(tube, poly);
  }
  return poly;
}

/** Area of the part of the polygon where x·nx + y·ny ≤ d. */
function areaBelow(poly: Polygon, nx: number, ny: number, d: number): number {
  let area = 0;
  let firstX = 0;
  let firstY = 0;
  let prevX = 0;
  let prevY = 0;
  let started = false;
  const add = (x: number, y: number): void => {
    if (started) {
      area += prevX * y - x * prevY;
    } else {
      firstX = x;
      firstY = y;
      started = true;
    }
    prevX = x;
    prevY = y;
  };
  const n = poly.length;
  for (let i = 0; i < n; i += 2) {
    const x0 = poly[i]!;
    const y0 = poly[i + 1]!;
    const x1 = poly[(i + 2) % n]!;
    const y1 = poly[(i + 3) % n]!;
    const s0 = x0 * nx + y0 * ny - d;
    const s1 = x1 * nx + y1 * ny - d;
    if (s0 <= 0) add(x0, y0);
    if (s0 <= 0 !== s1 <= 0) {
      const t = s0 / (s0 - s1);
      add(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    }
  }
  if (!started) return 0;
  area += prevX * firstY - firstX * prevY;
  return Math.abs(area) / 2;
}

/** Volume (area) of `level` layers. `level` may be fractional. */
export function volumeOf(tube: Tube, level: number): number {
  return areaBelow(outline(tube), 0, 1, level * tube.unit);
}

/** Distance of the liquid surface from the origin along its normal, for a given volume. */
export function surfaceOffset(tube: Tube, angle: number, volume: number): number {
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  const poly = outline(tube);
  const reach = Math.hypot(tube.halfWidth, tube.lip);
  let lo = -reach;
  let hi = reach;
  for (let i = 0; i < BISECTIONS; i++) {
    const mid = (lo + hi) / 2;
    if (areaBelow(poly, nx, ny, mid) < volume) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Tilt at which `level` layers reach the lip and start to pour out. */
export function pourAngle(tube: Tube, level: number): number {
  const volume = volumeOf(tube, level);
  const poly = outline(tube);
  let lo = 0;
  let hi = Math.PI * 0.55;
  for (let i = 0; i < BISECTIONS; i++) {
    const mid = (lo + hi) / 2;
    const nx = -Math.sin(mid);
    const ny = Math.cos(mid);
    const atLip = tube.halfWidth * nx + tube.lip * ny;
    if (areaBelow(poly, nx, ny, atLip) > volume) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
