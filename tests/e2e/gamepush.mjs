// Browser check of artifacts/builds/gamepush (npm run build:gamepush first).
// The game runs in a cross-origin iframe, as on a portal, with a stand-in for the GamePush SDK.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdir } from 'node:fs/promises'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { execFileSync } from 'node:child_process'
import { MIRRORS, PLACEHOLDER } from '../../scripts/gamepush.mjs'

const out='artifacts/portals', root='artifacts/builds/gamepush'

// 1. The archive: index.html at the root, relative paths, one SDK, no debug interface.
{
  const files=readdirSync(root,{recursive:true}).filter(file=>statSync(root+'/'+file).isFile())
  const text=files.map(file=>readFileSync(root+'/'+file,'utf8')).join('\n')
  const html=readFileSync(root+'/index.html','utf8')
  // Inert text: licence credits, an XML namespace and Pixi's optional console greeting.
  const inert=new Set(['https://github.com/xmldom/xmldom/graphs/contributors','https://github.com/jindw/xmldom/graphs/contributors',
    'http://www.w3.org/2000/svg','http://www.pixijs.com/'])
  const urls=[...new Set(text.match(/(?:https?|wss?):\/\/[^\s"'`<>)\\]+/gi))].filter(url=>!inert.has(url))
  assert.deepEqual(urls,[],'the only addresses are the four SDK mirrors inside the loader')
  assert(!/["'`]\/\/[\w-]+\.\w|reachGoal|__pgs|sendBeacon|window\.open|PokiSDK|YaGames|vkBridge|crazygames-sdk|GamePix|gdsdk|GD_OPTIONS|gamemonetize|SDK_OPTIONS|gmBridge/.test(text),'another SDK or a debug interface')
  assert(!/(?:src|href)="(?:\/|https?:)/.test(html),'paths are relative')
  assert.equal(html.split('onGPInit').length,3)
  assert(html.indexOf('type="module"')<html.indexOf('onGPInit')&&html.trimEnd().endsWith('</script>\n</body></html>'),'the loader stands before </body>')
  const query=html.match(/"\?projectId=([^&"]+)&publicToken=([^&"]+)&callback=onGPInit"/)
  assert(query,'the loader carries the IDs')
  const real=query[1]!==PLACEHOLDER.projectId
  assert.equal(real,query[2]!==PLACEHOLDER.publicToken)
  const zip='artifacts/kits/gamepush'+(real?'':'-NO-ID')+'.zip'
  const listed=execFileSync('unzip',['-Z1',zip],{encoding:'utf8'}).trim().split('\n').sort()
  assert.deepEqual(listed,files.map(String).sort(),'the archive holds exactly the release files')
  assert(listed.includes('index.html')&&statSync(zip).size<200*1024**2)
  assert.equal(statSync('artifacts/kits/gamepush'+(real?'-NO-ID':'')+'.zip',{throwIfNoEntry:false}),undefined,'no stale archive')
  console.log('archive',zip,statSync(zip).size,'bytes,',listed.length,'files')
  // Whatever else has been built next to it carries no trace of GamePush.
  for(const other of ['dist',...readdirSync('artifacts/builds').filter(name=>name!=='gamepush').map(name=>'artifacts/builds/'+name)]){
    if(!statSync(other,{throwIfNoEntry:false}))continue
    const found=readdirSync(other,{recursive:true}).filter(file=>statSync(other+'/'+file).isFile())
      .filter(file=>/gpBridge|onGPInit|gamepush|eponesh|game-score|aHR0cHM6Ly9ncy5lcG9uZXNo/i.test(readFileSync(other+'/'+file,'utf8')))
    assert.deepEqual(found,[],other+' contains GamePush code')
    console.log(other,'has no GamePush code')
  }
}

// Stand-in for game-score.js. The frame address selects its behaviour:
// ?gp_type=OK&gp_lang=en, ?ads=fail (no fill), ?cloud=<level> (a cloud copy that is further).
const mock=`(()=>{
  const q=new URLSearchParams(location.search),fail=q.get('ads')==='fail'
  const src=document.currentScript.src,log=window.calls=['sdk:'+!!window.gpBridge]
  const bus=()=>{const m={};return{on:(n,f)=>(m[n]??=[]).push(f),emit:(n,v)=>(m[n]||[]).forEach(f=>f(v))}}
  const main=bus(),ads=bus(),sounds=bus(),wait=ms=>new Promise(done=>setTimeout(done,ms))
  const fields={progress:''}
  if(q.get('cloud'))fields.progress=JSON.stringify({version:2,level:+q.get('cloud'),sparks:40,boosters:{undo:1,hint:1,extraFlask:1},
    meta:0,familiars:[],letters:[],streak:0,lastVisitDate:'',dailyDoneDate:'',seen:[],
    settings:{lang:'en',music:true,sound:true,symbols:false},updatedAt:1})
  async function play(kind){
    log.push('show:'+kind)
    await wait(100)
    if(fail)return false
    gp.isPaused=true;main.emit('pause');sounds.emit('mute');ads.emit('start');ads.emit(kind+':start')
    await wait(700)
    ads.emit(kind+':close',true);ads.emit('close',true);sounds.emit('unmute');gp.isPaused=false;main.emit('resume')
    return true
  }
  const gp={language:q.get('gp_lang')||'en',isPaused:false,platform:{type:q.get('gp_type')||'CUSTOM',tag:''},
    player:{ready:wait(30),get:k=>fields[k],set:(k,v)=>{fields[k]=v;log.push('set:'+k)},sync:async()=>{log.push('sync')}},
    ads:{isFullscreenAvailable:true,isRewardedAvailable:true,on:ads.on,
      showFullscreen:()=>play('fullscreen'),showRewardedVideo:()=>play('rewarded')},
    sounds:{isMuted:false,isSFXMuted:false,isMusicMuted:false,on:sounds.on},on:main.on,
    gameStart:()=>log.push('gameStart'),gameplayStart:()=>log.push('start'),gameplayStop:()=>log.push('stop')}
  window.gpTest={gp,fields,emit:(n)=>{log.push(n);gp.isPaused=n==='pause';main.emit(n)},sound:n=>sounds.emit(n)}
  setTimeout(()=>window[new URL(src).searchParams.get('callback')](gp),30)
})()`

await mkdir(out,{recursive:true})
const server=await preview({build:{outDir:root},preview:{host:'127.0.0.1',port:4287,open:false}})
const browser=await chromium.launch({channel:process.env.PGS_CHANNEL,args:['--enable-unsafe-swiftshader']})
const origin=new URL(server.resolvedUrls.local[0]).origin
// The portal page lives on another origin. Chromium refuses a loopback frame inside a public page,
// so the stand-in portal is a second local server.
let query=''
const portal=createServer((_,res)=>res.setHeader('content-type','text/html').end(
  '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;overflow:hidden"><iframe src="'+origin+'/'+query+
  '" style="display:block;border:0;width:100vw;height:100vh" allow="autoplay"></iframe>'))
// Any free port: another portal check may be running next to this one.
await new Promise(done=>portal.listen(0,'127.0.0.1',done))
const host='http://127.0.0.1:'+portal.address().port+'/'

async function open(width,height,{locale='en-US',search='',touch=false,blocked=false,seed}={}){
  query=search
  const page=await browser.newPage({viewport:{width,height},locale,hasTouch:touch,isMobile:touch})
  const errors=[], requests=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',message=>{if(message.type()==='error'&&!blocked)errors.push(message.text())})
  await page.route('**/*',async route=>{
    const request=route.request(), url=request.url()
    if(url===host)return route.continue()
    if(MIRRORS.includes(url.split('?')[0])){
      requests.push(request.method()+' '+url)
      if(blocked)return route.abort()
      const headers={'access-control-allow-origin':'*'}
      return request.method()==='HEAD'?route.fulfill({status:200,headers}):route.fulfill({contentType:'text/javascript',headers,body:mock})
    }
    if(new URL(url).origin!==origin){errors.push(url);return route.abort()}
    await route.continue()
  })
  // Count audio contexts to observe that sound stops together with the game.
  await page.addInitScript(seed=>{
    const Real=window.AudioContext
    window.audio=[]
    window.AudioContext=class extends Real{constructor(...args){super(...args);window.audio.push(this)}}
    if(seed&&window.top!==window.self&&!localStorage.getItem('lunovar_save_v2'))localStorage.setItem('lunovar_save_v2',seed)
  },seed)
  const began=Date.now()
  await page.goto(host)
  const frame=page.frames().find(f=>f.url().startsWith(origin))??await page.waitForEvent('framenavigated',f=>f.url().startsWith(origin))
  await frame.locator('#stage canvas').waitFor({timeout:15000})
  const loaded=Date.now()-began
  await page.waitForTimeout(450)
  const calls=()=>frame.evaluate(()=>window.calls)
  const save=()=>frame.evaluate(()=>JSON.parse(localStorage.getItem('lunovar_save_v2')))
  const audio=()=>frame.evaluate(()=>window.audio.map(ctx=>ctx.state))
  const tap=(x,y)=>touch?page.touchscreen.tap(x,y):page.mouse.click(x,y)
  return {page,frame,errors,requests,calls,save,audio,tap,loaded}
}

// The two flasks of the first lesson, found as a player with a mouse finds them: by the cursor.
async function flasks(page,frame,width,height){
  const cursor=()=>frame.evaluate(()=>getComputedStyle(document.querySelector('#stage canvas')).cursor)
  for(let y=Math.round(height*0.4);y<height*0.85;y+=Math.max(12,Math.round(height/60))){
    const runs=[]
    let run
    for(let x=10;x<width-10;x+=8){
      await page.mouse.move(x,y)
      if(await cursor()==='pointer'){if(run)run[1]=x;else runs.push(run=[x,x])}
      else run=undefined
    }
    const wide=runs.filter(([a,b])=>b-a>=16)
    if(wide.length===2)return wide.map(([a,b])=>[Math.round((a+b)/2),y+6])
  }
  throw new Error('flasks not found at '+width+'x'+height)
}
const canvasSize=frame=>frame.evaluate(()=>{
  const r=document.querySelector('#stage canvas').getBoundingClientRect()
  return [r.width,r.height,document.documentElement.scrollWidth,document.documentElement.scrollHeight]
})

try{
  {
    // 2. Portal frame, 640 x 360, mouse: loading, lifecycle, pause, sound, rewarded video, cloud copy.
    const {page,frame,errors,requests,calls,save,audio}=await open(640,360)
    assert.equal(await frame.evaluate(()=>window.top!==window.self),true,'runs inside a frame')
    assert.equal(await frame.title(),'Lunovar')
    assert.equal(await frame.evaluate(()=>document.documentElement.lang),'en')
    assert.equal(await frame.evaluate(()=>!!(window.__pgs||window.__pgsExportAnalytics||window.__pgsDownloadAnalytics)),false)
    assert.equal(requests.filter(line=>line.startsWith('GET')).length,1,'the SDK is loaded once, from one mirror')
    assert(requests.every(line=>/\?projectId=[^&]+&publicToken=[^&]+&callback=onGPInit$/.test(line)||line.startsWith('HEAD')))
    // The first checkpoint of a new profile may already be on its way to the player field.
    assert.deepEqual((await calls()).filter(call=>call!=='set:progress'&&call!=='sync'),['sdk:true','gameStart'],'no ad and no gameplay signal at startup')

    const [a,b]=[[247,221],[393,221]]
    await page.mouse.click(...a)
    await page.waitForTimeout(150)
    assert.deepEqual(await audio(),['running'],'the first click unlocks audio')
    assert((await calls()).includes('start'))
    await page.mouse.click(...b)
    // The pour is under way: the SDK pauses the game.
    await frame.evaluate(()=>{window.gpTest.emit('pause');window.gpTest.emit('pause')})
    await page.waitForTimeout(2600)
    assert.deepEqual(await audio(),['suspended'],'pause silences the game')
    assert.notEqual((await save())?.level,2,'pause stops the game')
    await frame.evaluate(()=>{window.gpTest.emit('resume');window.gpTest.emit('resume')})
    await page.waitForTimeout(2600)
    assert.deepEqual(await audio(),['running'],'resume restores audio')
    assert.equal((await save()).level,2,'resume lets the game go on')
    assert(!(await calls()).some(call=>call.startsWith('show:')),'no ad without a request')
    await page.waitForTimeout(2200)
    assert((await calls()).includes('set:progress')&&(await calls()).includes('sync'),'progress goes to the player field')
    assert.equal(JSON.parse(await frame.evaluate(()=>window.gpTest.fields.progress)).level,2)

    // The platform switches: all sound, then only music.
    await frame.evaluate(()=>window.gpTest.sound('mute'))
    await page.waitForTimeout(100)
    assert.deepEqual(await audio(),['suspended'],'the platform mute silences the game')
    await frame.evaluate(()=>window.gpTest.sound('unmute'))
    await page.waitForTimeout(100)
    assert.deepEqual(await audio(),['running'])

    // Rewarded video: only after the player presses the offer on the victory screen.
    const before=(await save()).sparks
    await page.mouse.click(460,221)
    await frame.waitForFunction(()=>window.calls.includes('show:rewarded'),null,{timeout:4000})
    await page.waitForTimeout(400)
    assert.deepEqual(await audio(),['suspended'],'the ad break silences the game')
    await page.screenshot({path:out+'/gamepush-ad.png'})
    await page.waitForTimeout(900)
    assert.deepEqual(await audio(),['running'])
    assert.deepEqual((await calls()).filter(call=>call.startsWith('show:')),['show:rewarded'])
    assert((await save()).sparks>before,'a watched video grants the bonus')
    const granted=(await save()).sparks
    await page.mouse.click(460,221)
    await page.waitForTimeout(600)
    assert.equal((await save()).sparks,granted,'the bonus is granted once')
    assert.deepEqual((await calls()).filter(call=>call.startsWith('show:')),['show:rewarded'])
    await page.screenshot({path:out+'/gamepush.png'})
    console.log('gamepush 640x360',await calls())
    assert.deepEqual(errors,[])
    await page.close()
  }
  {
    // 3. No fill: the player is told, nothing is granted and the game goes on.
    const {page,errors,calls,save}=await open(640,360,{search:'?ads=fail'})
    await page.mouse.click(247,221)
    await page.mouse.click(393,221)
    await page.waitForTimeout(2600)
    const before=(await save()).sparks
    await page.mouse.click(460,221)
    await page.waitForTimeout(500)
    assert((await calls()).includes('show:rewarded'))
    await page.screenshot({path:out+'/gamepush-no-ad.png'})
    await page.waitForTimeout(500)
    assert.equal((await save()).sparks,before,'no bonus without a watched video')
    assert.deepEqual(errors,[])
    await page.close()
  }
  {
    // 4. Every mirror is blocked: the game starts after the bounded wait and is playable.
    const {page,frame,errors,requests,save,loaded}=await open(640,360,{blocked:true})
    assert(requests.length>=4&&loaded<9000,'started in '+loaded+' ms without the SDK')
    assert.equal(await frame.evaluate(()=>window.calls),undefined)
    await page.mouse.click(247,221)
    await page.mouse.click(393,221)
    await page.waitForTimeout(2600)
    assert.equal((await save()).level,2,'playable without the SDK')
    assert.deepEqual(errors,[])
    await page.close()
  }
  {
    // 5. Language. OK is Russian whatever the browser, the SDK and an earlier choice say.
    const chosen=JSON.stringify({version:2,level:1,sparks:0,boosters:{undo:1,hint:1,extraFlask:1},meta:0,familiars:[],letters:[],
      streak:0,lastVisitDate:'',dailyDoneDate:'',seen:[],settings:{lang:'en',languageChosen:true,music:true,sound:true,symbols:false},updatedAt:5})
    for(const [search,locale,seed,lang] of [
      ['?gp_type=OK&gp_lang=en','en-US',chosen,'ru'],
      ['?gp_type=VK&gp_lang=en','en-US',undefined,'ru'],
      ['?gp_type=VK&gp_lang=ru','ru-RU',chosen,'en'],
      ['?gp_type=CUSTOM&gp_lang=de','ru-RU',undefined,'en'],
      ['?gp_type=CUSTOM&gp_lang=ru','en-US',undefined,'ru'],
      ['?gp_type=CUSTOM&gp_lang=pt','en-US',undefined,'pt-BR']
    ]){
      const {page,frame,errors}=await open(640,360,{search,locale,seed})
      assert.equal(await frame.evaluate(()=>document.documentElement.lang),lang,search)
      assert.equal(await frame.title(),lang==='ru'?'Луновар':'Lunovar',search)
      if(search.includes('OK')){
        await page.screenshot({path:out+'/gamepush-ok.png'})
        // The imposed language is not stored as the player's own choice, and the header has no switch.
        await page.mouse.click(247,221)
        await page.waitForTimeout(300)
        const saved=await frame.evaluate(()=>JSON.parse(localStorage.getItem('lunovar_save_v2')).settings)
        assert.equal(saved.lang,'ru')
        assert.equal(saved.languageChosen,undefined)
        await page.mouse.move(498,28)
        assert.notEqual(await frame.evaluate(()=>getComputedStyle(document.querySelector('#stage canvas')).cursor),'pointer','no language switch on OK')
      }
      assert.deepEqual(errors,[])
      await page.close()
    }
  }
  {
    // 6. A cloud copy that is further than the device opens the home screen of that profile.
    const {page,frame,errors,save}=await open(640,360,{search:'?cloud=9'})
    assert.equal((await save()).level,9,'the cloud copy is taken')
    await page.screenshot({path:out+'/gamepush-cloud.png'})
    assert.deepEqual(errors,[])
    await page.close()
  }
  // 7. Desktop and mobile frames: the canvas fills the frame without scrolling, level 1 is playable.
  for(const [width,height,touch] of [[1920,1080,false],[1440,900,false],[1024,768,true],[375,667,true],[414,896,true]]){
    // The flasks are located with a mouse in a separate page, then played with the input of the device.
    const probe=await open(width,height)
    const [a,b]=await flasks(probe.page,probe.frame,width,height)
    await probe.page.close()
    const {page,frame,errors,save,tap}=await open(width,height,{touch})
    assert.deepEqual(await canvasSize(frame),[width,height,width,height],'the canvas fills the frame without scrolling')
    await page.screenshot({path:out+`/gamepush-${width}x${height}.png`})
    if(!touch){
      await page.mouse.move(...a)
      assert.equal(await frame.evaluate(()=>getComputedStyle(document.querySelector('#stage canvas')).cursor),'pointer','a flask reacts to the mouse')
    }
    await tap(...a)
    await page.waitForTimeout(200)
    await tap(...b)
    await page.waitForTimeout(2600)
    assert.equal((await save()).level,2,`level 1 is playable at ${width}x${height} with ${touch?'touch':'a mouse'}`)
    await page.screenshot({path:out+`/gamepush-${width}x${height}-win.png`})
    if(touch){
      // Rotation: the canvas follows the new frame size.
      await page.setViewportSize({width:height,height:width})
      await page.waitForTimeout(400)
      assert.deepEqual(await canvasSize(frame),[height,width,height,width],'the canvas follows a rotation')
      await page.screenshot({path:out+`/gamepush-${height}x${width}.png`})
    }
    console.log('gamepush',width+'x'+height,touch?'touch':'mouse','ok')
    assert.deepEqual(errors,[])
    await page.close()
  }
  console.log('gamepush: all checks passed')
}finally{await browser.close();await server.close();portal.close()}
