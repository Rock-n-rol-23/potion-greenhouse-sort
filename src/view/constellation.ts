import type {PotionLights} from './particles'
import type {Game} from '../app'
import type {Buttons} from './layout'
import {clamp,glow,ink,label,oval,path,palette,rect,star,tau,vertical,type Ctx} from './paint'
import {complete} from '../core/rules'
import {skyLine,skyStar} from './night-sky'
import {moonClock,moonLessonText} from './moon-view'
import motion from '../config/motion.json'
import {calm} from './calm'

type Circle = {x:number,y:number,r:number}
type Node = Circle & {bound?:number,badge?:Circle}

// Give each jewel its own column. Reserve space for the outer badge rim
// and the peak of the ignition animation before adding the wave.
function comboNodes(start:number,stop:number,top:number,bottom:number,count:number){
  const step=Math.min(73,(stop-start)/count)
  const height=bottom-top,gap=2
  const room=(height-gap)/2
  const badge=Math.min(11.5,step*.37,room*.45)
  const bound=Math.min(23,step*.46,room-badge)
  const reach=bound+badge+gap
  const low=top+badge+reach,high=bottom-bound
  const wave=Math.min(height*.17,(high-low)/2)
  return Array.from({length:count},(_,i)=>{
    const x=(start+stop)/2+step*(i-(count-1)/2)
    const y=(low+high)/2+wave*Math.sin(1.3+i*2.35)
    return {x,y,r:bound/1.22,bound,badge:{x,y:y-reach,r:badge}}
  })
}

export function sparkles(c:Ctx,x:number,y:number,p:number,reach=16){
  if(p<=0||p>=1)return
  for(let i=0;i<9;i++){
    const a=i*tau/9+p*.7,r=(reach+32*p)*(1+.26*Math.sin(i*4))
    star(c,x+r*Math.cos(a),y+Math.sin(a)*r-p*19,Math.sin(p*Math.PI)*(3+i%5),i%3?'#ffdb69':'#fffce6')
  }
}

export function traceRoute(c:Ctx,nodes:{x:number,y:number}[],age:number){
  if(age<=0||nodes.length<2)return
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

function number(c:Ctx,badge:Circle,ordinal:number,g:Game,t:number,lights?:PotionLights){
  const broken=g.comboBroken
  const active=!broken&&ordinal===g.comboCount
  const checked=ordinal<g.comboCount
  const {x,y}=badge
  const r=badge.r-1.8
  c.save();c.translate(x,y)
  if(broken)c.globalAlpha*=1-.41*clamp((t-g.comboChangedAt)/motion.shake)
  if(active)lights?.mark(x,y,r)
  if(active)glow(c,0,0,r*2.4,'#ffe68e99')
  const frame=broken?'#b0a5c4':checked?'#bcffdf':active?'#fff5b4':'#c5dbfa'
  const fill=broken?'#302a48':checked?'#157664':active?vertical(c,-r,r*2,'#fff9cb','#ffdb61','#fd991d'):'#27315a'
  oval(c,0,0,r+1.8,r+1.8,ink)
  oval(c,0,0,r,r,fill,frame,1.3)
  if(checked){
    const k=Math.min(1,r/6)
    c.scale(k,k)
    path(c,'M-4 0L-1 3L4 -3',null,'#eaffff',2.5)
  }
  else label(c,String(ordinal+1),0,.3,Math.round(r*1.53),active?'#322435':'#fff3d9',r*1.4,900)
  c.restore()
}

export function ignition(lit:number|undefined,t:number,still:boolean){
  if(lit===undefined||still&&t>=lit)return Infinity
  return t-lit-motion.starFlight
}

export function drawRoute(c:Ctx,g:Game,t:number,nodes:Node[],lights?:PotionLights){
  const targets=g.comboTargets.map(id=>nodes[g.colors.indexOf(id)])
  const still=calm()
  if(g.comboComplete&&targets.length)traceRoute(c,targets,still?Infinity:t-g.comboChangedAt)
  for(let i=0;i<g.colors.length;i++){
    const id=g.colors[i]
    const elapsed=ignition(g.litStars.get(id),t,still)
    const done=elapsed>=0&&g.board.some(f=>f.layers[0]===id&&complete(f))
    const wave=still?0:Math.sin(Math.PI*clamp((t-g.victory-i*550/g.colors.length)/900))
    const {x,y,r,bound}=nodes[i]
    skyStar(c,x,y,r,palette[id],done,clamp(elapsed/motion.ignite),wave,bound)
    if(done)sparkles(c,x,y,elapsed/motion.ignite)
  }
  targets.forEach(({badge},i)=>{if(badge)number(c,badge,i,g,t,lights)})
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

export function comboLayout(w:number,h:number,bottom:number,count:number,moon:boolean,
  banner:'message'|'reward'|undefined){
  const rail=h<520&&w>=480,top=h<590?59:74
  const cx=(w-(rail?88:0))/2,sw=Math.min(528,cx*2-18)
  const left=cx-sw/2,right=cx+sw/2,room=bottom-top
  const stacked=room>=74
  const bh=stacked?clamp(room*.45,39,55):Math.max(32,room)
  // A short display retains the clock to the left of a one-row message.
  const end=banner&&stacked?bottom-bh-5:bottom
  const height=end-top,mid=(top+end)/2
  const mw=!moon?0:!stacked?65:height>82?clamp(sw*.38,138,185):clamp(sw*.44,158,188)
  const clock=moon?{x:left+mw/2,y:mid,w:mw,h:clamp(height-2,30,stacked?106:49)}:undefined
  const start=left+(moon?mw+7:0)
  // The completion animation must stay visible next to the reward in landscape.
  const sideNotice=!stacked&&banner==='reward'
  const stop=sideNotice?right-Math.min(202,(right-start)*.4)-8:right
  const nodes=!banner||stacked||sideNotice?comboNodes(start,stop,top,end,count):[]
  const hit={x:(start+stop)/2,y:mid,w:stop-start,h:Math.max(40,height)}
  const bw=stacked?sw:right-(sideNotice?stop+8:start)
  const box={x:stacked?cx:right-bw/2,y:stacked?bottom-bh/2:mid,w:bw,h:bh}
  return {clock,nodes,hit,box}
}

export function comboStatus(c:Ctx,g:Game,w:number,h:number,t:number,bottom:number,btn:Buttons,lights?:PotionLights){
  const notice=t<g.toastUntil?g.toast:undefined
  const rule=g.comboBanner?g.tr('Собери отмеченные цвета по номерам — получишь искру',
    'Complete the marked colours in number order to earn a spark',
    'Complete as cores marcadas na ordem dos números e ganhe uma faísca'):undefined
  const lesson=moonLessonText(g)
  const banner=notice||rule||lesson
  const kind=notice&&g.comboComplete?'reward':banner?'message':undefined
  const {clock,nodes,hit,box}=comboLayout(w,h,bottom,g.colors.length,!!g.level.moon,kind)
  if(clock){
    moonClock(c,g,clock,t)
    btn.moonRule={...clock,h:Math.max(40,clock.h)}
  }
  if(nodes.length){
    skyLine(c,nodes)
    drawRoute(c,g,t,nodes,lights)
    if(g.comboTargets.length)btn.comboRule=hit
  }
  if(banner)message(c,g,banner,box.x,box.y,box.w,box.h,!!lesson,btn,!!notice)
  return nodes
}
