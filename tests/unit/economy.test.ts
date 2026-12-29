import { describe, expect, it } from 'vitest';
import {
  buyBooster,
  completeLevel,
  isChestDue,
  levelsToChest,
  openChest,
  spendBooster,
  winReward,
} from '../../src/core/economy';
import {
  buyStep,
  canBuyStep,
  FAMILIARS,
  isZoneOpen,
  nextStep,
  pendingLetter,
  STEPS,
  stepsBought,
  ZONES,
  zoneSteps,
} from '../../src/core/meta';
import { createSave } from '../../src/core/save';

describe('seeds (META-02)', () => {
  it('pays by difficulty plus a bonus for a clean win', () => {
    expect(winReward('tutorial', false).total).toBe(2);
    expect(winReward('easy', false).total).toBe(2);
    expect(winReward('medium', true).total).toBe(1);
    expect(winReward('hard', true).total).toBe(2);
    expect(winReward('superhard', false)).toEqual({ base: 3, bonus: 1, total: 4 });
  });

  it('moves the campaign forward once per level', () => {
    const save = createSave();
    completeLevel(save, { id: 1, difficulty: 'tutorial' }, false);
    expect(save).toMatchObject({ level: 2, seeds: 2 });
    expect(completeLevel(save, { id: 1, difficulty: 'tutorial' }, false).total).toBe(0);
    expect(save).toMatchObject({ level: 2, seeds: 2 });
  });
});

describe('boosters (MON-01)', () => {
  it('starts with 3 undos, 2 hints and 1 extra flask', () => {
    expect(createSave().boosters).toEqual({ undo: 3, hint: 2, extraFlask: 1 });
  });

  it('spends boosters down to zero', () => {
    const save = createSave();
    expect(spendBooster(save, 'extraFlask')).toBe(true);
    expect(spendBooster(save, 'extraFlask')).toBe(false);
    expect(save.boosters.extraFlask).toBe(0);
  });

  it('sells boosters for 2, 3 and 5 seeds', () => {
    const save = createSave();
    save.seeds = 10;
    expect(buyBooster(save, 'undo')).toBe(true);
    expect(buyBooster(save, 'hint')).toBe(true);
    expect(buyBooster(save, 'extraFlask')).toBe(true);
    expect(save.seeds).toBe(0);
    expect(save.boosters).toEqual({ undo: 4, hint: 3, extraFlask: 2 });
    expect(buyBooster(save, 'undo')).toBe(false);
    expect(save.boosters.undo).toBe(4);
  });
});

describe('chest (META-05)', () => {
  it('waits after levels 5, 10, 15…', () => {
    for (let level = 1; level <= 72; level++) expect(isChestDue(level)).toBe(level % 5 === 0);
  });

  it('opens once and gives seeds and a booster', () => {
    const save = createSave();
    save.level = 5;
    expect(openChest(save)).toBeNull();
    save.level = 6;
    expect(openChest(save)).toMatchObject({ level: 5, seeds: 2, booster: 'undo' });
    expect(save).toMatchObject({ seeds: 2, chestLevel: 5 });
    expect(save.boosters.undo).toBe(4);
    expect(openChest(save)).toBeNull();
  });

  it('shows how many levels are left', () => {
    expect(levelsToChest(1)).toBe(5);
    expect(levelsToChest(5)).toBe(1);
    expect(levelsToChest(6)).toBe(5);
  });
});

describe('greenhouse (META-03, META-04)', () => {
  it('has 2 zones with 8 steps that cost 3–8 seeds', () => {
    expect(ZONES).toHaveLength(2);
    for (let z = 0; z < ZONES.length; z++) expect(zoneSteps(z)).toHaveLength(8);
    for (const s of STEPS) {
      expect(s.costSeeds).toBeGreaterThanOrEqual(3);
      expect(s.costSeeds).toBeLessThanOrEqual(8);
    }
  });

  it('takes seeds and refuses when there are not enough', () => {
    const save = createSave();
    save.seeds = STEPS[0]!.costSeeds - 1;
    expect(canBuyStep(save)).toBe(false);
    expect(buyStep(save)).toBeNull();
    save.seeds++;
    expect(buyStep(save)).toMatchObject({ zone: 0, index: 0 });
    expect(save).toMatchObject({ seeds: 0, meta: [1, 0] });
  });

  it('opens zone 2 after zone 1 and unlocks 4 familiars on their steps', () => {
    const save = createSave();
    save.seeds = 1000;
    const unlocked: [string, number][] = [];
    while (nextStep(save)) {
      expect(isZoneOpen(save, 1)).toBe(save.meta[0] === 8);
      const bought = buyStep(save)!;
      if (bought.familiar) unlocked.push([bought.familiar.id, stepsBought(save)]);
    }
    expect(stepsBought(save)).toBe(16);
    expect(unlocked).toEqual(FAMILIARS.map((x) => [x.id, x.unlockStep]));
    expect(save.familiars).toHaveLength(4);
    expect(buyStep(save)).toBeNull();
  });
});

describe('letters (META-08)', () => {
  it('arrive after levels 8, 16, 24 and 32, one at a time', () => {
    const save = createSave();
    const seen: number[] = [];
    for (save.level = 1; save.level <= 73; save.level++) {
      const letter = pendingLetter(save);
      if (!letter) continue;
      seen.push(save.level - 1);
      save.letters.push(letter.afterLevel);
      expect(pendingLetter(save)).toBeNull();
    }
    expect(seen).toEqual([8, 16, 24, 32]);
  });
});
