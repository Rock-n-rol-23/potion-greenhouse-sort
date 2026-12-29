import config from '../config/generation.json'
import { neighbours } from './mechanics'
import { phaseIndex } from './moon'
import { permute } from './rng'
import { canSelect, complete, pour, won } from './rules'
import type { Flask, Moon, Move } from './state'

// Three UTF-16 units per flask, with fixed widths so sorted keys are unambiguous.
// Ice makes positions significant only for itself and its immediate neighbours.
export function canonical(board: Flask[], moon?: Moon, moves = 0): string {
  let pinned = 0
  for (let i = 0; i < board.length; i++) {
    if (board[i].frozen) {
      pinned |= 1 << i
      for (const j of neighbours(board.length, i)) pinned |= 1 << j
    }
  }
  const parts: string[] = []
  for (let i = 0; i < board.length; i++) {
    const f = board[i]
    let value = 0
    for (let k = 0; k < f.layers.length; k++) {
      value = (value << 5) | f.layers[k] | (f.hidden?.[k] ? 16 : 0)
    }
    const position = (pinned & (1 << i)) ? i + 1 : 0
    parts.push(String.fromCharCode(
      (position << 12) | (f.capacity << 9) | (+!!f.frozen << 8) | ((f.curtain || 0) << 4) | (f.fixedColor || 0),
      // The high ten layer bits leave room for an immutable vessel marker.
      (value >>> 10) | (f.lunar ? 1024 : 0), value & 1023
    ))
  }
  const key = parts.sort().join('')
  // The introductory full moon is visual only. In a cycle even a return
  // to a previous arrangement can be useful if the next move is different.
  return moon?.mode === 'cycle' ? key + '|' + phaseIndex(moon, moves) : key
}

/**
 * For four layers of each colour, the goal has one contiguous run per colour.
 * A move removes at most one run. Each missing base colour also needs a move
 * into an empty flask, which cannot remove a run. Hidden layers only make this
 * estimate more conservative. Use a zero heuristic for other volume profiles.
 */
function estimate(board: Flask[], colors: number): number {
  let runs = 0, bases = 0, missing = colors
  for (const { layers } of board) {
    if (!layers.length) continue
    const bottom = 1 << layers[0]
    if (!(bases & bottom)) { bases |= bottom; missing-- }
    runs++
    for (let i = 1; i < layers.length; i++) if (layers[i] !== layers[i - 1]) runs++
  }
  return runs - colors + missing
}

type Node = { board: Flask[]; path: Move[]; key: string }
export function solve(
  start: Flask[], limit = config.stateLimit, mode: 'bfs' | 'astar' = start.length < 7 ? 'bfs' : 'astar',
  moon?: Moon, moves = 0, stats?: { states: number }
): Move[] | null {
  const volumes = new Map<number, number>()
  for (const f of start) for (const c of f.layers) volumes.set(c, (volumes.get(c) ?? 0) + 1)
  const standard = start.every(f => f.capacity === config.capacity)
    && [...volumes.values()].every(n => n === config.capacity)
  const h = mode === 'bfs' || !standard ? () => 0 : (b: Flask[]) => estimate(b, volumes.size)

  // Buckets are exact integer f-scores. With h=0 these are BFS frontiers.
  const buckets: Node[][] = []
  const key = canonical(start, moon, moves)
  const best = new Map([[key, 0]])
  if (stats) stats.states = 1
  let priority = h(start)
  buckets[priority] = [{ board: start, path: [], key }]
  while (priority < buckets.length) {
    const node = buckets[priority]?.pop()
    if (!node) { priority++; continue }
    const { board, path } = node
    if (path.length !== best.get(node.key)) continue
    if (won(board)) return path
    const cost = path.length + 1
    const turn = moves + path.length
    for (let from = 0; from < board.length; from++) {
      if (!canSelect(board[from], moon, turn)) continue
      for (let to = 0; to < board.length; to++) {
        const next = pour(board, from, to, moon, turn)
        if (next === board) continue
        const nextKey = canonical(next, moon, turn + 1)
        if ((best.get(nextKey) ?? Infinity) <= cost) continue
        if (best.size >= limit) return null
        best.set(nextKey, cost)
        if (stats) stats.states = best.size
        const score = cost + h(next)
        const bucket = buckets[score] ??= []
        bucket.push({ board: next, path: path.concat({ from, to }), key: nextKey })
        priority = Math.min(priority, score)
      }
    }
  }
  return null
}

/**
 * Regroup exposed partial flasks first: several gaps may add up to one usable
 * empty flask. This matters when the only empty one is fixed to a sealed colour.
 * Keep masks, fixed vessels and completed potions in place.
 */
function regroup(board: Flask[], random: () => number): Flask[] {
  const partial = permute(board.flatMap((f, i) =>
    f.layers.length < f.capacity && !f.fixedColor && !f.hidden && canSelect(f) ? [i] : []
  ), random)
  const pool = permute(partial, random).flatMap(i => board[i].layers)
  const next = board.slice()
  for (const i of partial) next[i] = { ...board[i], layers: pool.splice(0, board[i].capacity) }
  return next
}

export function shuffle(board: Flask[], random = Math.random, moon?: Moon, moves = 0): Flask[] {
  const pool = board.flatMap(f => complete(f) || f.fixedColor ? [] : f.layers)
  const seen = new Set([canonical(board)])
  for (let attempt = 0; attempt < config.maxShuffleAttempts; attempt++) {
    const packed = regroup(board, random)
    let next = packed
    if (attempt % 3 !== 0) {
      const mixed = permute(pool, random)
      let start = 0
      next = (attempt % 3 === 1 ? packed : board).map((f, i) => {
        if (complete(board[i]) || f.fixedColor) return f
        const layers = mixed.slice(start, start + f.layers.length)
        start += layers.length
        return { ...f, layers }
      })
    }
    if (next.some((f, i) => complete(f) && !complete(board[i]))) continue
    const key = canonical(next)
    if (seen.has(key)) continue
    seen.add(key)
    if (solve(next, config.candidateBudget, undefined, moon, moves)) return next
  }
  return board
}
