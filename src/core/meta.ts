import config from '../config/meta.json'
import type { Booster } from './economy'
import type { SaveData } from './save'

export type Reward = { sparks: number, booster: Booster | null }
export const meta = { ...config, streakRewards: config.streakRewards as Reward[] }

/** Only the next step can be bought, keeping zone two locked until step eight. */
export function lightStar(s: SaveData): boolean {
  const next = meta.steps[s.meta]
  if (!next || s.sparks < next.costSparks) return false
  s.sparks -= next.costSparks
  s.meta++
  const familiar = meta.familiars.find(f => f.unlockStep === s.meta)
  if (familiar) s.familiars.push(familiar.id)
  return true
}
