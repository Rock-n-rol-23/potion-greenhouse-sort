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
  ['itch', 'itch', '']
]
const only = process.argv[2]
assert(!only || platforms.some(([name]) => name===only),'Unknown portal '+only)

mkdirSync('artifacts/kits',{recursive:true})
for(const [name, platform, signature] of platforms) {
  if(only && name!==only) continue
  const output = 'artifacts/builds/'+name
  const zip = resolve('artifacts/kits/'+name+'.zip')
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
  for(const marker of new Set(platforms.map(p=>p[2]).filter(Boolean)))
    assert.equal(text.includes(marker),signature===marker,name+': unexpected SDK signature '+marker)
  rmSync(zip,{force:true})
  execFileSync('zip',['-X','-q','-9',zip,...files.sort()],{cwd:output})
  execFileSync('unzip',['-tq',zip])
  console.log(name, files.length,'files,',size,'bytes, archive',statSync(zip).size)
}
