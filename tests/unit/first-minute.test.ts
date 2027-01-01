import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Game } from '../../src/app'
import { today } from '../../src/core/daily'
import { meta } from '../../src/core/meta'
import { newSave } from '../../src/core/save'
import { solve } from '../../src/core/solver'
import { Local } from '../../src/platform/local'
import { lessonSkyRoom, victoryTrace } from '../../src/view/board-view'
import { ignition } from '../../src/view/constellation'
import { guidePlan } from '../../src/view/guide'
import { layout } from '../../src/view/layout'
import motion from '../../src/config/motion.json'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 28, 12))
  const location = { search: '' }
  const data = new Map<string, string>()
  vi.stubGlobal('location', location)
  vi.stubGlobal('window', { location })
  vi.stubGlobal('document', { hidden: false, documentElement: { lang: '' }, title: '' })
  vi.stubGlobal('localStorage', {
    setItem: (k: string, v: string) => data.set(k, v),
    getItem: (k: string) => data.get(k) ?? null
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function fresh(sparks: number) {
  const save = newSave('ru')
  save.lastVisitDate = today()
  save.sparks = sparks
  return new Game(new Local(), save)
}

function step(game: Game, ms: number) {
  vi.advanceTimersByTime(ms)
  game.tick(performance.now())
}

function win(game: Game) {
  for (const { from, to } of solve(game.board)!) {
    game.tapFlask(from)
    game.tapFlask(to)
    step(game, motion.pour)
  }
  step(game, motion.victory)
  expect(game.screen).toBe('win')
}

describe('Observatory from the win screen', () => {
  it('offers the observatory once a star is affordable and continues to the next level from there', async () => {
    const g = fresh(1)
    expect(g.level.id).toBe(1)
    expect(g.starReady).toBe(false)
    win(g)
    expect(g.save.sparks).toBe(3)
    expect(g.starReady).toBe(true)
    g.act('observatory')
    expect(g.screen).toBe('observatory')
    expect(g.fromWin).toBe(true)
    g.act('lightStar')
    expect(g.save.meta).toBe(1)
    expect(g.save.sparks).toBe(3 - meta.steps[0].costSparks)
    g.act('next')
    await vi.advanceTimersByTimeAsync(0)
    expect(g.screen).toBe('play')
    expect(g.level.id).toBe(2)
    expect(g.fromWin).toBe(false)
  })

  it('returns to the reward screen on Back without losing the win', () => {
    const g = fresh(1)
    win(g)
    const reward = g.reward.sparks
    g.act('observatory')
    g.act('close')
    expect(g.screen).toBe('win')
    expect(g.reward.sparks).toBe(reward)
    expect(g.starReady).toBe(true)
  })

  it('hides the shortcut while the next star is out of reach', () => {
    const g = fresh(0)
    win(g)
    expect(g.save.sparks).toBe(2)
    expect(g.starReady).toBe(false)
  })

  it('ignores Next in an observatory opened from the board', async () => {
    const g = fresh(5)
    g.act('observatory')
    expect(g.screen).toBe('observatory')
    expect(g.fromWin).toBe(false)
    g.act('next')
    await vi.advanceTimersByTimeAsync(0)
    expect(g.screen).toBe('observatory')
    expect(g.level.id).toBe(1)
    g.act('close')
    expect(g.screen).toBe('play')
  })

  it('records where the receiving flask landed for the bounce and clears it on the next level', async () => {
    const g = fresh(0)
    const [{ from, to }] = solve(g.board)!
    g.tapFlask(from)
    g.tapFlask(to)
    step(g, motion.pour)
    expect(g.landed.to).toBe(to)
    step(g, motion.victory)
    g.act('next')
    await vi.advanceTimersByTimeAsync(0)
    expect(g.level.id).toBe(2)
    expect(g.landed.to).toBe(-1)
  })
})

describe('First constellation during the lessons', () => {
  const sizes = [[360, 640], [375, 667], [375, 812], [390, 844], [1280, 800], [1920, 1080]]
  it.each(sizes)('keeps a strip of sky between the lesson banner and the markers at %i×%i', (width, height) => {
    const field = Math.min(width, 620)
    for (const [flasks, colours] of [[2, 1], [3, 2], [4, 3]]) {
      const { lowSky, guideBottom, spots } = layout(field, height, flasks, colours)
      expect(lowSky.top).toBeGreaterThan(guideBottom)
      expect(lowSky.bottom - lowSky.top).toBeGreaterThanOrEqual(lessonSkyRoom)
      for (let from = 0; from < flasks; from++) for (let to = 0; to < flasks; to++) {
        if (from === to) continue
        const { points, from: first, to: second } = guidePlan(spots, { from, to }, guideBottom, motion.rise)
        const [a, control, b] = points
        const apex = (a.y + 2 * control.y + b.y) / 4
        expect(apex - 3.5).toBeGreaterThanOrEqual(lowSky.bottom)
        expect(Math.min(first.y - first.r, second.y - second.r)).toBeGreaterThanOrEqual(lowSky.bottom)
      }
    }
  })

  it('falls back to the banner area in a short landscape embed', () => {
    const { lowSky } = layout(620, 360, 4, 3)
    expect(lowSky.bottom - lowSky.top).toBeLessThan(lessonSkyRoom)
  })

  it('draws the victory line only after the win, once the last star has landed', () => {
    expect(victoryTrace(-Infinity, 5000, false)).toBe(0)
    expect(victoryTrace(-Infinity, 5000, true)).toBe(0)
    expect(victoryTrace(1000, 1000 + motion.starFlight, false)).toBe(0)
    expect(victoryTrace(1000, 1000 + motion.starFlight + 300, false)).toBe(300)
    expect(victoryTrace(1000, 1000, true)).toBe(Infinity)
    const g = fresh(0)
    expect(g.victory).toBe(-Infinity)
    win(g)
    expect(g.victory).toBeGreaterThan(-Infinity)
  })

  it('lights a star only when its flight lands, and at once with reduced motion', () => {
    expect(ignition(undefined, 5000, false)).toBe(Infinity)
    expect(ignition(1000, 1000 + motion.starFlight - 1, false)).toBeLessThan(0)
    expect(ignition(1000, 1000 + motion.starFlight, false)).toBe(0)
    expect(ignition(1000, 1000, true)).toBe(Infinity)
    expect(ignition(1000, 999, true)).toBeLessThan(0)
  })
})
