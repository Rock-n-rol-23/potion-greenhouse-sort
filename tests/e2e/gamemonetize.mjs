// Browser check of artifacts/builds/gamemonetize (npm run build:gamemonetize first).
// The game runs in a cross-origin iframe, as on the portal, with a stand-in for sdk.js.
// A plain debug build runs beside it with the same save: the release build exposes nothing,
// so button positions are read from the debug copy and pressed in both.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { build, preview } from 'vite'
import { mkdir, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const SDK='https://api.gamemonetize.com/sdk.js'
const NO_ID='GAMEMONETIZE_GAME_ID_NOT_SET'
const KEY='lunovar_save_v2'
const output='artifacts/builds/gamemonetize'
const reference='artifacts/builds/reference'
const out='artifacts/portals'

// Stand-in for sdk.js. ?ads=fail: nothing to show. ?ads=skip: the player closes the ad early.
const mock=`(()=>{
  const options=window.SDK_OPTIONS
  const log=window.calls=['sdk:'+typeof options.onEvent+':'+options.autoAd+':'+!!document.querySelector('#stage canvas')]
  const emit=window.gmEmit=(name,extra)=>{log.push(name);options.onEvent({name,status:'success',...extra})}
  const wait=ms=>new Promise(done=>setTimeout(done,ms))
  const mode=new URLSearchParams(location.search).get('ads')
  let busy=false
  window.sdk={
    showBanner(){
      log.push('showBanner')
      if(mode==='fail'||busy){setTimeout(()=>emit('SDK_GAME_START'),50);return}
      busy=true
      setTimeout(async()=>{
        emit('SDK_GAME_PAUSE');emit('STARTED')
        await wait(700)
        if(mode==='skip')emit('SKIPPED');else emit('COMPLETE')
        emit('SDK_GAME_START');busy=false
      },100)
    },
    rewardedReady(){return !busy},
    showRewarded(){
      log.push('showRewarded:'+navigator.userActivation.isActive)
      return new Promise(async done=>{
        if(mode==='fail'){
          emit('SDK_REWARDED_SKIPPED',{reason:'no_ad'});emit('SDK_GAME_START')
          return done({rewarded:false,reason:'no_ad'})
        }
        busy=true
        await wait(100)
        emit('SDK_GAME_PAUSE');emit('STARTED')
        await wait(700)
        const ok=mode!=='skip'
        emit(ok?'SDK_REWARDED_GRANTED':'SDK_REWARDED_SKIPPED',{reason:ok?'completed':'skipped'})
        emit('SDK_GAME_START');busy=false
        done({rewarded:ok,reason:ok?'completed':'skipped'})
      })
    }
  }
  setTimeout(()=>emit('SDK_READY'),50)
})()`

// A page promise that never settles must not hold the run open.
setTimeout(()=>{console.error('gamemonetize: the run took too long');process.exit(1)},300_000).unref()
await mkdir(out,{recursive:true})
const html=await readFile(output+'/index.html','utf8')
const gameId=html.match(/gameId:"([^"]+)"/)[1]
assert.equal(gameId,process.env.GAMEMONETIZE_GAME_ID?.trim()||NO_ID,'rebuild with the same GAMEMONETIZE_GAME_ID')
assert(html.indexOf('window.SDK_OPTIONS=')<html.indexOf(SDK)&&html.indexOf(SDK)<html.indexOf('type="module"'),'SDK_OPTIONS and the loader come first')
assert.equal(html.match(/<title>[^<]*<\/title>/)[0],'<title>Lunovar</title>')
assert(html.includes('<html lang="en">'))

