import type {Game} from '../app'
import {phaseAt,phaseIndex,phaseLength,type MoonPhase} from '../core/moon'
import type {Bounds} from './layout'
import {clamp,glow,ink,label,oval,path,rect,star,vertical,type Ctx} from './paint'
import {pointingHand} from './guide'
import motion from '../config/motion.json'

// The same lunar disc appears on the clock and on both rule cards.
export function moonIcon(c:Ctx,x:number,y:number,r:number,phase:MoonPhase){
  const dark=phase==='new',full=phase==='full'
  c.save();c.translate(x,y);c.scale(r/18,r/18)
  if(full)glow(c,0,0,35,'#ffe984dd')
  oval(c,0,1,19,19,'#12152f')
  oval(c,0,0,17.5,17.5,dark?vertical(c,-18,36,'#393e7c','#161431'):vertical(c,-18,36,'#fffcd5','#ffe68e','#f6ab4e'),
    dark?'#85daff':'#fff3bc',1.8)
  if(phase==='bright')path(c,'M3 -17A17 17 0 0 1 3 17 C12 8 12 -8 3 -17Z','#8b6471')
  for(const [a,b,s] of [[-7,-6,3],[5,7,4],[1,-10,1.7],[-8,5,1.8]]){
    oval(c,a,b+.8,s,s,dark?'#88aeff1d':'#fffce76e')
    oval(c,a,b,s,s,dark?'#14133047':'#dd8e333e')
  }
  if(dark){
    path(c,'M-16 0A16 16 0 0 0 14 8',null,'#d0edff',2)
    star(c,7,-6,3,'#d2f7ff')
  }
  if(full){
    star(c,13,-12,6,'#fffbd2');star(c,-15,8,4,'#fff4a7')
  }
  c.restore()
}

export function moonText(g:Game){
  const tr=(ru:string,en:string,pt:string)=>g.tr(ru,en,pt)
  const moves=g.victory===-Infinity?g.moves:g.moves-1
  const k=moves%(phaseLength*2) // Six icons also show two repeats of the introductory cycle.
  const elapsed=phaseIndex(g.level.moon,moves)%phaseLength,span=phaseLength-elapsed
  const cycle=g.level.moon?.mode==='cycle'
  const title=g.phase==='full'?tr('Полнолуние','Full moon','Lua cheia'):
    g.phase==='new'?tr('Новолуние','New moon','Lua nova'):tr('Светлая луна','Bright moon','Lua clara')
  const n=cycle?span:span===1?phaseLength:span-1
  const turns=n===1?tr('1 ход','1 move','1 jogada'):tr(n+' хода',n+' moves',n+' jogadas')
  const change=tr('через ','in ','em ')+turns
  const repeat=!cycle&&g.phase==='full'
  const next=repeat?tr('Снова полнолуние','Full moon again','Lua cheia de novo'):
    !cycle?tr('Полнолуние','Full moon','Lua cheia'):
    g.phase==='new'?tr('Светлая луна','Bright moon','Lua clara'):tr('Новолуние','New moon','Lua nova')
  const remaining=cycle&&g.phase==='new'&&n>1
  const forecast=remaining?tr('Новолуние: ещё '+turns,'New moon: '+turns+' left','Lua nova: faltam '+turns):next+' '+change
  const detail=remaining?tr('Ещё '+turns,turns+' left','Faltam '+turns):
    repeat?forecast:undefined
  return {k,elapsed,title,n,forecast,next,change,detail,repeat}
}

