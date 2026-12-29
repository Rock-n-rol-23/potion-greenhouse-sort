import type { PlatformId } from '../platform/adapter'

export type EventName =
  | 'session_start' | 'level_start' | 'level_complete' | 'level_fail_deadlock'
  | 'level_restart' | 'booster_use' | 'rewarded_offer' | 'rewarded_complete'
  | 'interstitial_shown' | 'meta_step' | 'familiar_unlock' | 'letter_open'
  | 'daily_complete' | 'streak_claim' | 'ftue_step' | 'settings_change'

interface Context {
  level: number
  difficulty: string
  moves: number
  duration_ms: number
  boosters_used: number | string[] | Record<string, number>
}

export type GameEvent = Context & Record<string, unknown> & {
  event: EventName
  timestamp: number
  platform: PlatformId
}

export interface AnalyticsSink { send(entry: GameEvent): void }

declare global {
  interface Window {
    __pgsExportAnalytics: () => GameEvent[]
    ym?: (id: number, method: 'reachGoal', name: string, payload: GameEvent) => void
  }
}

const key = 'lunovar_events_v1'
const capacity = 500

class LocalBuffer implements AnalyticsSink {
  private events: GameEvent[] = []

  constructor() {
    try {
      const stored = JSON.parse(localStorage.getItem(key) ?? '[]')
      if (Array.isArray(stored)) {
        this.events = stored.filter(item => typeof item?.event === 'string').slice(-capacity)
      }
    } catch { /* Continue with an in-memory buffer. */ }
    window.__pgsExportAnalytics = () => structuredClone(this.events)
  }

  send(entry: GameEvent) {
    this.events.push(entry)
    if (this.events.length > capacity) this.events.shift()
    try { localStorage.setItem(key, JSON.stringify(this.events)) } catch { /* private mode */ }
  }
}

export class Analytics {
  private readonly sinks: AnalyticsSink[] = import.meta.env.VITE_PLATFORM ? [] : [new LocalBuffer()]

  constructor(private platform: PlatformId, private context: () => Context) {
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

  track(event: EventName, extra: Record<string, unknown> = {}) {
    const entry: GameEvent = {
      ...this.context(), ...extra, event, timestamp: Date.now(), platform: this.platform
    }
    for (const sink of this.sinks) {
      try { sink.send(entry) } catch { /* A failed sink must not interrupt play. */ }
    }
  }
}
