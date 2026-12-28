import {type Ctx,clamp,cream,gradient,ink,label,leaf,oval,path,rect,seed,star,vertical} from '../view/paint'
import type {Buttons} from '../view/layout'
import motion from '../config/motion.json'

export const dark='#2A2118', teal='#16514b'
type Tone='green'|'gold'|'blue'|'paper'|'muted'
const paints={
  green:['#a7ed73','#5CCB5F','#45af57'],
  gold:['#ffdc72','#F2B544','#e89133'],
  blue:['#a1e9e0','#71d2c5','#49b2b3'],
  paper:['#fffaed','#ffe9ba','#f2cd95'],
  muted:['#e3d6bd','#d4c5ac','#c8b69a']
}
export class Panel{
  readonly scale:number
  readonly y:number
  readonly x:number
  constructor(readonly c:Ctx,readonly buttons:Buttons,w:number,h:number,readonly height:number,title:string,elapsed:number){
    const p=clamp(elapsed/motion.pop)
    const s=this.scale=Math.min(1.14,(w-24)/346,(h-29)/height)
    this.x=w/2;this.y=(h-height*s)/2
    c.save();c.translate(this.x,this.y);c.scale(s,s)
    c.globalAlpha*=.38+p*.62
    c.translate(0,height/2)
    const zoom=1-.10*(1-p)**3+.026*Math.sin(p*Math.PI)
    c.scale(zoom,zoom);c.translate(0,-height/2)
    rect(c,-172,6,344,height,30,'#09162399')
    rect(c,-170,0,340,height,29,vertical(c,0,height,'#fbd77b','#995431','#ffcf6b','#8c4f2e'),ink,3)
    rect(c,-163,7,326,height-14,24,vertical(c,12,height,'#fff8dc','#fff4dc','#f6d49f'),'#734029',2)
    rect(c,-157,13,314,height-26,19,null,'#da9c576e',1.4)
    rect(c,-162,8,324,59,23,vertical(c,6,65,'#397368','#164948','#15343f'),'#522b25',2)
    rect(c,-157,13,314,49,18,null,'#a99d69',1.25)
    for(const side of [-1,1]){
      c.save();c.scale(side,1)
      leaf(c,151,20,-.5,29,'#3c6f40','#acd755')
      leaf(c,150,24,1.15,28,'#22583e','#8ab852')
      star(c,142,37,6,'#ffe082')
      c.restore()
    }
    label(c,title,0,36,title.length>19?21:24,cream,256,900,'#10343c')
  }
  end(){this.c.restore()}
  hit(id:string,x:number,y:number,w:number,h:number){
    this.buttons[id]={x:this.x+x*this.scale,y:this.y+y*this.scale,w:w*this.scale,h:h*this.scale}
  }
  text(text:string,y:number,size=17,color=dark,max=286,weight=700,x=0){
    label(this.c,text,x,y,size,color,max,weight)
  }
  paragraph(text:string,y:number,size=17,max=277){
    const {c}=this
    c.save();c.font='600 '+size+'px system-ui, "Segoe UI", Arial, sans-serif'
    const lines:string[]=[]
    for(const word of text.split(' ')){
      const prev=lines.at(-1)
      if(!prev||c.measureText(prev+' '+word).width>max)lines.push(word)
      else lines[lines.length-1]+=' '+word
    }
    c.restore()
    lines.forEach((line,i)=>this.text(line,y+(i-(lines.length-1)/2)*(size+6),size,dark,max,600))
  }
  button(id:string,text:string,y:number,tone:Tone='green',x=0,w=280,h=47){
    const {c}=this
    const r=Math.min(h*.42,16),left=x-w/2,top=y-h/2
    rect(c,left,top+3,w,h,r,'#a55f39','#593327',2)
    rect(c,left,top,w,h,r,vertical(c,top,h,...paints[tone]),'#57392a',2)
    rect(c,left+3,top+3,w-6,h-6,r-2,null,'#fff5bb99',1.6)
    this.text(text,y, w>175?18:15,tone==='muted'?'#665949':dark,w-18,800,x)
    if(tone!=='muted')this.hit(id,x,y,w,h)
  }
  progress(y:number,got:number,total:number){
    const {c}=this
    rect(c,-125,y-7,250,14,7,'#c49c6b','#72462e',1.5)
    const n=clamp(got/total)*246
    if(n>0)rect(c,-123,y-5,n,10,5,vertical(c,y-5,10,'#b4ed63','#50b559'))
    star(c,120,y,10,'#fff0a0')
  }
  seeds(n:number,y:number,size=1){
    const {c}=this
    c.save();c.translate(0,y);c.scale(size,size)
    rect(c,-46,-17,92,34,17,'#204b44','#d79849',2)
    seed(c,-23,0)
    label(c,'+'+n,12,0,19,'#ffe088',53)
    c.restore()
  }
}
export function treasure(c:Ctx,x:number,y:number){
  c.save();c.translate(x,y)
  oval(c,0,29,55,7,'#884e233b')
  rect(c,-43,-28,86,58,13,vertical(c,-28,58,'#b75632','#8c3e2a','#683535'),ink,2.5)
  const rim=gradient(c,0,-21,0,28,'#ffe17a','#ffae36','#cc7822')
  for(const x of [-34,24])rect(c,x,-28,10,58,3,rim,'#6c3724',2)
  rect(c,-45,-6,90,9,4,rim,'#6c3724',2)
  rect(c,-10,-9,20,21,5,rim,'#683535',2)
  star(c,0,1,8,'#fffbda')
  for(const side of [-1,1])star(c,side*50,-20,8,'#f5ac35')
  c.restore()
}
