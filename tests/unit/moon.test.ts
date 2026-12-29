import { describe, expect, it } from 'vitest'
import source from '../../src/config/levels.json'
import { dailyLevel, endlessLevel } from '../../src/core/daily'
import { changesRoute, earlyTrap } from '../../src/core/generator'
import { lunarClosed, phaseAt, phaseIndex } from '../../src/core/moon'
import { rng } from '../../src/core/rng'
import { amount, canSelect, deadlock, pour, won } from '../../src/core/rules'
import { canonical, shuffle, solve } from '../../src/core/solver'
import type { Flask, Level, Moon } from '../../src/core/state'

const levels = source.levels as Level[]
const full: Moon = { mode: 'full', lunar: [] }
const cycle: Moon = { mode: 'cycle', lunar: [0] }
const ordinary = (...layers: number[]): Flask => ({ capacity: 4, layers })
const lunar = (...layers: number[]): Flask => ({ ...ordinary(...layers), lunar: true })

describe('lunar turn rules', () => {
  it('uses the number of completed transfers, repeating the bright preview or the whole cycle', () => {
    const phases = (moon: Moon) => Array.from({ length: 12 }, (_, i) => phaseAt(moon, i))
    const light = ['bright', 'bright', 'full']
    const dark = ['new', 'new', 'new']
    expect(phases(full)).toEqual([...light, ...light, ...light, ...light])
    expect(phases(cycle)).toEqual([...light, ...dark, ...light, ...dark])
    expect(phaseIndex(cycle, 11)).toBe(5)
    expect(phaseAt(undefined, 5)).toBe('bright')
  })

  it('blocks a new-moon source and destination, including an emptied moon flask', () => {
    const board = [lunar(1, 1), ordinary(1), ordinary()]
    for (const [from, to] of [[0, 1], [1, 0], [0, 2]]) {
      expect(amount(board, from, to, cycle, 2)).toBeGreaterThan(0)
      expect(amount(board, from, to, cycle, 3)).toBe(0)
      expect(pour(board, from, to, cycle, 5)).toBe(board)
      expect(amount(board, from, to, cycle, 6)).toBeGreaterThan(0)
    }
    const next = pour(board, 0, 2, cycle, 2)
    expect(next[0]).toEqual(lunar())
    expect(amount(next, 1, 0, cycle, 3)).toBe(0)
    expect(canSelect(board[0], cycle, 3)).toBe(false)
    expect(canSelect(board[1], cycle, 3)).toBe(true)
    expect(lunarClosed(lunar(1, 1, 1, 1), cycle, 3)).toBe(true)
    expect(won([lunar(1, 1, 1, 1), ordinary()])).toBe(true)
  })

  it('keeps a concealed equal layer out of the group even during a full moon', () => {
    const hidden = { ...ordinary(2, 1, 1), hidden: [false, true, false] }
    const board = [hidden, ordinary()]
    expect(amount(board, 0, 1, full, 2)).toBe(1)
    const next = pour(board, 0, 1, full, 2)
    expect(next[0].hidden).toEqual([false, false])
    expect(hidden.hidden[1]).toBe(true)
    expect(next).toEqual(pour(board, 0, 1))
  })

  it('stacks lunar restrictions with seals, curtains and ice while permitting normal unlocks', () => {
    const board = [{ ...lunar(2), frozen: true, curtain: 1, fixedColor: 2 }, ordinary(1, 1), ordinary(1, 1), ordinary(3)]
    expect(canSelect(board[0], cycle, 1)).toBe(false)
    const thawed = pour(board, 2, 1, cycle, 3)
    expect(thawed[0]).toMatchObject({ frozen: false, curtain: 0, lunar: true })
    expect(canSelect(thawed[0], cycle, 4)).toBe(false)
    expect(canSelect(thawed[0], cycle, 6)).toBe(true)
    expect(amount([{ ...lunar(), fixedColor: 2 }, ordinary(3)], 1, 0, cycle, 6)).toBe(0)
  })
})

describe('moon-aware search', () => {
  it('distinguishes marked contents and cycle positions without multiplying full-only states', () => {
    const board = [lunar(1), ordinary(2)]
    expect(canonical(board)).not.toBe(canonical([lunar(2), ordinary(1)]))
    const keys = Array.from({ length: 6 }, (_, i) => canonical(board, cycle, i))
    expect(new Set(keys).size).toBe(6)
    expect(canonical(board, cycle, 6)).toBe(keys[0])
    expect(canonical(board, full, 2)).toBe(canonical(board))
  })

  it.each(['bfs', 'astar'] as const)('allows useful repeated arrangements in %s, with no free wait', mode => {
    const stuck = [lunar(1, 1), ordinary(1, 1)]
    expect(deadlock(stuck, cycle, 3)).toBe(true)
    expect(deadlock(stuck, cycle, 2)).toBe(false)
    expect(solve(stuck, undefined, mode, cycle, 3)).toBeNull()
    const board = [...stuck, ordinary()]
    const path = solve(board, undefined, mode, cycle, 3)!
    expect(path).toHaveLength(4)
    const result = path.reduce((b, { from, to }, i) => {
      expect(amount(b, from, to, cycle, 3 + i)).toBeGreaterThan(0)
      return pour(b, from, to, cycle, 3 + i)
    }, board)
    expect(won(result)).toBe(true)
    expect(solve(board, 1, mode, cycle, 3)).toBeNull()
  })

  it('blocks a previous optimum on level 16, leaving a certified route and no early trap', () => {
    const { flasks, moon, solutionLength } = levels[15]
    const original = solve(flasks.map(({ lunar: _lunar, ...f }) => f))!
    expect(changesRoute(flasks, moon!, original)).toBe(true)
    expect(earlyTrap(flasks, 3, moon)).toBe(false)
    const path = solve(flasks, undefined, undefined, moon)!
    expect(path).toHaveLength(solutionLength)
    expect(path).not.toEqual(original)
    expect(changesRoute(flasks, moon!, path)).toBe(false)
    expect(won(path.reduce((b, m, i) => pour(b, m.from, m.to, moon, i), flasks))).toBe(true)
  })

  it('rescues a real new-moon deadlock without resetting the move count', () => {
    const { flasks, moon } = levels[15]
    const moves = [[0,1], [1,7], [2,1], [6,2], [8,0], [7,8], [8,7], [8,6], [0,8]]
    const stuck = moves.reduce((b, [from, to], i) => pour(b, from, to, moon, i), flasks)
    expect(deadlock(stuck)).toBe(false)
    expect(deadlock(stuck, moon, moves.length)).toBe(true)
    const mixed = shuffle(stuck, rng(123), moon, moves.length)
    expect(mixed.map(f => f.lunar)).toEqual(stuck.map(f => f.lunar))
    const path = solve(mixed, undefined, undefined, moon, moves.length)!
    expect(won(path.reduce((b, m, i) => pour(b, m.from, m.to, moon, i + moves.length), mixed))).toBe(true)
  })

  it('reserves phases for 12, 14 and 16 in the campaign, never a daily remix or endless game', () => {
    expect(levels.filter(l => l.moon).map(l => l.id)).toEqual([12, 14, 16])
    for (const i of [12, 14, 16]) {
      const base = levels[i - 1]
      const daily = dailyLevel([base], '2026-12-29')
      expect(daily.moon).toBeUndefined()
      expect(daily.flasks.some(f => f.lunar)).toBe(false)
      expect(base.moon).toBeDefined()
    }
    expect(endlessLevel(levels, 73).moon).toBeUndefined()
  })
})
