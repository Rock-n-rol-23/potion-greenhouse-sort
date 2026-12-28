import {Application} from 'pixi.js'
import {Game,levels} from './app'
import {detect} from './platform/detect'
import {chooseSave,newSave,loadLocal} from './core/save'
import {Scene} from './view/scene'

const params=new URLSearchParams(location.search)
const platform=detect()
const progress=document.querySelector('progress')!
const app=new Application()
progress.value=35
await Promise.all([
  app.init({
    autoDensity:true,resizeTo:window,resolution:Math.min(devicePixelRatio,2),
    background:'#1F3B4D',antialias:true,preference:['webgl','canvas']
  }),
  platform.init()
])
progress.value=80
const selected=Number(params.get('level'))
const preview=Number.isInteger(selected)&&selected>0&&selected<=levels.length
const saved=preview?null:chooseSave(loadLocal(),await platform.loadData())
const save=saved??newSave(platform.getLang())
if(preview)save.level=selected
const game=new Game(platform,save,preview)
document.body.appendChild(app.canvas)
const scene=new Scene(app,game)
window.addEventListener('blur',()=>game.focus(false))
window.addEventListener('focus',()=>game.focus(true))
document.addEventListener('visibilitychange',()=>game.focus(!document.hidden))
if(params.get('debug')==='1'){
  Object.assign(window,{__pgs:{
    getState:()=>structuredClone(game.state()),
    tapFlask:(i:number)=>{game.tapFlask(i);scene.invalidate()},
    solve:()=>game.autoSolve(),
    ...(game.ads.demo?{demoInterstitial:()=>game.demoInterstitial()}:{})
  }})
}
progress.value=100
app.render()
document.querySelector('#loading')?.remove()
platform.loadingFinished()
