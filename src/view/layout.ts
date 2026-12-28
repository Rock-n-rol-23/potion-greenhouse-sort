import {rows} from '../core/state'
import {clamp} from './paint'

export type Bounds = { x:number, y:number,w:number,h:number }
export type Buttons = Record<string,Bounds>
export function layout(w:number,h:number,n:number,count:number){
  const sizes=rows(n), cols=sizes[0], width=Math.min(520,w)
  const tight = h<590, head=tight?53:68
  const triple=sizes.length===3
  const potH=clamp(h*.18,tight?54:105,triple?105:158)
  const potY=head+potH-11, spacing=Math.min(73,(width-30)/count)
  const plants=Array.from({length:count},(_,i)=>w/2+spacing*(i-(count-1)/2))
  const potScale=Math.min(spacing/50,(potH-11)/98)
  const start=potY+(tight?14:triple?16:30)
  const end=h-(tight?83:triple?96:108)
  const pitch=Math.min((end-start)/sizes.length,sizes.length===1?320:245)
  const rowSpace=(end-start-pitch*sizes.length)*.5
  const gap=Math.min(n<=2?width*.331:n===3?103:87,(width-20)/cols)
  const fh=Math.min(pitch-(tight?12:triple?11:25), (sizes.length===3?130:167)*Math.min(width/375,1.2))
  const fw=Math.min(gap-9,fh*(triple?.346:.3),Math.max(48,width*.119))
  const spots:Bounds[]=[], shelves:Bounds[]=[]
  let ri=0
  for(const size of sizes){
    const y=start+rowSpace+pitch*(ri+++.5)
    const sw=Math.min(width-8,Math.max(196,gap*(size-1)+fw+Math.min(105,gap)))
    shelves.push({x:w/2,y:y+fh/2,w:sw,h:17})
    for(let j=0;j<size;j++)spots.push({x:w/2+gap*(j-(size-1)/2),y,w:fw,h:fh})
  }
  return {width,potY,plants,potScale,spots,shelves,gap,pitch}
}
