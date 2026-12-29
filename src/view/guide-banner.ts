import type {Game} from '../app'
import {moonClock} from './moon-view'
import type {Buttons} from './layout'
import {type Ctx,ink,label,oval,rect,star,vertical} from './paint'

// measureText().width is the advance, not the printed bounds. In particular
// the left stroke of a capital J may extend beyond the advance in system-ui.
function fit(c:Ctx,text:string,preferred:number,weight:number,space:number,min=11){
  c.save()
  c.textAlign='center'
  function measure(px:number){
    c.font=weight+' '+px+'px system-ui, "Segoe UI", Arial, sans-serif'
    const m=c.measureText(text)
    const span=Math.max(m.width,2*(m.actualBoundingBoxLeft??0),2*(m.actualBoundingBoxRight??0))
    return {span,width:m.width}
  }
  const first=measure(preferred)
  const size=first.span<=space?preferred:Math.max(min,Math.floor(preferred*space/first.span))
  const {width,span}=size===preferred?first:measure(size)
  c.restore()
  // A very narrow embed may still need Canvas's maxWidth at the minimum size.
  return {size,line:span>space?width*space/span:width}
}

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
  // On phones, put the button next to the title. Both the goal and the
  // current action can then use the entire row, even in Portuguese.
  const topButton=stacked&&height>=90&&width<460&&!feedback
  const bw=desktop?144:manual?Math.min(width*.42,126):Math.min(width*.36,110)
  const bx=left+width-bw/2-(desktop?14:9),bh=topButton?32:Math.min(height-10,desktop?46:40)
  const buttonY=topButton?y+22:mid
  const headerX=(left+bx-bw/2)/2,headerWidth=2*(headerX-left)-22
  const tx=topButton?left+width/2:headerX,tw=topButton?width-22:headerWidth
  const line=(s:string,x:number,y:number,size:number,color:string,w:number,weight:number)=>{
    const font=fit(c,s,size,weight,w)
    label(c,s,x,y,font.size,color,font.line,weight)
  }
  rect(c,left,y+2,width,height,16,'#100d23',ink,2)
  rect(c,left,y,width,height,16,vertical(c,y,height,'#343263','#191939'),
    vertical(c,y,height,'#ffeda8','#ab7147','#f7c967'),1.6)
  if(feedback){
    const words=feedback.split(' ')
    if(height>=46&&fit(c,feedback,16,700,tw).size<13&&words.length>1){
      const split=words.findIndex((_,i)=>words.slice(0,i+1).join(' ').length>=feedback.length/2)
      const cut=Math.max(1,Math.min(words.length-1,split+1))
      line(words.slice(0,cut).join(' '),tx,mid-9,15,'#fff2b8',tw,700)
      line(words.slice(cut).join(' '),tx,mid+9,15,'#fff2b8',tw,700)
    }else line(feedback,tx,mid,16,'#fff2b8',tw,700)
  }else if(stacked){
    const dy=topButton?buttonY:mid-height*.29
    const gap=Math.min(headerWidth/2-6,desktop?76:58)
    line(title,headerX,dy,desktop?18:14,'#ffda75',2*gap-16,800)
    for(const side of [-1,1])star(c,headerX+side*gap,dy,desktop?5:4,'#ffd56a')
    line(rule,tx,topButton?y+height*.56:mid-1,desktop?20:15,'#cdeeff',tw,600)
  }else if(!compact){
    // Landscape keeps the lesson number and goal together on the first
    // line, leaving the full second line for the currently active step.
    line(title+'   ·   '+rule,tx,mid-height*.21,width>=480?16:14,'#ffe3a0',tw,700)
  }
  // Draw the numbered badge just like the one above the flask. Unicode
  // circled digits are missing in some of the system fallback fonts.
  if(!feedback){
    const ay=mid+height*(compact?0:topButton?.30:stacked?.28:.2)
    const size=desktop?24:height>=58?19:16,r=desktop?14:size===19?11:9
    const font=fit(c,action,size,800,tw-r*2-7,desktop?24:height>=58?18:14)
    label(c,action,tx-r-3,ay,font.size,'#fffae0',font.line,800)
    const x=tx+font.line/2+3
    oval(c,x,ay,r,r,vertical(c,ay-r,2*r,'#fffabd','#ffb831'),'#fff2c8',1)
    label(c,ready?'2':'1',x,ay,size-1,'#23192e',r+2,900)
  }
  const by=buttonY-bh/2
  rect(c,bx-bw/2,by+2,bw,bh,bh/2,manual?'#a35a22':'#11102c')
  rect(c,bx-bw/2,by,bw,bh,bh/2,
    manual?vertical(c,by,bh,'#fff0a5','#ffbe50'):'#474677',
    manual?'#fff5ba':'#aaaad9',1.2)
  line(manual?tr('Сделать ход','Play move','Fazer jogada'):tr('Пропустить','Skip','Pular'),bx,buttonY,desktop?18:15,
    manual?'#422437':'#faf4ff',bw-18,800)
  btn[manual?'playHint':'skipGuide']={x:bx,y:buttonY,w:bw+8,h:Math.max(44,bh)}
}
