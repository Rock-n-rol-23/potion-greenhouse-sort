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
