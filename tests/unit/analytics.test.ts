import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Analytics, type GameEvent } from '../../src/services/analytics'
import { readProfile, summarizeFunnel } from '../../src/services/funnel'

const context = () => ({
  level: 1, difficulty: 'tutorial', moves: 0, boosters_used: 0, duration_ms: 0,
  mode: 'campaign' as const, language: 'pt-BR' as const,
})
const key = 'lunovar_events_v1'
const checkpoint = 'lunovar_funnel_v1'
let storage: Map<string, string>
let anchor: { href: string, download: string, click: () => void }
let blob: Blob

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubEnv('VITE_PLATFORM', '')
  vi.stubGlobal('window', { location: { search: '' } })
  anchor = { href: '', download: '', click: vi.fn() }
  vi.stubGlobal('document', { createElement: () => anchor })
  vi.spyOn(URL, 'createObjectURL').mockImplementation(file => { blob = file as Blob; return 'blob:report' })
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  storage = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => storage.set(k, v),
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

it('downloads an independent JSON snapshot, keeps legacy entries and excludes them from new cohorts', async () => {
  const legacy = { event: 'level_start', level: 1, timestamp: 42 }
  storage.set(key, JSON.stringify([null, legacy, { event: 'no-time' }]))
  const analytics = new Analytics('local', context)
  analytics.track('session_start')
  analytics.track('language', { source: 'auto' })
  analytics.track('invalid_move', { reason: 'full' })
  analytics.track('level_complete')
  const report = window.__pgsDownloadAnalytics()
  expect(anchor.click).toHaveBeenCalledOnce()
  expect(anchor.href).toBe('blob:report')
  expect(anchor.download).toMatch(/^lunovar-events-\d+\.json$/)
  expect(JSON.parse(await blob.text())).toEqual(report)
  expect(report.events[0]).toEqual(legacy)
  expect(report.events[2]).toMatchObject({ language: 'pt-BR', source: 'auto' })
  expect(report.events[3]).toMatchObject({ reason: 'full', player_id: report.player_id })
  expect(report.milestones).toEqual({})
  expect(report.funnel.percent_of_starters.reached_8).toBeNull()
  report.events.pop()
  expect(window.__pgsExportAnalytics()).toHaveLength(5)
  vi.advanceTimersByTime(1100)
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:report')
})

it('counts campaign players once across restarts, reloads, duplicate files and journal rollover', () => {
  const first = new Analytics('local', context)
  first.track('level_start')
  first.track('level_start')
  first.track('tutorial_skip')
  first.track('level_complete')
  first.track('level_complete', { level: 3 }) // missing 2
  const early = window.__pgsDownloadAnalytics()
  expect(early.funnel.players.completed_3).toBe(0)
  const later = new Analytics('local', context)
  later.track('level_complete', { level: 2 })
  later.track('level_complete', { level: 3 })
  later.track('level_start', { level: 8, mode: 'daily' })
  expect(window.__pgsDownloadAnalytics().funnel.players.reached_8).toBe(0)
  later.track('level_start', { level: 8 })
  for (let i = 0; i < 505; i++) later.track('invalid_move', { level: 8, reason: 'full' })
  new Analytics('local', context)
  const latest = window.__pgsDownloadAnalytics()
  expect(latest.events).toHaveLength(500)
  expect(latest.events.every(e => e.event === 'invalid_move')).toBe(true)
  expect(latest.player_id).toBe(early.player_id)
  expect(latest.events[0].session_id).not.toEqual(early.events[0].session_id)
  expect(latest.funnel.players).toEqual({
    started_1: 1, completed_1: 1, completed_2: 1, completed_3: 1, reached_8: 1,
    reached_12: 0, reached_16: 0, reached_20: 0,
  })
  const secondPlayer = { ...early, player_id: 'second-player' }
  const thirdPlayer = { ...structuredClone(latest), player_id: 'third-player' }
  delete thirdPlayer.milestones.reached_8
  const combined = summarizeFunnel([latest, early, secondPlayer, early, latest, thirdPlayer])
  expect(combined.players).toEqual({
    started_1: 3, completed_1: 3, completed_2: 2, completed_3: 2, reached_8: 1,
    reached_12: 0, reached_16: 0, reached_20: 0,
  })
  expect(combined.percent_of_starters).toEqual({
    completed_1: 100, completed_2: 66.67, completed_3: 66.67, reached_8: 33.33,
    reached_12: 0, reached_16: 0, reached_20: 0,
  })
  expect(combined.percent_reached_8_after_3).toBe(50)
})

it.each(['preview', 'daily', 'endless'])('keeps %s events outside the campaign funnel', mode => {
  const analytics = new Analytics('local', context)
  analytics.track('level_start', { mode })
  for (const level of [1, 2, 3]) analytics.track('level_complete', { level, mode })
  analytics.track('level_start', { level: 8, mode })
  const report = window.__pgsDownloadAnalytics()
  expect(report.events).toHaveLength(5)
  expect(report.milestones).toEqual({})
})

