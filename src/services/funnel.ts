import type { GameEvent } from './analytics'

// Preserve the original cohort: returning players joining partway through a
// campaign count in per-level measurements, but not in level-1 conversion.
const stages = ['started_1', 'completed_1', 'completed_2', 'completed_3',
  'reached_8', 'reached_12', 'reached_16', 'reached_20'] as const
type Stage = typeof stages[number]
type Milestones = Partial<Record<Stage, number>>
const counters = ['starts', 'first_try', 'restarts', 'exits', 'wins', 'combos', 'pours', 'blocked'] as const
type Counter = typeof counters[number]
type Stats = Record<number, Partial<Record<Counter, number>>>
export interface FunnelProfile {
  player_id: string
  milestones: Milestones
  level_stats?: Stats
}

export function readProfile(value: unknown): FunnelProfile | null {
  if (!value || typeof value !== 'object') return null
  const { player_id, milestones, level_stats } = value as FunnelProfile
  if (typeof player_id !== 'string' || !/^[a-zA-Z0-9-]{8,64}$/.test(player_id)
      || !milestones || typeof milestones !== 'object' || Array.isArray(milestones)) return null
  const clean: Milestones = {}
  for (const stage of stages) {
    const time = milestones[stage]
    if (typeof time !== 'number' || !Number.isSafeInteger(time) || time < 0) break
    clean[stage] = time
  }
  const profile: FunnelProfile = { player_id, milestones: clean }
  if (level_stats) profile.level_stats = mergeStats({}, level_stats)
  return profile
}

// Counts only grow within a local profile. Merge overlapping snapshots using
// the highest observed count, never the sum or the order of the input files.
function mergeStats(into: Stats, from: Stats) {
  for (let level = 4; level <= 20; level++) {
    if (!from[level]) continue
    for (const name of counters) {
      const n = from[level][name]
      if (typeof n === 'number' && Number.isSafeInteger(n) && n > (into[level]?.[name] ?? 0)) {
        const row = into[level] ??= {}
        row[name] = n
      }
    }
  }
  return into
}

export function advance(profile: FunnelProfile, entry: GameEvent): boolean {
  if (entry.mode !== 'campaign' || entry.player_id !== profile.player_id
      || !Number.isSafeInteger(entry.timestamp) || entry.timestamp < 0) return false
  const next = stages.find(stage => profile.milestones[stage] === undefined)
  if (!next) return false
  const { event, level } = entry
  const matches = event === 'level_start' && next === (level === 1 ? 'started_1' : 'reached_' + level)
    || event === 'level_complete' && next === 'completed_' + level
  if (!matches) return false
  profile.milestones[next] = entry.timestamp
  return true
}

// This checkpoint is independent of the rotating journal. A pour increments a
// small local counter instead of sending a new analytics event on every move.
export function recordLevel(profile: FunnelProfile, level: number, event: GameEvent['event'] | 'pour') {
  if (!Number.isInteger(level) || level < 4 || level > 20) return false
  const name = event === 'level_start' ? 'starts'
    : event === 'level_complete' ? 'wins'
    : event === 'level_restart' ? 'restarts'
    : event === 'level_exit' ? 'exits'
    : event === 'constellation_complete' ? 'combos'
    : event === 'phase_blocked_move' ? 'blocked'
    : event === 'pour' && level >= 16 ? 'pours' : null
  if (!name) return false
  const stats = profile.level_stats ??= {}
  const row = stats[level] ??= {}
  if (name === 'wins' && row.starts === 1) row.first_try = 1
  row[name] = (row[name] ?? 0) + 1
  return true
}

function percent(n: number, base: number) {
  return base ? Math.round(n * 10000 / base) / 100 : null
}

function summarizeLevels(profiles: Iterable<Stats>) {
  const totals = new Map<number, { wins: number, combos: number }>()
  const players = () => ({ started: 0, first_try: 0, restarted: 0, exited: 0 })
  const lessons = { 12: players(), 16: players() }
  let blocked = 0, pours = 0
  for (const stats of profiles) {
    for (let level = 4; level <= 20; level++) {
      const row = stats[level]
      if (!row) continue
      if (level === 12 || level === 16) {
        const lesson = lessons[level]
        if (row.starts) lesson.started++
        if (row.first_try) lesson.first_try++
        if (row.restarts) lesson.restarted++
        if (row.exits) lesson.exited++
      }
      if (level >= 16) {
        pours += row.pours ?? 0
        blocked += row.blocked ?? 0
      }
      const total = totals.get(level) ?? { wins: 0, combos: 0 }
      total.wins += row.wins ?? 0
      total.combos += row.combos ?? 0
      totals.set(level, total)
    }
  }
  return {
    lesson_players: lessons,
    lunar_moves_16_20: { blocked, pours, blocked_per_100_pours: percent(blocked, pours) },
    constellations: Object.fromEntries(Array.from(totals, ([level, row]) =>
      [level, { ...row, percent_of_wins: percent(row.combos, row.wins) }])),
  }
}

export function summarizeFunnel(reports: Iterable<FunnelProfile>) {
  const depth = new Map<string, number>()
  const stats = new Map<string, Stats>()
  for (const { player_id, milestones, level_stats } of reports) {
    const reached = stages.findIndex(stage => milestones[stage] === undefined)
    const count = reached < 0 ? stages.length : reached
    depth.set(player_id, Math.max(depth.get(player_id) ?? 0, count))
    if (level_stats) stats.set(player_id, mergeStats(stats.get(player_id) ?? {}, level_stats))
  }
  const players = Object.fromEntries(stages.map(stage => [stage, 0])) as Record<Stage, number>
  for (const count of depth.values()) {
    for (const stage of stages.slice(0, count)) players[stage]++
  }
  return {
    players,
    percent_of_starters: Object.fromEntries(stages.slice(1).map(stage =>
      [stage, percent(players[stage], players.started_1)])),
    percent_reached_8_after_3: percent(players.reached_8, players.completed_3),
    ...summarizeLevels(stats.values()),
  }
}
