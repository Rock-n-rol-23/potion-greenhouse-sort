import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,readdirSync,statSync,mkdirSync,rmSync} from 'node:fs'
import {join, resolve} from 'node:path'

const platforms = [
  ['yandex', 'yandex', '/sdk.js'],
  ['vk', 'vk', 'vk-bridge@'],
  ['crazygames-basic', 'crazygames', 'crazygames-sdk-v3'],
  ['crazygames-full', 'crazygames', 'crazygames-sdk-v3'],
  ['poki', 'poki', 'poki-sdk.js'],
  ['gamepix', 'gamepix', 'gamepix.sdk.js'],
  ['itch', 'itch', ''],
  // Last: a malformed GAMEMONETIZE_GAME_ID stops only this archive.
  ['gamemonetize', 'gamemonetize', 'api.gamemonetize.com/sdk.js']
]
// Without GAMEMONETIZE_GAME_ID the page carries this placeholder and the archive is named -NO-ID.
const NO_ID = 'GAMEMONETIZE_GAME_ID_NOT_SET'
const gamemonetizeSDK = 'https://api.gamemonetize.com/sdk.js'
// Inert strings: the SVG namespace, a PixiJS name, licence notes.
const inert = ['www.w3.org','www.pixijs.com','github.com']
const only = process.argv[2]
assert(!only || platforms.some(([name]) => name===only),'Unknown portal '+only)

mkdirSync('artifacts/kits',{recursive:true})
for(const [name, platform, signature] of platforms) {
  if(only && name!==only) continue
  const output = 'artifacts/builds/'+name
  // A failed build must not leave an archive from an earlier run behind.
  for(const stale of [name, name+'-NO-ID']) rmSync('artifacts/kits/'+stale+'.zip',{force:true})
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js','build','--outDir',output,'--emptyOutDir','--logLevel','error'],{
    stdio:'inherit', env:{...process.env, VITE_PLATFORM:platform,
      VITE_CRAZYGAMES_LAUNCH:name.endsWith('-full')?'full':'basic', VITE_ALLOW_METRIKA:'0'}
  })
  const files = readdirSync(output,{recursive:true}).filter(p=>statSync(join(output,p)).isFile())
  const size = files.reduce((n,file)=>n+statSync(join(output,file)).size,0)
  assert(files.includes('index.html') && files.length<500 && size<10*1024**2)
  assert(files.every(file=>/^[-\w./]+$/.test(file)))
  const text = files.map(file=>readFileSync(join(output,file),'utf8')).join('\n')
  assert(!/__pgs|Оранжерея|Potion Greenhouse/.test(text),name+' has debug or old branding')
  // The GameMonetize address ends with the Yandex marker /sdk.js.
  const foreign = name==='gamemonetize' ? text.replaceAll(signature,'') : text
  for(const marker of new Set(platforms.map(p=>p[2]).filter(Boolean)))
    assert.equal((marker===signature?text:foreign).includes(marker),signature===marker,name+': unexpected SDK signature '+marker)
  if(name!=='gamemonetize') assert(!/gamemonetize|SDK_OPTIONS|gmBridge/i.test(text),name+' carries GameMonetize code')
  let zip = resolve('artifacts/kits/'+name+'.zip')
  if(name==='gamemonetize') {
    for(const url of new Set(text.match(/(?:https?|wss?):\/\/[^"'`\s)<>\\]+/g)))
      assert(url===gamemonetizeSDK || inert.includes(new URL(url).host),'unexpected address in the archive: '+url)
    assert(!/GD_OPTIONS|gdsdk|GamePix|PokiSDK|YaGames|vkBridge|reachGoal|sendBeacon/.test(text),'another SDK or a tracker in the GameMonetize archive')
    const missing = text.includes(NO_ID)
    assert.equal(missing, !process.env.GAMEMONETIZE_GAME_ID?.trim(), 'the game ID in index.html does not match GAMEMONETIZE_GAME_ID')
    if(missing) {
      zip = resolve('artifacts/kits/gamemonetize-NO-ID.zip')
      console.warn('GAMEMONETIZE_GAME_ID is not set: gamemonetize-NO-ID.zip is a local test build and must not be uploaded.')
    }
  }
  execFileSync('zip',['-X','-q','-9',zip,...files.sort()],{cwd:output})
  execFileSync('unzip',['-tq',zip])
  assert(statSync(zip).size<70*1024**2)
  console.log(name, files.length,'files,',size,'bytes, archive',statSync(zip).size, zip)
}
