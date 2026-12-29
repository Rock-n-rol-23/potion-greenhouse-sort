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

it.each([
  [320,320],[320,480],[320,568],[360,640],[375,667],[390,844],
  [480,320],[568,320],[640,360],[667,375],[844,390],[960,540],
  [1000,519],[1000,520],[1440,900]
])('keeps tappable areas separate and visible at %i×%i', (viewport,height)=>{
  // Scene centres its 620px texture in the viewport before publishing hits.
  const width=Math.min(viewport,620)
  for(let n=2;n<=15;n++){
    const {spots,hits,tools,labels,shelves}=layout(width,height,n,Math.min(n-1,10))
    expect(hits.length).toBe(n)
    expect(shelves.length).toBe(rows(n).length)
    expect(spots.every(s=>s.w>=34 && s.h>0)).toBe(true)
    const areas=[...hits,...tools.map(tool=>tool.hit)]
    for(const [i,a] of areas.entries()){
      expect(a.w>=44 && a.h>=44).toBe(true)
      expect(a.x-a.w/2>=0 && a.x+a.w/2<=width).toBe(true)
      expect(a.y-a.h/2>=53 && a.y+a.h/2<=height).toBe(true)
      expect(areas.slice(0,i).every(b=>
        Math.abs(a.x-b.x)>(a.w+b.w)/2 || Math.abs(a.y-b.y)>(a.h+b.h)/2
      )).toBe(true)
    }
    if(labels)expect(tools.every(t=>t.y+51<height && t.hit.y+t.hit.h/2>=t.y+43)).toBe(true)
  }
})
