import { it,expect } from 'vitest'
import { layout } from '../../src/view/layout'
import { rows } from '../../src/core/state'
import levels from '../../src/config/levels.json'
import {balance} from '../../src/core/economy'

it('keeps flasks within the playing area, including both extra flasks', () => {
  for (const [width,height] of [[375,667],[390,844],[1440,900]]) {
    for (const level of levels.levels) {
      const colors=new Set(level.flasks.flatMap(f=>f.layers)).size
      for(let extra=0;extra<=balance.extraFlaskMaxPerLevel;extra++){
        const n=level.flasks.length+extra
        const {spots,gap,pitch,plants}=layout(width,height,n,colors)
        expect(plants.length).toBe(colors)
        expect(spots.length).toBe(n)
        expect(Math.max(...spots.map(b=>Math.abs(b.x-width/2)+b.w/2))).toBeLessThanOrEqual(Math.min(width,520)/2)
        const {w,h}=spots[0]
        expect(gap-w).toBeGreaterThanOrEqual(8)
        expect(Math.min(gap,pitch)).toBeGreaterThanOrEqual(44)
        if(width===375){
          expect(w).toBeGreaterThanOrEqual(40)
          expect(w).toBeLessThanOrEqual(48)
          const three=rows(n).length===3
          expect(h).toBeGreaterThanOrEqual(three?120:150)
          expect(h).toBeLessThanOrEqual(three?135:170)
        }
      }
    }
  }
})
