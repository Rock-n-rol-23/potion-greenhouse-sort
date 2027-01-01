import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Game, levels } from '../../src/app'
import { today } from '../../src/core/daily'
import { balance } from '../../src/core/economy'
import { loadLocal, newSave, PREVIOUS_KEY, saveLocal } from '../../src/core/save'
import { solve } from '../../src/core/solver'
import type { Move } from '../../src/core/state'
import { Local } from '../../src/platform/local'
import motion from '../../src/config/motion.json'
import ads from '../../src/config/ads.json'

// Drive the actual game controller with a deterministic clock and no canvas.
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
  vi.restoreAllMocks()
})

function enter(level: number, demo = false) {
  if (demo) location.search = '?demo=1'
  const save = newSave('ru')
  save.lastVisitDate = today()
  save.level = level
  save.seen = ['hidden', 'curtain', 'frozen']
  const game = new Game(new Local(), save)
  if (game.screen === 'home') game.act('play')
  return game
}

function step(game: Game, ms: number) {
  vi.advanceTimersByTime(ms)
  game.tick(performance.now())
}

function move(game: Game, { from, to }: Move) {
  game.tapFlask(from)
  game.tapFlask(to)
  expect(game.pouring).toMatchObject({ from, to })
  step(game, motion.pour)
}

function finish(game: Game) {
  const path = solve(game.board, undefined, undefined, game.level.moon, game.moves)
  expect(path).toBeTruthy()
  for (const turn of path!) move(game, turn)
  expect(game.busy).toBe(true)
  step(game, motion.victory)
  expect(game.screen).toBe('win')
}

async function completeAd(game: Game) {
  expect(game.screen).toBe('ad')
  step(game, ads.demoSec * 1000)
  await vi.advanceTimersByTimeAsync(0)
  expect(game.busyAd).toBe(false)
}

describe('Game taps and animation boundaries', () => {
  it.each(['ru','en','pt-BR'] as const)('explains a closed curtain and restores it on undo in %s',lang=>{
    const g=enter(18)
    g.save.settings.lang=lang
    const text=lang==='ru'?'Собери колбу этого цвета — штора откроется':
      lang==='en'?'Complete a flask of this colour to open the curtain':'Complete um frasco desta cor para abrir a cortina'
    const closed=g.board.findIndex(f=>f.curtain)
    const color=g.board[closed].curtain!
    for(const selected of [-1,6]){
      if(selected>=0)g.tapFlask(selected)
      g.tapFlask(closed)
      expect(g.shake).toBe(closed)
      expect(g.shakenAt).toBe(performance.now())
      expect(g.state()).toMatchObject({toast:text,moves:0,selected,board:g.level.flasks})
    }
    g.tapFlask(4)
    step(g,motion.pour)
    expect(g.board[closed].curtain).toBe(color)
    move(g,{from:0,to:6})
    expect(g.board[closed].curtain).toBeFalsy()
    expect(g.litStars.get(color)).toBe(performance.now())
    step(g,motion.dropFlight/2)
    g.act('undo')
    expect(g.board[closed].curtain).toBe(color)
    expect(g.litStars.has(color)).toBe(false)
  })

  it('toggles selection, switches source, shakes a sealed target and spends no invalid turns', () => {
    const g = enter(2)
    g.act('flask1')
    expect(g.selected).toBe(1)
    g.act('flask1')
    expect(g.selected).toBe(-1)
    g.tapFlask(2)
    g.tapFlask(0)
    expect(g.selected).toBe(0)
    expect(g.moves).toBe(0)
    g.tapFlask(1)
    step(g, motion.pour)
    expect(g.litStars.has(4)).toBe(true)
    g.tapFlask(2)
    g.tapFlask(1)
    expect(g.shake).toBe(1)
    expect(g.selected).toBe(2)
    expect(g.moves).toBe(1)
    expect(g.pouring).toBeUndefined()
  })

  it('ignores early taps, then applies a single deferred selection when the pour lands', () => {
    const g = enter(3)
    for (const delay of [motion.defer - 1, motion.defer]) {
      g.act('restart')
      g.tapFlask(0)
      g.tapFlask(3)
      step(g, delay)
      g.tapFlask(1)
      expect(g.selected).toBe(-1)
      step(g, motion.pour - delay - 1)
      expect(g.moves).toBe(0)
      step(g, 1)
      expect(g.moves).toBe(1)
      expect(g.selected).toBe(delay < motion.defer ? -1 : 1)
    }
  })

  it('notifies the host on first input, pause, focus change and win', () => {
    const platform = new Local()
    const start = vi.spyOn(platform, 'gameplayStart')
    const stop = vi.spyOn(platform, 'gameplayStop')
    const g = new Game(platform, newSave('en'))
    expect(start).not.toHaveBeenCalled()
    g.tapFlask(0)
    g.act('pause')
    g.tapFlask(1)
    expect(g.pouring).toBeUndefined()
    g.act('continue')
    g.focus(false)
    g.focus(true)
    g.tapFlask(1)
    step(g, motion.pour)
    expect(start).toHaveBeenCalledTimes(3)
    expect(stop).toHaveBeenCalledTimes(3)
    expect(g.busy).toBe(true)
    expect(loadLocal()?.level).toBe(2)
    step(g, motion.victory - 1)
    expect(g.screen).toBe('play')
    step(g, 1)
    expect(g.screen).toBe('win')
  })

  it('toggles music and sound together from the mute action', () => {
    const g = new Game(new Local(), newSave('en'))
    expect(g.save.settings.music).toBe(true)
    expect(g.save.settings.sound).toBe(true)
    g.act('mute')
    expect(g.save.settings.music).toBe(false)
    expect(g.save.settings.sound).toBe(false)
    g.act('mute')
    expect(g.save.settings.music).toBe(true)
    expect(g.save.settings.sound).toBe(true)
  })
})