it('recovers from either malformed record and stays available without browser storage', () => {
  storage.set(key, 'broken')
  storage.set(checkpoint, '[]')
  const analytics = new Analytics('local', context)
  analytics.track('level_start')
  const playerId = window.__pgsExportAnalytics()[0].player_id
  storage.set(checkpoint, '{')
  new Analytics('local', context).track('level_complete')
  expect(readProfile(JSON.parse(storage.get(checkpoint)!))).toMatchObject({
    player_id: playerId,
    milestones: { started_1: expect.any(Number), completed_1: expect.any(Number) },
  })
  vi.stubGlobal('localStorage', {
    getItem() { throw Error('denied') }, setItem() { throw Error('full') },
  })
  new Analytics('local', context).track('level_start')
  const report = window.__pgsDownloadAnalytics()
  expect(report.events).toHaveLength(1)
  expect(report.funnel.players.started_1).toBe(1)
})

it('keeps Poki local, even if the optional Yandex counter is configured, without debug hooks in portals', () => {
  vi.stubEnv('VITE_PLATFORM', 'poki')
  vi.stubEnv('VITE_ALLOW_METRIKA', '1')
  vi.stubEnv('VITE_METRIKA_ID', '123')
  window.ym = vi.fn()
  new Analytics('poki', context).track('session_start')
  const events: GameEvent[] = JSON.parse(storage.get(key)!)
  expect(events[0].platform).toBe('poki')
  expect(window.ym).not.toHaveBeenCalled()
  expect(window.__pgsExportAnalytics).toBeUndefined()
  expect(window.__pgsDownloadAnalytics).toBeUndefined()
})

it('leaves CrazyGames account data and browser storage untouched when using the Data module', () => {
  const data = { getItem: vi.fn(), setItem: vi.fn() }
  vi.stubGlobal('window', { location: { search: '' }, CrazyGames: { SDK: { data } } })
  new Analytics('crazygames', context).track('level_start')
  expect(data.getItem).not.toHaveBeenCalled()
  expect(data.setItem).not.toHaveBeenCalled()
  expect(storage.size).toBe(0)
  expect(window.__pgsExportAnalytics()).toHaveLength(1)
})

it('extends an existing level-8 profile and recovers earlier campaign milestones without counting old wins as combo failures', () => {
  const player_id = 'saved-id-1234'
  storage.set(checkpoint, JSON.stringify({
    player_id, milestones: { started_1: 1, completed_1: 2, completed_2: 3, completed_3: 4, reached_8: 5 },
  }))
  storage.set(key, JSON.stringify([
    { ...context(), level: 12, event: 'level_start', player_id, timestamp: 6 },
    { ...context(), level: 12, event: 'level_complete', player_id, timestamp: 7 },
  ]))
  const analytics = new Analytics('local', context)
  analytics.track('level_start', { level: 16, mode: 'daily' })
  analytics.track('level_start', { level: 16, mode: 'preview' })
  analytics.track('level_start', { level: 20 })
  const early = window.__pgsDownloadAnalytics()
  expect(early.funnel.players).toMatchObject({ reached_12: 1, reached_16: 0, reached_20: 0 })
  expect(early.funnel.constellations[12]).toBeUndefined()
  analytics.track('level_start', { level: 16 })
  analytics.track('level_start', { level: 20 })
  for (let i = 0; i < 501; i++) analytics.track('invalid_move', { level: 20, reason: 'empty' })
  new Analytics('local', context)
  const latest = window.__pgsDownloadAnalytics()
  expect(latest.milestones.reached_12).toBe(6)
  expect(latest.funnel.percent_of_starters.reached_20).toBe(100)
  expect(summarizeFunnel([latest, early, latest]).players).toMatchObject({ reached_12: 1, reached_16: 1, reached_20: 1 })
})

it('reports player attempts, closed flasks per 100 pours and combo rates without double counting exports', () => {
  const game = new Analytics('local', () => ({ ...context(), level: 16 }))
  game.track('level_start', { level: 12 })
  game.track('constellation_complete', { level: 12, rewarded_spark: false })
  game.track('level_complete', { level: 12 })
  game.track('level_start')
  game.move()
  game.track('phase_blocked_move', { flask: 4 })
  game.track('invalid_move', { reason: 'lunar_closed' })
  game.track('constellation_broken')
  game.track('level_restart', { reason: 'constellation' })
  const early = window.__pgsDownloadAnalytics()
  game.track('level_start')
  game.move()
  game.track('level_exit')
  game.track('level_start')
  game.move()
  game.move()
  game.track('level_complete')
  const other = new Analytics('local', () => ({ ...context(), mode: 'daily', level: 16 }))
  other.move()
  other.track('level_complete')
  other.track('phase_blocked_move', { flask: 4 })
  const latest = window.__pgsDownloadAnalytics()
  const funnel = summarizeFunnel([early, latest, latest, early])
  expect(funnel.lesson_players).toEqual({
    12: { started: 1, first_try: 1, restarted: 0, exited: 0 },
    16: { started: 1, first_try: 0, restarted: 1, exited: 1 },
  })
  expect(funnel.lunar_moves_16_20).toEqual({ blocked: 1, pours: 4, blocked_per_100_pours: 25 })
  expect(funnel.constellations).toEqual({
    12: { wins: 1, combos: 1, percent_of_wins: 100 },
    16: { wins: 1, combos: 0, percent_of_wins: 0 },
  })
  expect(funnel.players.started_1).toBe(0)
  expect(window.__pgsExportAnalytics()).toEqual(latest.events)
})
