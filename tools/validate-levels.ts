import assert from 'node:assert/strict'
import source from '../src/config/levels.json'
import config from '../src/config/generation.json'
import moons from '../src/config/moon.json'
import { changesRoute, difficultyFor, earlyTrap, rangeFor } from '../src/core/generator'
import { complete } from '../src/core/rules'
import { canonical, solve } from '../src/core/solver'
import type { Level, Mechanic } from '../src/core/state'

const levels = source.levels as Level[]
const { introduce, seedBase, capacity, paletteSize } = config
const flaskFields = new Set(['capacity', 'layers', 'lunar', ...Object.keys(introduce)])
const seen = new Set<string>()
function validate(level: Level, index: number) {
  const { id, difficulty, seed, flasks, solutionLength, par, moon } = level
  const check = (value: unknown, message: string) => assert(value, 'Level ' + id + ': ' + message)
  const within = (v: number, range: number[]) => Number.isInteger(v) && v >= range[0] && v <= range[1]
  const range = rangeFor(id)
  check(id === index + 1 && seed === seedBase + id, 'sequence or seed')
  check(level.handcrafted === (id <= 10), 'handcrafted flag')
  check(difficulty === difficultyFor(id), 'wave')
  const previous = levels[index - 1]
  const hard = ['hard', 'superhard']
  check(!(hard.includes(previous?.difficulty) && hard.includes(difficulty)), 'back-to-back hard levels')
  if (previous?.difficulty === 'superhard') check(difficulty === 'easy', 'recovery')
  check(within(flasks.length, range.flasks), 'flask count')
  check(within(flasks.filter(f => !f.layers.length).length, range.empty), 'empty count')
  const counts = new Map<number, number>()
  for (const f of flasks) {
    check(Object.keys(f).every(key => flaskFields.has(key)), 'unknown flask field')
    check(f.capacity === capacity && f.layers.length <= capacity && !complete(f), 'initial fill')
    check(!f.hidden || (f.hidden.length === f.layers.length && !f.hidden.at(-1)
      && f.hidden.every(value => typeof value === 'boolean')), 'hidden mask')
    check(f.frozen === undefined || typeof f.frozen === 'boolean', 'ice flag')
    check(f.lunar === undefined || (f.lunar === true && f.layers.length > 0), 'lunar flag or empty moon flask')
    for (const color of f.layers) {
      check(within(color, [1, paletteSize]), 'palette')
      counts.set(color, (counts.get(color) ?? 0) + 1)
    }
  }
  check(within(counts.size, range.colors), 'color count')
  check([...counts.values()].every(n => n === capacity), 'color volume')
  for (const f of flasks) {
    if (f.curtain) check(counts.has(f.curtain), 'unknown curtain color')
  }
  const expected: Mechanic[] = []
  for (const m of Object.keys(introduce) as Mechanic[]) {
    const count = m === 'hidden'
      ? flasks.flatMap(f => f.hidden ?? []).filter(Boolean).length
      : flasks.filter(f => f[m]).length
    if (count) expected.push(m)
    if (id < introduce[m]) check(!count, 'premature ' + m)
    if (id === introduce[m]) {
      check(count === 1 && difficulty === 'easy', 'introduction ' + m)
      check(solutionLength < previous.solutionLength && solutionLength < levels[index + 1].solutionLength,
        'mechanic should be easier than adjacent puzzles')
    }
  }
  check(expected.length + Number(!!moon) <= config.maxObstacleTypes, 'too many obstacle types')
  assert.deepEqual(level.mechanics, expected, 'Mechanic list for level ' + id)
  const mode = moons.fullLevels.includes(id) ? 'full' : moons.cycleLevels.includes(id) ? 'cycle' : undefined
  const marked = flasks.flatMap((f, i) => f.lunar ? [i] : [])
  check(moon?.mode === mode && (!!mode || moon === undefined), 'moon schedule')
  check(marked.length === (mode === 'cycle' ? 1 : 0), 'moon flask count')
  if (moon) {
    assert.deepEqual(moon.lunar, marked, 'Moon flask indices for level ' + id)
    check(expected.includes('hidden'), 'full moon needs concealed layers')
    if (id === moons.fullLevels[0] || id === moons.cycleLevels[0]) {
      check(difficulty === 'easy' && solutionLength < previous.solutionLength &&
        solutionLength < levels[index + 1].solutionLength, 'moon introduction should be easier than neighbours')
    }
    if (moon.mode === 'cycle') {
      const original = solve(flasks.map(({ lunar: _lunar, ...f }) => f))
      check(original && changesRoute(flasks, moon, original), 'new moon must block an optimal base route')
    }
    check(!earlyTrap(flasks, moons.phaseLength, moon), 'early moon deadlock')
  }
  check(within(solutionLength, config.moves[difficulty]), 'target length')
  check(par === solutionLength + config.parAllowance, 'par')
  const key = canonical(flasks)
  check(!seen.has(key), 'duplicate puzzle')
  seen.add(key)
  if (!moon && !config.earlyDeadlockExceptions.includes(id)) check(!earlyTrap(flasks), 'deadlock before turn three')
  const stats = { states: 0 }
  const path = solve(flasks, config.stateLimit, undefined, moon, 0, stats)
  if (moon) console.log('Level', id, moon.mode, stats.states, 'states, optimum', path?.length)
  check(path?.length === solutionLength, 'unsolved or stale optimum')
}

assert.equal(source.version, 1)
assert.equal(config.maxObstacleTypes, 2)
assert.deepEqual(moons.fullLevels, [12, 14])
assert.deepEqual(moons.cycleLevels, [16])
assert.equal(levels.length, config.levels)
levels.forEach(validate)
console.log('Validated', levels.length, 'levels: schema, unique boards, bands, waves, onsets, early traps and optima.')
