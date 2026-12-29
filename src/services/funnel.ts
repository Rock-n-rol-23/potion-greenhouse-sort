import type { GameEvent } from './analytics'

// Record only the first visit to each stage. A returning player already at
// level 8 when logging starts cannot be included in a level-1 cohort.
const stages = ['started_1', 'completed_1', 'completed_2', 'completed_3', 'reached_8'] as const
type Stage = typeof stages[number]
type Milestones = Partial<Record<Stage, number>>
export interface FunnelProfile {
  player_id: string
  milestones: Milestones
}

export function readProfile(value: unknown): FunnelProfile | null {
  if (!value || typeof value !== 'object') return null
  const { player_id, milestones } = value as FunnelProfile
  if (typeof player_id !== 'string' || !/^[a-zA-Z0-9-]{8,64}$/.test(player_id)
      || !milestones || typeof milestones !== 'object' || Array.isArray(milestones)) return null
  const clean: Milestones = {}
  for (const stage of stages) {
    const time = milestones[stage]
    if (typeof time !== 'number' || !Number.isSafeInteger(time) || time < 0) break
    clean[stage] = time
  }
  return { player_id, milestones: clean }
}

export function advance(profile: FunnelProfile, entry: GameEvent): boolean {
  if (entry.mode !== 'campaign' || entry.player_id !== profile.player_id
      || !Number.isSafeInteger(entry.timestamp) || entry.timestamp < 0) return false
  const next = stages.find(stage => profile.milestones[stage] === undefined)
  if (!next) return false
  const { event, level } = entry
  const matches = next === 'started_1' ? event === 'level_start' && level === 1
    : next === 'reached_8' ? event === 'level_start' && level === 8
    : event === 'level_complete' && next === 'completed_' + level
  if (!matches) return false
  profile.milestones[next] = entry.timestamp
  return true
}

// A second export from one browser may overlap the first. Count its longest
// observed prefix once, independently of session count and file order.
export function summarizeFunnel(reports: Iterable<FunnelProfile>) {
  const depth = new Map<string, number>()
  for (const { player_id, milestones } of reports) {
    const reached = stages.findIndex(stage => milestones[stage] === undefined)
    const count = reached < 0 ? stages.length : reached
    depth.set(player_id, Math.max(depth.get(player_id) ?? 0, count))
  }
  const players = { started_1: 0, completed_1: 0, completed_2: 0, completed_3: 0, reached_8: 0 }
  for (const count of depth.values()) {
    for (const stage of stages.slice(0, count)) players[stage]++
  }
  const percent = (n: number, of = players.started_1) => of ? Math.round(n * 10000 / of) / 100 : null
  return {
    players,
    percent_of_starters: {
      completed_1: percent(players.completed_1),
      completed_2: percent(players.completed_2),
      completed_3: percent(players.completed_3),
      reached_8: percent(players.reached_8),
    },
    percent_reached_8_after_3: percent(players.reached_8, players.completed_3),
  }
}
