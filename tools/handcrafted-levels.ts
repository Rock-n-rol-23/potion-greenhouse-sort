/**
 * Levels 1–10. They teach the game, so every flask is placed by hand.
 * Layers go from the bottom to the top; colour ids are listed in docs/requirements.md, 10.2.
 */

import type { Difficulty, FlaskDef } from '../src/core/state';

const _ = false;
const Q = true;

const flask = (...layers: number[]): FlaskDef => ({ capacity: 4, layers });
const hidden = (mask: boolean[], ...layers: number[]): FlaskDef => ({
  capacity: 4,
  layers,
  hidden: mask,
});

export interface HandcraftedLevel {
  id: number;
  difficulty: Difficulty;
  flasks: FlaskDef[];
}

export const HANDCRAFTED: readonly HandcraftedLevel[] = [
  // One pour and the first flower blooms.
  { id: 1, difficulty: 'tutorial', flasks: [flask(7, 7), flask(7, 7)] },
  // The empty flask is a place to put things aside.
  { id: 2, difficulty: 'tutorial', flasks: [flask(4, 4, 2, 2), flask(2, 2, 4, 4), flask()] },
  // One empty flask for three colours: the first level with an order to find.
  {
    id: 3,
    difficulty: 'tutorial',
    flasks: [flask(8, 8, 5, 1), flask(5, 8, 8, 1), flask(5, 5, 1, 1), flask()],
  },
  // Two empty flasks: room to experiment.
  {
    id: 4,
    difficulty: 'tutorial',
    flasks: [flask(6, 3, 7, 7), flask(7, 6, 3, 6), flask(3, 3, 6, 7), flask(), flask()],
  },
  {
    id: 5,
    difficulty: 'tutorial',
    flasks: [
      flask(4, 4, 2, 2),
      flask(1, 1, 4, 11),
      flask(1, 1, 11, 2),
      flask(11, 11, 2, 4),
      flask(),
      flask(),
    ],
  },
  {
    id: 6,
    difficulty: 'easy',
    flasks: [
      flask(8, 6, 8, 5),
      flask(6, 5, 3, 6),
      flask(3, 5, 6, 8),
      flask(5, 3, 3, 8),
      flask(),
      flask(),
    ],
  },
  // Two shelves for the first time.
  {
    id: 7,
    difficulty: 'easy',
    flasks: [
      flask(7, 4, 4, 2),
      flask(7, 2, 2, 1),
      flask(1, 10, 7, 4),
      flask(4, 1, 10, 7),
      flask(10, 10, 1, 2),
      flask(),
      flask(),
    ],
  },
  // Hidden layers: one mysterious flask, everything else is in plain sight.
  {
    id: 8,
    difficulty: 'easy',
    flasks: [
      flask(8, 8, 6, 6),
      flask(5, 3, 3, 8),
      hidden([Q, Q, Q, _], 6, 11, 8, 5),
      flask(3, 6, 11, 11),
      flask(11, 5, 5, 3),
      flask(),
      flask(),
    ],
  },
  {
    id: 9,
    difficulty: 'easy',
    flasks: [
      flask(1, 6, 6, 1),
      hidden([Q, Q, _, _], 2, 7, 4, 4),
      flask(3, 3, 3, 2),
      hidden([Q, Q, Q, _], 3, 7, 2, 4),
      flask(7, 7, 6, 1),
      flask(6, 1, 2, 4),
      flask(),
      flask(),
    ],
  },
  // The first real challenge.
  {
    id: 10,
    difficulty: 'hard',
    flasks: [
      hidden([Q, Q, _, _], 1, 6, 1, 7),
      flask(2, 2, 1, 5),
      flask(4, 8, 2, 4),
      flask(8, 8, 4, 5),
      hidden([_, Q, Q, _], 6, 5, 7, 2),
      flask(6, 7, 1, 6),
      flask(7, 8, 4, 5),
      flask(),
      flask(),
    ],
  },
];
