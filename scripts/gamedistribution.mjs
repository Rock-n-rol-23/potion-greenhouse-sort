// GameDistribution archive: npm run build:gamedistribution
// The game ID comes from src/config/gamedistribution.json. While the placeholder
// is there the archive is named gamedistribution-NO-ID.zip and must not be uploaded.
// SDK: https://github.com/GameDistribution/GD-HTML5
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,readdirSync,statSync,mkdirSync,rmSync} from 'node:fs'
import {join, resolve} from 'node:path'

export const SDK = 'https://html5.api.gamedistribution.com/main.min.js'
export const PLACEHOLDER = 'GD_GAME_ID_NOT_SET'
export const output = 'artifacts/builds/gamedistribution'
const others = ['/sdk.js', 'vk-bridge@', 'crazygames-sdk-v3', 'poki-sdk.js', 'gamepix.sdk.js', 'onGPInit', 'gpBridge', 'gamemonetize']

export function build() {
  const {gameId} = JSON.parse(readFileSync('src/config/gamedistribution.json','utf8'))
  const real = gameId !== PLACEHOLDER
  assert(!real || /^[a-z0-9-]{16,64}$/i.test(gameId), 'gameId in src/config/gamedistribution.json does not look like a GameDistribution ID')

  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js','build','--outDir',output,'--emptyOutDir','--logLevel','error'],{
    stdio:'inherit', env:{...process.env, VITE_PLATFORM:'gamedistribution', VITE_ALLOW_METRIKA:'0'}
  })

  // The SDK reads GD_OPTIONS when it starts and is the first script of the page.
  // Its events wait in gdBridge.queue until src/platform/gamedistribution.ts takes over.
  const options = '<script>window.gdBridge={queue:[]};window.GD_OPTIONS={gameId:'+JSON.stringify(gameId)+
    ',advertisementSettings:{autoplay:false},onEvent:function(e){var b=window.gdBridge;b.listener?b.listener(e):b.queue.push(e)}}</script>\n'+
    '<script async id="gamedistribution-jssdk" src="'+SDK+'"></script>'
  const page = join(output,'index.html')
  const source = readFileSync(page,'utf8')
  const html = source
    .replace('<meta charset="utf-8">', '<meta charset="utf-8">\n'+options)
    .replace('<title>Луновар</title>', '<title>Lunovar</title>')
  assert(html.includes(options) && html.includes('<title>Lunovar</title>') && html.includes('<html lang="en">'), 'index.html template changed')
  assert(html.indexOf('GD_OPTIONS') < html.indexOf(SDK) && html.indexOf(SDK) < html.indexOf('type="module"'), 'SDK must load first')
  assert.equal(html.match(/<script[^>]*\ssrc="([^"]+)"/)[1], SDK, 'SDK must be the first script file')
  writeFileSync(page, html)

  const files = readdirSync(output,{recursive:true}).filter(p=>statSync(join(output,p)).isFile())
  const size = files.reduce((n,file)=>n+statSync(join(output,file)).size,0)
  assert(files.includes('index.html') && files.length<500 && size<10*1024**2)
  assert(files.every(file=>/^[-\w./]+$/.test(file)))
  const text = files.map(file=>readFileSync(join(output,file),'utf8')).join('\n')
  assert(!/__pgs|Оранжерея|Potion Greenhouse/.test(text),'debug or old branding')
  for(const marker of others) assert(!text.includes(marker),'unexpected SDK signature '+marker)
  // Other addresses in the archive are inert strings: the SVG namespace, a PixiJS name, licence notes.
  const inert = ['www.w3.org','www.pixijs.com','github.com']
  for(const url of new Set(text.match(/https?:\/\/[^"'`\s)]+/g)))
    assert(url===SDK || inert.includes(new URL(url).host),'unexpected address in the archive: '+url)

  mkdirSync('artifacts/kits',{recursive:true})
  for(const name of ['gamedistribution','gamedistribution-NO-ID']) rmSync('artifacts/kits/'+name+'.zip',{force:true})
  const zip = resolve('artifacts/kits/gamedistribution'+(real?'':'-NO-ID')+'.zip')
  execFileSync('zip',['-X','-q','-9',zip,...files.sort()],{cwd:output})
  execFileSync('unzip',['-tq',zip])
  console.log('gamedistribution', files.length,'files,',size,'bytes, archive',statSync(zip).size, zip)
  if(!real) console.warn('The game ID is a placeholder. Set gameId in src/config/gamedistribution.json and rebuild before uploading.')
  return {gameId, zip}
}

if(process.argv[1] && resolve(process.argv[1]) === resolve('scripts/gamedistribution.mjs')) build()
