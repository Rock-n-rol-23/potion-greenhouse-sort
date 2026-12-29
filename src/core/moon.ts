import config from '../config/moon.json'
import type { Flask, Moon } from './state'

export const phaseLength = config.phaseLength
export type MoonPhase = 'bright' | 'full' | 'new'

/** moves counts completed pours. A full moon previews the last bright turn. */
export function phaseIndex(moon: Moon | undefined, moves: number): number {
  return moon ? moves % (phaseLength * (moon.mode === 'cycle' ? 2 : 1)) : 0
}

export function phaseAt(moon: Moon | undefined, moves: number): MoonPhase {
  if (!moon) return 'bright'
  const k = phaseIndex(moon, moves)
  return k >= phaseLength ? 'new' : k === phaseLength - 1 ? 'full' : 'bright'
}

export function lunarClosed(f: Flask, moon: Moon | undefined, moves: number): boolean {
  return !!f.lunar && phaseAt(moon, moves) === 'new'
}
