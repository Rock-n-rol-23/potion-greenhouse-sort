import type {Game} from '../app'
import type {Buttons} from './layout'
import {type Ctx,ink,label,oval,rect,star,vertical} from './paint'

export function guideBanner(c:Ctx,g:Game,w:number,h:number,btn:Buttons,potY:number){
  const move=g.guideMove
  if(!move)return
  const tr=(ru:string,en:string)=>g.tr(ru,en)
  const manual=!!g.hint, ready=g.selected===move.from
  const empty=!g.board[move.to].layers.length
  const title=manual?tr('Подсказка','Hint'):tr('Урок ','Lesson ')+g.level.id+' / 3'
  const rule=manual
    ?empty?tr('В пустую колбу','Pour into an empty flask'):tr('Совмести цвета','Match the colours')
    :g.level.id===1?tr('Собери 4 слоя одного цвета','Collect 4 layers of one colour')
    :g.level.id===2?tr('Сверху нужен тот же цвет','Match the top colours')
    :empty?tr('В пустую можно лить любой цвет','Any colour fits an empty flask')
    :tr('Собери каждый цвет отдельно','Give each colour its own flask')
  const action=ready?tr('Теперь на колбу','Now tap flask'):tr('Нажми на колбу','Tap flask')
  const rail=h<520&&w>=480
  const width=Math.min(w-(rail?108:20),460)
  const left=(w-(rail?88:0)-width)/2,top=h<590?59:73
  const height=Math.min(96,Math.max(32,potY+3-top))
  const mid=top+height/2+Math.max(0,potY-top-height)*.4
  const y=mid-height/2
  const tall=height>=78,small=height<47
  const bw=manual?Math.min(width*.36,126):Math.min(width*.32,110)
  const bx=left+width-bw/2-7,bh=Math.min(height-8,40)
  const tx=left+(width-bw-7)/2,tw=width-bw-22
  rect(c,left, y+2,width,height,16,'#100d23',ink,2)
  rect(c,left,y,width,height,16,vertical(c,y,height,'#343263','#191939'),
    vertical(c,y,height,'#ffeda8','#ab7147','#f7c967'),1.6)
  if(tall){
    const dy=mid-height*.29
    label(c,title,tx,dy,14,'#ffda75',tw-50,800)
    for(const side of [-1,1])star(c,tx+side*58,dy,4,'#ffd56a')
  }
  if(!small)label(c,rule,tx,mid+(tall?-1:-10),tall?15:14,'#cdeeff',tw,600)
  // Draw the numbered badge just like the one above the flask. Unicode
  // circled digits are missing in some of the system fallback fonts.
  const ay=mid+(small?0:tall?height*.27:10),size=tall?19:16,r=tall?11:9
  c.save()
  c.font='800 '+size+'px system-ui, "Segoe UI", Arial, sans-serif'
  const line=Math.min(tw-r*2-7,c.measureText(action).width)
  c.restore()
  label(c,action,tx-r-3,ay,size,'#fffae0',line,800)
  const x=tx+line/2+3
  oval(c,x,ay,r,r,vertical(c,ay-r,2*r,'#fffabd','#ffb831'),'#fff2c8',1)
  label(c,ready?'2':'1',x,ay,size-1,'#23192e',r+2,900)
  const by=mid-bh/2
  rect(c,bx-bw/2,by+2,bw,bh,bh/2,manual?'#a35a22':'#11102c')
  rect(c,bx-bw/2,by,bw,bh,bh/2,
    manual?vertical(c,by,bh,'#fff0a5','#ffbe50'):'#474677',
    manual?'#fff5ba':'#aaaad9',1.2)
  label(c,manual?tr('Сделать ход','Play move'):tr('Пропустить','Skip'),bx,mid,15,
    manual?'#422437':'#faf4ff',bw-13,800)
  btn[manual?'playHint':'skipGuide']={x:bx,y:mid,w:bw+8,h:44}
}
