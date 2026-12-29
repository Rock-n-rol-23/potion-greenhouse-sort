/** Analytics: a local ring buffer, optional console output, export for debugging. */

export type AnalyticsEvent =
  | 'session_start'
  | 'level_start'
  | 'level_complete'
  | 'level_fail_deadlock'
  | 'level_restart'
  | 'booster_use'
  | 'rewarded_offer'
  | 'rewarded_complete'
  | 'interstitial_shown'
  | 'meta_step'
  | 'familiar_unlock'
  | 'letter_open'
  | 'daily_complete'
  | 'streak_claim'
  | 'ftue_step'
  | 'settings_change';

export interface AnalyticsRecord {
  t: number;
  event: AnalyticsEvent;
  params: Record<string, string | number | boolean>;
}

export interface AnalyticsSink {
  send(record: AnalyticsRecord): void;
}

const KEY = 'pgs_analytics_v1';
const LIMIT = 500;

function load(): AnalyticsRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AnalyticsRecord[];
    return Array.isArray(parsed) ? parsed.slice(-LIMIT) : [];
  } catch {
    return [];
  }
}

export class Analytics {
  private buffer = load();

  constructor(
    private readonly sinks: AnalyticsSink[],
    private readonly context: () => Record<string, string | number | boolean>,
  ) {}

  track(event: AnalyticsEvent, params: Record<string, string | number | boolean> = {}): void {
    const record: AnalyticsRecord = { t: Date.now(), event, params: { ...this.context(), ...params } };
    this.buffer.push(record);
    if (this.buffer.length > LIMIT) this.buffer.splice(0, this.buffer.length - LIMIT);
    try {
      localStorage.setItem(KEY, JSON.stringify(this.buffer));
    } catch {
      // Private mode: keep the in-memory buffer.
    }
    for (const sink of this.sinks) sink.send(record);
  }

  export(): AnalyticsRecord[] {
    return this.buffer.slice();
  }
}

export const consoleSink: AnalyticsSink = {
  send(record) {
    console.info('[pgs]', record.event, record.params);
  },
};