describe('Game history and spending', () => {
  it('undoes ten real turns, restoring concealed layers, then restarts without refunding boosts', () => {
    const g = enter(10)
    const original = structuredClone(g.board)
    const turns = solve(g.board)!.slice(0, 10)
    const snapshots = turns.map(turn => {
      const previous = structuredClone(g.board)
      move(g, turn)
      return previous
    })
    expect(g.moves).toBe(10)
    g.save.boosters.undo = 10
    for (const previous of snapshots.reverse()) {
      g.act('undo')
      expect(g.board).toEqual(previous)
      expect(g.save.boosters.undo).toBe(g.moves)
    }
    expect(g.canUndo).toBe(false)
    expect(g.board).toEqual(original)
    expect(loadLocal()?.boosters.undo).toBe(0)
    move(g, turns[0])
    g.act('hint')
    expect(g.hint).toEqual(solve(g.board)![0])
    g.act('pause')
    g.act('restart')
    expect(g.moves).toBe(0)
    expect(g.board).toEqual(original)
    expect(g.canUndo).toBe(false)
    expect(g.hint).toBeUndefined()
    expect(g.save.boosters.hint).toBe(balance.startBoosters.hint - 1)
    expect(g.used).toEqual([])
  })

  it('retains purchased empty space through undo, caps extra flasks and persists the cost', () => {
    const g = enter(3)
    const size = g.board.length
    move(g, { from: 0, to: 3 })
    g.act('extraFlask')
    g.act('undo')
    expect(g.board).toEqual([...g.level.flasks, { capacity: 4, layers: [] }])
    g.save.sparks = balance.boosterCostSparks.extraFlask
    g.act('extraFlask')
    expect(g.screen).toBe('shop')
    g.act('buy')
    expect(g.screen).toBe('play')
    expect(g.canExtra).toBe(false)
    expect(loadLocal()?.sparks).toBe(0)
    expect(loadLocal()?.boosters.extraFlask).toBe(0)
    g.act('extraFlask')
    expect(g.board).toHaveLength(size + balance.extraFlaskMaxPerLevel)
    expect(g.screen).toBe('play')
  })

  it('allows undo and a voluntary rewarded recovery from an actual deadlock', async () => {
    const g = enter(57, true)
    move(g, { from: 5, to: 1 })
    const before = structuredClone(g.board)
    move(g, { from: 6, to: 3 })
    expect(g.screen).toBe('deadlock')
    g.act('undo')
    expect(g.board).toEqual(before)
    move(g, { from: 6, to: 3 })
    g.act('rescue')
    await completeAd(g)
    expect(g.screen).toBe('play')
    expect(g.board).toHaveLength(before.length + 1)
    expect(g.save.boosters.extraFlask).toBe(balance.startBoosters.extraFlask)
  })
})

