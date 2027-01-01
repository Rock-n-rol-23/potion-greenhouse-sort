import {Container,Graphics,GraphicsContext} from 'pixi.js'
import motion from '../config/motion.json'

type Point={x:number,y:number}
type Mote={
  shape:Graphics,on:boolean,x:number,y:number,vx:number,vy:number,
  gravity:number,age:number,life:number,size:number,spin:number
}
type Flight={shape:Graphics,on:boolean,key:number,from:Point,to:Point,at:number,tint:number,bend:number}

const starShape=new GraphicsContext()
  .poly([0,-1,.22,-.22,1,0,.22,.22,0,1,-.22,.22,-1,0,-.22,-.22]).fill(0xffffff)
const dropShape=new GraphicsContext().circle(0,0,.5).fill(0xffffff)
const cometShape=new GraphicsContext()
  .circle(0,0,2.1).fill({color:0xffffff,alpha:.13})
  .circle(0,0,1.3).fill({color:0xffffff,alpha:.22})
  .poly([0,-1,.24,-.24,1,0,.24,.24,0,1,-.24,.24,-1,0,-.24,-.24]).fill(0xffffff)
  .circle(0,0,.26).fill(0xfffbe0)
const gold=[0xffe27a,0xfff7d2,0xffc94f]
const unit=(i:number,k:number)=>(i*k)%1
const unitRadius=120

export const tintOf=(hex:string)=>parseInt(hex.slice(1,7),16)

export class Stardust extends Container {
  private stars:Mote[]=[]
  private drops:Mote[]=[]
  private flights:Flight[]=[]
  private last=0
  private seed=1
  constructor(limit=96){
    super()
    const fill=(pool:Mote[],shape:GraphicsContext,count:number)=>{
      for(let i=0;i<count;i++){
        const m={shape:new Graphics(shape),on:false,x:0,y:0,vx:0,vy:0,gravity:0,age:0,life:1,size:1,spin:0}
        m.shape.visible=false
        this.addChild(m.shape);pool.push(m)
      }
    }
    fill(this.stars,starShape,limit);fill(this.drops,dropShape,limit>>1)
    for(let i=0;i<8;i++){
      const shape=new Graphics(cometShape)
      shape.visible=false
      this.addChild(shape)
      this.flights.push({shape,on:false,key:0,from:{x:0,y:0},to:{x:0,y:0},at:0,tint:0,bend:0})
    }
  }
  private random(){
    this.seed=this.seed*16807%2147483647
    return this.seed/2147483647
  }
  private spawn(star:boolean,x:number,y:number,vx:number,vy:number,gravity:number,life:number,size:number,tint:number,delay=0){
    const m=(star?this.stars:this.drops).find(p=>!p.on)
    if(!m)return
    Object.assign(m,{on:true,x,y,vx,vy,gravity,life,size,age:-delay,spin:star?(this.random()-.5)*3:0})
    m.shape.tint=tint
    m.shape.visible=false
  }
  clear(){
    for(const m of [...this.stars,...this.drops]){m.on=false;m.shape.visible=false}
    for(const f of this.flights){f.on=false;f.shape.visible=false}
  }
  splash(x:number,y:number,tint:number,scale:number){
    const side=this.random()<.5?-1:1
    this.spawn(false,x+side*3*scale,y,side*(20+70*this.random())*scale,-(70+90*this.random())*scale,520*scale,
      340+140*this.random(),(2.6+2.6*this.random())*scale,tint)
    if(this.random()<.4)this.spawn(true,x,y,(this.random()-.5)*90*scale,-(40+70*this.random())*scale,90,
      420,(4+3*this.random())*scale,gold[1])
  }
  burst(x:number,y:number,tint:number,scale:number){
    for(let i=0;i<14;i++){
      const a=-Math.PI*(.08+.84*unit(i+.5,1/14))+(this.random()-.5)*.3
      const v=(120+170*this.random())*scale
      this.spawn(true,x,y,Math.cos(a)*v,Math.sin(a)*v,260*scale,520+260*this.random(),(4+5*this.random())*scale,
        i%3?gold[i%gold.length]:tint)
    }
    for(let i=0;i<8;i++){
      const a=-Math.PI*(.15+.7*this.random()),v=(90+150*this.random())*scale
      this.spawn(false,x,y,Math.cos(a)*v,Math.sin(a)*v,560*scale,420+160*this.random(),(3+3*this.random())*scale,tint)
    }
  }
  fly(key:number,from:Point,to:Point,at:number,tint:number){
    const f=this.flights.find(p=>!p.on)
    if(!f)return
    Object.assign(f,{on:true,key,from,to,at,tint,bend:(to.x>=from.x?-1:1)*Math.min(70,Math.hypot(to.x-from.x,to.y-from.y)*.22)})
    f.shape.tint=tint;f.shape.visible=false
  }
  cancel(key:number){
    for(const f of this.flights)if(f.key===key){f.on=false;f.shape.visible=false}
  }
  shower(from:Point,w:number,h:number,tints:number[],scale:number){
    const down=from.y<h*.5?1:-1
    for(let i=0;i<34;i++){
      const a=Math.PI*(.56+.5*this.random())
      const v=(150+330*this.random())*scale
      const tint=i%4===0&&tints.length?tints[(i>>2)%tints.length]:gold[i%gold.length]
      this.spawn(true,from.x+(this.random()-.5)*20,from.y+(this.random()-.5)*20,
        Math.cos(a)*v*Math.min(1.5,Math.max(.8,w/520)),Math.sin(a)*v*down,190*scale,
        1300+700*this.random(),(6+8*this.random())*scale,tint,i*46)
    }
  }
  tick(t:number){
    const dt=Math.min(50,Math.max(0,t-this.last))/1000
    this.last=t
    for(const f of this.flights){
      if(!f.on)continue
      const q=(t-f.at)/motion.starFlight
      if(q<0)continue
      if(q>=1){
        f.on=false;f.shape.visible=false
        for(let i=0;i<7;i++){
          const a=i*Math.PI*2/7+this.random(),v=60+80*this.random()
          this.spawn(true,f.to.x,f.to.y,Math.cos(a)*v,Math.sin(a)*v,0,420+120*this.random(),4+3*this.random(),i%2?f.tint:gold[1])
        }
        continue
      }
      const e=q*q*(3-2*q),arc=4*e*(1-e)
      const dx=f.to.x-f.from.x,dy=f.to.y-f.from.y,length=Math.hypot(dx,dy)||1
      const x=f.from.x+dx*e-dy/length*f.bend*arc,y=f.from.y+dy*e+dx/length*f.bend*arc
      f.shape.visible=true
      f.shape.position.set(x,y)
      f.shape.scale.set(7+6*Math.sin(Math.PI*q))
      f.shape.rotation=q*5
      this.spawn(true,x,y,(this.random()-.5)*36,(this.random()-.5)*36+18,0,300+120*this.random(),2.5+2.5*this.random(),
        this.random()<.5?f.tint:gold[1])
    }
    for(const pool of [this.stars,this.drops])for(const m of pool){
      if(!m.on)continue
      m.age+=dt*1000
      if(m.age<0)continue
      if(m.age>=m.life){m.on=false;m.shape.visible=false;continue}
      m.vy+=m.gravity*dt
      m.x+=m.vx*dt;m.y+=m.vy*dt
      const q=m.age/m.life
      m.shape.visible=true
      m.shape.position.set(m.x,m.y)
      m.shape.alpha=Math.min(1,m.age/70)*(1-q*q)
      m.shape.scale.set(m.size*(pool===this.stars?.72+.28*Math.sin(m.age/85+m.spin*9):1-.35*q))
      m.shape.rotation=m.spin*q
    }
  }
}

