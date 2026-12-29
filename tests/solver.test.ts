import { describe, expect, it } from 'vitest'
import source from '../src/config/levels.json'
import config from '../src/config/generation.json'
import { solve } from '../src/core/solver'
import { generate } from '../src/core/generator'
import type { Level } from '../src/core/state'

describe('campaign certificates', () => {
  it('includes at least 72 levels', () => expect(source.levels.length).toBeGreaterThanOrEqual(72))
  for (const level of source.levels as Level[]) {
    it('level ' + level.id + ' has matching BFS and A* optima', () => {
      const shortest = solve(level.flasks, config.stateLimit, 'bfs', level.moon)
      const estimated = solve(level.flasks, config.stateLimit, 'astar', level.moon)
      expect(shortest?.length).toBe(level.solutionLength)
      expect(estimated?.length).toBe(level.solutionLength)
    }, 30000)
  }
  it('regenerates every level from its seed and authored designs', () => {
    for (const level of source.levels) expect(generate(level.id)).toStrictEqual(level)
  }, 120000)
})
