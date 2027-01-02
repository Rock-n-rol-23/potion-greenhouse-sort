import {defineConfig} from 'vite'

// The game bundle loads after the SDK. Until it takes over, these handlers keep the signals
// the Player sends meanwhile; src/platform/gamepix.ts replays them.
const early=`(function(g){if(!g)return;var q=window.GamePixEarly=[];['pause','resume','soundOn','soundOff'].forEach(function(n){var f=function(){q.push(n)};try{if(!g.on||typeof g.on!=='object')g.on={};g.on[n]=f}catch(e){}try{g[n]=f}catch(e){}})})(window.GamePix)`
const gamepix={
  name:'gamepix-sdk',
  // The page title is English on GamePix; other builds keep the one in index.html.
  transformIndexHtml:(html:string)=>{
    if(!/<title>[^<]*<\/title>/.test(html))throw new Error('index.html has no <title>')
    return html.replace(/<title>[^<]*<\/title>/,
    `<script>window.GamePixConfig = { lifecycle: 'manual' };</script>
<script src="https://integration.gamepix.com/sdk/v3/gamepix.sdk.js"></script>
<script>${early}</script>
<title>Lunovar</title>`)
  }
}
// GameMonetize: SDK_OPTIONS must exist before the loader runs, the SDK reads it once.
// Events wait in gmBridge.queue until src/platform/gamemonetize.ts takes over.
// autoAd:false turns off the ad the SDK would otherwise request by itself 1.5 s after the
// first tap; the game asks for ads at its own breaks.
const gamemonetizeSDK='https://api.gamemonetize.com/sdk.js'
const gamemonetizeNoId='GAMEMONETIZE_GAME_ID_NOT_SET'
function gamemonetize(){
  const id=(process.env.GAMEMONETIZE_GAME_ID??'').trim()
  if(id&&!/^[A-Za-z0-9_-]{1,64}$/.test(id))
    throw new Error('GAMEMONETIZE_GAME_ID may hold only letters, digits, hyphens and underscores')
  const text=(value:string)=>JSON.stringify(value).replace(/</g,'\\u003c')
  const snippet=`<script>window.gmBridge={queue:[]};window.SDK_OPTIONS={gameId:${text(id||gamemonetizeNoId)},autoAd:false,`+
    `onEvent:function(e){try{var b=window.gmBridge;b.listener?b.listener(e):b.queue.push(e)}catch(_){}}};`+
    `(function(d,s,id){var js,fjs=d.getElementsByTagName(s)[0];if(d.getElementById(id))return;js=d.createElement(s);js.id=id;`+
    `js.src=${text(gamemonetizeSDK)};fjs.parentNode.insertBefore(js,fjs)}(document,"script","gamemonetize-sdk"))</script>`
  return {
    name:'gamemonetize-sdk',
    transformIndexHtml:(html:string)=>{
      if(!/<title>[^<]*<\/title>/.test(html)||!html.includes('<html lang="en">'))throw new Error('index.html template changed')
      return html.replace(/<title>[^<]*<\/title>/,()=>snippet+'\n<title>Lunovar</title>')
    }
  }
}
export default defineConfig({
  base: './', build: {target: 'es2022'},
  plugins: process.env.VITE_PLATFORM==='gamepix'?[gamepix]:process.env.VITE_PLATFORM==='gamemonetize'?[gamemonetize()]:[]
})
