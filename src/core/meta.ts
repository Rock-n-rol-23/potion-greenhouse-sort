/** Laboratory progress: steps, familiars, letters. Save counts stay the same across the rename. */

import meta from '../config/meta.json';
import type { SaveData } from './save';

export type MetaStep = (typeof meta.steps)[number];
export type Zone = (typeof meta.zones)[number];
export type Familiar = (typeof meta.familiars)[number];
export type Letter = (typeof meta.letters)[number];

export const ZONES: readonly Zone[] = meta.zones;
export const FAMILIARS: readonly Familiar[] = meta.familiars;
export const LETTERS: readonly Letter[] = meta.letters;
export const STEPS: readonly MetaStep[] = meta.steps;

export function zoneSteps(zone: number): MetaStep[] {
  return STEPS.filter((s) => s.zone === ZONES[zone]!.id);
}

/** A zone opens once the previous one is finished. */
export function isZoneOpen(save: SaveData, zone: number): boolean {
  return zone === 0 || (zone < ZONES.length && isZoneDone(save, zone - 1));
}

export function isZoneDone(save: SaveData, zone: number): boolean {
  return save.meta[zone]! >= zoneSteps(zone).length;
}

export function stepsBought(save: SaveData): number {
  return save.meta.reduce((a, b) => a + b, 0);
}

export interface NextStep {
  step: MetaStep;
  zone: number;
  /** Index inside the zone. */
  index: number;
}

/** The step the player is saving up for, or null when the greenhouse is finished. */
export function nextStep(save: SaveData): NextStep | null {
  for (let zone = 0; zone < ZONES.length; zone++) {
    const index = save.meta[zone]!;
    const step = zoneSteps(zone)[index];
    if (step) return { step, zone, index };
  }
  return null;
}

export function canBuyStep(save: SaveData): boolean {
  const next = nextStep(save);
  return next !== null && save.seeds >= next.step.costSeeds;
}

export interface StepPurchase extends NextStep {
  familiar: Familiar | null;
  zoneDone: boolean;
}

export function buyStep(save: SaveData): StepPurchase | null {
  const next = nextStep(save);
  if (!next || save.seeds < next.step.costSeeds) return null;
  save.seeds -= next.step.costSeeds;
  save.meta[next.zone]!++;
  const familiar = FAMILIARS.find((f) => f.unlockStep === stepsBought(save)) ?? null;
  if (familiar && !save.familiars.includes(familiar.id)) save.familiars.push(familiar.id);
  return { ...next, familiar, zoneDone: isZoneDone(save, next.zone) };
}

/** A letter that is due and has not been opened yet. */
export function pendingLetter(save: SaveData): Letter | null {
  const passed = save.level - 1;
  return LETTERS.find((l) => l.afterLevel <= passed && !save.letters.includes(l.afterLevel)) ?? null;
}
