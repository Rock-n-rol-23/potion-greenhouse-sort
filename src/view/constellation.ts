import type {PotionLights} from './particles'
import type {Game} from '../app'
import type {Buttons} from './layout'
import {clamp,glow,ink,label,oval,path,palette,rect,star,tau,vertical,type Ctx} from './paint'
import {complete} from '../core/rules'
import {skyRoute,skyStar} from './night-sky'
import {moonClock,moonLessonText} from './moon-view'
import motion from '../config/motion.json'

type Node = {x:number,y:number,r:number}

export function sparkles(c:Ctx,x:number,y:number,p:number){
  if(p<=0||p>=1)return
  for(let i=0;i<9;i++){
    const a=i*tau/9+p*.7,r=(16+32*p)*(1+.26*Math.sin(i*4))
    star(c,x+r*Math.cos(a),y+Math.sin(a)*r-p*19,Math.sin(p*Math.PI)*(3+i%5),i%3?'#ffdb69':'#fffce6')
  }
}

function traceCombo(c:Ctx,nodes:Node[],age:number){
  // Only the numbered jewels form this path, in their actual solution order.
  const p=clamp(age/motion.comboLine)*(nodes.length-1)
  c.save();c.beginPath()
  const first=nodes[0]
  c.moveTo(first.x,first.y)
  for(let i=1;i<nodes.length;i++){
    const a=nodes[i-1],b=nodes[i],q=clamp(p-i+1)
    c.lineTo(a.x+(b.x-a.x)*q,a.y+(b.y-a.y)*q)
    if(q<1)break
  }
  c.lineJoin='round';c.lineCap='round'
  c.lineWidth=6;c.strokeStyle='#ffba478c';c.stroke()
  c.lineWidth=2;c.strokeStyle='#fff7b8';c.stroke();c.restore()
  for(const {x,y} of nodes)sparkles(c,x,y,(age-motion.comboLine)/motion.spark)
}

function number(c:Ctx,node:Node,ordinal:number,g:Game,t:number,top:number,bottom:number,spacing:number,lights?:PotionLights){
  const broken=g.comboBroken
  const active=!broken&&ordinal===g.comboCount
  const checked=ordinal<g.comboCount
  const pulse=active?.5+.5*Math.sin(t/270):0
  const r=clamp(node.r*.52,7.4,9.5)+pulse*.8
  // Side by side on a short row, diagonally above or below where space allows.
  const side=node.y>(top+bottom)/2?-1:1
  const reach=node.r+r
  const offset=Math.min(spacing*.42,Math.max(4,spacing-reach-2),reach,node.r*.62+Math.max(0,71-(bottom-top))*.32)
  const x=node.x+offset
  const y=clamp(node.y+side*Math.sqrt(reach*reach-offset*offset),top+r,bottom-r)
  c.save();c.translate(x,y)
  if(broken)c.globalAlpha*=1-.41*clamp((t-g.comboChangedAt)/motion.shake)
  if(active)lights?.mark(x,y,r)
  if(active)glow(c,0,0,r*2.4,'#ffe68e99')
  const frame=broken?'#b0a5c4':checked?'#bcffdf':active?'#fff5b4':'#c5dbfa'
  const fill=broken?'#302a48':checked?'#157664':active?vertical(c,-r,r*2,'#fff9cb','#ffdb61','#fd991d'):'#27315a'
  oval(c,0,0,r+1.8,r+1.8,ink)
  oval(c,0,0,r,r,fill,frame,1.3)
  if(checked)path(c,'M-4 0L-1 3L4 -3',null,'#eaffff',2.5)
  else label(c,String(ordinal+1),0,.3,Math.round(r*1.53),active?'#322435':'#fff3d9',r*1.4,900)
  c.restore()
}

export function drawRoute(c:Ctx,g:Game,t:number,nodes:Node[],top:number,bottom:number,lights?:PotionLights){
  const targets=g.comboTargets.map(id=>nodes[g.colors.indexOf(id)])
  if(g.comboComplete&&targets.length)traceCombo(c,targets,t-g.comboChangedAt)
  for(let i=0;i<g.colors.length;i++){
    const id=g.colors[i],elapsed=t-(g.litStars.get(id)??-Infinity)
    const done=g.board.some(f=>f.layers[0]===id&&complete(f))
    const wave=Math.sin(Math.PI*clamp((t-g.victory-i*550/g.colors.length)/900))
    const {x,y,r}=nodes[i]
    skyStar(c,x,y,r,palette[id],done,clamp(elapsed/motion.ignite),wave)
    if(done)sparkles(c,x,y,elapsed/motion.ignite)
  }
  const spacing=nodes.length>1?nodes[1].x-nodes[0].x:0
  targets.forEach((node,i)=>number(c,node,i,g,t,top,bottom,spacing,lights))
}

