import config from '../config/generation.json'
import moons from '../config/moon.json'
import designs from '../config/handcrafted.json'
import { lunarClosed } from './moon'
import { permute, rng } from './rng'
import { complete, deadlock, pour } from './rules'
import { solve } from './solver'
import type { Difficulty, Flask, Level, Mechanic, Moon, Move } from './state'

const { capacity, introduce } = config
const mechanics = Object.keys(introduce) as Mechanic[]
const shortLevels = [...Object.values(introduce), ...config.shortBreaks]

type Tuning = {
  maxMoves?: number
  forcePair?: boolean
  swap?: number[]
  layerSwap?: number[]
  frozen?: number | null
  removeCurtain?: boolean
}
const tuning: Record<number, Tuning> = config.tuning

export function difficultyFor(id: number): Difficulty {
  if (id <= config.tutorialCount) return 'tutorial'
  if (Object.values(introduce).includes(id)) return 'easy'
  if (id % config.superhardEvery === 0) return 'superhard'
  return config.wave[(id - config.tutorialCount - 1) % config.wave.length] as Difficulty
}

export function rangeFor(id: number) {
  const range = config.ranges.find(r => id <= r.last)
  if (!range) throw Error('No level band for ' + id)
  return range
}

export function earlyTrap(board: Flask[], depth = config.earlyDeadlockDepth, moon?: Moon, moves = 0): boolean {
  if (deadlock(board, moon, moves)) return true
  if (!depth) return false
  for (let i = 0; i < board.length; i++) {
    for (let j = 0; j < board.length; j++) {
      const next = pour(board, i, j, moon, moves)
      if (next !== board && earlyTrap(next, depth - 1, moon, moves + 1)) return true
    }
  }
  return false
}

/** The unmodified optimal path must actually need a vessel while it is closed. */
export function changesRoute(flasks: Flask[], moon: Moon, path: Move[]): boolean {
  return path.some(({ from, to }, turn) =>
    lunarClosed(flasks[from], moon, turn) || lunarClosed(flasks[to], moon, turn))
}

/** Annotate the original, already-certified board. Never reroll its contents. */
export function withMoon(level: Level): Level {
  if (moons.fullLevels.includes(level.id)) return { ...level, moon: { mode: 'full', lunar: [] } }
  if (!moons.cycleLevels.includes(level.id)) return level
  const baseline = solve(level.flasks)
  if (!baseline) throw Error('Unverified base puzzle ' + level.id)
  const [min, max] = config.moves[level.difficulty]
  for (const [index, flask] of level.flasks.entries()) {
    if (!flask.layers.length || complete(flask)) continue
    const moon: Moon = { mode: 'cycle', lunar: [index] }
    const flasks = level.flasks.slice()
    flasks[index] = { ...flask, lunar: true }
    if (!changesRoute(flasks, moon, baseline) || earlyTrap(flasks, moons.phaseLength, moon)) continue
    const path = solve(flasks, config.stateLimit, 'astar', moon)
    if (!path || path.length < min || path.length > max) continue
    // Leave the moon flask untouched through the two guided pours. Keep the
    // original par for the daily template that shares these exact layers.
    if (path.length !== baseline.length ||
      path.slice(0, moons.phaseLength - 1).some(m => m.from === index || m.to === index)) continue
    const shortest = solve(flasks, config.stateLimit, 'bfs', moon)
    if (!shortest || shortest.length !== path.length) continue
    return { ...level, flasks, moon, solutionLength: path.length, par: path.length + config.parAllowance }
  }
  throw Error('No viable moon flask on level ' + level.id)
}

function flask(layers: number[] = []): Flask {
  return { capacity, layers }
}

function hide(f: Flask, depth: number) {
  f.hidden ??= f.layers.map(() => false)
  f.hidden[depth] = true
}

function handcrafted(id: number) {
  const design = designs[id - 1]
  const board = design.layers.map(layers => flask([...layers]))
  for (const [index, depth] of design.conceal ?? []) hide(board[index], depth)
  return board
}

function indices(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i)
}

/** Inverse pour. The destination need not match; quantity is chosen by the generator. */
function transfer(from: Flask, to: Flask, n: number) {
  to.layers.push(...from.layers.splice(-n))
}

/**
 * Rotate upper bands through an empty flask, leaving an increasing number
 * of bottom layers undisturbed. Each rotation creates at most n new runs.
 */
function scramble(colors: number[], empty: number, cuts: number, random: () => number) {
  const n = colors.length
  const board = colors.map(color => flask(Array(capacity).fill(color)))
  const work = flask()
  const active = permute(indices(n * (capacity - 2)), random).slice(0, cuts - n)
  const firstCut = Math.floor(random() * (capacity - 1))
  let pass = 0
  for (let depth = 0; depth < capacity - 1; depth++) {
    const order = permute(indices(n), random)
    const subset = depth === firstCut ? order : order.filter(i => active.includes(pass * n + i))
    if (depth !== firstCut) pass++
    if (subset.length < 2) continue
    const k = capacity - depth - 1
    transfer(board[subset[0]], work, k)
    for (let i = 1; i < subset.length; i++) transfer(board[subset[i]], board[subset[i - 1]], k)
    transfer(work, board[subset[subset.length - 1]], k)
  }
  return board.concat(indices(empty).map(() => flask()))
}

