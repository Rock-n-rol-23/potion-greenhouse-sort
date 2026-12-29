import { afterEach, describe, expect, it, vi } from 'vitest'
import { canDaily, dailyLevel, today, visit, winDaily } from '../../src/core/daily'
import { balance, buyBooster, grantBooster, useBooster, winCampaign } from '../../src/core/economy'
import { lightStar, meta } from '../../src/core/meta'
import { chooseSave, loadLocal, newSave, saveLocal, SAVE_KEY } from '../../src/core/save'
import type { Difficulty, Level } from '../../src/core/state'
import { solve } from '../../src/core/solver'
import { levels } from '../../src/config/levels.json'

function level(id: number, difficulty: Difficulty = 'easy'): Level {
  return {
    id, difficulty, seed: id + 1000, handcrafted: true, mechanics: ['hidden'],
    flasks: [
      { capacity: 4, layers: [2, 2, 1, 1], hidden: [false, true, false, false] },
      { capacity: 4, layers: [1, 1, 2, 2] },
      { capacity: 4, layers: [] },
    ],
    solutionLength: 3, par: 6,
  }
}

describe('Campaign rewards and shop', () => {
  it('awards difficulty amounts and one bonus for unassisted clears', () => {
    const s = newSave('ru')
    for (const [difficulty, expected] of Object.entries(balance.sparksPerWin)) {
      for (const boosted of [true, false]) {
        const win = winCampaign(s, level(s.level, difficulty as Difficulty), boosted)
        expect(win.sparks).toBe(expected + (boosted ? 0 : 1))
      }
    }
    expect(balance.sparksPerWin).toEqual({ tutorial: 1, easy: 1, medium: 1, hard: 2, superhard: 3 })
  })

  it('awards 14 chests and 4 letters over 72 clears, including after a save is reloaded', () => {
    const s = newSave('en')
    let chests = 0
    for (let id = 1; id <= 72; id++) {
      const before = structuredClone(s)
      const win = winCampaign(s, level(id), true)
      expect(!!win.chest).toBe(id % 5 === 0)
      if (win.chest) {
        chests++
        const { booster, sparks } = win.chest
        expect(s.boosters[booster]).toBe(before.boosters[booster] + 1)
        expect(s.sparks).toBe(before.sparks + win.sparks + sparks)
      }
      const reloaded = chooseSave(s, null)!
      expect(winCampaign(reloaded, level(id), true)).toEqual({ sparks: 0, chest: null, letter: null })
      expect(reloaded).toEqual(s)
    }
    expect(chests).toBe(14)
    expect(s.letters).toEqual([8, 16, 24, 32])
    expect(s.level).toBe(73)
    expect(winCampaign(s, level(73), false).sparks).toBe(0)
  })

  it('does not skip campaign levels', () => {
    const s = newSave('ru')
    winCampaign(s, level(5), false)
    expect(s).toEqual(newSave('ru'))
  })

  it('checks inventory and charges only on a successful purchase', () => {
    const s = newSave('en')
    expect(s.boosters).toEqual({ undo: 3, hint: 2, extraFlask: 1 })
    expect(balance.boosterCostSparks).toEqual({ undo: 2, hint: 3, extraFlask: 5 })
    for (const key of ['undo', 'hint', 'extraFlask'] as const) {
      for (let n = s.boosters[key]; n > 0; n--) expect(useBooster(s, key)).toBe(true)
      expect(useBooster(s, key)).toBe(false)
      s.sparks = balance.boosterCostSparks[key] - 1
      expect(buyBooster(s, key)).toBe(false)
      expect(s.boosters[key]).toBe(0)
      s.sparks++
      expect(buyBooster(s, key)).toBe(true)
      expect(s.sparks).toBe(0)
      grantBooster(s, key)
      expect(s.boosters[key]).toBe(2)
    }
    expect(newSave('ru').boosters).toEqual({ undo: 3, hint: 2, extraFlask: 1 })
  })

  it('charges for each step in order and unlocks four companions across two zones', () => {
    const s = newSave('ru')
    expect(lightStar(s)).toBe(false)
    expect(s.meta).toBe(0)
    expect(meta.zones).toHaveLength(2)
    expect(meta.steps).toHaveLength(16)
    for (const step of meta.steps) {
      expect(step.zone).toBe(step.id <= 8 ? 1 : 2)
      expect(step.costSparks).toBeGreaterThanOrEqual(3)
      expect(step.costSparks).toBeLessThanOrEqual(8)
      s.sparks = step.costSparks
      expect(lightStar(s)).toBe(true)
      expect(s.sparks).toBe(0)
      expect(s.meta).toBe(step.id)
      expect(s.familiars).toEqual(meta.familiars.filter(f => f.unlockStep <= step.id).map(f => f.id))
    }
    s.sparks = 100
    expect(lightStar(s)).toBe(false)
    expect(s.sparks).toBe(100)
    expect(s.familiars).toHaveLength(4)
  })
})

