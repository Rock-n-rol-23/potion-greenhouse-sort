import {amount, canSelect, complete, pour, won} from '../core/rules'
import type {Language} from '../core/language'
import type {Flask} from '../core/state'
import {flask} from '../view/flask-view'
import type {Buttons} from '../view/layout'
import {type Ctx, clamp, glow, ink, oval, palette, path, rect, star, vertical} from '../view/paint'
import {Panel, teal} from './widgets'

const lessons = [
  [[2,2], [2,2]],
  [[4,4,2,2], [2,2], [4,4]],
  [[2,2,4,4], [4,4,2,2], []]
]
function setup(index:number):Flask[] {
  return lessons[index].map(layers=>({capacity:4,layers:layers.slice()}))
}

type Feedback = 'empty'|'sealed'|'blocked'|'full'|'different'
type Transfer = {from:number, to:number, source:Flask, count:number, at:number}

// An independent table. An equivalent move from the other side is always valid.
export class Practice {
  step=0
  board=setup(0)
  selected=-1
  feedback?:Feedback
  transfer?:Transfer

  get solved(){return won(this.board)}
  get finished(){return this.solved && this.step===lessons.length-1}

  private destination(from:number){
    return this.board.findIndex((_,to)=>amount(this.board,from,to)>0)
  }
  get guide(){
    if(this.selected>=0)return this.destination(this.selected)
    return this.board.findIndex((_,i)=>this.destination(i)>=0)
  }

  act(id:string){
    if(id==='practiceReset'||id==='practiceAgain'||id==='practiceNext'){
      if(id==='practiceNext'){
        if(!this.solved||this.finished)return
        this.step++
      }
      if(id==='practiceAgain')this.step=0
      this.board=setup(this.step)
      this.selected=-1
      this.feedback=undefined
      this.transfer=undefined
      return
    }
    const match=/^practice([0-2])$/.exec(id)
    if(!match||this.solved)return
    const i=Number(match[1]), target=this.board[i]
    if(!target)return
    this.feedback=undefined
    this.transfer=undefined
    if(i===this.selected){this.selected=-1;return}
    if(this.selected<0){
      if(!canSelect(target))this.feedback=complete(target)?'sealed':'empty'
      else if(this.destination(i)<0)this.feedback='blocked'
      else this.selected=i
      return
    }
    const from=this.selected, count=amount(this.board,from,i)
    if(!count){
      this.feedback=complete(target)?'sealed':target.layers.length===target.capacity?'full':'different'
      return
    }
    this.transfer={from,to:i,source:this.board[from],count,at:performance.now()}
    this.board=pour(this.board,from,i)
    this.selected=-1
  }
}

type Translate = (ru:string,en:string,pt:string)=>string

function instruction(p:Practice,tr:Translate){
  if(p.finished)return [
    tr('Все три урока пройдены!','All three lessons complete!','Você concluiu as 3 lições!'),
    tr('За победы получай искры. Зажигай ими звёзды в обсерватории.','Win levels to earn sparks. Light up stars in the observatory.','Ganhe faíscas a cada vitória e acenda estrelas no observatório.')
  ]
  if(p.solved)return [
    tr('Отлично получилось!','Nicely done!','Muito bem!'),
    p.step===0?tr('Четыре слоя одного цвета заполняют колбу. Пробка появится сама.','Four layers of one colour fill a flask. The cork pops in by itself.','Com quatro camadas da mesma cor, o frasco se fecha sozinho.')
      :tr('Оба цвета собраны. Дальше попробуем освободить место.','Both colours are sorted. Next, let’s make room for a pour.','Você separou as duas cores. Agora vamos abrir espaço.')
  ]
  const tip=[
    tr('Собери четыре синих слоя в одной колбе.','Bring all four blue layers together in one flask.','Junte as quatro camadas azuis em um só frasco.'),
    tr('Переливается верхний цвет. Он должен совпадать в обеих колбах.','Only the top colour moves. Match the top colours in both flasks.','Só a cor de cima se move. Combine as cores do topo.'),
    tr('В пустую колбу можно лить любой цвет. Раздели два зелья.','An empty flask takes any colour. Separate the two potions.','Um frasco vazio aceita qualquer cor. Separe as duas poções.')
  ][p.step]
  const feedback={
    empty:tr('Эта колба пустая. Выбери колбу с зельем.','This flask is empty. Pick one with potion in it.','Este frasco está vazio. Escolha um com poção.'),
    sealed:tr('Пробка означает, что зелье готово. Попробуй другую колбу.','A cork means the potion is ready. Try another flask.','A rolha indica que a poção está pronta. Tente outro frasco.'),
    blocked:tr('Для этого зелья пока нет места. Начни с колбы под стрелкой.','There’s no room for this potion yet. Start with the flask under the arrow.','Falta espaço para esta poção. Comece pelo frasco indicado.'),
    full:tr('Здесь нет места. Выбери колбу под стрелкой.','This flask is full. Try the one under the arrow.','Este frasco está cheio. Tente o que a seta indica.'),
    different:tr('Сверху разные цвета. Найди колбу с таким же верхним слоем.','The top colours are different. Look for a matching top layer.','As cores do topo não combinam. Tente outro frasco.')
  }
  const action=p.selected<0?tr('Выбери колбу','Pick a flask','Escolha um frasco')
    :p.board[p.guide]?.layers.length?tr('Нажми на тот же цвет','Tap the matching colour','Toque na mesma cor')
    :tr('Нажми на пустую колбу','Tap the empty flask','Toque no frasco vazio')
  return [action,p.feedback?feedback[p.feedback]:tip]
}

