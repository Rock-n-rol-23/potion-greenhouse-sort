import type {Move} from '../core/state'
import type {Bounds,Buttons} from './layout'
import motion from '../config/motion.json'
import {clamp,glow,ink,label,oval,path,rect,star,tau,vertical,type Ctx} from './paint'

type Point = Pick<Bounds,'x'|'y'>
type Marker = Point & {step:1|2, r:number, box:Bounds, top:number, bottom:number, ceiling:number}

// A badge sits above the neck if possible. In packed rows it shares the
// empty neck area, leaving all four layers and the banner readable.
function marker(spots:Bounds[], flask:Bounds, guideBottom:number, lift:number, step:1|2):Marker {
  const r=clamp(flask.w*.31,11,15)
  let ceiling=guideBottom+9
  for(const spot of spots){
    if(spot.y<flask.y)ceiling=Math.max(ceiling,spot.y+spot.h/2+1)
  }
  const rise=Math.min(lift,Math.max(0,flask.y-flask.h/2-ceiling-r))
  const box={...flask,y:flask.y-rise}
  const top=box.y-box.h/2, bottom=box.y+box.h/2
  return {step,x:box.x,y:Math.max(ceiling+r+1,top-r-4),r,box,top,bottom,ceiling}
}

export function guidePlan(spots:Bounds[], move:Move, guideBottom:number, lift:number){
  // Numbers belong to the pour direction. Selection only changes the glow.
  const from=marker(spots,spots[move.from],guideBottom,lift,1)
  const to=marker(spots,spots[move.to],guideBottom,0,2)
  const sameRow=spots[move.from].y===spots[move.to].y
  const right=to.x>from.x?1:-1
  if(sameRow){
    const distance=Math.abs(to.x-from.x)
    const peak=Math.max(from.ceiling+2,Math.min(from.y,to.y)-Math.min(36,distance*.35))
    const a={x:from.x+right*from.r*.85,y:from.y-from.r*.48}
    const b={x:to.x-right*(to.r+3)*.85,y:to.y-(to.r+3)*.48}
    return {from,to,points:[a,{x:(a.x+b.x)/2,y:peak},b]}
  }

  // Trace the shelves, never a diagonal across the other potions. For a
  // three-row jump, use a real aisle in the middle row (including 5/4/4).
  const down=from.top<to.top
  const [upper,lower]=down?[from,to]:[to,from]
  const middle=spots.filter(s=>s.y>upper.bottom&&s.y<lower.top)
  const points:Point[]=[]
  const gap=spots[1].x-spots[0].x
  const aisleAt=(x:number)=>middle[0].x+gap*(Math.floor((x-middle[0].x)/gap)+.5)
  const side=upper.x<=(spots[0].x+spots.at(-1)!.x)/2?1:-1
  const near=Math.abs(upper.x-lower.x)<upper.box.w+13
  if(near){
    const edge=(m:Marker)=>m.x+side*m.box.w/2
    const lane=(m:Marker)=>m.x+side*gap/2
    const a=upper.bottom-upper.box.h*.24,b=lower.top+lower.box.h*.33
    points.push({x:edge(upper),y:a},{x:lane(upper),y:a+10},{x:lane(upper),y:upper.bottom+5})
    if(middle.length){
      const aisle=aisleAt((lane(upper)+lane(lower))/2)
      points.push({x:aisle,y:upper.bottom+5},{x:aisle,y:lower.top-5})
    }
    points.push({x:lane(lower),y:lower.top-5},{x:lane(lower),y:b-10},{x:edge(lower),y:b})
  }else{
    const dir=lower.x>upper.x?1:-1
    const a={x:upper.x+dir*upper.box.w*.22,y:upper.bottom+4}
    const b={x:lower.x-dir*(lower.r+3),y:lower.y}
    points.push(a)
    if(middle.length){
      const aisle=aisleAt((a.x+b.x)/2)
      points.push({x:aisle,y:a.y+3},{x:aisle,y:lower.top-5})
    }else{
      points.push({x:(a.x+b.x)/2,y:Math.max(a.y,b.y)+6})
    }
    points.push(b)
  }
  return {from,to,points:down?points:points.reverse()}
}

// A badge may sit on the shelf. Give it the padding below the flask
// above, without leaving two active controls over the same pixels.
export function guideHits(btn:Buttons,hits:Bounds[],move:Move,plan:ReturnType<typeof guidePlan>){
  const indices=plan.from.top>plan.to.top?['from','to'] as const:['to','from'] as const
  for(const key of indices){
    const i=move[key],m=plan[key],hit=hits[i]
    // Publish once for the entire lift, including intermediate frames.
    const top=Math.max(m.ceiling-1,m.y-m.r-2-(key==='from'?motion.rise:0))
    const bottom=hit.y+hit.h/2
    btn['flask'+i]={x:hit.x,w:hit.w,y:(top+bottom)/2,h:bottom-top}
  }
  for(const key of indices){
    const i=move[key],badge=btn['flask'+i]
    const limit=badge.y-badge.h/2
    hits.forEach((hit,j)=>{
      if(hit.y>=hits[i].y||Math.abs(hit.x-badge.x)>=(hit.w+badge.w)/2)return
      const id='flask'+j,above=btn[id]??hit
      if(above.y+above.h/2<=limit)return
      const top=above.y-above.h/2
      btn[id]={...above,y:(top+limit-0.5)/2,h:limit-0.5-top}
    })
  }
}

