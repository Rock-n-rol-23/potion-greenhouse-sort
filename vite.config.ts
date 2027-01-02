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
export default defineConfig({
  base: './', build: {target: 'es2022'},
  plugins: process.env.VITE_PLATFORM==='gamepix'?[gamepix]:[]
})
