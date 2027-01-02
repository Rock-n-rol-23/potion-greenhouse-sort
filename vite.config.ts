import {defineConfig} from 'vite'

const gamepix={
  name:'gamepix-sdk',
  transformIndexHtml:(html:string)=>html.replace('<title>',
    `<script>window.GamePixConfig = { lifecycle: 'manual' };</script>
<script src="https://integration.gamepix.com/sdk/v3/gamepix.sdk.js"></script>
<title>`)
}
export default defineConfig({
  base: './', build: {target: 'es2022'},
  plugins: process.env.VITE_PLATFORM==='gamepix'?[gamepix]:[]
})
