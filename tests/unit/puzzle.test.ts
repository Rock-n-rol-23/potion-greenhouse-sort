import { describe, expect, it } from 'vitest'
import source from '../../src/config/levels.json'
import { amount, canSelect, complete, deadlock, pour, won } from '../../src/core/rules'
import { canonical, shuffle, solve } from '../../src/core/solver'
import { rows, type Flask, type Level } from '../../src/core/state'
import { neighbours } from '../../src/core/mechanics'
import { rng } from '../../src/core/rng'
import { comboTargets } from '../../src/core/constellation'
import { earlyTrap } from '../../src/core/generator'

const f = (...layers: number[]): Flask => ({ capacity: 4, layers })

describe('campaign obstacles', () => {
  it('allows only the current flask fields and at most two obstacle types, including moon phases', () => {
    const allowed = new Set(['capacity', 'layers', 'hidden', 'curtain', 'frozen', 'lunar'])
    for (const level of source.levels as Level[]) {
      const { flasks, id } = level
      expect(flasks.every(f => Object.keys(f).every(k => allowed.has(k))), 'level ' + id).toBe(true)
      const active = (['hidden', 'curtain', 'frozen'] as const).filter(key => flasks.some(f =>
        key === 'hidden' ? f.hidden?.some(Boolean) : !!f[key]))
      expect(level.mechanics, 'level ' + id).toEqual(active)
      expect(active.length + Number(!!level.moon), 'level ' + id).toBeLessThanOrEqual(2)
    }
  })

  // Baseline from the 1.4.0 campaign. Targets depend on solver tie-breaking,
  // so checking optimum lengths alone cannot catch a change to their order.
  it.each([
    [44, 9, [11, 6, 10]], [46, 10, [12, 10, 5]], [48, 21, [5, 11, 9]],
    [52, 15, [12, 10, 4]], [53, 21, [1, 3, 6]], [54, 14, [10, 5, 12]],
    [55, 28, [5, 4, 6]], [58, 22, [9, 12, 1]], [59, 11, [6, 12, 7]],
    [60, 31, [8, 9, 1]], [61, 11, [10, 4, 1]], [64, 15, [11, 8, 12]],
    [65, 22, [2, 3, 11]], [66, 9, [2, 5, 4]], [67, 14, [8, 2, 9]],
    [68, 22, [5, 12, 2]], [69, 15, [9, 2, 6]], [72, 13, [7, 4, 8]],
  ] as const)('level %i retains its optimum, par and combo, with no early dead end', (id, optimum, targets) => {
    const level = source.levels[id - 1] as Level
    expect(earlyTrap(level.flasks, 2, level.moon)).toBe(false)
    expect(level.solutionLength).toBe(optimum)
    expect(level.par).toBe(optimum + 3)
    expect(comboTargets(level)).toEqual(targets)
  })
})

describe('legal pours', () => {
  it('moves the entire visible run into an empty flask', () => {
    const board = [f(3, 1, 1), f()]
    expect(amount(board, 0, 1)).toBe(2)
    expect(pour(board, 0, 1)).toEqual([f(3), f(1, 1)])
    expect(board).toEqual([f(3, 1, 1), f()])
  })
  it('only fills the remaining space of a matching target', () => {
    const board = [f(3, 1, 1), f(4, 2, 1)]
    expect(pour(board, 0, 1)).toEqual([f(3, 1), f(4, 2, 1, 1)])
  })
  it('ignores mismatched, full, empty-source, sealed, self and invalid taps', () => {
    const board = [f(3, 1), f(2), f(4, 3, 2, 1), f(), f(1, 1, 1, 1)]
    for (const [from, to] of [[0, 1], [0, 2], [3, 0], [4, 3], [0, 0], [-1, 9]]) {
      expect(amount(board, from, to)).toBe(0)
      expect(pour(board, from, to)).toBe(board)
    }
    expect(canSelect(board[2])).toBe(true)
    expect(canSelect(board[4])).toBe(false)
  })
  it('distinguishes a win from a deadlock and an unfinished game', () => {
    const mixed = [f(1, 2, 1, 2), f(2, 1, 2, 1)]
    expect(deadlock(mixed)).toBe(true)
    expect(won(mixed)).toBe(false)
    expect(solve(mixed)).toBeNull()
    const final = [f(), f(2, 2, 2, 2)]
    expect(complete(final[1])).toBe(true)
    expect(won(final)).toBe(true)
    expect(deadlock(final)).toBe(false)
    expect(solve(final)).toEqual([])
    expect(won([f(1, 1), f(1, 1)])).toBe(false)
    expect(deadlock([f(1, 1), f(1, 1)])).toBe(false)
  })
})

