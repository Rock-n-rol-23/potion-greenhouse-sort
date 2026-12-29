import { expect, it } from 'vitest'
import type { Game } from '../../src/app'
import { guideBanner } from '../../src/view/guide-banner'
import { layout } from '../../src/view/layout'
import type { Ctx } from '../../src/view/paint'

it.each([[360,640],[375,667],[390,844],[844,390],[1440,900]])(
  'keeps the printed edges of lesson and hint text inside the banner at %i×%i', (viewport,h)=>{
    const w=Math.min(620,viewport)
    const noop=()=>{}
    // Emulate a wide font with a J extending outside its advance. Checking
    // fillText's maxWidth alone misses that first stroke in Portuguese.
    const c={
      font:'',beginPath:noop,closePath:noop,moveTo:noop,lineTo:noop,
      ellipse:noop,roundRect:noop,save:noop,restore:noop,fill:noop,stroke:noop,
      createLinearGradient:()=>({addColorStop:noop}),
      measureText(text:string){
        const px=Number(c.font.match(/(\d+)px/)![1])
        const width=text.length*px*.72
        return {width,actualBoundingBoxLeft:width/2+(text.startsWith('J')?4:0),actualBoundingBoxRight:width/2}
      },
      fillText(text:string,x:number,_y:number,max:number){
        const m=c.measureText(text),scale=Math.min(1,max/m.width)
        expect(x-scale*m.actualBoundingBoxLeft).toBeGreaterThanOrEqual(left+8)
        expect(x+scale*m.actualBoundingBoxRight).toBeLessThanOrEqual(left+width-8)
      }
    } as unknown as Ctx
    const rail=h<520&&w>=480
    const width=Math.min(w-(rail?108:20),w>=550&&h>=590?540:512)
    const left=(w-(rail?88:0)-width)/2
    for(const lang of ['ru','en','pt-BR'])for(const id of [1,2,3,4]){
      const {guideBottom}=layout(w,h,id+1,id)
      const move={from:0,to:1}
      const tr=(r:string,e:string,p:string)=>lang==='ru'?r:lang==='pt-BR'?p:e
      for(const selected of [-1,0])for(const manual of [false,true]){
        if(id>3&&!manual)continue
        const g={tr,teaching:id<=3,level:{id},selected,board:[{layers:[2]},{layers:id===3?[]:[2]}],
          guideMove:move,hint:manual?move:undefined} as Game
        guideBanner(c,g,w,h,{},guideBottom)
      }
    }
  }
)
