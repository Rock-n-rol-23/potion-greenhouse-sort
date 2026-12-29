export type Difficulty = 'tutorial' | 'easy' | 'medium' | 'hard' | 'superhard'
export type Mechanic = 'hidden' | 'curtain' | 'frozen' | 'fixedColor'
export type Move = { from: number; to: number }
export type Moon = { mode: 'full' | 'cycle'; lunar: number[] }

export type Flask = {
  capacity: number
  layers: number[] // index 0 = bottom
  hidden?: boolean[]
  curtain?: number
  frozen?: boolean
  fixedColor?: number
  lunar?: boolean
}

export type Level = {
  id: number
  difficulty: Difficulty
  seed: number
  handcrafted: boolean
  mechanics: Mechanic[]
  flasks: Flask[]
  solutionLength: number
  par: number
  moon?: Moon
}

/** Row membership is part of the puzzle when ice is present. */
export function rows(count: number): number[] {
  const n = count <= 6 ? 1 : count <= 12 ? 2 : 3
  return Array.from({ length: n }, (_, i) => Math.floor((count + n - 1 - i) / n))
}
