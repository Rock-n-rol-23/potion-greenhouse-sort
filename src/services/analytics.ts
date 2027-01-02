import type { PlatformId } from '../platform/adapter'
import type { Language } from '../core/language'
import { advance, readProfile, recordLevel, summarizeFunnel, type FunnelProfile } from './funnel'

export type EventName =
  | 'session_start' | 'level_start' | 'level_complete' | 'level_fail_deadlock'
  | 'level_restart' | 'booster_use' | 'rewarded_offer' | 'rewarded_complete'
  | 'interstitial_shown' | 'meta_step' | 'familiar_unlock'
  | 'daily_complete' | 'streak_claim' | 'ftue_step' | 'settings_change'
  | 'tutorial_skip' | 'hint_used' | 'invalid_move' | 'language'
  | 'phase_change' | 'phase_blocked_move' | 'moon_rule_open' | 'moon_lesson_complete'
  | 'moon_lesson_skip' | 'phase_deadlock' | 'constellation_complete'
  | 'constellation_broken' | 'constellation_fixed_by_undo' | 'level_exit'
  | 'observatory_open'

interface Context {
  level: number
  difficulty: string
  moves: number
  duration_ms: number
  boosters_used: number | string[] | Record<string, number>
  mode?: 'campaign' | 'daily' | 'endless' | 'preview'
  language?: Language
}

export type GameEvent = Context & Record<string, unknown> & {
  event: EventName
  timestamp: number
  platform: PlatformId
  // Older records in the v1 log don't carry IDs or an explicit mode.
  player_id?: string
  session_id?: string
}

interface Report extends FunnelProfile {
  version: 1
  exported_at: number
  events: GameEvent[]
  funnel: ReturnType<typeof summarizeFunnel>
}

export interface AnalyticsSink { send(entry: GameEvent): void }

declare global {
  interface Window {
    __pgsExportAnalytics: () => GameEvent[]
    __pgsDownloadAnalytics: () => Report
    ym?: (id: number, method: 'reachGoal', name: string, payload: GameEvent) => void
  }
}

const eventKey = 'lunovar_events_v1'
const funnelKey = 'lunovar_funnel_v1'
const capacity = 500

function randomId() {
  return globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
}

function browserStorage(platform: PlatformId) {
  // GamePix syncs localStorage with the Player. Keep the journal in memory there.
  if (import.meta.env.VITE_PLATFORM === 'gamepix') return
  try {
    // The CrazyGames Data module must own account storage. Keep diagnostics
    // for that session in memory rather than syncing a log to its servers.
    if (platform === 'crazygames' && window.CrazyGames?.SDK?.data) return
    return globalThis.localStorage
  } catch { return undefined }
}

function read(storage: Storage | undefined, key: string): unknown {
  try { return JSON.parse(storage?.getItem(key) ?? 'null') } catch { return null }
}

function download(report: Report) {
  const file = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
  const link = document.createElement('a')
  const url = URL.createObjectURL(file)
  try {
    link.href = url
    link.download = 'lunovar-events-' + report.exported_at + '.json'
    link.click()
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}

class LocalBuffer implements AnalyticsSink {
  private readonly storage?: Storage
  private readonly session = randomId()
  private readonly profile: FunnelProfile
  private events: GameEvent[] = []

  constructor(platform: PlatformId) {
    this.storage = browserStorage(platform)
    const stored = read(this.storage, eventKey)
    if (Array.isArray(stored)) {
      this.events = stored.filter(item => typeof item?.event === 'string'
        && Number.isSafeInteger(item.timestamp) && item.timestamp >= 0).slice(-capacity)
    }
    const saved = readProfile(read(this.storage, funnelKey))
    // If the checkpoint was damaged, recover only explicitly tagged campaign
    // events. Older untagged entries remain available for manual inspection.
    const previous = this.events.at(-1)?.player_id
    this.profile = saved ?? readProfile({ player_id: previous, milestones: {} })
      ?? { player_id: randomId(), milestones: {} }
    // Backfill newly introduced milestones from tagged campaign entries when
    // upgrading. Do not count pre-feature wins against the new combo rate.
    if (!saved?.level_stats) {
      for (const entry of this.events) advance(this.profile, entry)
      this.profile.level_stats = {}
      this.write(funnelKey, this.profile)
    }

    if (!import.meta.env.VITE_PLATFORM) {
      window.__pgsExportAnalytics = () => structuredClone(this.events)
      window.__pgsDownloadAnalytics = () => {
        const report: Report = {
          version: 1, exported_at: Date.now(), ...structuredClone(this.profile),
          funnel: summarizeFunnel([this.profile]), events: structuredClone(this.events)
        }
        download(report)
        return report
      }
    }
  }

  private write(key: string, value: unknown) {
    try { this.storage?.setItem(key, JSON.stringify(value)) } catch { /* Keep the in-memory copy. */ }
  }

  move(level: number) {
    if (recordLevel(this.profile, level, 'pour')) this.write(funnelKey, this.profile)
  }

  send(event: GameEvent) {
    // These IDs live exclusively in the local journal. An optional host
    // analytics sink never sees them.
    const entry = { ...event, player_id: this.profile.player_id, session_id: this.session }
    const recorded = entry.mode === 'campaign' && recordLevel(this.profile, entry.level, entry.event)
    if (advance(this.profile, entry) || recorded) this.write(funnelKey, this.profile)
    this.events.push(entry)
    if (this.events.length > capacity) this.events.shift()
    this.write(eventKey, this.events)
  }
}

export class Analytics {
  private readonly sinks: AnalyticsSink[]
  private readonly local: LocalBuffer

  constructor(private platform: PlatformId, private context: () => Context) {
    this.local = new LocalBuffer(platform)
    this.sinks = [this.local]
    if (!import.meta.env.VITE_PLATFORM && new URLSearchParams(window.location.search).get('debug') === '1') {
      this.sinks.push({ send: event => console.debug('[pgs]', event) })
    }
    // No trackers or network scripts are loaded by this game. A permitted
    // Yandex build may forward goals to an already initialized host counter.
    const id = Number(import.meta.env.VITE_METRIKA_ID)
    if (platform === 'yandex' && import.meta.env.VITE_ALLOW_METRIKA === '1' &&
        Number.isSafeInteger(id) && id > 0) {
      this.sinks.push({ send: event => window.ym?.(id, 'reachGoal', event.event, event) })
    }
  }

  move() {
    const { level, mode } = this.context()
    if (mode === 'campaign' && level >= 16 && level <= 20) this.local.move(level)
  }

  track(event: EventName, extra: Record<string, unknown> = {}) {
    const entry: GameEvent = {
      ...this.context(), ...extra, event, timestamp: Date.now(), platform: this.platform
    }
    for (const sink of this.sinks) {
      try { sink.send(entry) } catch { /* A failed sink must not interrupt play. */ }
    }
  }
}
