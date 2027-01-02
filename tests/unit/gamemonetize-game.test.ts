import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Game } from '../../src/app'
import { today } from '../../src/core/daily'
import { newSave } from '../../src/core/save'
import { solve } from '../../src/core/solver'
import { GameMonetize } from '../../src/platform/gamemonetize'
import motion from '../../src/config/motion.json'
import ads from '../../src/config/ads.json'

// The game controller on top of the GameMonetize adapter and a stand-in for sdk.js.
type Result = { rewarded: boolean, reason: string }
let bridge: { queue: { name: string }[], listener?: (event: { name: string }) => void }
let showBanner: ReturnType<typeof vi.fn>
let showRewarded: ReturnType<typeof vi.fn>
let settle: ((result: Result) => void) | undefined
let hidden = false
const emit = (name: string) => bridge.listener!({ name })

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 28, 12))
  vi.stubEnv('VITE_PLATFORM', 'gamemonetize')
  bridge = { queue: [{ name: 'SDK_READY' }] }
  hidden = false
  settle = undefined
  showBanner = vi.fn()
  showRewarded = vi.fn(() => new Promise<Result>(resolve => { settle = resolve }))
  const location = { search: '?demo=1&platform=poki' }
  const data = new Map<string, string>()
  vi.stubGlobal('location', location)
  vi.stubGlobal('window', {
    location, gmBridge: bridge, addEventListener: () => {},
    sdk: { showBanner, showRewarded, rewardedReady: () => true }
  })
  vi.stubGlobal('document', {
    get hidden() { return hidden }, documentElement: { lang: '' }, title: '', querySelector: () => null
  })
  vi.stubGlobal('localStorage', {
    setItem: (k: string, v: string) => data.set(k, v),
    getItem: (k: string) => data.get(k) ?? null
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function enter(level: number) {
  const platform = new GameMonetize()
  await platform.init()
  const save = newSave(platform.getLang())
  save.lastVisitDate = today()
  save.level = level
  save.seen = ['hidden', 'curtain', 'frozen']
  const game = new Game(platform, save)
  if (game.screen === 'home') game.act('play')
  const sound = vi.spyOn(game.audio, 'pause')
  const silent = () => sound.mock.calls.at(-1)?.[0]
  return { game, silent }
}

function step(game: Game, ms: number) {
  vi.advanceTimersByTime(ms)
  game.tick(performance.now())
}

function finish(game: Game) {
  const path = solve(game.board, undefined, undefined, game.level.moon, game.moves)
  for (const { from, to } of path!) {
    game.tapFlask(from)
    game.tapFlask(to)
    step(game, motion.pour)
  }
  step(game, motion.victory)
  expect(game.screen).toBe('win')
}

describe('Lunovar on GameMonetize', () => {
  it('starts in English with no ad at launch or through the tutorial levels', async () => {
    const { game } = await enter(1)
    expect(game.save.settings.lang).toBe('en')
    expect(document.title).toBe('Lunovar')
    expect(game.ads.demo).toBe(false)
    for (let level = 1; level < ads.interstitialMinLevel; level++) {
      finish(game)
      game.act('next')
      await vi.advanceTimersByTimeAsync(0)
      expect(game.screen).toBe('play')
      step(game, 60_000)
    }
    expect(showBanner).not.toHaveBeenCalled()
    expect(showRewarded).not.toHaveBeenCalled()
  })

  it('asks for an interstitial on Continue after a win, and only there', async () => {
    const { game, silent } = await enter(ads.interstitialMinLevel)
    step(game, ads.interstitialMinSessionSec * 1000)
    game.act('restart')
    game.act('pause')
    game.act('continue')
    finish(game)
    expect(showBanner).not.toHaveBeenCalled()
    game.act('next')
    expect(showBanner).toHaveBeenCalledTimes(1)
    // The break is open: no second request, no input, no sound.
    game.act('next')
    emit('SDK_GAME_PAUSE')
    expect(game.busy).toBe(true)
    expect(silent()).toBe(true)
    game.tapFlask(0)
    expect(game.selected).toBe(-1)
    expect(game.screen).toBe('win')
    emit('SDK_GAME_START')
    await vi.advanceTimersByTimeAsync(0)
    expect(showBanner).toHaveBeenCalledTimes(1)
    expect(game.screen).toBe('play')
    expect(game.level.id).toBe(ads.interstitialMinLevel + 1)
    expect(game.busy).toBe(false)
    expect(silent()).toBe(false)
    // The cooldown holds at the next victory.
    finish(game)
    game.act('next')
    await vi.advanceTimersByTimeAsync(0)
    expect(showBanner).toHaveBeenCalledTimes(1)
    expect(game.screen).toBe('play')
  })

  it('moves on when the interstitial is skipped, fails or never answers', async () => {
    const { game } = await enter(ads.interstitialMinLevel)
    step(game, ads.interstitialMinSessionSec * 1000)
    finish(game)
    game.act('next')
    // Skipped as too soon: SDK_GAME_START with no pause before it.
    emit('SDK_GAME_START')
    await vi.advanceTimersByTimeAsync(0)
    expect(game.screen).toBe('play')
    expect(game.busy).toBe(false)

    finish(game)
    game.act('next')
    expect(showBanner).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(ads.loadTimeoutSec * 1000)
    expect(game.screen).toBe('play')
    expect(game.busy).toBe(false)
  })

  it('doubles the win reward once, from the button press, after the SDK confirms', async () => {
    const { game, silent } = await enter(8)
    finish(game)
    expect(game.canDouble()).toBe(true)
    const before = game.save.sparks
    // The SDK is called inside act(), the handler of the player's click.
    game.act('double')
    expect(showRewarded).toHaveBeenCalledTimes(1)
    game.act('double')
    expect(showRewarded).toHaveBeenCalledTimes(1)
    emit('SDK_GAME_PAUSE')
    expect(silent()).toBe(true)
    emit('SDK_REWARDED_GRANTED')
    await vi.advanceTimersByTimeAsync(0)
    expect(game.save.sparks).toBe(before)
    emit('SDK_GAME_START')
    settle!({ rewarded: true, reason: 'completed' })
    await vi.advanceTimersByTimeAsync(0)
    expect(game.save.sparks).toBe(before + game.reward.sparks)
    expect(silent()).toBe(false)
    // Duplicate answers and another press change nothing.
    settle!({ rewarded: true, reason: 'completed' })
    emit('SDK_REWARDED_GRANTED')
    game.act('double')
    await vi.advanceTimersByTimeAsync(5000)
    expect(showRewarded).toHaveBeenCalledTimes(1)
    expect(game.save.sparks).toBe(before + game.reward.sparks)
    // The player declines nothing by continuing: Continue works, with no interstitial after a reward.
    game.act('next')
    await vi.advanceTimersByTimeAsync(0)
    expect(game.screen).toBe('play')
    expect(showBanner).not.toHaveBeenCalled()
  })

  it.each(['skipped', 'no_ad', 'limit'])('grants nothing and says so when the rewarded ad ends with %s', async reason => {
    const { game } = await enter(8)
    finish(game)
    const before = game.save.sparks
    game.act('double')
    emit('SDK_GAME_START')
    settle!({ rewarded: false, reason })
    await vi.advanceTimersByTimeAsync(0)
    expect(game.save.sparks).toBe(before)
    expect(game.toast).toBe('No bonus granted')
    expect(game.busy).toBe(false)
    game.act('next')
    await vi.advanceTimersByTimeAsync(0)
    expect(game.screen).toBe('play')
  })

  it('resumes only when no pause reason is left', async () => {
    const { game, silent } = await enter(8)
    game.tapFlask(0)
    expect(silent()).toBe(false)
    emit('SDK_GAME_PAUSE')
    expect(silent()).toBe(true)
    // The tab is hidden during the ad and still hidden when the ad ends.
    hidden = true
    game.focus(false)
    emit('SDK_GAME_START')
    expect(silent()).toBe(true)
    emit('SDK_GAME_START')
    hidden = false
    game.focus(true)
    expect(silent()).toBe(false)
    // A manual pause survives an ad break.
    game.act('pause')
    emit('SDK_GAME_PAUSE')
    emit('SDK_GAME_START')
    expect(game.screen).toBe('pause')
    // The saved mute setting survives too.
    game.act('mute')
    emit('SDK_GAME_PAUSE')
    emit('SDK_GAME_START')
    expect(game.save.settings.music || game.save.settings.sound).toBe(false)
  })
})
