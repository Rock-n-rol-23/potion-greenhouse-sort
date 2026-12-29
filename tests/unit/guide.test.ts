import {it,expect} from 'vitest'
import {layout,type Buttons} from '../../src/view/layout'
import {guidePlan,guideHits} from '../../src/view/guide'
import {guideBanner} from '../../src/view/guide-banner'
import type {Game} from '../../src/app'
import type {Ctx} from '../../src/view/paint'
import motion from '../../src/config/motion.json'

it.each([[375,667],[390,844],[620,900],[620,390],[620,375],[480,320],[320,480]])(
  'keeps both hint markers tappable through selection at %i×%i', (w,h)=>{
    for(const [n,from,to] of [
      [2,0,1],[3,2,0],[6,0,5],[7,0,4],[7,4,6],[11,7,4],[12,0,6],[12,11,5],
      [13,0,12],[13,9,4],[14,13,4],[15,2,12],[15,13,1]
    ]){
      const {spots,hits,guideBottom,tools}=layout(w,h,n,Math.min(n-1,10))
      const move={from,to},buttons:Buttons={}
      guideHits(buttons,hits,move,guidePlan(spots,move,guideBottom,0))
      hits.forEach((hit,i)=>buttons['flask'+i]??=hit)
      const all=Object.values(buttons)
      for(const [i,a] of all.entries())for(const b of all.slice(i+1)){
        expect(Math.abs(a.x-b.x)>=(a.w+b.w)/2 || Math.abs(a.y-b.y)>=(a.h+b.h)/2).toBe(true)
      }
      const target=(x:number,y:number)=>Object.keys(buttons).find(id=>{
        const b=buttons[id]
        return Math.abs(b.x-x)<=b.w/2&&Math.abs(b.y-y)<=b.h/2
      })
      for(const rise of [0,motion.rise*.5,motion.rise]){
        const plan=guidePlan(spots,move,guideBottom,rise)
        expect([plan.from.step,plan.from.x,plan.to.step,plan.to.x]).toEqual([1,spots[from].x,2,spots[to].x])
        for(const endpoint of ['from','to'] as const){
          const marker=plan[endpoint],id='flask'+move[endpoint]
          expect(target(marker.box.x,marker.box.y)).toBe(id)
          for(const offset of [-marker.r,0,marker.r])expect(target(marker.x,marker.y+offset)).toBe(id)
          expect(marker.y-marker.r).toBeGreaterThan(guideBottom+7)
          expect(buttons[id].h).toBeGreaterThanOrEqual(44)
        }
        for(const p of plan.points){
          expect(p.x>=0 && p.x<=w && p.y>guideBottom+7 && p.y<h).toBe(true)
          expect(tools.every(({hit})=>Math.abs(hit.x-p.x)>hit.w/2||Math.abs(hit.y-p.y)>hit.h/2)).toBe(true)
        }
      }
    }
  }
)

it('reverses the direction of cross-row arrows without changing aisles',()=>{
  for(const n of [7,12,13,14,15]){
    const {spots,guideBottom}=layout(375,667,n,6)
    for(const to of [n-1,n-3]){
      const down=guidePlan(spots,{from:0,to},guideBottom,0)
      const up=guidePlan(spots,{from:to,to:0},guideBottom,0)
      expect(down.points).toEqual(up.points.reverse())
      expect(down.points.at(-1)!.y).toBeGreaterThan(down.points[0].y)
    }
  }
})

// Record the text actually painted, including the condensed landscape banner.
it.each([[375,667],[390,844],[844,390],[1440,900],[480,320],[320,480]])(
  'paints the full lesson and next tap in all three languages at %i×%i', (viewport,h)=>{
    const w=Math.min(viewport,620)
    const labelRows:{text:string,size:number,y:number}[]=[]
    const noop=()=>{}
    const c={
      font:'', beginPath:noop, closePath:noop, moveTo:noop, lineTo:noop,
      ellipse:noop,roundRect:noop,save:noop,restore:noop,fill:noop,stroke:noop,
      createLinearGradient:()=>({addColorStop:noop}),
      measureText:(s:string)=>({width:s.length*10}),
      fillText(text:string,_:number,y:number){
        labelRows.push({text,y,size:Number(c.font.match(/(\d+)px/)![1])})
      }
    } as unknown as Ctx
    for(const lang of ['ru','en','pt-BR'])for(const id of [1,2,3]){
      const {guideBottom,tools}=layout(w,h,id+1,id)
      const move={from:0,to:1}
      const tr=(r:string,e:string,p:string)=>lang==='ru'?r:lang==='pt-BR'?p:e
      const goals=[tr('4 слоя','4 layers','4 camadas'),tr('верхние цвета','top colours','cores do topo'),tr('любой цвет','any colour','qualquer cor')]
      for(const selected of [-1,0])for(const manual of [true,false]){
        const buttons:Buttons={}
        const g={tr,teaching:true,level:{id},selected,board:[{layers:[2]},{layers:id===3?[]:[2]}],
          guideMove:move,hint:manual?move:undefined} as Game
        labelRows.length=0
        guideBanner(c,g,w,h,buttons,guideBottom)
        const output=labelRows.map(l=>l.text).join(' ')
        expect(output).toContain(tr('Урок ','Lesson ','Lição ')+id+'/3')
        expect(output).toContain(goals[id-1])
        expect(output).toContain(selected<0?tr('Нажми на колбу 1','Tap flask 1','Toque no frasco 1'):tr('Перелей в колбу 2','Pour into flask 2','Despeje no frasco 2'))
        const action=labelRows.at(-3)!
        expect(action.size).toBeGreaterThanOrEqual(viewport===1440?24:18)
        expect(labelRows.every(l=>l.y-l.size/2>53 && l.y+l.size/2<guideBottom+5)).toBe(true)
        const button=buttons[manual?'playHint':'skipGuide']
        expect(button.h).toBeGreaterThanOrEqual(44)
        expect(button.x+button.w/2).toBeLessThan(w)
        for(const {hit} of tools){
          expect(Math.abs(hit.x-button.x)>(hit.w+button.w)/2 || Math.abs(hit.y-button.y)>(hit.h+button.h)/2).toBe(true)
        }
      }
    }
  }
)
