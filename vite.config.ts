import {defineConfig} from 'vite'

const gamepix={
  name:'gamepix-sdk',
  // The page title is English on GamePix; other builds keep the one in index.html.
  transformIndexHtml:(html:string)=>{
    if(!/<title>[^<]*<\/title>/.test(html))throw new Error('index.html has no <title>')
    return html.replace(/<title>[^<]*<\/title>/,
    `<script>window.GamePixConfig = { lifecycle: 'manual' };</script>
<script src="https://integration.gamepix.com/sdk/v3/gamepix.sdk.js"></script>
<title>Lunovar</title>`)
  }
}
export default defineConfig({
  base: './', build: {target: 'es2022'},
  plugins: process.env.VITE_PLATFORM==='gamepix'?[gamepix]:[]
})