describe('Game campaign, daily and ads', () => {
  it('resumes old profiles on the same late campaign board, with rewards and settings intact',()=>{
    for(let level=46;level<=72;level++){
      const original={...newSave('pt-BR'),level,lastVisitDate:today(),letters:[8,16,24],sparks:35,
        seen:['hidden','curtain','frozen','retired'],meta:8,familiars:['firefly','hedgehog'],
        boosters:{hint:4,undo:9,extraFlask:0},constellationLevels:[4,12],updatedAt:level}
      original.settings.languageChosen=true
      const {sparks,...v1}=original
      localStorage.setItem(PREVIOUS_KEY,JSON.stringify({...v1,version:1,seeds:sparks}))
      const loaded=loadLocal()!
      expect(loaded).toEqual(original)
      const g=new Game(new Local(),loaded)
      g.act('play')
      expect(g.screen).toBe('play')
      expect(g.level.id).toBe(level)
      expect(g.board).toEqual(levels[level-1].flasks)
      saveLocal(g.save)
      expect(loadLocal()).toEqual({...original,updatedAt:g.save.updatedAt})
    }
  })

  it('plays every level through Game, with one tutorial per mechanic, then replays without farming', async () => {
    const g = new Game(new Local(), newSave('en'))
    const cards: number[] = []
    const chests: number[] = []
    expect(g.screen).toBe('play')
    for (const level of levels) {
      expect(g.level.id).toBe(level.id)
      if (g.screen === 'learn') {
        cards.push(level.id)
        g.act('continue')
      }
      finish(g)
      expect(g.moves).toBe(level.solutionLength)
      expect(loadLocal()?.level).toBe(level.id + 1)
      if (g.reward.chest) chests.push(level.id)
      g.act('next')
      await vi.advanceTimersByTimeAsync(0)
      if (level.id === 3) {
        expect(g.screen).toBe('play')
        expect(g.level.id).toBe(4)
      }
    }
    expect(cards).toEqual([8, 12, 16, 18, 32])
    expect(chests).toEqual(Array.from({ length: 14 }, (_, i) => 5 * (i + 1)))
    expect(g.screen).toBe('home')
    expect(g.atEnd).toBe(true)
    const saved = loadLocal()!
    const replay = new Game(new Local(), saved)
    const sparks = saved.sparks
    replay.act('play')
    finish(replay)
    expect(replay.save.sparks).toBe(sparks)
    expect(replay.reward.sparks).toBe(0)
    expect(replay.save.level).toBe(levels.length + 1)
  }, 30000)

  it('continues after the finale without awarding the last campaign chest twice',async()=>{
    const save=newSave('ru')
    save.level=levels.length+1
    save.lastVisitDate=today()
    const g=new Game(new Local(),save)
    g.act('endless')
    for(let n=73;n<=82;n++){
      expect(g.level.id).toBe(n)
      expect(g.comboTargets).toHaveLength(0)
      finish(g)
      expect(g.moves).toBe(g.level.solutionLength)
      expect(g.reward.sparks).toBeGreaterThan(0)
      expect(g.reward.chest).toBeNull()
      expect(loadLocal()).toMatchObject({level:73,endlessLevel:n+1})
      g.act('next')
      await vi.advanceTimersByTimeAsync(0)
    }
    const again=new Game(new Local(),loadLocal()!)
    again.act('endless')
    expect(again.level).toEqual(g.level)
  })

  it('persists settings and an acknowledged mechanic while isolating level previews', () => {
    const save = newSave('ru')
    save.level = 8
    save.lastVisitDate = today()
    const g = new Game(new Local(), save)
    g.act('play')
    expect(g.screen).toBe('learn')
    g.act('continue')
    g.act('pause')
    g.act('settings')
    g.act('lang')
    expect(g.screen).toBe('languages')
    expect(g.save.settings.lang).toBe('ru')
    g.act('lang-en')
    expect(g.screen).toBe('settings')
    g.act('symbols')
    expect(document.documentElement.lang).toBe('en')
    const before = loadLocal()!
    expect(before.settings.symbols).toBe(true)
    const restored = new Game(new Local(), before)
    restored.act('play')
    expect(restored.screen).toBe('play')
    const preview = new Game(new Local(), newSave('ru'), true)
    finish(preview)
    expect(loadLocal()).toEqual(before)
  })

  it('credits the daily bonus once, supports its optional double and keeps campaign progress', async () => {
    const g = enter(10, true)
    g.act('home')
    g.act('daily')
    g.act('challenge')
    expect(g.daily).toBe(today())
    expect(g.comboTargets).toHaveLength(0)
    finish(g)
    expect(g.save.sparks).toBe(balance.dailySparks)
    g.act('double')
    await completeAd(g)
    expect(g.canDouble()).toBe(false)
    expect(loadLocal()).toMatchObject({ sparks: 2 * balance.dailySparks, dailyDoneDate: today(), level: 10 })
    g.act('next')
    expect(g.screen).toBe('home')
    g.act('daily')
    g.act('challenge')
    expect(g.screen).toBe('daily')
    g.act('close')
    g.act('play')
    expect(g.level.id).toBe(10)
    expect(g.daily).toBe('')
  })

  it('rejects skipped ads, pays only once and grants a separate chest booster', async () => {
    const g = enter(5, true)
    finish(g)
    const sparks = g.save.sparks
    g.act('double')
    step(g, ads.demoSec * 1000 - 1)
    g.act('close')
    await vi.advanceTimersByTimeAsync(0)
    expect(g.screen).toBe('win')
    expect(g.save.sparks).toBe(sparks)
    g.act('double')
    await completeAd(g)
    g.act('double')
    expect(g.screen).toBe('win')
    expect(g.save.sparks).toBe(sparks + g.reward.sparks)
    const key = g.reward.chest!.booster
    const before = g.save.boosters[key]
    g.act('chest')
    g.act('bonus')
    await completeAd(g)
    g.act('bonus')
    expect(g.screen).toBe('chest')
    expect(loadLocal()?.boosters[key]).toBe(before + 1)
  })

  it('only requests an eligible interstitial when continuing after a win', async () => {
    const g = enter(6, true)
    step(g, ads.interstitialMinSessionSec * 1000)
    g.act('restart')
    expect(g.screen).toBe('play')
    finish(g)
    g.act('next')
    await completeAd(g)
    expect(g.level.id).toBe(7)
    expect(window.__pgsExportAnalytics().filter(e => e.event === 'interstitial_shown')).toHaveLength(1)
  })
})

