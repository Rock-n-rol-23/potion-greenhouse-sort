import {it,expect} from 'vitest'
import {layout,type Buttons} from '../../src/view/layout'
import {guidePlan,guideHits} from '../../src/view/guide'
import motion from '../../src/config/motion.json'

it.each([[375,667],[620,900],[620,375],[480,320],[320,480]])(
  'keeps both hint markers tappable through selection at %i×%i', (w,h)=>{
    for(const [n,from,to] of [
      [2,0,1],[3,2,0],[6,0,5],[7,0,4],[11,7,4],[12,0,6],[12,11,5],
      [13,0,12],[13,9,4],[14,13,4],[15,2,12],[15,13,1]
    ]){
      const {spots,hits,potY,tools}=layout(w,h,n,Math.min(n-1,10))
      const move={from,to},buttons:Buttons={}
      guideHits(buttons,hits,move,guidePlan(spots,move,potY,0))
      hits.forEach((hit,i)=>buttons['flask'+i]??=hit)
      const target=(x:number,y:number)=>Object.keys(buttons).find(id=>{
        const b=buttons[id]
        return Math.abs(b.x-x)<=b.w/2&&Math.abs(b.y-y)<=b.h/2
      })
      for(const rise of [0,motion.rise*.5,motion.rise]){
        const plan=guidePlan(spots,move,potY,rise)
        for(const endpoint of ['from','to'] as const){
          const marker=plan[endpoint],id='flask'+move[endpoint]
          expect(target(marker.box.x,marker.box.y)).toBe(id)
          for(const offset of [-marker.r,0,marker.r])expect(target(marker.x,marker.y+offset)).toBe(id)
          expect(marker.y-marker.r).toBeGreaterThan(potY+7)
          expect(buttons[id].h).toBeGreaterThanOrEqual(44)
        }
        for(const p of plan.points){
          expect(p.x>=0 && p.x<=w && p.y>potY+7 && p.y<h).toBe(true)
          expect(tools.every(({hit})=>Math.abs(hit.x-p.x)>hit.w/2||Math.abs(hit.y-p.y)>hit.h/2)).toBe(true)
        }
      }
    }
  }
)

it('reverses the direction of cross-row arrows without changing aisles',()=>{
  for(const n of [7,12,13,14,15]){
    const {spots,potY}=layout(375,667,n,6)
    for(const to of [n-1,n-3]){
      const down=guidePlan(spots,{from:0,to},potY,0)
      const up=guidePlan(spots,{from:to,to:0},potY,0)
      expect(down.points).toEqual(up.points.reverse())
      expect(down.points.at(-1)!.y).toBeGreaterThan(down.points[0].y)
    }
  }
})
