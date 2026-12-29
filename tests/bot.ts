/**
 * Bot: plays the whole campaign through the same LevelSession API as the game, following solver
 * hints, and lives the meta along the way (seeds, chests, greenhouse steps, letters).
 * Exits with code 1 if a level cannot be finished or the economy stalls. `npm run bot`.
 */

import { claimStreak } from '../src/core/daily';
import { completeLevel, openChest } from '../src/core/economy';
import { getLevel, LAST_LEVEL } from '../src/core/levels';
import { buyStep, nextStep, pendingLetter, STEPS, stepsBought } from '../src/core/meta';
import { createSave } from '../src/core/save';
import { LevelSession } from '../src/core/session';

/** Section 9: a greenhouse step should be affordable every 1–3 levels. */
const MAX_LEVELS_PER_STEP = 3;
/** Endless levels are recoloured campaign levels; a few of them are enough. */
const ENDLESS_SAMPLE = 10;

const problems: string[] = [];

function playLevel(id: number): number {
  const session = new LevelSession(getLevel(id));
  while (!session.won) {
    const move = session.hint();
    if (!move) {
      problems.push(`level ${id}: no way to win after ${session.moves} moves`);
      break;
    }
    const select = session.tap(move.from);
    const pour = session.tap(move.to);
    if (select.type !== 'select' || pour.type !== 'pour') {
      problems.push(`level ${id}: tap ${move.from} -> ${move.to} gave ${select.type}/${pour.type}`);
      break;
    }
    if (session.stuck) {
      problems.push(`level ${id}: stuck after ${session.moves} moves`);
      break;
    }
  }
  return session.moves;
}

const save = createSave();
let totalMoves = 0;
let shortest = 0;
let lastStepLevel = 0;
const timeline: string[] = [];

for (let id = 1; id <= LAST_LEVEL; id++) {
  const level = getLevel(id);
  const moves = playLevel(id);
  totalMoves += moves;
  shortest += level.solutionLength;

  completeLevel(save, level, false);
  const events: string[] = [];
  if (openChest(save)) events.push('chest');
  const letter = pendingLetter(save);
  if (letter) {
    save.letters.push(letter.afterLevel);
    events.push('letter');
  }
  if (id === 3) claimStreak(save, '2026-12-28');

  for (let step = id >= 3 ? buyStep(save) : null; step; step = buyStep(save)) {
    const gap = id - lastStepLevel;
    if (gap > MAX_LEVELS_PER_STEP) problems.push(`step ${step.step.id}: waited ${gap} levels`);
    lastStepLevel = id;
    events.push(`step ${step.step.id}${step.familiar ? ` + ${step.familiar.id}` : ''}`);
  }
  if (nextStep(save) && id - lastStepLevel > MAX_LEVELS_PER_STEP) {
    problems.push(`level ${id}: no greenhouse step for ${id - lastStepLevel} levels`);
  }
  if (events.length > 0) timeline.push(`  after level ${id}: ${events.join(', ')}`);
}

for (let id = LAST_LEVEL + 1; id <= LAST_LEVEL + ENDLESS_SAMPLE; id++) playLevel(id);

if (stepsBought(save) !== STEPS.length) {
  problems.push(`only ${stepsBought(save)} of ${STEPS.length} greenhouse steps bought`);
}

console.log(`Levels passed: ${save.level - 1} of ${LAST_LEVEL}, plus ${ENDLESS_SAMPLE} endless`);
console.log(`Moves: ${totalMoves} (shortest possible: ${shortest})`);
console.log(`Seeds left: ${save.seeds}, familiars: ${save.familiars.join(', ')}`);
console.log(timeline.join('\n'));

if (problems.length > 0) {
  console.error(`\nProblems:\n${problems.map((p) => `  ${p}`).join('\n')}`);
  process.exit(1);
}
console.log('OK');
