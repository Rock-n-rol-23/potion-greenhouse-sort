import assert from 'node:assert/strict'
import source from '../src/config/levels.json'
import config from '../src/config/generation.json'
import { solve } from '../src/core/solver'
import { amount, deadlock, pour, won } from '../src/core/rules'
import type { Flask, Level } from '../src/core/state'

let total = 0
for (const level of source.levels as Level[]) {
  let board: Flask[] = level.flasks
  const path = solve(board, undefined, undefined, level.moon)
  assert(path && path.length === level.solutionLength, 'Missing solution for ' + level.id)
  for (const [moves, { from, to }] of path.entries()) {
    assert(!deadlock(board, level.moon, moves), 'Deadlock at level ' + level.id)
    assert(amount(board, from, to, level.moon, moves) > 0, 'Illegal move at level ' + level.id)
    board = pour(board, from, to, level.moon, moves)
    total++
  }
  assert(won(board), 'Failed level ' + level.id)
  console.log('Level', level.id, level.difficulty, path.length, 'moves')
}
assert.equal(source.levels.length, config.levels)
console.log('Won', source.levels.length, 'levels in', total, 'moves. No boosters, no deadlocks.')
