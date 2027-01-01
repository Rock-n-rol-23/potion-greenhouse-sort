import {Application,CanvasSource,Graphics,Sprite,Texture} from 'pixi.js'
import type {Game} from '../app'
import {scenery} from './night-sky'
import {Fireflies,PotionLights} from './particles'
import {board} from './board-view'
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
  private field=new Surface()
  private sparkle=new PotionLights()
  private shadow=new Graphics()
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
    app.stage.addChild(this.sky,this.lights,this.field,this.sparkle,this.shadow,this.ui)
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
    canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')canvas.style.cursor=target(e)?'pointer':'default'})
    canvas.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return
      e.preventDefault();g.audio.unlock()
      const id=target(e)??(g.screen==='learn'?'close':'')
      if(id){g.act(id);this.invalidate()}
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
    this.lights.tick(t,this.w,h)
    // The home screen and its submenus sit directly over the night sky.
    // The field texture includes the HUD and the boosters, even in landscape.
    this.field.visible=!g.onHome
    const hand=(g.moonLesson==='watch'&&!g.moves)||g.moonLesson==='soon'
    const animate=!modal&&(g.busy||g.guideMove||(hand&&t-this.lastField>=60))
    // Paint one settled frame even if a hidden tab skipped the end of a flight.
    if(this.field.visible&&(this.dirty||changed||this.lastField<this.paintUntil||g.pouring||animate)){
      this.lastField=t
      const c=this.field.ctx
      c.clearRect(0,0,w,h)
      this.sparkle.reset()
      this.view={};board(c,g,w,h,t,this.view,this.sparkle);this.field.refresh()
    }
    this.sparkle.visible=!modal
    if(!modal)this.sparkle.tick(t)
    this.shadow.visible=modal
    this.shadow.alpha=g.onHome ? .54 : 1
    this.showingNotice=notice;this.lastBanner=g.comboBanner
    this.ui.visible=modal
    const redrawUI=changed||this.dirty||t<this.overlayUntil||t<this.litUntil||
      (this.ui.visible&&t-this.lastUI>33)
    if(this.ui.visible&&redrawUI){
      const c=this.ui.ctx
      c.clearRect(0,0,w,h)
      const buttons:Buttons={}
      drawUI(c,g,w,h,t,buttons)
      if(modal)this.publish(buttons)
      this.ui.refresh();this.lastUI=t
    }
    if(!modal&&(changed||this.dirty||!Object.keys(g.buttons).length))this.publish(this.view)
    this.dirty=false;this.lastBoard=g.board;this.lastScreen=g.screen;this.lastSelection=g.selected
  }
  private get litUntil(){return this.g.litAt+motion.illuminate}
  private publish(buttons:Buttons){
    if(this.offset)for(const b of Object.values(buttons))b.x+=this.offset
    this.g.buttons=buttons
  }
}