const env=process.env.VITE_PLATFORM
delete process.env.VITE_PLATFORM
await build({build:{outDir:reference,emptyOutDir:true},logLevel:'error'})
if(env)process.env.VITE_PLATFORM=env
// The plain build (npm run build, itch.io, GitHub Pages) carries no loader, SDK address or adapter code.
{
  const text=readdirSync(reference,{recursive:true}).map(file=>join(reference,file)).filter(file=>statSync(file).isFile())
    .map(file=>readFileSync(file,'utf8')).join('\n')
  // (The older Poki, CrazyGames, VK and Yandex adapters stay in it as test adapters that never fetch their SDK.)
  assert(!/gamemonetize|SDK_OPTIONS|gmBridge|GD_OPTIONS|gamedistribution|gamepix\.sdk|onGPInit|gpBridge|gamepush|preconnect|dns-prefetch/i.test(text),
    'the plain build mentions GameMonetize or another build-only SDK')
}
const server=await preview({build:{outDir:output},preview:{host:'127.0.0.1',port:4187,open:false}})
const debug=await preview({build:{outDir:reference},preview:{host:'127.0.0.1',port:4189,open:false}})
const browser=await chromium.launch({channel:process.env.PGS_CHANNEL,args:['--enable-unsafe-swiftshader']})
const origin=new URL(server.resolvedUrls.local[0]).origin
const twin=new URL(debug.resolvedUrls.local[0]).origin
// The portal page lives on another origin and is taller than the window, so it can scroll.
let query=''
const portal=createServer((_,res)=>res.setHeader('content-type','text/html').end(
  '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;height:300vh"><iframe src="'+origin+'/'+query+
  '" style="display:block;border:0;width:100vw;height:100vh" allow="autoplay"></iframe>'))
// Any free port: other test runs may be busy on this machine.
await new Promise(done=>portal.listen(0,'127.0.0.1',done))
const host='http://127.0.0.1:'+portal.address().port+'/'

// clock(ms) moves performance.now() forward: the session rules of the game count real minutes.
const init=([key,save])=>{
  if(save&&!localStorage.getItem(key))localStorage.setItem(key,save)
  const real=performance.now.bind(performance)
  let shift=0
  performance.now=()=>real()+shift
  window.clock=ms=>{shift+=ms}
  const Real=window.AudioContext
  window.audio=[]
  window.AudioContext=class extends Real{constructor(...args){super(...args);window.audio.push(this)}}
}

async function open(width,height,{locale='en-US',search='',mobile=false,sdk='mock',save=null}={}){
  query=search
  const device={viewport:{width,height},hasTouch:mobile,isMobile:mobile}
  const context=await browser.newContext({...device,locale})
  const page=await context.newPage()
  const errors=[], requests=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',message=>{if(message.type()==='error'&&!/ERR_FAILED|Failed to load resource/.test(message.text()))errors.push(message.text())})
  await page.route('**/*',async route=>{
    const url=route.request().url()
    requests.push(url)
    if(url===host)return route.continue()
    if(url===SDK){
      if(sdk==='blocked')return route.abort()
      if(sdk==='slow')await new Promise(done=>setTimeout(done,2500))
      return route.fulfill({contentType:'text/javascript',body:sdk==='broken'?'throw new Error("sdk broke")':mock})
    }
    if(new URL(url).origin!==origin){errors.push(url);return route.abort()}
    await route.continue()
  })
  await page.addInitScript(init,[KEY,save])
  await page.goto(host)
  const frame=page.frames().find(f=>f.url().startsWith(origin))??await page.waitForEvent('framenavigated',f=>f.url().startsWith(origin))
  await frame.locator('#stage canvas').waitFor()

  // The debug twin: same size, same save, demo ads so that the same offers are on screen.
  const other=await browser.newContext({...device,locale:'en-US'})
  const ref=await other.newPage()
  await ref.addInitScript(init,[KEY,save])
  await ref.goto(twin+'/?debug=1&demo=1&platform=local')
  await ref.locator('#stage canvas').waitFor()
  await page.waitForTimeout(450)

  const state=()=>ref.evaluate(()=>window.__pgs.getState())
  const press=(target,x,y)=>mobile?target.touchscreen.tap(x,y):target.mouse.click(x,y)
  // Presses the named button in the release build and, unless told otherwise, in the twin.
  async function click(id,where='both'){
    if(process.env.GM_TRACE)console.log('click',id,where)
    await ref.waitForFunction(id=>!!window.__pgs.getState().buttons[id],id,{timeout:5000})
    const {x,y,w,h}=(await state()).buttons[id]
    if(mobile)assert(w>=44&&h>=44,'small touch target: '+id)
    assert(x-w/2>=0&&x+w/2<=width&&y-h/2>=0&&y+h/2<=height,id+' is outside the screen')
    if(where!=='twin')await press(page,x,y)
    if(where!=='game')await press(ref,x,y)
  }
  const calls=()=>frame.evaluate(()=>window.calls)
  const stored=()=>frame.evaluate(key=>JSON.parse(localStorage.getItem(key)),KEY)
  const audio=()=>frame.evaluate(()=>window.audio.map(ctx=>ctx.state))
  const close=async()=>{await context.close();await other.close()}
  return {page,frame,ref,errors,requests,calls,stored,audio,click,state,close}
}

