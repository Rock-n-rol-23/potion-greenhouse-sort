import {Container,Graphics} from 'pixi.js'

/** The same objects are reused for the lifetime of a session. */
export class Fireflies extends Container {
  private lights:Graphics[]=[]
  constructor(){
    super()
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
