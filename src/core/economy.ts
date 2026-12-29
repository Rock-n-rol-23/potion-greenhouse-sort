import config from '../config/balance.json'
import { meta } from './meta'
import type { Level } from './state'
import type { SaveData } from './save'

export type Booster = keyof typeof config.startBoosters
export const balance = { ...config, chestBoosters: config.chestBoosters as Booster[] }

export function grantBooster(s: SaveData, key: Booster): void {
  s.boosters[key]++
}

export function useBooster(s: SaveData, key: Booster): boolean {
  if (!s.boosters[key]) return false
  s.boosters[key]--
  return true
}

export function buyBooster(s: SaveData, key: Booster): boolean {
  const cost = balance.boosterCostSparks[key]
  if (s.sparks < cost) return false
  s.sparks -= cost
  grantBooster(s, key)
  return true
}

export interface WinReward {
  sparks: number
  chest: { sparks: number, booster: Booster } | null
  letter: number | null
}

/** Credit the first clear atomically. The optional ad doubles only the win amount. */
export function winCampaign(s: SaveData, level: Level, boosted: boolean): WinReward {
  const out: WinReward = { sparks: 0, chest: null, letter: null }
  if (s.level !== level.id || level.id > balance.campaignLevels) return out
  out.sparks = balance.sparksPerWin[level.difficulty] + (boosted ? 0 : balance.noBoosterBonus)
  s.sparks += out.sparks
  s.level++

  if (level.id % balance.chestEveryLevels === 0) {
    const n = level.id / balance.chestEveryLevels - 1
    const booster = balance.chestBoosters[n % balance.chestBoosters.length]
    out.chest = { sparks: balance.chestSparks, booster }
    s.sparks += out.chest.sparks
    grantBooster(s, booster)
  }
  if (meta.letters.some(letter => letter.afterLevel === level.id)) {
    out.letter = level.id
    s.letters.push(level.id)
  }
  return out
}