export class MoonLight extends Container {
  private halo=new Graphics()
  private rays=new Graphics()
  private rings=[0,1].map(()=>new Graphics().circle(0,0,unitRadius).stroke({width:unitRadius*.03,color:0xfff3b8}))
  private pulseAt=-Infinity
  private winAt=-Infinity
  constructor(){
    super()
    for(let i=0;i<14;i++)this.halo.circle(0,0,unitRadius*(1-i/14)).fill({color:0xffd98a,alpha:.018+.0015*i})
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,b=a+.035,c=a-.035,near=unitRadius*1.14,far=unitRadius*(i%2?1.7:2.2)
      this.rays.poly([Math.cos(c)*near,Math.sin(c)*near,Math.cos(a)*far,Math.sin(a)*far,Math.cos(b)*near,Math.sin(b)*near])
        .fill({color:0xfff2b4,alpha:.42})
    }
    this.halo.blendMode=this.rays.blendMode='add'
    this.addChild(this.halo,this.rays,...this.rings)
    this.visible=false
  }
  pulse(at:number){this.pulseAt=Math.max(this.pulseAt,at)}
  celebrate(at:number){this.winAt=at}
  rest(){this.pulseAt=this.winAt=-Infinity}
  tick(t:number,x:number,y:number,r:number,still:boolean){
    const a=(t-this.pulseAt)/motion.moonPulse,b=t-this.winAt
    const pulse=a>=0&&a<1?Math.sin(Math.PI*a):0
    const bloom=b<0||b>=motion.moonBloom?0:Math.min(1,b/260,(motion.moonBloom-b)/900)
    this.visible=pulse>0||bloom>0
    if(!this.visible)return
    this.position.set(x,y)
    const k=r/unitRadius
    const breath=still?0:.05*Math.sin(t/230)*bloom
    this.halo.alpha=Math.min(1,.6*pulse+bloom)
    this.halo.scale.set(k*(still?2.5:2+.4*pulse+.9*bloom+breath))
    this.rays.visible=!still&&bloom>0
    this.rays.alpha=bloom
    this.rays.rotation=t*.00022
    this.rays.scale.set(k*(.92+.12*bloom+breath))
    this.rings.forEach((ring,i)=>{
      const q=i?(b-380)/900:bloom?b/900:a
      ring.visible=!still&&q>=0&&q<1&&(i===0||bloom>0)
      if(!ring.visible)return
      ring.scale.set(k*(1.05+(bloom?1.9:1.1)*(1-(1-q)**2)))
      ring.alpha=(1-q)*.6
    })
  }
}
