import {Application} from 'pixi.js'
import {Game,levels} from './app'
import {detect} from './platform/detect'
import {launchLanguage} from './platform/adapter'
import {newSave,loadLocal,SAVE_KEY} from './core/save'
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
const cloud=preview?null:await platform.loadData()
const saved=preview||platform.managesSaves?cloud:loadLocal(cloud)
const debug=params.get('debug')==='1'
const lang=launchLanguage(platform,saved?.settings,preview||debug?params.get('lang'):null)
const save=saved??newSave(lang)
save.settings.lang=lang
// A language the portal imposes is not the player's choice.
if(platform.lockedLang)delete save.settings.languageChosen
if(preview)save.level=selected
const game=new Game(platform,save,preview)
if(!preview&&!platform.managesSaves) {
  // Commit the imported checkpoint even if today's gift was already claimed.
  try{if(!localStorage.getItem(SAVE_KEY))game.persist()}catch{/* private mode */}
}
document.querySelector('#stage')!.appendChild(app.canvas)
const scene=new Scene(app,game)
// GamePix only allows a pause through its SDK or the Page Visibility API.
if(import.meta.env.VITE_PLATFORM!=='gamepix'){
  window.addEventListener('blur',()=>game.focus(false))
  window.addEventListener('focus',()=>game.focus(true))
}
document.addEventListener('visibilitychange',()=>game.focus(!document.hidden))
if(!import.meta.env.VITE_PLATFORM&&debug){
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