function candidate(id: number, difficulty: Difficulty, random: () => number) {
  const range = rangeFor(id)
  const int = (min: number, max: number) => min + Math.floor(random() * (max - min + 1))
  const tough = difficulty === 'hard' || difficulty === 'superhard'
  const n = tough ? range.colors[1] : int(range.colors[0], range.colors[1])
  const empty = difficulty === 'hard' || (difficulty === 'superhard' && random() < 0.5)
    ? range.empty[0] : range.empty[1]
  const colors = permute(indices(config.paletteSize).map(i => i + 1), random).slice(0, n)
  const [min, max] = config.moves[difficulty]
  const cuts = Math.min(n * (capacity - 1), int(Math.max(n, min), max))
  const board = scramble(colors, empty, cuts, random)
  const indicesByChance = permute(indices(n), random)
  const tune = tuning[id]
  const chance = config.mechanicProbability[tough ? 'tough' : 'standard']
  const obstacles = mechanics.filter(m => id === introduce[m] || tune?.forcePair ||
    (!shortLevels.includes(id) && id > introduce[m] && random() < chance))
  // The published final band has four RNG slots. Consume its spare roll and,
  // if selected, its placement roll so later draws keep the same seed layout.
  const spare = range.reserveSlot && (config.shortBreaks.includes(id) || tune?.forcePair || random() < chance)
  if (!obstacles.length && !spare) obstacles.push('hidden')
  for (const m of obstacles) {
    const i = indicesByChance.pop()!
    if (m === 'hidden') {
      const spots = board.flatMap((f, index) => f.layers.flatMap((color, k) =>
        k + 1 < capacity && color !== f.layers[k + 1] ? [[index, k]] : []
      ))
      for (const [index, k] of permute(spots, random).slice(0, int(1, tough ? n : Math.ceil(n / 2)))) {
        hide(board[index], k)
      }
    }
    if (m === 'curtain') {
      const available = colors.filter(c => !board[i].layers.includes(c))
      board[i].curtain = available[int(0, available.length - 1)]
    }
    if (m === 'frozen') board[i].frozen = true
  }
  if (spare) random()
  return permute(board, random)
}

// Small authored edits preserve the campaign's optimal lengths and numbered
// star order. Apply them before any solver or deadlock checks.
function retune(board: Flask[], tune: Tuning) {
  if (tune.removeCurtain) for (const f of board) delete f.curtain
  if (tune.frozen !== undefined) {
    for (const f of board) delete f.frozen
    if (tune.frozen !== null) board[tune.frozen].frozen = true
  }
  if (tune.layerSwap) {
    const [i, a, j, b] = tune.layerSwap
    const left = board[i].layers, right = board[j].layers
    if (left[a] === undefined || right[b] === undefined) return false
    ;[left[a], right[b]] = [right[b], left[a]]
  }
  if (tune.swap) {
    const [a, b] = tune.swap
    if (!board[a] || !board[b]) return false
    ;[board[a], board[b]] = [board[b], board[a]]
  }
  return true
}

export function generate(id: number): Level {
  const seed = config.seedBase + id
  const random = rng(seed)
  const difficulty = difficultyFor(id)
  const manual = id <= designs.length
  const [min, max] = config.moves[difficulty]
  const tune = tuning[id]
  const moon = moons.fullLevels.includes(id) || moons.cycleLevels.includes(id)
  const slots = config.maxObstacleTypes - Number(moon)
  for (let attempt = 0; attempt < (manual ? 1 : config.maxCandidates); attempt++) {
    const board = manual ? handcrafted(id) : candidate(id, difficulty, random)
    if (tune && !retune(board, tune)) continue
    // The moon needs concealed layers. Otherwise preserve positional obstacles.
    const active = mechanics.filter(m => board.some(f => !!f[m]))
    if (moon && !active.includes('hidden')) continue
    while (active.length > slots) {
      const drop = moon ? active.pop()! : active.shift()!
      for (const f of board) delete f[drop]
    }
    if (board.some(complete)) continue
    // Original level 57 intentionally remains the rescue regression fixture.
    if (!config.earlyDeadlockExceptions.includes(id) && earlyTrap(board)) continue
    const path = solve(board, config.candidateBudget, 'astar')
    if (!path || path.length < min || path.length > (tune?.maxMoves ?? max)) continue
    if (shortLevels.includes(id) && path.length > config.onboardingMaxMoves) continue
    if (shortLevels.some(n => Math.abs(id - n) === 1) && path.length <= config.onboardingMaxMoves) continue
    // Independently certify the accepted candidate by breadth-first search.
    const shortest = solve(board, config.stateLimit, 'bfs')
    if (!shortest || shortest.length !== path.length) continue
    return withMoon({
      id, seed, difficulty, handcrafted: manual,
      mechanics: active,
      flasks: board, solutionLength: path.length, par: path.length + config.parAllowance
    })
  }
  throw Error('Could not verify level ' + id + ' (' + difficulty + ')')
}