// On small displays the numeral and the three progress dots stay visible,
// including during a manual hint. More room adds the whole six-move rhythm.
export function moonClock(c:Ctx,g:Game,box:Bounds,t:number){
  const {x,y,w,h}=box,left=x-w/2,top=y-h/2
  const {k,elapsed,title,n,forecast,next,change,detail,repeat}=moonText(g)
  const turn=clamp((t-g.phaseChangedAt)/motion.moonTurn)
  const flash=Math.sin(turn*Math.PI),dark=g.phase==='new',full=g.phase==='full'
  const compact=w<116||h<36,wide=!compact&&h>82
  const r=wide?Math.min(19,h*.175):Math.min(h*.32,15)
  const mx=left+r+(wide?13:6),my=wide?top+r+6:compact?y:y-2
  const edge=dark?'#8bc9ff':full?'#fff2a8':'#f8c46e'
  rect(c,left,top+2,w,h,14,'#100f26',ink,1.5)
  rect(c,left,top,w,h,14,vertical(c,top,h,dark?'#293865':'#41386a','#171836'),edge,1.4)
  c.save()
  c.translate(mx,my)
  if(flash>0){
    glow(c,0,0,r*2.1,'#fff1b68c')
    c.rotate((1-turn)*1.2)
    c.scale(1+flash*.16,1+flash*.16)
  }
  moonIcon(c,0,0,r,g.phase)
  c.restore()
  const cx=(mx+r+left+w-3)/2
  const rhythm=!compact&&h>=46&&(!repeat||wide)
  if(rhythm){
    const stride=Math.min(13,(w-r*2-28)/(phaseLength*2))
    for(let i=0;i<phaseLength*2;i++){
      const phase=phaseAt(g.level.moon,i)
      const u=cx+stride*(i-phaseLength+.5),v=wide?my-5.5:y+h*.31
      if(i===k)oval(c,u,v,5.6,5.6,null,'#ffcf4a',1.6)
      oval(c,u,v,3.1,3.1,phase==='new'?'#121536':'#fff2b1',phase==='new'?'#85ccff':'#fcda72',1)
      if(phase==='bright')oval(c,u+1.4,v,1.9,2.7,'#372d59')
    }
  }
  if(compact){
    label(c,String(n),cx,y-4,Math.min(18,h*.5),'#fff5cf',w-r*2-12)
  }else if(wide){
    const by=top+2*r+16
    label(c,title,x,by,Math.min(17,w/8),edge,w-9)
    if(!repeat&&(w>173||detail)){
      label(c,detail??forecast,x,(by+top+h)/2,14,'#e7f4ff',w-10,600)
    }else{
      label(c,next,x,by+16,13,'#d1e6fa',w-8,600)
      label(c,change,x,by+31,13,'#f2fbff',w-8,700)
    }
  }else if(repeat){
    // Keep both halves of the forecast readable alongside the disc during
    // the two-line lesson, even when the clock is only 37px high.
    const caption=h>=46,space=w-r*2-18
    if(caption)label(c,title,cx,y-15,14,edge,space)
    label(c,next,cx,caption?y:y-7.5,13,caption?'#d1e6fa':edge,space,600)
    label(c,change,cx,caption?y+15:y+7.5,13,'#f2fbff',space,700)
  }else{
    label(c,title,cx,rhythm?y-h*.30:y-9,14,edge,w-r*2-19)
    label(c,detail??forecast,cx,rhythm?y:y+8,13,'#ecfaff',w-r*2-17,600)
  }
  for(let i=0;i<phaseLength;i++){
    const dx=compact||wide?cx:mx,dy=compact?y+h*.25:wide?my+8:my+r+4
    oval(c,dx+(i-(phaseLength-1)/2)*7,dy,2,2,i<elapsed?edge:'#14142b',edge,1)
  }
  if(g.moonLesson==='watch'&&g.level.id===12&&!g.moves&&!g.hint&&!g.pouring){
    pointingHand(c,mx-4,my+r*.25+Math.sin(t/180)*2,.43,.26)
  }
}

export function moonLessonText(g:Game){
  switch(g.moonLesson){
    case 'full': return g.tr('Полнолуние! Скрытые слои видно','Full moon! Hidden layers are visible','Lua cheia! As camadas ocultas estão visíveis')
    case 'soon': return g.tr('Скоро новолуние: успей использовать лунную колбу','New moon soon: use the moon flask now','Lua nova em breve: use o frasco lunar agora')
    case 'closed':return g.tr('Новолуние: лунная колба закрыта. Подожди Светлую луну','New moon: the moon flask is closed. Wait for the bright moon','Lua nova: o frasco lunar está fechado. Espere a lua clara')
    case 'watch':return g.level.id===12?g.tr('Смотри на луну: на третьем ходу будет полнолуние','Watch the moon: move 3 brings the full moon','Olhe a lua: a 3ª jogada traz a lua cheia'):
      g.tr('Следи за луной. В новолуние колба закроется','Watch the moon. The moon flask closes at new moon','Observe a lua. O frasco lunar fecha na lua nova')
  }
}

export function pointAtFlask(c:Ctx,b:Bounds,w:number,t:number){
  const dir=b.x>w/2?-1:1
  const x=b.x+dir*(b.w*.23+Math.sin(t/180)*2)
  const y=b.y-b.h*.39
  c.save();c.translate(x,y);c.scale(dir,1)
  const pulse=t/1100%1
  c.globalAlpha*=1-pulse
  oval(c,0,0,6+12*pulse,6+12*pulse,null,'#ffef9c',2)
  c.restore()
  c.save();c.translate(x,y);c.scale(dir,1)
  pointingHand(c,0,0,clamp(b.w/90,.38,.62),-1.05)
  c.restore()
}
