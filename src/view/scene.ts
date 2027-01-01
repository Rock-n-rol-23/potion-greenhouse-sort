import {Application,CanvasSource,Graphics,Sprite,Texture} from 'pixi.js'
import type {Game} from '../app'
import {scenery,moonSpot} from './night-sky'
import {Fireflies,PotionLights} from './particles'
import {MoonLight,Stardust,tintOf} from './stardust'
import {board,type Stage} from './board-view'
import {calm} from './calm'
import {complete} from '../core/rules'
import {clamp,palette} from './paint'
import {drawUI} from '../ui/screens'
import type {Buttons} from './layout'
import motion from '../config/motion.json'

// Procedural Pixi textures. The scenery is redrawn on resize or chapter change, and only
// the centre strip of the screen needs new pixels during a move.
class Surface extends Sprite {
  private source:CanvasSource
  readonly ctx:CanvasRenderingContext2D
  constructor(){
    const source=new CanvasSource({resource:document.createElement('canvas')})
    super(new Texture({source,dynamic:true}))
    this.source=source;this.ctx=source.context2D
  }
  fit(w:number,h:number,density:number,offset=0){
    this.source.resize(w,h,density);this.texture.update()
    this.x=offset;this.ctx.setTransform(density,0,0,density,0,0)
  }
  refresh(){this.source.update()}
}