it('does not interrupt a restart with a new tutorial on mixed preview boards', () => {
  const save=newSave('en')
  save.level=57
  const game=new Game(new Local(),save,true)
  expect(game.screen).toBe('play')
  move(game,{from:5,to:1})
  move(game,{from:6,to:3})
  expect(game.screen).toBe('deadlock')
  game.act('restart')
  expect(game.screen).toBe('play')
  expect(game.board).toEqual(levels[56].flasks)
})

describe('Guided play, practice and hints', () => {
  it.each([1,2,3])('coaches every transfer on level %i without spending or losing the clean win', level => {
    const g = enter(level)
    g.save.boosters.hint = 0
    for (let i = 0; i < g.level.solutionLength; ++i) {
      const { from, to } = g.guideMove!
      g.tapFlask(from)
      expect(g.guideMove).toEqual({ from, to })
      g.act('hint')
      expect(g.hint).toEqual({ from, to })
      expect(g.selected).toBe(from)
      g.act('playHint')
      expect(g.pouring).toMatchObject({ from, to })
      expect(g.guideMove).toBeUndefined()
      step(g, motion.pour)
    }
    step(g, motion.victory)
    expect(g.screen).toBe('win')
    expect(g.save.boosters.hint).toBe(0)
    expect(g.used).toEqual([])
    expect(g.reward.sparks).toBe(balance.sparksPerWin[g.level.difficulty] + balance.noBoosterBonus)
  })

  it('keeps the two lesson markers anchored, persists skip and keeps practice available', () => {
    const g = enter(3)
    const suggestion = g.guideMove!
    const other = (suggestion.from+1)%3
    g.tapFlask(other)
    expect(g.guideMove).toEqual(suggestion)
    g.tapFlask(suggestion.from)
    expect(g.selected).toBe(suggestion.from)
    expect(g.guideMove).toEqual(suggestion)
    g.act('skipGuide')
    const restored = new Game(new Local(),loadLocal()!)
    expect(restored.guideMove).toBeUndefined()
    restored.act('pause')
    restored.act('practice')
    expect(restored.screen).toBe('practice')
    expect(enter(4).guideMove).toBeUndefined()
  })

  it('preserves the selected source and spends once even on the final hint', () => {
    const g = enter(10)
    g.save.boosters.hint = 1
    const {from,to} = solve(g.board)![0]
    g.tapFlask(from)
    g.act('hint')
    g.act('hint')
    expect(g.selected).toBe(from)
    expect(g.save.boosters.hint).toBe(0)
    expect(g.used).toEqual(['hint'])
    expect(g.screen).toBe('play')
    g.tapFlask(to)
    step(g,motion.pour)
    expect(g.moves).toBe(1)
    expect(g.guideMove).toBeUndefined()
    g.act('hint')
    expect(g.screen).toBe('shop')
    g.save.sparks = balance.boosterCostSparks.hint
    g.act('buy')
    expect(g.hint).toEqual(solve(g.board)![0])
    g.act('playHint')
    step(g,motion.pour)
    expect(g.moves).toBe(2)
    expect(g.save.sparks).toBe(0)
  })

  it('replays the training without touching a suspended game or charging twice', () => {
    const g = enter(8)
    move(g,solve(g.board)![0])
    g.act('hint')
    g.act('hint')
    expect(g.selected).toBe(g.hint!.from)
    const before = structuredClone(g.state())
    g.act('pause')
    g.act('practice')
    for (const id of ['practice0','practice1','practiceNext','practice0','practice1','practice0','practice2',
      'practiceNext','practice0','practice2','practice1','practice0','practice2','practice1']) g.act(id)
    expect(g.practice.finished).toBe(true)
    g.act('close')
    expect(g.screen).toBe('pause')
    g.act('continue')
    expect(g.state()).toEqual(before)
    g.act('home')
    g.act('practice')
    expect(g.practice.step).toBe(0)
    g.act('close')
    expect(g.screen).toBe('home')
  })

  it.each([0,1])('offers recovery before a purchase on a losing position with %i hints', count => {
    const g = enter(10)
    g.save.boosters.hint = count
    for (const [from,to] of [[6,8],[6,7],[3,8],[3,6]]) move(g,{from,to})
    expect(g.screen).toBe('play')
    const before = structuredClone(g.save)
    g.act('hint')
    expect(g.screen).toBe('recovery')
    expect(g.save).toEqual(before)
    g.act('undo')
    expect(g.screen).toBe('play')
    g.act('hint')
    expect(g.screen).toBe(count?'play':'shop')
    if(count)expect(g.guideMove).toEqual({from:6,to:3})
  })
})

