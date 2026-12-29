import { unlock } from './mechanics'
import { lunarClosed } from './moon'
import type { Flask, Moon } from './state'

export function complete(f: Flask): boolean {
  return f.layers.length === f.capacity && f.layers.every(c => c === f.layers[0])
}

export function canSelect(f: Flask, moon?: Moon, moves = 0): boolean {
  return !!f.layers.length && !f.curtain && !f.frozen && !complete(f) && !lunarClosed(f, moon, moves)
}

export function amount(board: Flask[], from: number, to: number, moon?: Moon, moves = 0): number {
  const a = board[from], b = board[to]
  if (from === to || !a || !b || !canSelect(a, moon, moves) || b.curtain || b.frozen || lunarClosed(b, moon, moves)) return 0
  const color = a.layers[a.layers.length - 1]
  const free = b.capacity - b.layers.length
  if (free <= 0 || (b.fixedColor && b.fixedColor !== color)) return 0
  if (b.layers.length && b.layers[b.layers.length - 1] !== color) return 0
  let n = 0
  for (let i = a.layers.length - 1; i >= 0 && n < free; i--) {
    if (a.layers[i] !== color || a.hidden?.[i]) break
    n++
  }
  return n
}

export function pour(board: Flask[], from: number, to: number, moon?: Moon, moves = 0): Flask[] {
  const n = amount(board, from, to, moon, moves)
  if (!n) return board
  const a = board[from], b = board[to]
  const next = board.slice()
  const source: Flask = { ...a, layers: a.layers.slice(0, -n) }
  if (a.hidden) {
    source.hidden = a.hidden.slice(0, -n)
    if (source.hidden.length) source.hidden[source.hidden.length - 1] = false
  }
  const target: Flask = { ...b, layers: b.layers.concat(a.layers.slice(-n)) }
  if (b.hidden) target.hidden = b.hidden.concat(Array(n).fill(false))
  next[from] = source
  next[to] = target
  if (complete(target)) unlock(next, to)
  return next
}

export function won(board: Flask[]): boolean {
  return board.every(f => !f.layers.length || complete(f))
}

export function deadlock(board: Flask[], moon?: Moon, moves = 0): boolean {
  if (won(board)) return false
  for (let i = 0; i < board.length; i++) {
    for (let j = 0; j < board.length; j++) {
      if (amount(board, i, j, moon, moves)) return false
    }
  }
  return true
}
