/** Seeds, boosters and rewards. All numbers come from config/balance.json. */

import balance from '../config/balance.json';
import { BOOSTER_IDS, type BoosterId, type SaveData } from './save';
import type { Difficulty } from './state';

export interface Reward {
  seeds?: number;
  undo?: number;
  hint?: number;
  extraFlask?: number;
}

export interface WinReward {
  base: number;
  bonus: number;
  total: number;
}

export function winReward(difficulty: Difficulty, usedBoosters: boolean): WinReward {
  const base = balance.seedsPerWin[difficulty];
  const bonus = usedBoosters ? 0 : balance.noBoosterBonus;
  return { base, bonus, total: base + bonus };
}

export function grant(save: SaveData, reward: Reward): void {
  save.seeds += reward.seeds ?? 0;
  for (const id of BOOSTER_IDS) save.boosters[id] += reward[id] ?? 0;
}

export function boosterCost(id: BoosterId): number {
  return balance.boosterCostSeeds[id];
}

/** Spends one booster. Returns false when there is none left. */
export function spendBooster(save: SaveData, id: BoosterId): boolean {
  if (save.boosters[id] <= 0) return false;
  save.boosters[id]--;
  return true;
}

export function buyBooster(save: SaveData, id: BoosterId): boolean {
  const cost = boosterCost(id);
  if (save.seeds < cost) return false;
  save.seeds -= cost;
  save.boosters[id]++;
  return true;
}

/** Records a campaign win: seeds and the next level. Replays of passed levels give nothing. */
export function completeLevel(
  save: SaveData,
  level: { id: number; difficulty: Difficulty },
  usedBoosters: boolean,
): WinReward {
  const reward = winReward(level.difficulty, usedBoosters);
  if (level.id !== save.level) return { base: 0, bonus: 0, total: 0 };
  save.level = level.id + 1;
  save.seeds += reward.total;
  return reward;
}

/** Whether finishing this level fills a chest. */
export function isChestDue(level: number): boolean {
  return level > 0 && level % balance.chestEveryLevels === 0;
}

/** Level whose chest is waiting to be opened, or null. */
export function pendingChest(save: SaveData): number | null {
  const next = save.chestLevel + balance.chestEveryLevels;
  return next <= save.level - 1 ? next : null;
}

export interface ChestReward {
  seeds: number;
  booster: BoosterId;
}

export function chestReward(level: number): ChestReward {
  const order = balance.chest.boosters as BoosterId[];
  const booster = order[(level / balance.chestEveryLevels - 1) % order.length]!;
  return { seeds: balance.chest.seeds, booster };
}

export function openChest(save: SaveData): (ChestReward & { level: number }) | null {
  const level = pendingChest(save);
  if (level === null) return null;
  const reward = chestReward(level);
  save.chestLevel = level;
  grant(save, { seeds: reward.seeds, [reward.booster]: 1 });
  return { ...reward, level };
}

/** Levels left until the next chest, counting the one being played. */
export function levelsToChest(nextLevel: number): number {
  const every = balance.chestEveryLevels;
  return every - ((nextLevel - 1) % every);
}
