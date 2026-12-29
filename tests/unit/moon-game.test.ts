import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Game } from '../../src/app'
import motion from '../../src/config/motion.json'
import { today } from '../../src/core/daily'
import type { Language } from '../../src/core/language'
import { rng } from '../../src/core/rng'
import { amount, deadlock } from '../../src/core/rules'
import { loadLocal, newSave } from '../../src/core/save'
import { solve } from '../../src/core/solver'
import { Local } from '../../src/platform/local'
import type { EventName } from '../../src/services/analytics'

beforeEach(() => {
  vi.useFakeTimers()
  const data = new Map<string, string>()
  const location = { search: '' }
  vi.stubGlobal('location', location)
  vi.stubGlobal('window', { location })
  vi.stubGlobal('document', { hidden: false, documentElement: {} })
  vi.stubGlobal('localStorage', {
    setItem: (k: string, value: string) => data.set(k, value),
    getItem: (k: string) => data.get(k) ?? null
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function enter(id: number, lang: Language = 'ru') {
  const save = newSave(lang)
  save.level = id
  save.lastVisitDate = today()
  const g = new Game(new Local(), save)
  g.act('play')
  return g
}

function step(g: Game, ms: number) {
  vi.advanceTimersByTime(ms)
  g.tick(performance.now())
}

function moves(g: Game, ...pairs: [number, number][]) {
  for (const [from, to] of pairs) {
    g.tapFlask(from)
    g.tapFlask(to)
    expect(g.pouring).toMatchObject({ from, to })
    step(g, motion.pour)
  }
}

function events(name: EventName) {
  return window.__pgsExportAnalytics().filter(e => e.event === name)
}

function newMoon(lang: Language = 'ru') {
  const g = enter(16, lang)
  g.act('close')
  // A legal opening whose ordinary shortest path next uses the moon flask.
  moves(g, [8, 1], [0, 8], [0, 1])
  expect(g.phase).toBe('new')
  return g
}

describe('moon introductions and rereading', () => {
  it('introduces the indicator, then guides the second pour and shows the first full moon', () => {
    const g = enter(12)
    expect(g).toMatchObject({ screen: 'learn', learned: 'moonFull', phase: 'bright' })
    g.act('close')
    expect(g.moonLesson).toBe('watch')
    expect(g.guideMove).toBeUndefined()
    moves(g, [6, 3])
    expect(g.guideMove).toEqual({ from: 4, to: 6 })
    expect(g.board[g.guideMove!.from].hidden).toContain(true)
    moves(g, [4, 6])
    expect(g).toMatchObject({ moves: 2, phase: 'full', moonLesson: 'full' })
    expect(g.board[4].hidden).toContain(true)
    moves(g, [0, 4])
    expect(g.phase).toBe('bright')
    expect(g.moonLesson).toBeUndefined()
    expect(events('moon_lesson_complete')).toMatchObject([{ level: 12, moves: 3 }])
    expect(events('phase_change').map(e => e.phase)).toEqual(['full', 'bright'])
  })

  it('repeats the display-only cycle at level 14 without starting a second lesson', () => {
    const g = enter(14)
    expect(g.screen).toBe('play')
    expect(g.moonLesson).toBeUndefined()
    g.act('moonRule')
    expect(g).toMatchObject({ screen: 'learn', learned: 'moonFull' })
    g.act('close')
    expect(g.moonLesson).toBeUndefined()
    expect(g.save.seen).not.toContain('moonFull')
    moves(g, [6, 3], [1, 6])
    expect(g.phase).toBe('full')
    moves(g, [0, 1])
    expect(g.phase).toBe('bright')
  })

  it.each([12, 16])('skips only the mini-lesson and does not replay it on reload at level %i', id => {
    const g = enter(id)
    expect(g.screen).toBe('learn')
    const card = g.learned
    g.act('close')
    expect(g.moonLesson).toBe('watch')
    g.act('skipMoon')
    g.act('skipMoon')
    g.act('moonRule')
    expect(g).toMatchObject({ screen: 'learn', learned: card })
    g.act('close')
    expect(g.moonLesson).toBeUndefined()
    expect(g.guideMove).toBeUndefined()
    expect(g.save.seen).not.toContain('skipGuide')
    expect(events('moon_rule_open')).toMatchObject([{ level: id }])
    expect(events('moon_lesson_skip')).toMatchObject([{ level: id }])
    const reloaded = new Game(new Local(), loadLocal()!)
    reloaded.act('play')
    expect(reloaded.screen).toBe('play')
    expect(reloaded.moonLesson).toBeUndefined()
  })

  it('guides level 16 and credits use of the marked flask before the phase turns dark', () => {
    const g = enter(16)
    expect(g).toMatchObject({ screen: 'learn', learned: 'moonCycle' })
    g.act('close')
    for (let i = 0; i < 2; i++) {
      const m = g.guideMove!
      expect(m).toEqual(solve(g.board, undefined, undefined, g.level.moon, g.moves)![0])
      moves(g, [m.from, m.to])
    }
    expect(g.moonLesson).toBe('soon')
    moves(g, [4, 7])
    expect(g.moonLesson).toBe('closed')
    expect(events('moon_lesson_complete')).toMatchObject([{ level: 16, moves: 3 }])
    const next = solve(g.board, undefined, undefined, g.level.moon, g.moves)![0]
    moves(g, [next.from, next.to])
    expect(g.moonLesson).toBeUndefined()
    expect(events('moon_lesson_complete')).toHaveLength(1)
  })
})

describe('moon-aware inputs and boosts', () => {
  it.each([
    ['ru', 'Лунная колба закрыта до Светлой луны'],
    ['en', 'Moon flask closed until the bright moon'],
    ['pt-BR', 'Frasco lunar fechado até a lua clara']
  ] as const)('checks deferred input against the newly entered moon phase in %s', (lang, message) => {
    const g = enter(16, lang)
    g.act('close')
    moves(g, [5, 1], [6, 5])
    g.tapFlask(6)
    g.tapFlask(1)
    step(g, motion.defer)
    g.tapFlask(4)
    step(g, motion.pour - motion.defer - 1)
    expect(g.phase).toBe('full')
    expect(events('phase_blocked_move')).toHaveLength(0)
    step(g, 1)
    expect(g).toMatchObject({ moves: 3, selected: -1, shake: 4, toast: message, phase: 'new' })
    expect(events('invalid_move')).toMatchObject([{ moves: 3, reason: 'lunar_closed' }])
    expect(events('phase_blocked_move')).toMatchObject([{ flask: 4, moves: 3 }])
    const board = g.board
    g.tapFlask(8)
    g.tapFlask(4)
    expect(g.board).toBe(board)
    expect(g).toMatchObject({ moves: 3, selected: 8, shake: 4, phase: 'new' })
    expect(g.pouring).toBeUndefined()
  })

  it('solves from the current phase and only spends the hint when a legal path exists', () => {
    const g = newMoon()
    expect(solve(g.board)![0]).toEqual({ from: 4, to: 0 })
    g.act('hint')
    const { from, to } = g.hint!
    expect(amount(g.board, from, to, g.level.moon, 3)).toBeGreaterThan(0)
    expect([from, to]).not.toContain(4)
    expect(g.moves).toBe(3)
    g.act('playHint')
    step(g, motion.pour)
    expect(g.moves).toBe(4)
    expect(events('phase_blocked_move')).toHaveLength(0)
    expect(events('moon_lesson_complete')).toMatchObject([{ level: 16, moves: 4 }])
  })

  it('offers recovery rather than spending a hint on a route that later becomes blocked', () => {
    const g = enter(16)
    g.act('close')
    moves(g, [4, 1], [4, 7], [5, 4], [2, 7], [2, 5], [3, 2])
    expect(solve(g.board)).not.toBeNull()
    expect(solve(g.board, undefined, undefined, g.level.moon, g.moves)).toBeNull()
    const stock = g.save.boosters.hint
    g.act('hint')
    expect(g.screen).toBe('recovery')
    expect(g.hint).toBeUndefined()
    expect(g.save.boosters.hint).toBe(stock)
  })

  it('keeps the extra flask ordinary through undo and resets the cycle on restart', () => {
    const g = newMoon()
    const undo = g.save.boosters.undo
    g.act('extraFlask')
    expect(g).toMatchObject({ phase: 'new', moves: 3 })
    const extra = { capacity: 4, layers: [] }
    expect(g.board.at(-1)).toEqual(extra)
    g.act('undo')
    expect(g).toMatchObject({ phase: 'full', moves: 2, previousPhase: 'new' })
    expect(g.save.boosters.undo).toBe(undo - 1)
    expect(g.board.at(-1)).toEqual(extra)
    expect(g.board.filter(f => f.lunar)).toHaveLength(1)
    expect(events('phase_change').at(-1)).toMatchObject({ phase: 'full', moves: 2, undo: true })
    g.tapFlask(4)
    expect(g.selected).toBe(4)
    g.act('pause')
    g.act('restart')
    expect(g).toMatchObject({ screen: 'play', phase: 'bright', moves: 0, canUndo: false })
    expect(g.board).toEqual(g.level.flasks)
    expect(g.moonLesson).toBeUndefined()
  })

  it.each(['undo', 'shuffle'])('detects a phase-only deadlock and rescues the attempt via %s', action => {
    const g = enter(16)
    g.act('close')
    moves(g, [0, 1], [1, 7], [2, 1], [6, 2], [8, 0], [7, 8], [8, 7], [8, 6])
    const before = g.board
    moves(g, [0, 8])
    expect(g.screen).toBe('deadlock')
    expect(deadlock(g.board)).toBe(false)
    expect(events('phase_deadlock')).toMatchObject([{ phase: 'new', moves: 9 }])
    vi.spyOn(Math, 'random').mockImplementation(rng(123))
    g.act(action)
    expect(g.screen).toBe('play')
    if (action === 'undo') {
      expect(g.board).toEqual(before)
      expect(g).toMatchObject({ phase: 'full', moves: 8 })
    } else {
      expect(g).toMatchObject({ phase: 'new', moves: 9 })
      expect(solve(g.board, undefined, undefined, g.level.moon, g.moves)).not.toBeNull()
    }
  })

  it('auto-solves from a new moon and freezes the phase on the winning transfer', async () => {
    const g = enter(16)
    g.act('close')
    moves(g, [5, 1], [6, 5], [6, 1])
    const solveAttempt = g.autoSolve()
    for (let i = 0; i < 12 && g.pouring; i++) {
      step(g, motion.pour)
      await vi.advanceTimersByTimeAsync(20)
    }
    expect(await solveAttempt).toBe(true)
    expect(g).toMatchObject({ moves: 12, phase: 'new' })
    expect(events('phase_change').at(-1)).toMatchObject({ moves: 9, phase: 'new' })
    expect(events('phase_blocked_move')).toHaveLength(0)
    step(g, motion.victory)
    expect(g.screen).toBe('win')
  })
})