function message(c:Ctx,g:Game,text:string,x:number,y:number,w:number,h:number,skip:boolean,btn:Buttons,feedback:boolean){
  const left=x-w/2,top=y-h/2
  const bw=skip?clamp(w*.3,81,114):0
  const tw=w-bw-(skip?25:18),tx=x-(skip?bw/2+4:0)
  const size=h>=52?16:h>=38?14:13
  rect(c,left,top+2,w,h,14,'#11132d')
  rect(c,left,top,w,h,14,vertical(c,top,h,'#393567','#1e1a3e'),feedback?'#ffbf79':'#fbd384',1.4)
  c.save();c.font='700 '+size+'px system-ui, "Segoe UI", Arial, sans-serif'
  const measure=(s:string)=>c.measureText(s).width
  const color=feedback?'#fff0ca':'#fff8e0'
  if(h<33||measure(text)<=tw*1.05)label(c,text,tx,y,size,color,tw,700)
  else{
    // Split at a word boundary, balancing both lines for all three languages.
    const words=text.split(' '),half=measure(text)/2
    let split=1,distance=Infinity
    for(let i=1;i<words.length;i++){
      const d=Math.abs(measure(words.slice(0,i).join(' '))-half)
      if(d<distance){distance=d;split=i}
    }
    label(c,words.slice(0,split).join(' '),tx,y-size*.59,size,color,tw,700)
    label(c,words.slice(split).join(' '),tx,y+size*.59,size,color,tw,700)
  }
  c.restore()
  if(skip){
    const bx=left+w-bw/2-5,bh=h-8
    rect(c,bx-bw/2,y-bh/2,bw,bh,bh/2,'#4c4b79','#cbd4f4',1.2)
    label(c,g.tr('Пропустить','Skip','Pular'),bx,y,15,'#fffcff',bw-10)
    btn.skipMoon={x:bx,y,w:bw+6,h:Math.max(40,h)}
  }
}

export function comboStatus(c:Ctx,g:Game,w:number,h:number,t:number,bottom:number,btn:Buttons,lights?:PotionLights){
  const rail=h<520&&w>=480,top=h<590?59:74
  const cx=(w-(rail?88:0))/2,sw=Math.min(528,cx*2-18)
  const left=cx-sw/2,right=cx+sw/2,room=bottom-top
  const notice=t<g.toastUntil?g.toast:undefined
  const rule=g.comboBanner?g.tr('Собери отмеченные цвета по номерам — получишь искру',
    'Complete the marked colours in number order to earn a spark',
    'Complete as cores marcadas na ordem dos números e ganhe uma faísca'):undefined
  const lesson=moonLessonText(g)
  const banner=notice||rule||lesson
  const stacked=room>=74
  const bh=stacked?clamp(room*.45,39,55):Math.max(32,room)
  // A short display retains the clock to the left of a one-row message.
  const end=banner&&stacked?bottom-bh-5:bottom
  const height=end-top,mid=(top+end)/2
  let start=left
  if(g.level.moon){
    const compact=rail||room<74
    const mw=compact?65:height>82?clamp(sw*.35,119,185):clamp(sw*.43,132,180)
    const box={x:left+mw/2,y:mid,w:mw,h:clamp(height-2,30,compact?49:106)}
    moonClock(c,g,box,t)
    btn.moonRule={...box,h:Math.max(40,box.h)}
    start+=mw+7
  }
  // The completion animation must stay visible next to the reward in landscape.
  const sideNotice=!stacked&&notice&&g.comboComplete
  if(!banner||stacked||sideNotice){
    const stop=sideNotice?right-Math.min(202,(right-start)*.4)-8:right
    const count=g.colors.length
    const dx=Math.min(73,(stop-start)/count)
    const xs=g.colors.map((_,i)=>(start+stop)/2+dx*(i-(count-1)/2))
    const nodes=skyRoute(c,xs,end,h,Math.min(dx/50,height/98),top)
    drawRoute(c,g,t,nodes,top,end,lights)
    if(g.comboTargets.length)btn.comboRule={x:(start+stop)/2,y:mid,w:stop-start,h:Math.max(40,height)}
    if(sideNotice)start=stop+8
  }
  if(banner){
    const bx=stacked?cx:(start+right)/2
    const bw=stacked?sw:right-start
    message(c,g,banner,bx,stacked?bottom-bh/2:mid,bw,bh,!!lesson,btn,!!notice)
  }
}
