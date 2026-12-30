import { describe, expect, it } from 'vitest'
import type { Game } from '../../src/app'
import source from '../../src/config/levels.json'
import { phaseAt } from '../../src/core/moon'
import type { Level } from '../../src/core/state'
import { comboLayout } from '../../src/view/constellation'
import { layout } from '../../src/view/layout'
import { moonText } from '../../src/view/moon-view'

const levels = source.levels as Level[]

describe('Constellation spacing', () => {
  it.each([[360,640],[375,667],[390,844],[844,390],[1440,900]])(
    'fits the entire chain, including checked or pulsing badges, at %i×%i', (viewport,h) => {
      const w = Math.min(viewport,620)
      for (const id of [4,12,14,16,18,47,67]) {
        const { flasks, moon } = levels[id-1]
        const count = new Set(flasks.flatMap(f => f.layers)).size
        const { guideBottom } = layout(w,h,flasks.length,count,!!moon || id === 4)
        for (const banner of [undefined,'message','reward'] as const) {
          const { nodes, clock, hit, box } = comboLayout(w,h,guideBottom,count,!!moon,banner)
          if (banner === 'message' && h === 390 && !moon && id !== 4) {
            // A one-row landscape toast temporarily replaces the chain.
            expect(nodes).toHaveLength(0)
            continue
          }
          expect(nodes).toHaveLength(count)
          const left = hit.x - hit.w/2, right = hit.x + hit.w/2
          expect(left).toBeGreaterThanOrEqual(clock ? clock.x + clock.w/2 + 7 : 8)
          expect(right).toBeLessThanOrEqual(w-8)
          for (const [i, node] of nodes.entries()) {
            const { x, y, bound, badge } = node
            // bound includes the largest frame of the ignition and victory effects.
            expect(badge.x).toBe(x)
            expect(badge.r).toBeGreaterThanOrEqual(8)
            expect(node.r).toBeGreaterThanOrEqual(8)
            expect(y-bound-badge.y-badge.r).toBeGreaterThan(1.99)
            expect(badge.y-badge.r).toBeGreaterThanOrEqual(hit.y-hit.h/2-.001)
            expect(y+bound).toBeLessThanOrEqual(hit.y+hit.h/2+.001)
            const radius = Math.max(bound,badge.r)
            expect(x-radius).toBeGreaterThanOrEqual(left)
            expect(x+radius).toBeLessThanOrEqual(right)
            if (i) expect(x-nodes[i-1].x).toBeGreaterThan(2*radius)
            if (banner) expect(y+bound < box.y-box.h/2 || x+radius < box.x-box.w/2).toBe(true)
          }
        }
      }
    })
})

describe('Full moon forecast', () => {
  it.each([
    [0,'Снова полнолуние через 3 хода','Полнолуние через 1 ход'],
    [1,'Full moon again in 3 moves','Full moon in 1 move'],
    [2,'Lua cheia de novo em 3 jogadas','Lua cheia em 1 jogada'],
  ] as const)('identifies the next full moon in locale %i', (language,repeat,single) => {
    const tr = (...strings:string[]) => strings[language]
    for (const level of [levels[11],levels[13]]) {
      const forecast = (moves:number) => moonText({
        level,moves,phase:phaseAt(level.moon,moves),victory:-Infinity,tr
      } as Game)
      expect(forecast(1).forecast).toBe(single)
      for (const turn of [2,5]) {
        const text = forecast(turn)
        expect(text.forecast).toBe(repeat)
        expect(text.detail).toBe(repeat)
        expect(text.next+' '+text.change).toBe(repeat)
      }
    }
  })
})
