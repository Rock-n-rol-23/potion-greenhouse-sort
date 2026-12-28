import config from '../config/meta.json'
import type { Booster } from './economy'
import type { SaveData } from './save'

export type Reward = { seeds: number, booster: Booster | null }
export const meta = { ...config, streakRewards: config.streakRewards as Reward[] }

/** Only the next step can be bought, keeping zone two locked until step eight. */
export function grow(s: SaveData): boolean {
  const next = meta.steps[s.meta]
  if (!next || s.seeds < next.costSeeds) return false
  s.seeds -= next.costSeeds
  s.meta++
  const familiar = meta.familiars.find(f => f.unlockStep === s.meta)
  if (familiar) s.familiars.push(familiar.id)
  return true
}
