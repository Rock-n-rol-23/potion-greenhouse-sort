import { today } from './daily'
import { balance } from './economy'
import { permute, rng } from './rng'
import { complete, pour } from './rules'
import type { SaveData } from './save'
import { solve } from './solver'
import type { Level } from './state'

const firstLevel = 4
const dailyLimit = 3
const targetsByLevel = new WeakMap<Level, number[]>()

/** Sample on the original puzzle, never the player's board. The phase-aware
 * solution is a witness that these numbers are achievable without boosters.
 * Campaign definitions are immutable, so retries can reuse the same witness. */
export function comboTargets(level: Level): number[] {
  if (level.id < firstLevel || level.id > balance.campaignLevels) return []
  const cached = targetsByLevel.get(level)
  if (cached) return cached.slice()
  const path = solve(level.flasks, undefined, undefined, level.moon)
  if (!path) return [] // A missing solution cannot prevent the level from opening.
  let board = level.flasks
  const order: number[] = []
  for (const [moves, { from, to }] of path.entries()) {
    board = pour(board, from, to, level.moon, moves)
    if (complete(board[to])) order.push(board[to].layers[0])
  }
  const subset = permute(order, rng(level.seed)).slice(0, order.length < 5 ? 2 : 3)
  const targets = order.filter(color => subset.includes(color))
  targetsByLevel.set(level, targets)
  return targets.slice()
}

/** An undo restores the completed colours. No separate broken flag to roll back. */
export function comboProgress(targets: number[], completed: number[]) {
  let count = 0
  for (const color of completed) {
    const index = targets.indexOf(color)
    if (index < 0) continue
    if (index !== count) return { count, broken: true }
    count++
  }
  return { count, broken: false }
}

export function canAwardConstellation(save: SaveData, levelId: number, date = today()): boolean {
  if (!Number.isInteger(levelId) || levelId < firstLevel || levelId > balance.campaignLevels) return false
  if (save.constellationLevels?.includes(levelId)) return false
  if (date < save.lastVisitDate || date < (save.constellationDate ?? '')) return false
  return date !== save.constellationDate || (save.constellationToday ?? 0) < dailyLimit
}

/** Only credit on victory. Keep this separate from the doubler's WinReward. */
export function awardConstellation(save: SaveData, levelId: number, date = today()): boolean {
  if (!canAwardConstellation(save, levelId, date)) return false
  save.constellationToday = date === save.constellationDate ? (save.constellationToday ?? 0) + 1 : 1
  save.constellationDate = date
  const levels = save.constellationLevels ??= []
  levels.push(levelId)
  save.sparks++
  return true
}
