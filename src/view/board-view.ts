import type { Game } from '../app'
import { boosters } from '../app'
import {complete} from '../core/rules'
import {layout,type Bounds,type Buttons} from './layout'
import {clamp,glow,gradient,label,ink,leaf,oval,palette,path,rect,seed,star,tau,vertical,type Ctx} from './paint'
import {plant,shelf} from './greenhouse-view'
import {flask} from './flask-view'
import motion from '../config/motion.json'

function coin(c:Ctx,x:number,y:number,r:number,colors:string[]){
  const metallic=vertical(c,y-r,r*2,'#fff2a1','#ffc75a','#ac592b','#ffe18b')
  oval(c,x,y+3,r+1,r+2,'#422c2b',ink,2)
  oval(c,x,y,r,r,metallic,'#392635',2)
  oval(c,x,y,r-4,r-4,vertical(c,y-r,r*2,...colors),'#693727',2)
  c.beginPath();c.arc(x,y,r-6,-2.6,-1.25);c.lineWidth=2.6;c.strokeStyle='#fffed89e';c.stroke()
}
function boostIcon(c:Ctx,i:number,x:number,y:number){
  c.save();c.translate(x,y)
  if(i===0){
    path(c,'M-4 -16L-19 -4L-4 8V1Q13 -2 11 15Q25 -5 -4 -9Z','#fff4ce','#243344',2)
    path(c,'M-13 -4L-8 -8',null,'#ffffff',2)
  }else if(i===1){
    glow(c,0,-4,25,'#ffe35cab')
    path(c,'M-5 8C-5 4 -13 2 -12 -6C-11 -20 11 -20 12 -6C13 2 5 4 5 8Z',vertical(c,-18,25,'#ffffdc','#ffeb4b','#ffb720'),'#603729',2)
    path(c,'M-7 -6Q-7 -10 -3 -11',null,'white',3)
    path(c,'M-1 7L-4 -1L0 1L4 -1L1 7',null,'#b76626',1.6)
    rect(c,-6,8,12,8,3,'#dfedeb',ink,1.7);rect(c,-6,11,12,2,1,'#775249')
    for(let j of [-1,1]){star(c,16*j,-12,4,'#fff7c7');star(c,17*j,2,3,'#fff7c7')}
  }else{
    path(c,'M-10 -13H2V-2L10 11Q12 15 7 15H-15Q-20 15 -18 11L-10 -2Z','#b5fcff','#173940',2.4)
    path(c,'M-11 3Q-7 0 1 3L7 12H-15Z','#278fcc')
    rect(c,-13,-16,18,5,2,'#fffbde',ink,1.9)
    path(c,'M7 -8H19 M13 -14V-2',null,'#134138',7)
    path(c,'M7 -8H19 M13 -14V-2',null,'#fff8d4',4)
  }
  c.restore()
}
function hand(c:Ctx,x:number,y:number,t:number){
  c.save();c.translate(x,y+5*Math.sin(t/230))
  const pulse=(t/1100)%1
  oval(c,0,0,6+pulse*18,6+pulse*18,null,'rgba(255,242,134,'+(1-pulse)+')',2.2)
  c.rotate(-.37);c.scale(.87,.87)
  const glove='M-7 27V3C-7 -5 3 -6 4 2L5 18C7 13 15 14 16 19C20 15 26 19 26 23C31 19 36 24 35 29L33 43L26 55H3Q-2 49 -8 45L-21 32C-26 24 -18 19 -13 23Z'
  path(c,glove,vertical(c,5,48,'#fffdf1','#ffedd0','#eca979'),'#392539',2.8)
  path(c,'M4 17L4 24M16 19L16 25 M26 23L25 28 M-7 26L-5 31',null,'#bb735b',1.8)
  rect(c,0,51,31,11,4,vertical(c,51,12,'#93f5dc','#388678'),ink,2.5)
  star(c,19,56,5,'#fff198');c.restore()
}
function sparkles(c:Ctx,x:number,y:number,p:number){
  if(p<=0||p>=1)return
  for(let i=0;i<9;i++){
    const a=i*tau/9+p*.7,r=(16+32*p)*(1+.26*Math.sin(i*4))
    star(c,x+r*Math.cos(a),y+Math.sin(a)*r-p*19,Math.sin(p*Math.PI)*(3+i%5),i%3?'#ffdb69':'#fffce6')
  }
}
function arrow(c:Ctx,a:Bounds,b:Bounds,t:number){
  const side=b.x>a.x?1:-1
  const ax=a.x+side*a.w*.5,ay=a.y-a.h*.28
  const bx=b.x-side*b.w*.51,by=b.y-b.h*.27
  const cx=(ax+bx)/2,cy=Math.min(ay,by)-42
  c.save();c.setLineDash([5,8]);c.lineDashOffset=-t/48
  c.beginPath();c.moveTo(ax,ay);c.quadraticCurveTo(cx,cy,bx,by)
  c.lineWidth=3;c.strokeStyle='#fff29b';c.stroke();c.setLineDash([])
  c.translate(bx,by);c.rotate(Math.atan2(by-cy,bx-cx))
  path(c,'M-10 -6L0 0L-10 6',null,'#fff29b',3.5);c.restore()
}
function header(c:Ctx,g:Game,w:number,h:number,buttons:Buttons){
  const center=w/2,r=Math.min(w,520)/2,y=h<590?28:36
  const a=center-r+(w<355?45:53),b=center+r-(w<355?28:34)
  const rim=vertical(c,y-21,42,'#ffe8a2','#cb7540','#ffdc7f')
  rect(c,a-40,y-18,80,38,19,'#132e37',ink,6)
  rect(c,a-40,y-18,80,38,19,vertical(c,y-18,36,'#27404a','#102531'),rim,2.2)
  seed(c,a-21,y,1.04)
  label(c,String(g.save.seeds),a+11,y,20,'#fff3c1',40)
  buttons.garden={x:a,y,w:80,h:44}
  const title=g.daily?g.tr('Зелье дня','Daily brew'):g.tr('Уровень ','Level ')+g.level.id
  const max=Math.min(195,w-(w<355?211:244))
  const tx=Math.min(max,title.length*14)
  label(c,title,center,y-1,w<420?23:27,'#fff3c2',max,900,'#132431')
  for(const side of [-1,1]){
    const x=center+side*(tx/2+12)
    if(w>389)star(c,x,y-2,6,'#ffd96a')
  }
  const tough=g.level.difficulty==='hard'||g.level.difficulty==='superhard'
  if(tough&&!g.daily){
    label(c,g.level.difficulty==='hard'?g.tr('Сложный','Hard'):g.tr('Очень сложный','Expert'),center,y+21,14,'#ffcd65',162,800,'#212936')
  }else{
    for(const side of [-1,1])rect(c,center+(side>0?8:-47),y+18,39,1.5,1,'#f6cc7ab8')
    star(c,center,y+19,4.2,'#ffe899')
  }
  coin(c,b,y,22,['#497176','#19404a','#112d37'])
  for(const dx of [-5,5])rect(c,b+dx-2.6,y-8,5.2,16,1.8,'#ffe9a7')
  buttons.pause={x:b,y,w:46,h:46}
  const lx=b-48
  coin(c,lx,y,19,['#625495','#392c68','#171630'])
  label(c,g.tr('EN','RU'),lx,y,14,'#ffedbd',26,900)
  buttons.lang={x:lx,y,w:44,h:44}
}
export function board(c:Ctx,g:Game,w:number,h:number,t:number,btn:Buttons){
  const {board:fs,colors,selected,pouring:p}=g
  if(!fs.length)return
  const {width,plants,potY,potScale,spots,shelves,hits,tools,labels:showLabels}=layout(w,h,fs.length,colors.length)
  const symbols=g.save.settings.symbols||colors.length>=9
  const age=t-g.victory
  const tween=clamp((t-g.started)/motion.transition)
  c.save()
  if(tween<1){c.globalAlpha=.35+.65*tween;c.translate(0,(1-tween)**2*14)}
  shelf(c,w/2,potY,Math.min(width-14,Math.max(104,plants.at(-1)!-plants[0]+90)),true)
  for(let i=0;i<colors.length;i++){
    const id=colors[i],elapsed=t-(g.blooms.get(id)??-Infinity)
    const done=fs.some(f=>f.layers[0]===id&&complete(f))
    const wave=Math.sin(Math.PI*clamp((age-i*550/colors.length)/900))
    plant(c,plants[i],potY-1,potScale,palette[id],done?clamp(elapsed/(motion.stem+motion.bloom)):0,wave)
    sparkles(c,plants[i],potY-64*potScale,elapsed/(motion.stem+motion.bloom))
  }
  for(const s of shelves)shelf(c,s.x,s.y,s.w,h<590||shelves.length===3)
  const passed=p?t-p.start:0
  const progress=clamp((passed-motion.approach)/(motion.pour-motion.approach-motion.return))
  for(let i=0;i<spots.length;i++){
    const b=spots[i],f=fs[i]
    btn['flask'+i]=hits[i]
    oval(c,b.x,b.y+b.h*.5-1,b.w*.6,4,'#1c122c6b')
    if(p?.from===i)continue
    const lift=i===selected?motion.rise*(1-(1-clamp((t-g.selectedAt)/motion.lift))**3):0
    const shake=i===g.shake?Math.sin(tau*2*clamp((t-g.shakenAt)/motion.shake))*motion.shakePx:0
    const completed=t-(g.blooms.get(f.layers[0])??-Infinity)
    const reveal=(t-g.revealedAt)/motion.reveal
    const vol=p?.to===i?f.layers.length+p.count*progress:undefined
    if(selected===i)glow(c,b.x,b.y,b.h*.52,'#f8ca5e52')
    flask(c,p?.to===i?p.next[i]:f,{...b,x:b.x+shake,y:b.y-lift},symbols,{
      volume:vol,selected:i===selected,cork:p?.to===i?0:clamp(completed/motion.cork),
      reveal:g.lastReveal===i&&reveal<1?reveal:undefined
    })
    if(complete(f))sparkles(c,b.x,b.y-b.h*.48,(completed-motion.cork)/motion.spark)
  }
  if(p){
    const a=spots[p.from],b=spots[p.to]
    const dir=b.x>=w/2?1:-1
    const ease=1-(1-Math.min(clamp(passed/motion.approach),clamp((motion.pour-passed)/motion.return)))**2
    const angle=motion.angle*Math.PI/180*dir*ease
    const lip=a.h*.48,tx=b.x-Math.sin(angle)*lip,ty=b.y-b.h*.5+Math.cos(angle)*lip-39
    const x=a.x+(tx-a.x)*ease,y=a.y+(ty-a.y)*ease-motion.rise*(1-ease)*(1-passed/motion.pour)
    if(progress>0&&progress<1){
      const id=fs[p.from].layers.at(-1)!
      const dest=b.y-b.h/2+6,sw=3+Math.sin(progress*Math.PI)*3
      rect(c,b.x-sw/2,dest-45,sw,46,3,palette[id])
      rect(c,b.x-sw/2,dest-44,1.5,39,1,'#fff9d4ac')
      sparkles(c,b.x,dest,progress)
    }
    flask(c,fs[p.from],{...a,x,y},symbols,{angle,volume:fs[p.from].layers.length-p.count*progress})
  }else if((g.hint||g.level.id===1&&g.screen==='play')&&!Number.isFinite(g.victory)){
    const from=g.hint?.from??Math.max(0,selected),to=g.hint?.to??(from?0:1)
    const target=spots[selected===from?to:from]
    if(g.hint||selected!==-1)arrow(c,spots[from],spots[to],t)
    if(g.level.id===1)hand(c,target.x+7,target.y+22,t)
    else {
      const y=target.y-target.h*.5-12+Math.sin(t/165)*4
      star(c,target.x,y,10,'#ffdf69')
      rect(c,target.x-target.w*.5-3,target.y-target.h*.5-3,target.w+6,target.h+6,17,null,'#ffe48c',2.5)
    }
  }
  c.restore()
  header(c,g,w,h,btn)
  const labels=[g.tr('Отмена','Undo'),g.tr('Подсказка','Hint'),g.tr('Колба','Flask')]
  const tones=[['#48babd','#157681','#114055'],['#ffbd56','#e48338','#953831'],['#93d961','#41985f','#165850']]
  for(let i=0;i<3;i++){
    const {x,y,hit}=tools[i],id=boosters[i]
    coin(c,x,y,29,tones[i]);boostIcon(c,i,x,y)
    oval(c,x+21,y-20,11,11,'#ffeab0','#492933',2)
    label(c,String(g.save.boosters[id]||'+'),x+21,y-19,14,'#322531',17,900)
    if(showLabels)label(c,labels[i],x,y+43,14,'#ffecc5',90,700,'#0c202a')
    btn[id]=hit
  }
}