describe('Calendar', () => {
  it('uses local days, including leap days and skipped days', () => {
    const s = newSave('ru')
    expect(today(new Date(2028, 1, 28, 23, 59))).toBe('2028-02-28')
    visit(s, '2028-02-28')
    visit(s, '2028-02-29')
    visit(s, '2028-03-01')
    expect(s.streak).toBe(3)
    visit(s, '2028-03-03')
    expect(s.streak).toBe(1)
    const before = structuredClone(s)
    expect(visit(s, '2028-03-02')).toBeNull()
    expect(visit(s, '2028-03-03')).toBeNull()
    expect(s).toEqual(before)
  })

  it('cycles the seven actual rewards without breaking a streak', () => {
    const s = newSave('en')
    for (let i = 0; i < 15; i++) {
      const before = structuredClone(s)
      const reward = visit(s, today(new Date(2026, 11, 25 + i)))!
      expect(reward).toEqual(meta.streakRewards[i % 7])
      expect(s.sparks - before.sparks).toBe(reward.sparks)
      const key = reward.booster
      if (key) expect(s.boosters[key] - before.boosters[key]).toBe(1)
    }
    expect(s.streak).toBe(15)
  })

  it('keeps daily rewards separate and once per day, including clock rollback', () => {
    const s = newSave('en')
    s.level = 9
    expect(winDaily(s, '2026-12-28')).toBe(0)
    s.level++
    expect(canDaily(s, '2026-12-28')).toBe(true)
    expect(winDaily(s, '2026-12-28')).toBe(5)
    expect(canDaily(s, '2026-12-28')).toBe(false)
    expect(winDaily(s, '2026-12-28')).toBe(0)
    expect(winDaily(s, '2026-12-27')).toBe(0)
    expect(winDaily(s, '2026-12-29')).toBe(5)
    expect(s.level).toBe(10)
    expect(s.sparks).toBe(10)
  })

  it('makes reproducible daily puzzles with unchanged solution length', () => {
    const templates = [level(8)]
    const puzzle = dailyLevel(templates, '2026-12-28')
    expect(puzzle).toEqual(dailyLevel(templates, '2026-12-28'))
    expect(puzzle.seed).not.toBe(dailyLevel(templates, '2026-12-29').seed)
    expect(puzzle.flasks).not.toEqual(templates[0].flasks)
    expect(solve(puzzle.flasks)).toHaveLength(templates[0].solutionLength)
    puzzle.flasks[0].layers.push(3)
    expect(templates[0]).toEqual(level(8))
  })

  it('verifies a full year of daily variants against the campaign solver', () => {
    const seen = new Set<string>()
    const templates = new Set<number>()
    for (let day = 1; day <= 365; day++) {
      const date = today(new Date(2027, 0, day))
      const variant = dailyLevel(levels as Level[], date)
      expect(solve(variant.flasks)?.length, date).toBe(variant.solutionLength)
      templates.add(variant.id)
      seen.add(JSON.stringify(variant.flasks))
    }
    expect(templates).toEqual(new Set(balance.dailyTemplates))
    expect(seen.size).toBe(365)
  })
})

describe('Saves', () => {
  afterEach(() => vi.unstubAllGlobals())
  function fakeStorage() {
    const data = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      setItem: (key: string, value: string) => data.set(key, value),
      getItem: (key: string) => data.get(key) ?? null,
    })
    return data
  }

  it('persists progress, settings, boosts and mechanics after reload', () => {
    fakeStorage()
    expect(loadLocal()).toBeNull()
    const s = newSave('ru')
    visit(s, '2026-12-28')
    winCampaign(s, level(1), false)
    expect(lightStar(s)).toBe(true)
    s.seen.push('hidden')
    s.settings.symbols = true
    useBooster(s, 'hint')
    saveLocal(s)
    expect(s.updatedAt).toBeGreaterThan(0)
    expect(loadLocal()).toEqual(s)
  })

  it('backs up malformed JSON and invalid objects and allows a fresh start', () => {
    const data = fakeStorage()
    for (const raw of ['{"bad":', '{}', JSON.stringify({ ...newSave('ru'), lastVisitDate: '2023-02-29' })]) {
      data.set(SAVE_KEY, raw)
      expect(loadLocal()).toBeNull()
      expect(data.get(SAVE_KEY + '_corrupt')).toBe(raw)
    }
    saveLocal(newSave('en'))
    expect(loadLocal()?.level).toBe(1)
  })

  it('retains progress in memory if storage is blocked', () => {
    vi.stubGlobal('localStorage', {
      getItem() { throw new Error('blocked') },
      setItem() { throw new Error('blocked') },
    })
    expect(loadLocal()).toBeNull()
    const s = newSave('en')
    expect(() => saveLocal(s)).not.toThrow()
    expect(s.updatedAt).toBeGreaterThan(0)
  })

  it('migrates v0 and older v1 checkpoints', () => {
    const s = chooseSave({ version: 0, level: 9, seeds: 18 }, null)!
    expect(s).toEqual({ ...newSave('en'), level: 9, sparks: 18, letters: [8] })
    expect(chooseSave(null, { ...s, seen: undefined })).toEqual(s)
  })

  it('checks cloud data before comparing campaign progress, then timestamps', () => {
    const local = { ...newSave('en'), level: 8, updatedAt: 200 }
    const cloud = { ...newSave('ru'), level: 9, updatedAt: 100 }
    expect(chooseSave(local, cloud)).toEqual(cloud)
    expect(chooseSave(cloud, local)).toEqual(cloud)
    expect(chooseSave(local, { ...cloud, level: 8 })).toEqual(local)
    expect(chooseSave(local, { ...cloud, level: 8, updatedAt: 201 })?.settings.lang).toBe('ru')
    for (const bad of [{ sparks: -1 }, { meta: 17 }, { boosters: null }, { settings: {} }, { level: 74 }]) {
      expect(chooseSave(local, { ...cloud, ...bad })).toEqual(local)
    }
  })
})
