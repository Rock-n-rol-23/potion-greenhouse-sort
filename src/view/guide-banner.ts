import type {Game} from '../app'
import {moonClock} from './moon-view'
import type {Buttons} from './layout'
import {type Ctx,ink,label,oval,rect,star,vertical} from './paint'

export function guideBanner(c:Ctx,g:Game,w:number,h:number,btn:Buttons,guideBottom:number,feedback?:string,t=0){
  const move=g.guideMove
  if(!move)return
  const tr=(ru:string,en:string,pt:string)=>g.tr(ru,en,pt)
  const manual=!!g.hint,ready=g.selected===move.from
  const empty=!g.board[move.to].layers.length
  // Pressing Hint in a lesson changes the button, not the learning goal.
  const title=g.teaching?tr('Урок ','Lesson ','Lição ')+g.level.id+'/3':tr('Подсказка','Hint','Dica')
  const rule=!g.teaching
    ?empty?tr('В пустую колбу','Pour into an empty flask','Use um frasco vazio'):tr('Совмести цвета','Match the colours','Combine as cores')
    :g.level.id===1?tr('Собери 4 слоя одного цвета','Collect 4 layers of one colour','Junte 4 camadas da mesma cor')
    :g.level.id===2?tr('Совмести верхние цвета','Match the top colours','Combine as cores do topo')
    :empty?tr('В пустую колбу — любой цвет','An empty flask takes any colour','Frasco vazio aceita qualquer cor')
    :tr('Собери цвета отдельно','Separate the colours','Separe as cores')
  const action=ready?tr('Перелей в колбу','Pour into flask','Despeje no frasco'):tr('Нажми на колбу','Tap flask','Toque no frasco')
  const rail=h<520&&w>=480
  const desktop=w>=550&&h>=590
  const space=Math.min(w-(rail?108:20),desktop?540:512)
  const width=space-(g.level.moon?68:0)
  const left=(w-(rail?88:0)-space)/2,top=h<590?59:73
  const height=Math.min(desktop?124:100,Math.max(32,guideBottom+2-top))
  const mid=top+height/2+Math.max(0,guideBottom-top-height)*.4
  const y=mid-height/2
  if(g.level.moon){
    const box={x:left+width+38,y:mid,w:60,h:Math.min(height,44)}
    moonClock(c,g,box,t)
    btn.moonRule={...box,h:Math.max(40,box.h)}
  }
  const stacked=height>=78,compact=height<48
  const bw=desktop?144:manual?Math.min(width*.36,126):Math.min(width*.32,110)
  const bx=left+width-bw/2-(desktop?14:7),bh=Math.min(height-10,desktop?46:40)
  const tx=(left+bx-bw/2)/2,tw=2*(tx-left)-14
  rect(c,left,y+2,width,height,16,'#100d23',ink,2)
  rect(c,left,y,width,height,16,vertical(c,y,height,'#343263','#191939'),
    vertical(c,y,height,'#ffeda8','#ab7147','#f7c967'),1.6)
  if(feedback){
    label(c,feedback,tx,mid,16,'#fff2b8',tw,700)
  }else if(stacked){
    const dy=mid-height*.29
    label(c,title,tx,dy,desktop?18:14,'#ffda75',tw-38,800)
    for(const side of [-1,1])star(c,tx+side*(desktop?76:58),dy,desktop?5:4,'#ffd56a')
    label(c,rule,tx,mid-1,desktop?20:15,'#cdeeff',tw,600)
  }else if(!compact){
    // Landscape keeps the lesson number and goal together on the first
    // line, leaving the full second line for the currently active step.
    label(c,title+'   ·   '+rule,tx,mid-height*.21,width>=480?16:14,'#ffe3a0',tw,700)
  }
  // Draw the numbered badge just like the one above the flask. Unicode
  // circled digits are missing in some of the system fallback fonts.
  if(!feedback){
    const ay=mid+height*(compact?0:stacked?.28:.2)
    const size=desktop?24:height>=58?19:16,r=desktop?14:size===19?11:9
    c.save()
    c.font='800 '+size+'px system-ui, "Segoe UI", Arial, sans-serif'
    const line=Math.min(tw-r*2-7,c.measureText(action).width)
    c.restore()
    label(c,action,tx-r-3,ay,size,'#fffae0',line,800)
    const x=tx+line/2+3
    oval(c,x,ay,r,r,vertical(c,ay-r,2*r,'#fffabd','#ffb831'),'#fff2c8',1)
    label(c,ready?'2':'1',x,ay,size-1,'#23192e',r+2,900)
  }
  const by=mid-bh/2
  rect(c,bx-bw/2,by+2,bw,bh,bh/2,manual?'#a35a22':'#11102c')
  rect(c,bx-bw/2,by,bw,bh,bh/2,
    manual?vertical(c,by,bh,'#fff0a5','#ffbe50'):'#474677',
    manual?'#fff5ba':'#aaaad9',1.2)
  label(c,manual?tr('Сделать ход','Play move','Fazer jogada'):tr('Пропустить','Skip','Pular'),bx,mid,desktop?18:15,
    manual?'#422437':'#faf4ff',bw-13,800)
  btn[manual?'playHint':'skipGuide']={x:bx,y:mid,w:bw+8,h:Math.max(44,bh)}
}
