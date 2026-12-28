import { describe, expect, it } from 'vitest'
import source from '../../src/config/levels.json'
import { amount, canSelect, complete, deadlock, pour, won } from '../../src/core/rules'
import { canonical, shuffle, solve } from '../../src/core/solver'
import { rows, type Flask } from '../../src/core/state'
import { neighbours } from '../../src/core/mechanics'
import { rng } from '../../src/core/rng'

const f = (...layers: number[]): Flask => ({ capacity: 4, layers })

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
  it('restricts even an empty fixed target, without blocking outgoing pours', () => {
    const board = [f(1), f(2), { ...f(), fixedColor: 2 }]
    expect(amount(board, 0, 2)).toBe(0)
    const next = pour(board, 1, 2)
    expect(next[2].layers).toEqual([2])
    expect(pour(next, 2, 1)).toEqual(board)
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
  it('canonicalizes ordinary permutations but protects ice adjacency, hidden and fixed flags', () => {
    const a = f(1, 2), b = f(2), ice = { ...f(3), frozen: true }
    expect(canonical([a, b])).toBe(canonical([b, a]))
    expect(canonical([a, b, ice])).not.toBe(canonical([b, a, ice]))
    expect(canonical([a])).not.toBe(canonical([{ ...a, hidden: [true, false] }]))
    expect(canonical([b])).not.toBe(canonical([{ ...b, fixedColor: 2 }]))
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
  it('recovers when the only empty flask accepts an already sealed colour', () => {
    const stuck = pour(pour(source.levels[60].flasks, 7, 11), 6, 7)
    expect(deadlock(stuck)).toBe(true)
    const next = shuffle(stuck, rng(123))
    expect(next[4]).toBe(stuck[4])
    expect(next[7]).toBe(stuck[7])
    expect(next.flatMap(x => x.layers).sort()).toEqual(stuck.flatMap(x => x.layers).sort())
    expect(solve(next)).toBeTruthy()
  })
  it('returns the original board unchanged when no verified shuffle exists', () => {
    const stuck = [f(1, 2, 1, 2), f(2, 1, 2, 1)]
    expect(shuffle(stuck, rng(10))).toBe(stuck)
  })
})
