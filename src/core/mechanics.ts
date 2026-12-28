import { rows, type Flask } from './state'

export function neighbours(count: number, index: number): number[] {
  let start = 0
  for (const width of rows(count)) {
    if (index < start + width) {
      return [index - 1, index + 1].filter(i => i >= start && i < start + width)
    }
    start += width
  }
  return []
}

/** Only a newly sealed bottle can trigger these effects. Never mutate past turns. */
export function unlock(board: Flask[], sealed: number): void {
  const color = board[sealed].layers[0]
  for (let i = 0; i < board.length; i++) {
    const flask = board[i]
    if (flask.curtain === color) board[i] = { ...flask, curtain: 0 }
    if (flask.frozen) {
      const adjacent = neighbours(board.length, i)
      if (!adjacent.length || adjacent.includes(sealed)) board[i] = { ...board[i], frozen: false }
    }
  }
}
