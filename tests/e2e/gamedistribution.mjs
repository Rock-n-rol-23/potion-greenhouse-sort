// Browser check of artifacts/builds/gamedistribution (npm run build:gamedistribution first).
// The game runs in a cross-origin iframe, as on the portal, with a stand-in for the SDK.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { SDK, output } from '../../scripts/gamedistribution.mjs'

const out='artifacts/portals'
const {gameId}=JSON.parse(await readFile('src/config/gamedistribution.json','utf8'))

// Stand-in for main.min.js. ?ads=fail makes every request come back empty.
const mock=`(()=>{
  const log=window.calls=['sdk:'+!!window.GD_OPTIONS+':'+document.querySelector('script[src]').id+':'+!!document.querySelector('#stage canvas')]
  const emit=window.gdEmit=name=>{log.push(name);window.GD_OPTIONS.onEvent({name})}
  const wait=ms=>new Promise(done=>setTimeout(done,ms))
  const fail=new URLSearchParams(location.search).get('ads')==='fail'
  window.gdsdk={
    preloadAd:async type=>{log.push('preload:'+type)},
    showAd:async type=>{
      log.push('show:'+type)
      await wait(100)
      if(fail)throw new Error('no fill')
      emit('SDK_GAME_PAUSE')
      await wait(700)
      if(type==='rewarded')emit('SDK_REWARDED_WATCH_COMPLETE')
      emit('SDK_GAME_START')
    }
  }
  setTimeout(()=>emit('SDK_READY'),50)
})()`

await mkdir(out,{recursive:true})
const server=await preview({build:{outDir:output},preview:{host:'127.0.0.1',port:4197,open:false}})
const browser=await chromium.launch({channel:process.env.PGS_CHANNEL,args:['--enable-unsafe-swiftshader']})
const origin=new URL(server.resolvedUrls.local[0]).origin
// The portal page lives on another origin. Chromium refuses a loopback frame inside a public page,
// so the stand-in portal is a second local server.
let query=''
const portal=createServer((_,res)=>res.setHeader('content-type','text/html').end(
  '<!doctype html><body style="margin:0;overflow:hidden"><iframe src="'+origin+'/'+query+
  '" style="display:block;border:0;width:100vw;height:100vh" allow="autoplay"></iframe>'))
await new Promise(done=>portal.listen(4198,'127.0.0.1',done))
const host='http://127.0.0.1:4198/'

async function open(width,height,locale='en-US',search=''){
  query=search
  const page=await browser.newPage({viewport:{width,height},locale})
  const errors=[], requests=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.route('**/*',async route=>{
    const url=route.request().url()
    requests.push(url)
    if(url===host)return route.continue()
    if(url===SDK)return route.fulfill({contentType:'text/javascript',body:mock})
    if(new URL(url).origin!==origin){errors.push(url);return route.abort()}
    await route.continue()
  })
  // Count audio contexts to observe that sound stops together with the game.
  await page.addInitScript(()=>{
    const Real=window.AudioContext
    window.audio=[]
    window.AudioContext=class extends Real{constructor(...args){super(...args);window.audio.push(this)}}
  })
  await page.goto(host)
  const frame=page.frames().find(f=>f.url().startsWith(origin))??await page.waitForEvent('framenavigated',f=>f.url().startsWith(origin))
  await frame.locator('#stage canvas').waitFor()
  await page.waitForTimeout(450)
  const calls=()=>frame.evaluate(()=>window.calls)
  const save=()=>frame.evaluate(()=>JSON.parse(localStorage.getItem('lunovar_save_v2')))
  const audio=()=>frame.evaluate(()=>window.audio.map(ctx=>ctx.state))
  return {page,frame,errors,requests,calls,save,audio}
}

// The two flasks of the first lesson: the board is centred, at most 520 px wide.
const flasks={640:[[247,221],[393,221]],1920:[[873,610],[1046,610]]}

