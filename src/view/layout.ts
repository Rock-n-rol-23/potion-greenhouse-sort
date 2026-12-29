/**
 * Pure layout maths. The game is laid out in design units: 375 wide, at least 667 high.
 * The frame is scaled to the window and never gets wider than 520 CSS px (section 10.3).
 */

export const DESIGN_WIDTH = 375;
export const DESIGN_HEIGHT = 667;
export const MAX_FRAME_WIDTH = 520;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Frame {
  /** CSS px per design unit. */
  scale: number;
  /** Top-left corner of the frame in CSS px. */
  x: number;
  y: number;
  /** Size in design units. */
  w: number;
  h: number;
  /** Window size in design units: the backdrop covers all of it. */
  outerW: number;
  outerH: number;
}

export function frameFor(width: number, height: number): Frame {
  const scale = Math.min(
    width / DESIGN_WIDTH,
    height / DESIGN_HEIGHT,
    MAX_FRAME_WIDTH / DESIGN_WIDTH,
  );
  const w = DESIGN_WIDTH;
  const h = height / scale;
  return { scale, x: (width - w * scale) / 2, y: 0, w, h, outerW: width / scale, outerH: h };
}

export interface Slot {
  /** Centre of the flask base. */
  x: number;
  y: number;
}

export interface LevelLayout {
  topBar: Rect;
  greenhouse: Rect;
  board: Rect;
  boosters: Rect;
  flask: { w: number; h: number };
  slots: Slot[];
  shelves: { x: number; y: number; w: number }[];
  /** Size of the tap zone around every flask. */
  hit: { w: number; h: number };
}

const TOP_BAR = { y: 8, h: 56 };
const BOOSTERS = { h: 72, bottom: 8 };
const SHELF = 12;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export function levelLayout(frame: { w: number; h: number }, rows: readonly (readonly number[])[]): LevelLayout {
  const { w, h } = frame;
  const spare = h - DESIGN_HEIGHT;
  const tight = rows.length === 3;
  const topBar: Rect = { x: 12, y: TOP_BAR.y, w: w - 24, h: TOP_BAR.h };

  // The greenhouse takes a share of the extra height on tall screens.
  const greenhouseTop = TOP_BAR.y + TOP_BAR.h;
  const greenhouseH = (tight ? 110 : 124) + clamp(spare * 0.32, 0, 70);
  const greenhouse: Rect = { x: 0, y: greenhouseTop, w, h: greenhouseH };

  const boosters: Rect = {
    x: 12,
    y: h - BOOSTERS.bottom - BOOSTERS.h,
    w: w - 24,
    h: BOOSTERS.h,
  };
  const boardTop = greenhouse.y + greenhouse.h + 6;
  const board: Rect = { x: 0, y: boardTop, w, h: boosters.y - boardTop - 4 };

  const longest = Math.max(...rows.map((r) => r.length));
  const pitch = Math.min(board.h / rows.length, tight ? 172 : 226);
  const flaskH = tight ? clamp(pitch - SHELF - 6, 118, 138) : clamp(pitch - SHELF - 22, 150, 170);
  const flaskW = clamp(Math.round(flaskH * 0.285), 40, 48);
  const gap = clamp((w - 26 - longest * flaskW) / Math.max(1, longest), 8, 26);

  const used = pitch * rows.length;
  // Keep the board close to the greenhouse so the bloom reads as part of the same scene.
  const top = board.y + Math.min(18, Math.max(0, (board.h - used) * 0.25));
  const count = rows.reduce((n, r) => n + r.length, 0);
  const slots: Slot[] = Array.from({ length: count }, () => ({ x: 0, y: 0 }));
  const shelves: LevelLayout['shelves'] = [];
  rows.forEach((row, r) => {
    const y = top + pitch * (r + 1) - SHELF;
    const step = flaskW + gap;
    row.forEach((index, i) => {
      slots[index] = { x: w / 2 + (i - (row.length - 1) / 2) * step, y };
    });
    const width = Math.min(w - 12, step * longest + 14);
    shelves.push({ x: (w - width) / 2, y, w: width });
  });

  return {
    topBar,
    greenhouse,
    board,
    boosters,
    flask: { w: flaskW, h: flaskH },
    slots,
    shelves,
    hit: { w: Math.max(44, flaskW + gap - 2), h: Math.max(44, flaskH + 12) },
  };
}