describe('Feedback in normal play',()=>{
  it.each(['ru','en','pt-BR'] as const)('explains invalid moves and never consumes a turn in %s',lang=>{
    const g=enter(4)
    g.save.settings.lang=lang
    const ru=lang==='ru'
    g.tapFlask(3)
    expect(g.state().toast).toBe(ru?'Колба пустая — выбери колбу с зельем':lang==='pt-BR'?'Frasco vazio. Escolha um com poção':'Empty flask — choose one with potion')
    expect(g.shake).toBe(3)
    g.tapFlask(0)
    expect(g.state().toast).toBe('')
    g.tapFlask(1)
    expect(g.state().toast).toBe(ru?'Колба заполнена':lang==='pt-BR'?'O frasco está cheio':'This flask is full')
    expect(g.shake).toBe(1)
    expect(g.moves).toBe(0)
    expect(g.selected).toBe(1)
    g.tapFlask(3)
    step(g,motion.pour)
    g.tapFlask(0)
    g.tapFlask(3)
    expect(g.state().toast).toBe(ru?'Сверху другой цвет':lang==='pt-BR'?'A cor do topo é diferente':'Different colour on top')
    expect(g.shake).toBe(3)
    const failures=window.__pgsExportAnalytics().filter(e=>e.event==='invalid_move')
    expect(failures.map(e=>e.reason)).toEqual(['empty','full','different_color'])
    expect(g.moves).toBe(1)
    step(g,1900)
    expect(g.state().toast).toBe('')
  })
})