describe('mechanics', () => {
  it('stops at a concealed matching layer and reveals only the new top', () => {
    const board = [{ ...f(2, 1, 1, 1), hidden: [true, true, false, false] }, f()]
    const next = pour(board, 0, 1)
    expect(next[0]).toEqual({ ...f(2, 1), hidden: [true, false] })
    expect(next[1]).toEqual(f(1, 1))
    expect(pour(next, 0, 1)[0].hidden).toEqual([false])
    expect(board[0].hidden).toEqual([true, true, false, false])
  })
  it('keeps masks aligned on the receiving flask', () => {
    const board = [f(1, 1), { ...f(2, 1), hidden: [true, false] }]
    expect(pour(board, 0, 1)[1].hidden).toEqual([true, false, false, false])
  })
  it('prevents both directions for a blocked flask', () => {
    for (const flag of [{ curtain: 2 }, { frozen: true }]) {
      const board = [f(1, 1), { ...f(1, 1), ...flag }]
      expect(amount(board, 1, 0)).toBe(0)
      expect(amount(board, 0, 1)).toBe(0)
      expect(canSelect(board[1])).toBe(false)
    }
  })
  it('opens matching curtains on completion only', () => {
    const board = [f(1, 1), f(1, 1), { ...f(2), curtain: 1 }, { ...f(3), curtain: 3 }]
    const next = pour(board, 0, 1)
    expect(next[2].curtain).toBeFalsy()
    expect(next[3].curtain).toBe(3)
    expect(board[2].curtain).toBe(1)
    expect(pour([f(1), ...board.slice(1)], 0, 1)[2].curtain).toBe(1)
  })
  it('thaws only row neighbours, including the left side', () => {
    const ice = { ...f(4), frozen: true }
    const board = [f(1, 1), f(), ice, f(1, 1), ice, f(), f()]
    const next = pour(board, 0, 3)
    expect(rows(7)).toEqual([4, 3])
    expect(rows(12)).toEqual([6, 6])
    expect(rows(13)).toEqual([5, 4, 4])
    expect(rows(15)).toEqual([5, 5, 5])
    expect(neighbours(7, 4)).toEqual([5])
    expect(next[2].frozen).toBe(false)
    expect(next[4].frozen).toBe(true)
    expect(pour([ice, f(1, 1), f(1, 1)], 2, 1)[0].frozen).toBe(false)
  })
})

describe('history, solver and rescue', () => {
  it('preserves the original board and every snapshot across ten undo operations and restart', () => {
    const start: Flask[] = source.levels[9].flasks
    const original = structuredClone(start)
    const stack: Flask[][] = []
    const snapshots: Flask[][] = []
    let board = start
    for (const { from, to } of solve(start)!.slice(0, 10)) {
      snapshots.push(structuredClone(board))
      stack.push(board)
      board = pour(board, from, to)
    }
    expect(stack).toHaveLength(10)
    expect(board).not.toEqual(start)
    for (let i = 0; i < 10; i++) {
      board = stack.pop()!
      expect(board).toEqual(snapshots.pop())
    }
    expect(board).toEqual(original)
    expect(start).toEqual(original)
  })
  it('canonicalizes ordinary permutations but protects ice adjacency, hidden layers and curtain keys', () => {
    const a = f(1, 2), b = f(2), ice = { ...f(3), frozen: true }
    expect(canonical([a, b])).toBe(canonical([b, a]))
    expect(canonical([a, b, ice])).not.toBe(canonical([b, a, ice]))
    expect(canonical([a])).not.toBe(canonical([{ ...a, hidden: [true, false] }]))
    expect(canonical([b])).not.toBe(canonical([{ ...b, curtain: 2 }]))
    expect(solve([f(1, 1), f(1, 1)], 1)).toBeNull()
  })
  it('rescues a real deadlock with a verified solution and identical color volumes', () => {
    const start = source.levels[56].flasks
    const stuck = pour(pour(start, 5, 1), 6, 3)
    expect(deadlock(stuck)).toBe(true)
    const next = shuffle(stuck, rng(123))
    expect(next).not.toBe(stuck)
    expect(deadlock(next)).toBe(false)
    expect(next.flatMap(x => x.layers).sort()).toEqual(stuck.flatMap(x => x.layers).sort())
    const path = solve(next)!
    expect(path).toBeTruthy()
    expect(won(path.reduce((board, m) => pour(board, m.from, m.to), next))).toBe(true)
  })
  it('returns the original board unchanged when no verified shuffle exists', () => {
    const stuck = [f(1, 2, 1, 2), f(2, 1, 2, 1)]
    expect(shuffle(stuck, rng(10))).toBe(stuck)
  })
})
