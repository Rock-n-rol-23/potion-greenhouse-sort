import {rows} from '../core/state'
import {clamp} from './paint'

export type Bounds = { x:number, y:number,w:number,h:number }
export type Buttons = Record<string,Bounds>
export function layout(w:number,h:number,n:number,count:number,extraStatus=false){
  const sizes=rows(n), cols=sizes[0], triple=sizes.length===3
  const tight=h<590, head=tight?53:68
  // A short iframe has room beside the puzzle for the tools. Preserve row
  // membership on rotation because it determines which neighbours thaw ice.
  const rail=h<520&&w>=480
  const labels=rail?h>=332:h>=390
  const width=Math.min(520,rail?w-176:w)
  const toolGap=Math.min(114,rail?(h-60)/3:w*.277)
  const toolY=rail?(h+56)/2-(labels?9:0):h-(labels?tight||triple?56:61:42)
  const tools=Array.from({length:3},(_,i)=>{
    const x=rail?w-48:w/2+(i-1)*toolGap
    const y=rail?toolY+(i-1)*toolGap:toolY
    const hit={x,y:y+(labels?9:0),w:rail?88:Math.min(88,toolGap-2),h:labels?84:66}
    return {x,y,hit}
  })

  // All three lessons, even with both extra flasks, fit in a single row.
  // Reserve two lines for landscape, three on narrower phones. The field
  // must stay still throughout the pour, when the tutorial temporarily hides.
  // Landscape needs room for a number above each star. Moon lessons and
  // the first combo also need an instruction underneath the whole chain.
  const railStatus=rail?Math.min(extraStatus?116:69,h*(extraStatus?.30:.18)):0
  const minStatus=Math.max(railStatus,sizes.length===1?(rail?74:94):40)
  const statusH=tight?Math.max(minStatus,Math.min(h*.15,86)):clamp(h*.18,105,triple?105:158)
  const guideBottom=head+statusH-11, spacing=Math.min(73,(width-30)/count)
  const stars=Array.from({length:count},(_,i)=>w/2+spacing*(i-(count-1)/2))
  const starScale=Math.min(spacing/50,(statusH-11)/98)
  const start=guideBottom+(tight?14:triple?16:30)
  const end=rail?h-12:toolY-(tight||triple?40:47)
  const pitch=Math.min((end-start)/sizes.length,sizes.length===1?320:245)
  const rowSpace=(end-start-pitch*sizes.length)*.5
  const gap=Math.min(n<=2?width*.331:n===3?103:87,(width-20)/cols)
  const fh=Math.min(pitch-(tight?15:triple?11:25), (triple?130:167)*Math.min(width/375,1.2))
  const fw=Math.min(gap-9,Math.max(34,fh*(triple?.346:.3)),Math.max(48,width*.119))
  const spots:Bounds[]=[], shelves:Bounds[]=[], hits:Bounds[]=[]
  let ri=0
  for(const size of sizes){
    const y=start+rowSpace+pitch*(ri+++.5)
    const sw=Math.min(width-8,Math.max(196,gap*(size-1)+fw+Math.min(105,gap)))
    shelves.push({x:w/2,y:y+fh/2,w:sw,h:17})
    for(let j=0;j<size;j++){
      const x=w/2+gap*(j-(size-1)/2)
      spots.push({x,y,w:fw,h:fh})
      hits.push({x,y,w:clamp(gap-2,44,82),h:clamp(fh+20,44,pitch-1)})
    }
  }
  const lowSky={top:guideBottom+10,bottom:spots[0].y-fh/2-56}
  return {width,guideBottom,stars,starScale,spots,shelves,gap,pitch,hits,tools,labels,lowSky}
}
