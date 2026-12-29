import {Container,Graphics} from 'pixi.js'

/** The same objects are reused for the lifetime of a session. */
export class Fireflies extends Container {
  private lights:Graphics[]=[]
  private shooting=new Graphics()
    .poly([0,0,84,-42,4,1]).fill({color:0xffedf9,alpha:.54})
    .circle(0,0,6).fill({color:0x9be5ff,alpha:.22})
    .circle(0,0,2.1).fill({color:0xffffdd})
  private ripples:Graphics[]=[]
  constructor(){
    super()
    this.addChild(this.shooting)
    for(let i=0;i<20;i++){
      const p=new Graphics().ellipse(0,0,10,.93).fill({color:0xffdb87})
      this.ripples.push(p);this.addChild(p)
    }
    for(let i=0;i<58;i++){
      const p=new Graphics()
        .circle(0,0,12).fill({color:0xffd258,alpha:.055})
        .circle(0,0,7).fill({color:0xffe66f,alpha:.14})
        .circle(0,0,3.7).fill({color:0xffea69,alpha:.32})
        .circle(0,0,1.8).fill({color:0xfffca2})
      this.lights.push(p);this.addChild(p)
    }
  }
  tick(t:number,w:number,h:number){
    const wide=w>=820&&w/h>.93
    const progress=t%9800/1450
    this.shooting.visible=progress<1
    if(progress<1){
      this.shooting.position.set(w*.72-progress*h*.38,h*(.045+.19*progress))
      this.shooting.alpha=Math.sin(progress*Math.PI)*.86
      this.shooting.scale.set(Math.min(1,h/660))
    }
    for(let j=0;j<this.ripples.length;j++){
      const p=this.ripples[j],phase=t/780+j*17
      p.position.set(w*((wide?.813:.84)+.051*Math.sin(j*7.82))+4*Math.cos(phase),h*((wide?.618:.529)+.008*j))
      p.alpha=(wide?.55:.25)*(.5+.5*Math.sin(phase))
      p.scale.x=(.55+.32*Math.cos(phase*.55))*Math.min(w/610,1.6)
    }
    for(let i=0;i<this.lights.length;i++){
      const p=this.lights[i]
      p.visible=i<w/16
      if(!p.visible)continue
      const phase=t*.001+i*3
      p.x=w*(.02+.96*(i*.618033%1))+16*Math.sin(phase*.47)
      p.y=h*(.13+.81*(i*.73837%1))+18*Math.cos(phase*.67)
      p.alpha=.4+.38*Math.sin(phase*1.4)
      p.scale.set(.46+.68*(i*.351%1))
    }
  }
}

/** Tiny foreground effects share the Pixi ticker. Idle frames only move
 * these pooled shapes, never repaint or upload the board texture. */
export class PotionLights extends Container {
  private pool: {spark:Graphics,phase:number,size:number}[]=[]
  private used=0
  private pulse=new Graphics().circle(0,0,1).stroke({width:.14,color:0xffea86})
  constructor(){super();this.addChild(this.pulse)}
  reset(){
    this.pulse.visible=false
    for(let i=0;i<this.used;i++)this.pool[i].spark.visible=false
    this.used=0
  }
  mark(x:number,y:number,r:number){
    this.pulse.visible=true
    this.pulse.position.set(x,y)
    this.pulse.scale.set(r+1)
  }
  place(x:number,y:number,w:number,h:number,top:number){
    for(let j=0;j<3;j++){
      if(this.used===this.pool.length){
        const spark=new Graphics().poly([0,-1,.2,-.19,1,0,.2,.19,0,1,-.2,.19,-1,0,-.2,-.19]).fill(0xffffe0)
        this.addChild(spark)
        this.pool.push({spark,phase:0,size:0})
      }
      const p=this.pool[this.used++]
      p.phase=x*.05+y*.08+j*2.19
      p.size=Math.min(w/50,h/160)*(j===0?4.5:3.6)
      p.spark.visible=true
      p.spark.position.set(x+(j===1?-12:j===0?10:13)*w/50,y+(top+7+j*7.5)*h/160)
    }
  }
  tick(t:number){
    if(this.pulse.visible)this.pulse.alpha=.5+.5*Math.sin(t/270)
    for(let i=0;i<this.used;i++){
      const p=this.pool[i],strength=.5+.5*Math.sin(t/610+p.phase)
      p.spark.scale.set(p.size*(.3+.7*strength))
      p.spark.alpha=.28+.72*strength
    }
  }
}