export class Scene{
  private sky=new Surface()
  private lights=new Fireflies()
  private moon=new MoonLight()
  private field=new Surface()
  private sparkle=new PotionLights()
  private shadow=new Graphics()
  private dust=new Stardust()
  private stage?:Stage
  private seals=new Map<number,number>()
  private lastVictory=-Infinity
  private lastLevel?:Game['level']
  private lastDrop=0
  private hover=''
  private pointed=false
  private wasHome=false
  private ui=new Surface()
  private chapter=-1
  private w=0
  private h=0
  private width=0
  private offset=0
  private dirty=true
  private paintUntil=0
  private overlayUntil=0
  private showingNotice=false
  private lastField=0
  private lastBanner=false
  private lastScreen=''
  private lastBoard:Game['board']=[]
  private lastUI=0
  private lastSelection=-1
  private view:Buttons={}
  constructor(private app:Application,private g:Game){
    app.stage.addChild(this.sky,this.lights,this.moon,this.field,this.sparkle,this.shadow,this.dust,this.ui)
    const canvas=app.canvas as HTMLCanvasElement
    canvas.setAttribute('aria-label',document.title)
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    const target=(e:PointerEvent)=>{
      const {left,top,width,height}=canvas.getBoundingClientRect()
      const px=(e.clientX-left)*this.w/width,py=(e.clientY-top)*this.h/height
      return Object.keys(g.buttons).find(id=>{
        const b=g.buttons[id]
        return Math.abs(b.x-px)<=b.w/2&&Math.abs(b.y-py)<=b.h/2
      })
    }
    const point=(id='')=>{
      canvas.style.cursor=id?'pointer':'default'
      if(id!==this.hover){this.hover=id;this.pointed=true}
    }
    canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')point(target(e))})
    canvas.addEventListener('pointerleave',()=>point())
    canvas.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return
      e.preventDefault();g.audio.unlock()
      const id=target(e)??(g.screen==='learn'?'close':'')
      if(id){g.act(id);this.hover='';this.invalidate()}
    })
    window.addEventListener('keydown',e=>{
      if(e.repeat)return
      if(e.key==='Escape'){
        const id=['pause','close','continue'].find(k=>g.buttons[k])
        if(id){g.act(id);this.invalidate()}
        return
      }
      if(e.key==='m'||e.key==='M'||e.key==='ь'||e.key==='Ь'){
        e.preventDefault();g.act('mute');this.invalidate()
      }
    })
    // Safe-area variables can change independently of the window bounds.
    const stage=canvas.parentElement
    if(stage&&typeof ResizeObserver!=='undefined')new ResizeObserver(()=>app.resize()).observe(stage)
    this.frame()
    app.ticker.add(()=>this.frame())
  }
  invalidate(){this.dirty=true}
  private resize(){
    const {width:w,height:h}=this.app.screen
    const chapter=Math.floor((this.g.level.id-1)/18)
    if(w===this.w&&h===this.h&&this.chapter===chapter)return
    this.chapter=chapter
    this.w=w;this.h=h
    this.width=Math.min(w,620);this.offset=(w-this.width)/2
    const d=Math.min(2,devicePixelRatio,4096/Math.max(w,h))
    this.sky.fit(w,h,Math.min(d,1.5))
    this.field.fit(this.width,h,d,this.offset)
    this.ui.fit(this.width,h,d,this.offset)
    this.sparkle.x=this.offset
    scenery(this.sky.ctx,w,h,chapter);this.sky.refresh()
    this.shadow.clear().rect(0,0,w,h).fill({color:0x061925,alpha:.62})
    this.dust.clear()
    this.invalidate()
  }
  private frame(){
    // An embedded stage can briefly be 0×0 or a tiny placeholder. Wait for
    // ResizeObserver to supply space for the HUD, badges and flask rows.
    const {width,height}=this.app.screen
    if(document.hidden||width<240||height<240)return
    this.resize()
    const {g,width:w,h}=this,t=performance.now()
    g.tick(t)
    const modal=g.screen!=='play'
    const notice=!modal&&t<g.toastUntil
    const changed=g.comboBanner!==this.lastBanner||notice!==this.showingNotice||this.lastScreen!==g.screen||this.lastBoard!==g.board||this.lastSelection!==g.selected
    if(changed||this.dirty){this.paintUntil=t+motion.ignite+60;this.overlayUntil=t+motion.fly+80}
    let sealUntil=0
    for(const at of g.litStars.values())sealUntil=Math.max(sealUntil,Math.min(t,at)+motion.starFlight+motion.ignite+60)
    this.paintUntil=Math.max(this.paintUntil,sealUntil)
    const live=t<sealUntil||t-g.started<motion.transition+40||t-g.landed.at<motion.squash+motion.moonVeil
    this.lights.tick(t,this.w,h)
    // The home screen and its submenus sit directly over the night sky.
    // The field texture includes the HUD and the boosters, even in landscape.
    this.field.visible=!g.onHome
    const hand=(g.moonLesson==='watch'&&!g.moves)||g.moonLesson==='soon'
    const animate=!modal&&(g.busy||g.guideMove||(hand&&t-this.lastField>=60))
    // Paint one settled frame even if a hidden tab skipped the end of a flight.
    const settling=this.lastField<this.paintUntil&&(!modal||live||t>=this.paintUntil)
    if(this.field.visible&&(this.dirty||changed||settling||g.pouring||animate||this.pointed&&!modal)){
      this.lastField=t
      const c=this.field.ctx
      c.clearRect(0,0,w,h)
      this.sparkle.reset()
      this.view={};this.stage=board(c,g,w,h,t,this.view,this.sparkle,this.hover);this.field.refresh()
    }
    this.effects(t)
    this.sparkle.visible=!modal
    if(!modal)this.sparkle.tick(t)
    this.shadow.visible=modal
    this.shadow.alpha=g.onHome ? .54 : 1
    this.showingNotice=notice;this.lastBanner=g.comboBanner
    this.ui.visible=modal
    const redrawUI=changed||this.dirty||this.pointed||t<this.overlayUntil||t<this.litUntil||
      (this.ui.visible&&t-this.lastUI>33)
    if(this.ui.visible&&redrawUI){
      const c=this.ui.ctx
      c.clearRect(0,0,w,h)
      const buttons:Buttons={}
      drawUI(c,g,w,h,t,buttons,this.hover)
      if(modal)this.publish(buttons)
      this.ui.refresh();this.lastUI=t
    }
    if(!modal&&(changed||this.dirty||!Object.keys(g.buttons).length))this.publish(this.view)
    this.dirty=this.pointed=false;this.lastBoard=g.board;this.lastScreen=g.screen;this.lastSelection=g.selected
  }
  private effects(t:number){
    const {g,stage,offset}=this,still=calm()
    const moon=moonSpot(this.w,this.h)
    const scale=clamp(Math.min(this.width/390,this.h/700),.7,1.25)
    const home=g.onHome
    if(g.level!==this.lastLevel||home&&!this.wasHome){
      this.lastLevel=g.level
      this.dust.clear();this.moon.rest()
    }
    this.wasHome=home
    for(const [color,at] of g.litStars){
      if(this.seals.get(color)===at)continue
      this.seals.set(color,at)
      const spot=stage?.spots[g.board.findIndex(f=>complete(f)&&f.layers[0]===color)]
      if(!spot||t-at>250||home)continue
      const node=stage?.nodes[g.colors.indexOf(color)]
      if(still){this.moon.pulse(at);continue}
      const from={x:spot.x+offset,y:spot.y-spot.h*.52},tint=tintOf(palette[color])
      this.dust.burst(from.x,from.y,tint,scale)
      this.dust.fly(color,from,node?{x:node.x+offset,y:node.y}:moon,at,tint)
      this.moon.pulse(at+(node?0:motion.starFlight-motion.moonPulse*.3))
    }
    for(const color of this.seals.keys()){
      if(g.litStars.has(color))continue
      this.seals.delete(color);this.dust.cancel(color);this.moon.rest()
    }
    const p=g.pouring,target=p&&stage?.spots[p.to]
    if(p&&target&&!still&&t-this.lastDrop>=26){
      const progress=(t-p.start-motion.approach)/(motion.pour-motion.approach-motion.return)
      if(progress>.08&&progress<1){
        this.lastDrop=t
        this.dust.splash(target.x+offset,target.y-target.h/2+8,tintOf(palette[g.board[p.from].layers.at(-1)!]),scale)
      }
    }
    if(g.victory!==this.lastVictory){
      this.lastVictory=g.victory
      if(t-g.victory<250){
        this.moon.celebrate(g.victory)
        if(!still)this.dust.shower(moon,this.w,this.h,g.colors.map(id=>tintOf(palette[id])),scale)
      }
    }
    this.moon.tick(t,moon.x,moon.y,moon.r,still)
    this.dust.tick(t)
  }
  private get litUntil(){return this.g.litAt+motion.illuminate}
  private publish(buttons:Buttons){
    if(this.offset)for(const b of Object.values(buttons))b.x+=this.offset
    this.g.buttons=buttons
  }
}
