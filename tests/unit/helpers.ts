import { createBoard, type Board, type FlaskDef, type LevelDef } from '../../src/core/state';

export const f = (...layers: number[]): FlaskDef => ({ capacity: 4, layers });

export const board = (...flasks: FlaskDef[]): Board => createBoard(flasks);

export const level = (flasks: FlaskDef[], extra: Partial<LevelDef> = {}): LevelDef => ({
  id: 99,
  difficulty: 'easy',
  seed: 1,
  handcrafted: true,
  mechanics: [],
  flasks,
  solutionLength: 1,
  par: 4,
  ...extra,
});

export const layers = (b: Board): number[][] => b.flasks.map((x) => [...x.layers]);
