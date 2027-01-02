import type {PotionLights} from './particles'
import type { Game } from '../app'
import { boosters } from '../app'
import {complete} from '../core/rules'
import {layout,type Bounds,type Buttons} from './layout'
import {drawGuide,guideHits,guidePlan} from './guide'
import {guideBanner} from './guide-banner'
import {drawRoute,sparkles,comboStatus,traceRoute} from './constellation'
import {calm} from './calm'
import {pointAtFlask} from './moon-view'
import {clamp,glow,label,ink,oval,palette,path,rect,spark,star,tau,vertical,type Ctx} from './paint'
import {skyRoute,shelf} from './night-sky'
import {flask,keyDrop} from './flask-view'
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
function header(c:Ctx,g:Game,w:number,h:number,buttons:Buttons,hover?:string){
  const center=w/2,r=Math.min(w,520)/2,y=h<590?28:36
  const a=center-r+(w<355?45:53),b=center+r-(w<355?28:34)
  const rim=vertical(c,y-21,42,'#ffe8a2','#cb7540','#ffdc7f')
  if(hover==='observatory')glow(c,a,y,58,'#ffe9a766')
  if(hover==='pause')glow(c,b,y,38,'#ffe9a766')
  if(hover==='lang')glow(c,b-48,y,34,'#ffe9a766')
  rect(c,a-40,y-18,80,38,19,'#201947',ink,6)
  rect(c,a-40,y-18,80,38,19,vertical(c,y-18,36,'#443473','#1b133b'),rim,2.2)
  spark(c,a-21,y,1.04)
  label(c,String(g.save.sparks),a+11,y,20,'#fff3c1',40)
  buttons.observatory={x:a,y,w:80,h:44}
  const title=g.daily?g.tr('Зелье дня','Daily brew','Poção do dia'):g.tr('Уровень ','Level ','Nível ')+g.level.id
  const max=Math.min(195,w-(w<355?211:244))
  const tx=Math.min(max,title.length*14)
  label(c,title,center,y-1,w<420?23:27,'#fff3c2',max,900,'#132431')
  for(const side of [-1,1]){
    const x=center+side*(tx/2+12)
    if(w>389)star(c,x,y-2,6,'#ffd96a')
  }
  const tough=g.level.difficulty==='hard'||g.level.difficulty==='superhard'
  if(tough&&!g.daily){
    label(c,g.level.difficulty==='hard'?g.tr('Сложный','Hard','Difícil'):g.tr('Очень сложный','Expert','Muito difícil'),center,y+21,14,'#ffcd65',162,800,'#212936')
  }else{
    for(const side of [-1,1])rect(c,center+(side>0?8:-47),y+18,39,1.5,1,'#f6cc7ab8')
    star(c,center,y+19,4.2,'#ffe899')
  }
  coin(c,b,y,22,['#497176','#19404a','#112d37'])
  for(const dx of [-5,5])rect(c,b+dx-2.6,y-8,5.2,16,1.8,'#ffe9a7')
  buttons.pause={x:b,y,w:46,h:46}
  // No switch where the portal fixes the language.
  if(g.platform.lockedLang)return
  const lx=b-48
  coin(c,lx,y,19,['#625495','#392c68','#171630'])
  label(c,g.tr('RU','EN','PT'),lx,y,14,'#ffedbd',26,900)
  buttons.lang={x:lx,y,w:44,h:44}
}
export const lessonSkyRoom=44
export function victoryTrace(victory:number,t:number,still:boolean){
  if(victory===-Infinity||t<victory)return 0
  return still?Infinity:t-victory-motion.starFlight
}
export type Stage={spots:Bounds[],nodes:{x:number,y:number,r:number}[]}
export function board(c:Ctx,g:Game,w:number,h:number,t:number,btn:Buttons,lights?:PotionLights,hover?:string):Stage|undefined{
  const {board:fs,colors,selected,pouring:p}=g
  if(!fs.length)return
  const still=calm()
  const extraStatus=!!g.level.moon||g.level.id===4&&!!g.comboTargets.length
  const {stars,guideBottom,starScale,spots,shelves,hits,tools,labels:showLabels,lowSky}=layout(w,h,fs.length,colors.length,extraStatus)
  const symbols=g.showSymbols
  const elapsed=clamp((t-g.phaseChangedAt)/motion.moonVeil)
  const visibility=(phase:'new'|'full')=>(g.phase===phase?elapsed:0)+(g.previousPhase===phase?1-elapsed:0)
  const moonLight=visibility('full'),moonLid=visibility('new')
  const tween=clamp((t-g.started)/motion.transition)
  c.save()
  if(tween<1){c.globalAlpha=.35+.65*tween;c.translate(0,(1-tween)**2*14)}
  if(tween<1)lights=undefined
  const guide=g.guideMove
  const rise=motion.rise*(1-(1-clamp((t-g.selectedAt)/motion.lift))**3)
  const plan=guide?guidePlan(spots,guide,guideBottom,selected===guide.from?rise:0):undefined
  if(guide&&plan)guideHits(btn,hits,guide,plan)
  const firstSky=!g.daily&&g.level.id<=3
  const lessonSky=g.teaching&&lowSky.bottom-lowSky.top>=lessonSkyRoom
  let nodes:{x:number,y:number,r:number}[]=[]
  if(guide&&plan&&(!g.moonLesson||g.hint)){
    guideBanner(c,g,w,h,btn,guideBottom,t<g.toastUntil?g.toast:undefined,t)
  }else if(g.level.moon||g.comboTargets.length){
    nodes=comboStatus(c,g,w,h,t,guideBottom,btn,lights)
  }else {
    // Use free space above the flasks. On short boards the message temporarily
    // replaces the constellation, keeping the necks and the tool rail visible.
    const top=h<590?59:74
    const first=spots[0].y-spots[0].h/2-motion.rise
    const room=first-guideBottom>=62
    if(t<g.toastUntil){
      const rail=h<520&&w>=480
      const cx=w/2-(rail?36:0),tw=Math.min(396,w-(rail?104:16))
      const cy=room?(guideBottom+first)/2:(top+guideBottom)/2
      rect(c,cx-tw/2,cy-18,tw,36,18,'#211944','#fbce75',1.5)
      label(c,g.toast,cx,cy,16,'#fff4dc',tw-16,700)
    }
    if(!lessonSky&&(room||t>=g.toastUntil)){
      // Each completed colour lights one point in this level's constellation.
      nodes=skyRoute(c,stars,guideBottom,h,starScale)
      drawRoute(c,g,t,nodes)
    }
  }
  if(lessonSky){
    nodes=skyRoute(c,stars,lowSky.bottom,h,starScale,lowSky.top)
    drawRoute(c,g,t,nodes)
  }
  if(firstSky)traceRoute(c,nodes,victoryTrace(g.victory,t,still))
  for(const s of shelves)shelf(c,s.x,s.y,s.w,h<590||shelves.length===3)
  const passed=p?t-p.start:0
  const progress=clamp((passed-motion.approach)/(motion.pour-motion.approach-motion.return))
  // Unlocking is immediate in the rules. Reuse the completion clock so
  // undo, restart and resize cannot leave a stray curtain or a flying drop.
  const flights:{from:number,to:number,color:number,progress:number}[]=[]
  for(let i=0;i<spots.length;i++){
    const b=spots[i],f=fs[i]
    btn['flask'+i]??=hits[i]
    oval(c,b.x,b.y+b.h*.5-1,b.w*.6,4,'#1c122c6b')
    if(p?.from===i)continue
    const lift=i!==selected?0:plan&&guide?.from===i?b.y-plan.from.box.y:rise
    const q=clamp((t-g.shakenAt)/motion.shake)
    const shake=i===g.shake?Math.sin(tau*2*q)*motion.shakePx*(1-q):0
    const completed=t-(g.litStars.get(f.layers[0])??-Infinity)
    const reveal=(t-g.revealedAt)/motion.reveal
    const vol=p?.to===i?f.layers.length+p.count*progress:undefined
    let opening
    const key=g.level.flasks[i]?.curtain
    if(key&&!f.curtain&&selected!==i&&p?.to!==i){
      const age=t-(g.litStars.get(key)??-Infinity)
      if(age<motion.dropFlight+motion.curtainOpen){
        opening={color:key,progress:clamp((age-motion.dropFlight)/motion.curtainOpen)}
        const from=fs.findIndex(a=>complete(a)&&a.layers[0]===key)
        if(from>=0&&age<motion.dropFlight)flights.push({from,to:i,color:key,progress:age/motion.dropFlight})
      }
    }
    if(selected===i&&!guide)glow(c,b.x,b.y,b.h*.52,'#f8ca5e52')
    else if(hover==='flask'+i&&!p)glow(c,b.x,b.y,b.h*.5,'#c9ecff36')
    const sealed=completed/motion.sealGlow
    if(sealed>=0&&sealed<1&&complete(f)){
      const fade=(1-sealed)**2
      const alpha=(v:number)=>Math.round(255*v).toString(16).padStart(2,'0')
      glow(c,b.x,b.y,b.h*(.5+.32*sealed),palette[f.layers[0]]+alpha(fade*.62))
      if(!still){
        const pad=3+20*(1-fade)
        rect(c,b.x-b.w/2-pad,b.y-b.h/2-pad,b.w+pad*2,b.h+pad*2,Math.min(22,b.w*.42)+pad*.5,null,'#fff1ae'+alpha(fade*.8),2.5)
      }
    }
    let sx=1,sy=1,hop=0
    if(!still){
      const bump=(age:number,span:number)=>age<=0||age>=span?0:Math.sin(Math.PI*age/span)*(1-age/span)
      const pop=bump(completed,motion.sealPop)*.1+(i===selected?bump(t-g.selectedAt,240)*.05:0)
      const landed=i===g.landed.to?t-g.landed.at:-1
      const squash=landed>=0&&landed<motion.squash?Math.exp(-landed/120)*Math.sin(landed/40):0
      sx=1+pop+.045*squash;sy=1+pop-.07*squash
      const jump=(t-g.victory-120-i*Math.min(70,800/spots.length))/motion.hop
      if(jump>0&&jump<1)hop=Math.sin(Math.PI*jump)*Math.min(18,b.h*.1)
    }
    flask(c,p?.to===i?p.next[i]:f,{...b,x:b.x+shake,y:b.y-lift-hop},symbols,{
      sx,sy,opening,moonLight,moonLid,lights,angle:shake*.014,volume:vol,selected:i===selected&&!guide,cork:p?.to===i?0:clamp(completed/motion.cork),
      reveal:g.lastReveal===i&&reveal<1?reveal:undefined
    })
    if(f.lunar&&g.moonLesson==='soon'&&!p&&!g.hint){
      pointAtFlask(c,{...b,y:b.y-lift},w,t)
    }
    if(complete(f))sparkles(c,b.x,b.y-b.h*.48,(completed-motion.cork)/motion.spark)
  }
  for(const {from,to,color,progress} of flights){
    const a=spots[from],b=spots[to]
    const u=progress*progress*(3-2*progress)
    const x=a.x+(b.x-a.x)*u, start=a.y-a.h*.36
    const y=start+(b.y-start)*u-4*u*(1-u)*Math.min(80,a.h*.58)
    c.save();c.translate(x,y)
    glow(c,0,0,26,'#fff1a6cc')
    keyDrop(c,color,12+12*u,symbols)
    c.restore()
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
    flask(c,fs[p.from],{...a,x,y},symbols,{moonLight,moonLid,angle,volume:fs[p.from].layers.length-p.count*progress})
  }else if(plan&&guide){
    const floor=tools[0].y===tools[1].y?tools[0].hit.y-tools[0].hit.h/2:h
    drawGuide(c,plan,spots,selected===guide.from,floor,t)
  }
  c.restore()
  header(c,g,w,h,btn,hover)
  const labels=[g.tr('Отмена','Undo','Desfazer'),g.tr('Подсказка','Hint','Dica'),g.tr('Колба','Flask','Frasco')]
  const tones=[['#48babd','#157681','#114055'],['#ffbd56','#e48338','#953831'],['#93d961','#41985f','#165850']]
  for(let i=0;i<3;i++){
    const {x,y,hit}=tools[i],id=boosters[i]
    if(hover===id)glow(c,x,y,46,'#ffe9a766')
    coin(c,x,y,29,tones[i]);boostIcon(c,i,x,y)
    oval(c,x+21,y-20,11,11,'#ffeab0','#492933',2)
    if(id==='hint'&&g.hint){
      c.save();c.translate(x+21,y-20)
      path(c,'M-5 0L-1 4L5 -4',null,'#225439',3)
      c.restore()
    }else{
      const unlimited=id==='hint'&&g.teaching
      label(c,unlimited?'∞':String(g.save.boosters[id]||'+'),x+21,y-19,unlimited?18:14,'#322531',17,900)
    }
    if(showLabels)label(c,labels[i],x,y+43,14,'#ffecc5',90,700,'#0c202a')
    btn[id]=hit
  }
  return {spots,nodes}
}