export function drawPractice(c:Ctx,p:Practice,lang:Language,w:number,h:number,t:number,elapsed:number,buttons:Buttons){
  const tr:Translate=(ru,en,pt)=>lang==='pt-BR'?pt:lang==='ru'?ru:en
  const title=tr('Практика','Practice','Prática')+'   '+(p.step+1)+' / '+lessons.length
  const panel=new Panel(c,buttons,w,h,463,title,elapsed,267)
  const guide=p.guide, transfer=p.transfer
  const progress=transfer?clamp((t-transfer.at)/340):1
  const x=(i:number)=>(i-(p.board.length-1)/2)*88

  rect(c,-137,76,274,181,18,vertical(c,76,181,'#1a2549','#26526c','#183942'),'#a46c44',2)
  rect(c,-122,238,244,8,4,vertical(c,238,8,'#edbd72','#8d4b36'),ink,1.6)
  for(let i=0;i<12;i++){
    const a=2+Math.sin(i+t/430)
    star(c,-125+i*22.6,90+(i*59)%127,a,'#ffefb578')
  }
  for(const [i,f] of p.board.entries()){
    const selected=i===p.selected, y=179-(selected?10:0)
    const source=i===transfer?.from && progress<1
    const volume=source?transfer.source.layers.length-progress*transfer.count
      :i===transfer?.to?f.layers.length-(1-progress)*transfer.count:f.layers.length
    oval(c,x(i),238,25,4,'#0a163a70')
    if(i===guide)glow(c,x(i),y,71,'#73f9ee55')
    flask(c,source?transfer.source:f,{x:x(i),y,w:42,h:118},true,{selected,volume})
    if(!p.solved)panel.hit('practice'+i,x(i),168,84,166)
    if(complete(f)&&progress===1){
      for(const side of [-1,1])star(c,x(i)+side*22,110+side*8,5+Math.sin(t/210),'#ffdf69')
    }
  }

  if(transfer&&progress<1){
    const {from,to,source}=transfer
    const dx=x(to)-x(from)
    for(let j=2;j>=0;j--){
      const u=clamp(progress*1.2-j*.1)
      const px=x(from)+dx*u, py=121-36*Math.sin(Math.PI*u)
      oval(c,px,py,6-j,7-j,palette[source.layers.at(-1)!],'#fff8d8',1.25)
    }
  }else if(guide>=0){
    c.save()
    c.translate(x(guide),98+Math.sin(t/195)*4)
    path(c,'M-6 -11H6V-2H14L0 12L-14 -2H-6Z',p.selected<0?'#ffdb63':'#87f9c7',ink,2)
    path(c,'M-3 -8H3',null,'#fff7d9',2)
    c.restore()
  }

  panel.right()
  const [action,tip]=instruction(p,tr)
  panel.text(action,292,20,p.feedback?'#8b4029':teal,268,800)
  panel.paragraph(tip,345,16,266)
  if(p.solved&&!p.finished){
    panel.button('practiceNext',tr('Дальше','Next','Próximo'),411,'green',-69,128,49)
    panel.button('close',tr('Назад','Back','Voltar'),411,'paper',69,128,49)
  }else{
    panel.button(p.finished?'practiceAgain':'practiceReset',tr('Заново','Restart','Reiniciar'),411,'paper',-69,128,49)
    panel.button('close',p.finished?tr('Готово','Done','Concluir'):tr('Назад','Back','Voltar'),411,p.finished?'green':'blue',69,128,49)
  }
  panel.end()
}