// Wait until the SDK stand-in has logged `name` after the entry `after`.
const logged=(frame,name,after)=>frame.waitForFunction(([name,after])=>
  window.calls.indexOf(name,window.calls.indexOf(after))>=0,[name,after],{timeout:5000})

try{
  {
    // 0. The plain build asked for this platform by query: still a local game with no outside request.
    const page=await browser.newPage()
    const outside=[]
    await page.route('**/*',route=>{
      if(new URL(route.request().url()).origin===twin)return route.continue()
      outside.push(route.request().url())
      return route.abort()
    })
    await page.goto(twin+'/?platform=gamemonetize')
    await page.locator('#stage canvas').waitFor()
    await page.mouse.click(320,300)
    await page.waitForTimeout(1800)
    assert.deepEqual(outside,[])
    assert.equal(await page.evaluate(()=>!!(window.SDK_OPTIONS||window.sdk||document.querySelector('script[src^="http"],link[rel=preconnect]'))),false)
    await page.close()
  }
  {
    // 1. Desktop frame 1440 x 900, mouse and keyboard, a Russian browser.
    const {page,frame,ref,errors,requests,calls,stored,audio,click,close}=await open(1440,900,{locale:'ru-RU'})
    assert.equal(await frame.evaluate(()=>window.top!==window.self),true,'runs inside a frame')
    assert.equal(await frame.title(),'Lunovar')
    assert.equal(await frame.evaluate(()=>document.documentElement.lang),'en','English by default')
    assert.equal(await frame.evaluate(()=>window.SDK_OPTIONS.gameId),gameId)
    assert.equal(await frame.evaluate(()=>!!(window.__pgs||window.__pgsExportAnalytics||window.__pgsDownloadAnalytics)),false)
    // When the SDK ran, SDK_OPTIONS existed with the automatic ad turned off.
    assert.equal((await calls())[0].slice(0,19),'sdk:function:false:')
    assert.equal(requests.filter(url=>url===SDK).length,1)
    assert.deepEqual((await calls()).slice(1),['SDK_READY'],'no ad request at launch')
    const size=await frame.evaluate(()=>{
      const r=document.querySelector('#stage canvas').getBoundingClientRect()
      return [r.width,r.height,document.documentElement.scrollWidth,document.documentElement.scrollHeight]
    })
    assert.deepEqual(size,[1440,900,1440,900],'the canvas fills the frame without scrolling')

    await click('flask0')
    await page.waitForTimeout(150)
    assert.deepEqual(await audio(),['running'],'the first click unlocks audio')
    // One click inside the frame is enough for the keyboard.
    await frame.evaluate(()=>{
      window.keys=[]
      window.addEventListener('keydown',e=>setTimeout(()=>window.keys.push(e.key+':'+e.defaultPrevented)))
    })
    for(const key of ['ArrowDown','Space','PageDown'])await page.keyboard.press(key)
    await page.waitForTimeout(100)
    assert.deepEqual(await frame.evaluate(()=>window.keys),['ArrowDown:true',' :true','PageDown:true'])
    assert.equal(await page.evaluate(()=>window.scrollY),0,'keys do not scroll the portal page')
    await page.keyboard.press('m')
    await page.waitForTimeout(100)
    assert.deepEqual([(await stored()).settings.music,(await stored()).settings.sound],[false,false],'M mutes from the keyboard')
    await page.keyboard.press('m')
    await page.waitForTimeout(100)
    assert.equal((await stored()).settings.music,true)

    await click('flask1')
    // The pour is under way: the SDK pauses the game on its own.
    await frame.evaluate(()=>window.gmEmit('SDK_GAME_PAUSE'))
    await page.waitForTimeout(2600)
    assert.deepEqual(await audio(),['suspended'],'SDK_GAME_PAUSE silences the game')
    assert.notEqual((await stored())?.level,2,'SDK_GAME_PAUSE stops the game')
    await page.screenshot({path:out+'/gamemonetize-paused.png'})
    await frame.evaluate(()=>{window.gmEmit('SDK_GAME_START');window.gmEmit('SDK_GAME_START')})
    await page.waitForTimeout(2600)
    assert.deepEqual(await audio(),['running'],'SDK_GAME_START restores audio')
    assert.equal((await stored()).level,2,'SDK_GAME_START resumes the game')
    assert(!(await calls()).some(call=>call.startsWith('show')),'no ad without a natural break or a request')

    // Rewarded video: only after the player presses the offer on the victory screen.
    const before=(await stored()).sparks
    await page.screenshot({path:out+'/gamemonetize-1440-win.png'})
    await click('double')
    await logged(frame,'SDK_GAME_PAUSE','showRewarded:true')
    assert.deepEqual(await audio(),['suspended'],'the ad break silences the game')
    await logged(frame,'SDK_GAME_START','showRewarded:true')
    await page.waitForTimeout(400)
    assert.deepEqual(await audio(),['running'])
    const earned=(await stored()).sparks
    assert(earned>before,'a watched video grants the bonus')
    // Late duplicates of the result change nothing.
    await frame.evaluate(()=>{window.gmEmit('SDK_REWARDED_GRANTED');window.gmEmit('SDK_GAME_START')})
    await page.waitForTimeout(300)
    assert.equal((await stored()).sparks,earned,'the bonus is granted once')
    assert.deepEqual((await calls()).filter(call=>call.startsWith('show')),['showRewarded:true'],'called inside the click')
    // The twin shows its demo ad for three seconds and returns to the victory screen.
    await ref.waitForFunction(()=>window.__pgs.getState().screen==='win',null,{timeout:6000})
    // Continue after a tutorial level: no interstitial.
    await click('next')
    await page.waitForTimeout(600)
    assert.deepEqual((await calls()).filter(call=>call.startsWith('show')),['showRewarded:true'])

    // Russian stays available in the game and survives a reload.
    for(const id of ['pause','settings','lang','lang-ru'])await click(id)
    await page.waitForTimeout(200)
    assert.equal(await frame.title(),'Луновар')
    assert.equal(await frame.evaluate(()=>document.documentElement.lang),'ru')
    await page.screenshot({path:out+'/gamemonetize-1440-ru.png'})
    await frame.goto(origin+'/')
    await frame.locator('#stage canvas').waitFor()
    await page.waitForTimeout(300)
    assert.equal(await frame.evaluate(()=>document.documentElement.lang),'ru','the chosen language is kept')
    console.log('gamemonetize 1440x900',await calls())
    assert.deepEqual(errors,[])
    await close()
  }
  {
    // 2. Wide desktop 1920 x 1080: an interstitial on Continue once the game rules allow one.
    const fresh=await open(1920,1080)
    const save=await fresh.stored()
    await fresh.close()
    Object.assign(save,{level:6,seen:['hidden','curtain','frozen','moon']})
    const {page,frame,ref,errors,calls,stored,audio,click,state,close}=await open(1920,1080,{save:JSON.stringify(save)})
    await frame.evaluate(()=>window.clock(181_000))
    await click('play')
    await page.waitForTimeout(600)
    if((await state()).screen==='learn')await click('close')
    // The twin solves the level; its pours are replayed in the release build.
    const spots=(await state()).buttons
    const moves=await ref.evaluate(()=>new Promise(done=>{
      const seen=[]
      const sizes=()=>window.__pgs.getState().board.map(flask=>flask.layers.length)
      let last=sizes()
      const watch=setInterval(()=>{
        const now=sizes()
        const from=now.findIndex((n,i)=>n<last[i]),to=now.findIndex((n,i)=>n>last[i])
        if(from>=0&&to>=0)seen.push([from,to])
        last=now
        if(window.__pgs.getState().screen==='win'){clearInterval(watch);done(seen)}
      },15)
      void window.__pgs.solve()
    }))
    assert(moves.length>3)
    await page.mouse.move(spots.flask0.x,spots.flask0.y)
    assert.equal(await frame.evaluate(()=>getComputedStyle(document.querySelector('#stage canvas')).cursor),'pointer','a flask reacts to the mouse')
    for(const [from,to] of moves){
      await page.mouse.click(spots['flask'+from].x,spots['flask'+from].y)
      await page.mouse.click(spots['flask'+to].x,spots['flask'+to].y)
      await page.waitForTimeout(900)
    }
    await page.waitForTimeout(2000)
    assert.equal((await stored()).level,7,'level 6 is playable with a mouse on a wide screen')
    assert(!(await calls()).includes('showBanner'),'no ad during play')
    await page.screenshot({path:out+'/gamemonetize-1920-win.png'})
    await click('next','game')
    await logged(frame,'SDK_GAME_PAUSE','showBanner')
    assert.deepEqual(await audio(),['suspended'],'the interstitial silences the game')
    await page.screenshot({path:out+'/gamemonetize-1920-ad.png'})
    await logged(frame,'SDK_GAME_START','showBanner')
    await page.waitForTimeout(500)
    assert.deepEqual(await audio(),['running'])
    assert.deepEqual((await calls()).filter(call=>call.startsWith('show')),['showBanner'])
    console.log('gamemonetize 1920x1080',await calls())
    assert.deepEqual(errors,[])
    await close()
  }
  for(const mode of ['fail','skip']){
    // 3. Phone 375 x 667, touch. No fill, then a skipped ad: nothing is granted, the game goes on.
    const {page,frame,errors,calls,stored,click,close}=await open(375,667,{mobile:true,search:'?ads='+mode})
    await click('flask0')
    await click('flask1')
    await page.waitForTimeout(2600)
    const before=(await stored()).sparks
    assert.equal((await stored()).level,2,'level 1 is playable by touch')
    await click('double','game')
    await logged(frame,'SDK_GAME_START','showRewarded:true')
    await page.waitForTimeout(400)
    assert.equal((await stored()).sparks,before,'no bonus without a watched video')
    await page.screenshot({path:out+'/gamemonetize-375-'+mode+'.png'})
    await click('next')
    await page.waitForTimeout(800)
    await click('flask0')
    assert.deepEqual(errors,[])
    await close()
  }
  for(const [width,height] of [[414,896],[1024,768]]){
    // 4. Large phone and tablet, touch, with a rotation in the middle of the level.
    const {page,frame,ref,errors,stored,click,close}=await open(width,height,{mobile:true})
    await click('flask0')
    for(const target of [page,ref])await target.setViewportSize({width:height,height:width})
    await page.waitForTimeout(500)
    const size=await frame.evaluate(()=>{
      const r=document.querySelector('#stage canvas').getBoundingClientRect()
      return [r.width,r.height,document.documentElement.scrollWidth,document.documentElement.scrollHeight]
    })
    assert.deepEqual(size,[height,width,height,width],'the canvas follows a rotation')
    await page.screenshot({path:out+'/gamemonetize-'+height+'x'+width+'.png'})
    for(const target of [page,ref])await target.setViewportSize({width,height})
    await page.waitForTimeout(500)
    await click('flask1')
    await page.waitForTimeout(2600)
    assert.equal((await stored()).level,2)
    await page.screenshot({path:out+'/gamemonetize-'+width+'x'+height+'.png'})
    assert.deepEqual(errors,[])
    await close()
  }
  for(const sdk of ['blocked','broken','slow']){
    // 5. The SDK is blocked, throws, or answers late: the game starts and plays without it.
    const {page,frame,errors,calls,stored,click,close}=await open(640,360,{sdk})
    // The last field of the first entry: the game canvas was on screen when the slow SDK ran.
    if(sdk==='slow')assert.equal((await calls())[0],'sdk:function:false:true','the game does not wait for a slow SDK')
    await click('flask0')
    await click('flask1')
    await page.waitForTimeout(2600)
    assert.equal((await stored()).level,2,'playable with the SDK '+sdk)
    const before=(await stored()).sparks
    if(sdk==='slow'){
      await logged(frame,'SDK_READY','sdk:function:false:true')
      await click('double')
      await logged(frame,'SDK_GAME_START','showRewarded:true')
      await page.waitForTimeout(400)
      assert((await stored()).sparks>before,'ads turn on when a slow SDK arrives')
    }else{
      // The offer is not drawn, so a press where it would be does nothing.
      await click('double','game')
      await page.waitForTimeout(400)
      assert.equal((await stored()).sparks,before)
      assert.equal(await frame.evaluate(()=>typeof window.sdk),'undefined')
    }
    assert.deepEqual(errors.filter(text=>text!=='sdk broke'),[])
    await close()
  }
  console.log('gamemonetize: all checks passed')
}finally{await browser.close();await server.close();await debug.close();portal.close()}