try{
  {
    // 1. Portal frame, 640 x 360, mouse.
    const {page,frame,errors,requests,calls,save,audio}=await open(640,360)
    assert.equal(await frame.evaluate(()=>window.top!==window.self),true,'runs inside a frame')
    assert.equal(await frame.title(),'Lunovar')
    assert.equal(await frame.evaluate(()=>document.documentElement.lang),'en')
    assert.equal(await frame.evaluate(()=>window.GD_OPTIONS.gameId),gameId)
    assert.equal(await frame.evaluate(()=>!!(window.__pgs||window.__pgsExportAnalytics||window.__pgsDownloadAnalytics)),false)
    // When the SDK ran, GD_OPTIONS existed, its tag was the first script file and the game had not started.
    assert.equal((await calls())[0],'sdk:true:gamedistribution-jssdk:false','SDK loads first')
    assert.equal(requests.filter(url=>url===SDK).length,1)
    assert.deepEqual((await calls()).slice(1),['SDK_READY','preload:rewarded'])

    const [a,b]=flasks[640]
    await page.mouse.click(...a)
    await page.waitForTimeout(150)
    assert.deepEqual(await audio(),['running'],'the first click unlocks audio')
    await page.mouse.click(...b)
    // The pour is under way: the SDK pauses the game.
    await frame.evaluate(()=>window.gdEmit('SDK_GAME_PAUSE'))
    await page.waitForTimeout(2600)
    assert.deepEqual(await audio(),['suspended'],'SDK_GAME_PAUSE silences the game')
    assert.notEqual((await save())?.level,2,'SDK_GAME_PAUSE stops the game')
    await page.screenshot({path:out+'/gamedistribution-paused.png'})
    await frame.evaluate(()=>window.gdEmit('SDK_GAME_START'))
    await page.waitForTimeout(2600)
    assert.deepEqual(await audio(),['running'],'SDK_GAME_START restores audio')
    assert.equal((await save()).level,2,'SDK_GAME_START resumes the game')
    // Finishing a level and reaching the victory screen asked for no ad.
    assert(!(await calls()).some(call=>call.startsWith('show:')),'no ad without a natural break or a request')

    // Rewarded video: only after the player presses the offer on the victory screen.
    const before=(await save()).sparks
    await page.mouse.click(460,221)
    await frame.waitForFunction(()=>window.calls.indexOf('SDK_GAME_PAUSE',window.calls.indexOf('show:rewarded'))>0,null,{timeout:4000})
    assert.deepEqual(await audio(),['suspended'],'the ad break silences the game')
    await frame.waitForFunction(()=>window.calls.indexOf('SDK_GAME_START',window.calls.indexOf('show:rewarded'))>0,null,{timeout:4000})
    await page.waitForTimeout(400)
    assert.deepEqual(await audio(),['running'])
    assert.deepEqual((await calls()).filter(call=>call.startsWith('show:')),['show:rewarded'])
    assert((await save()).sparks>before,'a watched video grants the bonus')
    await page.screenshot({path:out+'/gamedistribution.png'})
    console.log('gamedistribution 640x360',await calls())
    assert.deepEqual(errors,[])
    await page.close()
  }
  {
    // 2. No fill: the offer fails quietly, nothing is granted and the game goes on.
    const {page,errors,calls,save}=await open(640,360,'en-US','?ads=fail')
    const [a,b]=flasks[640]
    await page.mouse.click(...a)
    await page.mouse.click(...b)
    await page.waitForTimeout(2600)
    const before=(await save()).sparks
    await page.mouse.click(460,221)
    await page.waitForTimeout(900)
    assert((await calls()).includes('show:rewarded'))
    assert.equal((await save()).sparks,before,'no bonus without a watched video')
    assert.deepEqual(errors,[])
    await page.close()
  }
  {
    // 3. A locale without a translation falls back to English.
    const {page,frame,errors}=await open(640,360,'de-DE')
    assert.equal(await frame.title(),'Lunovar')
    assert.equal(await frame.evaluate(()=>document.documentElement.lang),'en')
    assert.deepEqual(errors,[])
    await page.close()
  }
  {
    // 4. Wide desktop, 1920 x 1080, mouse.
    const {page,frame,errors,save}=await open(1920,1080)
    const size=await frame.evaluate(()=>{
      const r=document.querySelector('#stage canvas').getBoundingClientRect()
      return [r.width,r.height,document.documentElement.scrollWidth,document.documentElement.scrollHeight]
    })
    assert.deepEqual(size,[1920,1080,1920,1080],'the canvas fills a wide frame without scrolling')
    await page.screenshot({path:out+'/gamedistribution-1920.png'})
    const [a,b]=flasks[1920]
    await page.mouse.move(...a)
    assert.equal(await frame.evaluate(()=>getComputedStyle(document.querySelector('#stage canvas')).cursor),'pointer','a flask reacts to the mouse')
    await page.mouse.click(...a)
    await page.mouse.click(...b)
    await page.waitForTimeout(2600)
    assert.equal((await save()).level,2,'level 1 is playable with a mouse on a wide screen')
    await page.screenshot({path:out+'/gamedistribution-1920-win.png'})
    assert.deepEqual(errors,[])
    await page.close()
  }
  console.log('gamedistribution: all checks passed')
}finally{await browser.close();await server.close();portal.close()}
