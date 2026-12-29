import {Application} from 'pixi.js'
import {Game,levels} from './app'
import {detect} from './platform/detect'
import {chooseSave,newSave,loadLocal,SAVE_KEY} from './core/save'
import {Scene} from './view/scene'

const params=new URLSearchParams(import.meta.env.VITE_PLATFORM?'':location.search)
const platform=detect()
const progress=document.querySelector('progress')!
const app=new Application()
progress.value=35
await Promise.all([
  app.init({
    autoDensity:true,resizeTo:document.querySelector<HTMLElement>('#stage')!,resolution:Math.min(devicePixelRatio,2),
    background:'#1F3B4D',antialias:true,preference:['webgl','canvas']
  }),
  platform.init()
])
progress.value=80
const selected=Number(params.get('level'))
const preview=Number.isInteger(selected)&&selected>0&&selected<=levels.length
const detected=platform.getLang()
const saved=preview?null:chooseSave(platform.managesSaves?null:loadLocal(),await platform.loadData())
const save=saved??newSave(detected)
const request=params.get('lang')
const isRussianPreview=platform.id==='local'&&!import.meta.env.VITE_PLATFORM&&location.hostname.endsWith('.github.io')
if(!save.settings.languageChosen)save.settings.lang=isRussianPreview?'ru':detected
if(request==='ru'||request==='en'){
  save.settings.lang=request
  save.settings.languageChosen=true
  // A shared language link applies once. Switching inside the game then
  // survives a refresh even when the first visit included a locale parameter.
  if(!preview){
    const target=new URL(location.href)
    target.searchParams.delete('lang')
    try{history.replaceState(history.state,'',target)}catch{/* sandboxed frame */}
  }
}
if(preview)save.level=selected
const game=new Game(platform,save,preview)
if(!preview&&!platform.managesSaves) {
  // Commit the imported checkpoint even if today's gift was already claimed.
  try{if(!localStorage.getItem(SAVE_KEY)||request==='ru'||request==='en')game.persist()}catch{/* private mode */}
}
document.querySelector('#stage')!.appendChild(app.canvas)
const scene=new Scene(app,game)
window.addEventListener('blur',()=>game.focus(false))
window.addEventListener('focus',()=>game.focus(true))
document.addEventListener('visibilitychange',()=>game.focus(!document.hidden))
if(!import.meta.env.VITE_PLATFORM&&params.get('debug')==='1'){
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