function arrow(c:Ctx,points:Point[],t:number){
  const a=points[0],b=points.at(-1)!,prev=points.at(-2)!
  c.save()
  c.beginPath()
  c.moveTo(a.x,a.y)
  if(points.length===3)c.quadraticCurveTo(prev.x,prev.y,b.x,b.y)
  else {
    // Keep the bends tight at the shelf, especially when a whole row
    // separates the bottles. A broad spline would cross the middle layers.
    for(let i=1;i<points.length-1;i++){
      const p=points[i],before=points[i-1],after=points[i+1]
      const blend=(q:Point)=>Math.min(.5,9/Math.hypot(p.x-q.x,p.y-q.y))
      const u=blend(before),v=blend(after)
      c.lineTo(p.x+(before.x-p.x)*u,p.y+(before.y-p.y)*u)
      c.quadraticCurveTo(p.x,p.y,p.x+(after.x-p.x)*v,p.y+(after.y-p.y)*v)
    }
    c.lineTo(b.x,b.y)
  }
  c.lineCap='round';c.lineJoin='round'
  c.strokeStyle='#1b1434';c.lineWidth=7;c.stroke()
  c.strokeStyle='#ffaf27';c.lineWidth=4;c.stroke()
  c.setLineDash([5,11]);c.lineDashOffset=-t/22
  c.strokeStyle='#fffce0';c.lineWidth=3;c.stroke();c.setLineDash([])
  c.translate(b.x,b.y);c.rotate(Math.atan2(b.y-prev.y,b.x-prev.x))
  path(c,'M-11 -7L2 0L-11 7L-9 0Z','#ffdb4c','#201532',2)
  path(c,'M-8 -4L-2 0L-7 -1Z','#fffdea')
  c.restore()
}

function highlight(c:Ctx,m:Marker,active:boolean,pulse:number){
  const {x,y,w,h}=m.box
  const pad=active?3+pulse:2
  const radius=Math.min(17,w*.4)
  c.save()
  c.translate(x,y)
  const frame=(color:string,width:number)=>{
    rect(c,-w/2-pad,-h/2-pad,w+pad*2,h+pad*2,radius,null,color,width)
  }
  if(active){
    c.shadowBlur=9+7*pulse
    c.shadowColor='#ffbd28'
  }
  frame('#211c3999',active?6:4)
  frame(active?'#ffbe30':'#61e5ff',active?4:2.5)
  if(active)frame('#fff6a5',1+pulse)
  c.restore()
}

function badge(c:Ctx,m:Marker,active:boolean,pulse:number){
  const {x,y,r}=m
  if(active)glow(c,x,y,r*2.25,'#ffba2180')
  oval(c,x,y+1,r+1,r+1,'#241b3b','#241b3b',2)
  const fill=active?vertical(c,y-r,r*2,'#fff5b5','#ffda45','#ff9624')
    :vertical(c,y-r,r*2,'#ddfeff','#75eafd','#3795d6')
  oval(c,x,y,r,r,fill,active?'#fff6ba':'#cdfcff',1.5)
  label(c,String(m.step),x,y+.5,r*1.37,ink,r*1.6,900)
  if(active)star(c,x+r*.76,y-r*.76,4+2*pulse,'#fff9ce')
}

function prompt(c:Ctx,active:Bounds,spots:Bounds[],floor:number,t:number){
  const phase=t/1150%1
  const room=spots.some(s=>s.y>active.y+active.h/2)?0:floor-active.y-active.h/2
  const scale=Math.min(.86,(room-4)/64)
  const glove=scale>.45
  const x=active.x,y=active.y+(glove?active.h/2-6:active.h*.08)
  const r=4+phase*Math.min(active.w*.55,23)
  oval(c,x,y,r,r,null,'rgba(39,19,40,'+(.7*(1-phase))+')',5)
  oval(c,x,y,r,r,null,'rgba(255,246,164,'+(1-phase)+')',3)
  if(!glove)return
  pointingHand(c,x,y+5*(1-Math.cos(tau*phase)),scale)
}

export function pointingHand(c:Ctx,x:number,y:number,scale:number,angle=-.15){
  c.save();c.translate(x,y)
  c.scale(scale,scale);c.rotate(angle)
  path(c,'M-7 27V3C-7 -5 3 -6 4 2L5 18C7 13 15 14 16 19C20 15 26 19 26 23C31 19 36 24 35 29L33 43L26 55H3Q-2 49 -8 45L-21 32C-26 24 -18 19 -13 23Z',vertical(c,5,48,'#fffdf1','#ffedd0','#eca979'),'#392539',2.8)
  path(c,'M4 17L4 24M16 19L16 25 M26 23L25 28 M-7 26L-5 31',null,'#bb735b',1.8)
  rect(c,0,51,31,11,4,vertical(c,51,12,'#93f5dc','#388678'),ink,2.5)
  star(c,19,56,5,'#fff198');c.restore()
}

export function drawGuide(c:Ctx,plan:ReturnType<typeof guidePlan>,spots:Bounds[],second:boolean,floor:number,t:number){
  const {from,to,points}=plan
  const pulse=.5+.5*Math.sin(t/210)
  highlight(c,second?from:to,false,pulse)
  highlight(c,second?to:from,true,pulse)
  arrow(c,points,t)
  badge(c,from,!second,pulse)
  badge(c,to,second,pulse)
  prompt(c,second?to.box:from.box,spots,floor,t)
}