describe('Language picker, clean home and campaign log', () => {
  it('keeps the field hidden behind home and its submenus and persists the exact manual choice', () => {
    const game = enter(4)
    game.act('pause')
    expect(game.onHome).toBe(false)
    game.act('home')
    game.act('settings')
    game.act('lang')
    expect(game.onHome).toBe(true)
    expect(game.screen).toBe('languages')
    game.act('close')
    expect(game.save.settings.languageChosen).toBeUndefined()
    game.act('lang')
    game.act('lang-pt-BR')
    expect(document.documentElement.lang).toBe('pt-BR')
    expect(loadLocal()?.settings).toMatchObject({lang:'pt-BR', languageChosen:true})
    game.act('close')
    expect(game.onHome).toBe(true)
    game.act('play')
    expect(game.onHome).toBe(false)
    expect(window.__pgsExportAnalytics().filter(e=>e.event==='language')).toMatchObject([
      {source:'auto',language:'ru'}, {source:'manual',language:'pt-BR',previous:'ru'}
    ])
  })

  it('records a single skip, distinct hints and campaign progression through the level 8 card',async()=>{
    const g=enter(1)
    g.act('hint')
    g.act('hint')
    g.tapFlask(g.selected) // repeat selects the source, cancel before using finish()
    g.act('skipGuide')
    g.act('skipGuide')
    for(let level=1;level<=7;level++){
      finish(g)
      g.act('next')
      await vi.advanceTimersByTimeAsync(0)
      expect(g.level.id).toBe(level+1)
    }
    const events=window.__pgsExportAnalytics()
    expect(events.filter(e=>e.event==='tutorial_skip')).toHaveLength(1)
    expect(events.filter(e=>e.event==='hint_used')).toHaveLength(1)
    expect(events.filter(e=>e.event==='level_complete').map(e=>e.level)).toEqual([1,2,3,4,5,6,7])
    expect(events.filter(e=>e.event==='level_start').at(-1)).toMatchObject({mode:'campaign',level:8})
    expect(Object.keys(JSON.parse(localStorage.getItem('lunovar_funnel_v1')!).milestones))
      .toEqual(['started_1','completed_1','completed_2','completed_3','reached_8'])
  })
})

describe('Optional campaign objectives and potion accessibility', () => {
  it('repairs a broken order on undo, still lets the player win out of order', () => {
    const g = enter(4)
    expect(g.comboTargets).toEqual([4,6])
    expect(g.comboBanner).toBe(true)
    g.act('restart')
    expect(g.comboBanner).toBe(false)
    move(g, {from:0,to:3})
    move(g, {from:2,to:0})
    expect(g.comboBroken).toBe(true)
    g.act('undo')
    expect(g.comboBroken).toBe(false)
    expect(g.comboCount).toBe(0)
    move(g, {from:2,to:0})
    move(g, {from:1,to:2})
    move(g, {from:1,to:3})
    step(g, motion.victory)
    expect(g.screen).toBe('win')
    expect(g.comboBroken).toBe(true)
    expect(g.comboAwarded).toBe(false)
    expect(g.save.sparks).toBe(g.reward.sparks)
  })

  it('credits one constellation spark separately and doubles the base reward only', async () => {
    const g = enter(4,true)
    finish(g)
    expect(g.comboAwarded).toBe(true)
    expect(g.save.sparks).toBe(g.reward.sparks + 1)
    g.act('double')
    await completeAd(g)
    expect(loadLocal()).toMatchObject({sparks:2*g.reward.sparks + 1,constellationLevels:[4],constellationToday:1})
  })

  it('allows an explicit opt-out on a large board and persists it across launches', () => {
    const g = enter(60)
    expect(g.showSymbols).toBe(true)
    g.act('pause')
    g.act('settings')
    g.act('symbols')
    const fresh = new Game(new Local(),loadLocal()!)
    fresh.act('play')
    expect(fresh.showSymbols).toBe(false)
    expect(fresh.board).toEqual(g.board)
    fresh.act('pause')
    fresh.act('settings')
    fresh.act('symbols')
    expect(fresh.showSymbols).toBe(true)
  })
})
