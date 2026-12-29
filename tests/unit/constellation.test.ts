import { describe, expect, it } from 'vitest'
import { levels } from '../../src/config/levels.json'
import { awardConstellation, canAwardConstellation, comboProgress, comboTargets } from '../../src/core/constellation'
import { winCampaign } from '../../src/core/economy'
import { complete, pour, won } from '../../src/core/rules'
import { chooseSave, newSave } from '../../src/core/save'
import { solve } from '../../src/core/solver'
import type { Level } from '../../src/core/state'

describe('Constellations', () => {
  it('selects numbered colours in the order of a legal, optimal path on each campaign board', () => {
    for (const level of levels as Level[]) {
      const targets = comboTargets(level)
      if (level.id <= 3) {
        expect(targets).toEqual([])
        continue
      }
      const colors = new Set(level.flasks.flatMap(f => f.layers))
      expect(targets).toHaveLength(colors.size < 5 ? 2 : 3)
      expect(new Set(targets).size).toBe(targets.length)
      expect(comboTargets(structuredClone(level))).toEqual(targets)
      const moves = solve(level.flasks, undefined, undefined, level.moon)!
      expect(moves.length).toBe(level.solutionLength)
      let board = level.flasks
      const order: number[] = []
      for (const [turn, { from, to }] of moves.entries()) {
        board = pour(board, from, to, level.moon, turn)
        if (complete(board[to])) order.push(board[to].layers[0])
      }
      expect(won(board)).toBe(true)
      expect(order.filter(color => targets.includes(color))).toEqual(targets)
      expect(comboProgress(targets, order)).toEqual({ count: targets.length, broken: false })
    }
    expect(comboTargets({ ...levels[3], id: 73 } as Level)).toEqual([])
  })

  it('changes the sample with the seed and keeps immutable retry targets', () => {
    const level = levels[15] as Level
    const targets = comboTargets(level)
    const otherSeeds = [1, 2, 3, 4].map(seed => comboTargets({ ...level, seed }).join())
    expect(new Set(otherSeeds).size).toBeGreaterThan(1)
    targets.pop()
    expect(comboTargets(level)).toHaveLength(3)
  })

  it('ignores unnumbered colours, remembers a break and restores it with the order snapshot', () => {
    const targets = [5, 7, 9]
    const snapshot = [2, 5, 1]
    expect(comboProgress(targets, snapshot)).toEqual({ count: 1, broken: false })
    expect(comboProgress(targets, [...snapshot, 9])).toEqual({ count: 1, broken: true })
    expect(comboProgress(targets, [...snapshot, 9, 7])).toEqual({ count: 1, broken: true })
    expect(comboProgress(targets, [...snapshot, 7, 3, 9])).toEqual({ count: 3, broken: false })
    expect(comboProgress(targets, [])).toEqual({ count: 0, broken: false })
  })

  it('pays separately from the multiplier, once per level and at most three times a local day', () => {
    const date = '2026-12-29'
    const save = newSave('pt-BR')
    save.level = 4
    const reward = winCampaign(save, levels[3] as Level, false)
    expect(reward.sparks).toBe(2)
    expect(canAwardConstellation(save, 4, date)).toBe(true)
    expect(awardConstellation(save, 4, date)).toBe(true)
    expect(save.sparks).toBe(3)
    expect(reward.sparks).toBe(2)
    const restored = chooseSave(null, JSON.parse(JSON.stringify(save)))!
    expect(restored).toEqual(save)
    expect(awardConstellation(restored, 4, date)).toBe(false)
    for (const id of [5, 6]) expect(awardConstellation(restored, id, date)).toBe(true)
    expect(restored.constellationLevels).toEqual([4, 5, 6])
    expect(save.constellationLevels).toEqual([4])
    const full = chooseSave(restored, null)!
    expect(full.constellationToday).toBe(3)
    expect(canAwardConstellation(full, 7, date)).toBe(false)
    expect(awardConstellation(full, 7, date)).toBe(false)
    expect(awardConstellation(full, 7, '2026-12-28')).toBe(false)
    expect(awardConstellation(full, 4, '2026-12-30')).toBe(false)
    expect(awardConstellation(full, 7, '2026-12-30')).toBe(true)
    expect(full.constellationToday).toBe(1)
    expect(full.sparks).toBe(6)
    for (const id of [1, 2, 3, 73]) expect(awardConstellation(full, id, '2026-12-30')).toBe(false)
  })

  it('loads old saves without any ledger and preserves progress if the extension is damaged', () => {
    const profile = { ...newSave('ru'), level: 31, sparks: 42, letters: [8, 16, 24] }
    expect(chooseSave(profile, null)).toEqual(profile)
    const recovered = chooseSave(null, {
      ...profile, constellationLevels: [4, 5, 5, null, '6', 100], constellationDate: 'oops', constellationToday: -1,
    })!
    expect(recovered).toEqual({ ...profile, constellationLevels: [4, 5] })
    expect(awardConstellation(recovered, 4)).toBe(false)
    expect(awardConstellation(recovered, 31)).toBe(true)
    expect(recovered.sparks).toBe(43)
  })
})
