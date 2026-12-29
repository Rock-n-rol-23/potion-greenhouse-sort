import { balance, grantBooster } from './economy'
import { meta, type Reward } from './meta'
import { permute, rng } from './rng'
import type { SaveData } from './save'
import type { Level } from './state'

/** A local calendar date. Time spent in this date can vary on DST transitions. */
export function today(d = new Date()): string {
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map(x => String(x).padStart(2, '0')).join('-')
}

export function visit(s: SaveData, date = today()): Reward | null {
  if (date <= s.lastVisitDate) return null
  // ISO days are interpreted as midnight UTC to compare dates without clock offsets.
  const consecutive = Date.parse(date) - Date.parse(s.lastVisitDate) === 86_400_000
  s.streak = consecutive ? s.streak + 1 : 1
  s.lastVisitDate = date
  const reward = meta.streakRewards[(s.streak - 1) % meta.streakRewards.length]
  s.sparks += reward.sparks
  if (reward.booster) grantBooster(s, reward.booster)
  return reward
}

export function canDaily(s: SaveData, date = today()): boolean {
  return s.level >= balance.dailyUnlockLevel && date > s.dailyDoneDate && date >= s.lastVisitDate
}

export function winDaily(s: SaveData, date = today()): number {
  if (!canDaily(s, date)) return 0
  s.dailyDoneDate = date
  s.sparks += balance.dailySparks
  return balance.dailySparks
}

/**
 * Same puzzle for every player on a given calendar date. Relabelling colours
 * preserves the shortest solution. Positional puzzles retain their row order.
 */
export function dailyLevel(levels: Level[], date = today()): Level {
  const seed = Number(date.replaceAll('-', ''))
  const random = rng(seed)
  const pool = levels.filter(l => balance.dailyTemplates.includes(l.id))
  if (!pool.length) throw new Error('No daily templates')
  const base = pool[Math.floor(random() * pool.length)]
  return remix(base, random, seed)
}

// Keep the neighbour order of every ice puzzle. A permutation of colours
// (including seals and curtains) preserves every legal solution.
export function endlessLevel(levels: Level[], id: number): Level {
  const pool=levels.slice(-balance.endlessTemplates)
  const base=pool[(id-levels.length-1)%pool.length]
  return {...remix(base,rng(id),id),id}
}

function remix(base: Level, random: () => number, seed: number): Level {
  // Campaign introductions must not change daily puzzles based on levels 12–16.
  const { moon: _moon, ...template } = base
  const colors = [...new Set(base.flasks.flatMap(f => f.layers))]
  const palette = permute(colors, random)
  if (palette.every((c, i) => c === colors[i])) palette.push(palette.shift()!)
  const rename = (c: number) => palette[colors.indexOf(c)]
  const flasks = base.flasks.map(f => {
    const copy = { ...f, layers: f.layers.map(rename) }
    delete copy.lunar
    if (f.hidden) copy.hidden = f.hidden.slice()
    if (f.curtain) copy.curtain = rename(f.curtain)
    if (f.fixedColor) copy.fixedColor = rename(f.fixedColor)
    return copy
  })
  return {
    ...template, seed, handcrafted: false, mechanics: [...base.mechanics],
    flasks: flasks.some(f => f.frozen) ? flasks : permute(flasks, random),
  }
}
