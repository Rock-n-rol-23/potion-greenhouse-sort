import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdir } from 'node:fs/promises'
import { readFileSync, readdirSync, statSync } from 'node:fs'

const gamepixSDK='https://integration.gamepix.com/sdk/v3/gamepix.sdk.js'
// Inert text: licence credits, an XML namespace and Pixi's optional console greeting.
const inertURLs=new Set([
  'https://github.com/xmldom/xmldom/graphs/contributors',
  'https://github.com/jindw/xmldom/graphs/contributors',
  'http://www.w3.org/2000/svg',
  'http://www.pixijs.com/'
])
function checkGamePixFiles(){
  const root='artifacts/builds/gamepix'
  const text=readdirSync(root,{recursive:true}).map(file=>root+'/'+file).filter(file=>statSync(file).isFile())
    .map(file=>readFileSync(file,'utf8')).join('\n')
  const urls=[...new Set(text.match(/(?:https?|wss?):\/\/[^\s"'`<>)\\]+/gi))].filter(url=>!inertURLs.has(url))
  assert.deepEqual(urls,[gamepixSDK])
  assert(!/["'`]\/\/[\w-]+\.\w|reachGoal|__pgsDownloadAnalytics\s*=|sendBeacon|window\.open/.test(text))
  const html=readFileSync(root+'/index.html','utf8')
  const order=['window.GamePixConfig','src="'+gamepixSDK+'"','type="module"'].map(part=>html.indexOf(part))
  assert(order[0]>0&&order[0]<order[1]&&order[1]<order[2])
  assert.equal(html.match(/<title>[^<]*<\/title>/)[0],'<title>Lunovar</title>')
  assert(html.indexOf('window.GamePixEarly')>order[1]&&html.indexOf('window.GamePixEarly')<order[2])
}

const out='artifacts/portals'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:process.env.PGS_CHANNEL,args:['--enable-unsafe-swiftshader']})
try{
  for(const name of ['yandex','vk','poki','crazygames-basic','crazygames-full','gamepix','itch']){
    if(name==='gamepix')checkGamePixFiles()
    const server=await preview({build:{outDir:'artifacts/builds/'+name},preview:{host:'127.0.0.1',port:4195,open:false}})
    const page=await browser.newPage({viewport:{width:640,height:360},locale:name==='poki'||name==='gamepix'?'ru-RU':'en-US'})
    const errors=[]
    try{
      page.on('pageerror',err=>errors.push(err.message))
      const url=new URL(server.resolvedUrls.local[0])
      await page.route('**/*',async route=>{
        if(name==='gamepix'&&route.request().url()===gamepixSDK)
          return route.fulfill({contentType:'text/javascript',body:'window.calls.push(window.GamePixConfig.lifecycle)'})
        if(new URL(route.request().url()).origin!==url.origin){
          errors.push(route.request().url())
          return route.abort()
        }
        await route.continue()
      })
      await page.addInitScript(name=>{
        const portuguese=new URLSearchParams(location.search).get('sdkTest')==='pt'
        const log=window.calls=[]
        const record=s=>()=>log.push(s)
        const basic={gameplayStart:record('start'),gameplayStop:record('stop')}
        if(name==='poki') window.PokiSDK={
          ...basic,init:record('init'),gameLoadingFinished:record('ready'),getLanguage:()=>portuguese?'pt':'en',
          commercialBreak:async()=>false,rewardedBreak:async()=>false
        }
        if(name==='yandex') window.YaGames={init:async()=>({
          environment:{i18n:{lang:portuguese?'pt':'ru'}},
          adv:{showRewardedVideo:({callbacks})=>{log.push('unavailable');callbacks.onError()} },
          features:{LoadingAPI:{ready:record('ready')},GameplayAPI:{start:record('start'),stop:record('stop')}},
          getPlayer:async()=>({getData:()=>({}),setData:record('save')})
        })}
        if(name==='gamepix')window.GamePix={
          lang:()=>portuguese?'pt':'fr',events:{on:()=>()=>{}},
          lifecycle:{loading:n=>log.push(n),loaded:async()=>log.push('ready'),gameStart:record('start')},
          ads:{interstitial:async()=>({success:false}),
            reward:async()=>{log.push('unavailable');return {success:false,message:'no fill'}}}
        }
        if(name==='vk')window.vkBridge={send:async method=>{log.push(method);return {result:true}},
          subscribe:()=>{},supports:()=>false}
        if(name.startsWith('crazygames'))window.CrazyGames={SDK:{
          init:record('init'),user:{systemInfo:{locale:portuguese?'pt_BR':'ru-RU'}},
          data:{getItem:()=>null,setItem:record('save')},
          game:{...basic,loadingStart:record('load'),loadingStop:record('ready')},
          ad:{requestAd:(type,cb)=>{log.push('unavailable');cb.adError({code:'adsDisabled'})}}
        }}
      },name)
      const english=name==='poki'||name==='gamepix'||name==='itch'
      url.search='?debug=1&demo=1&level=72&vk_language=ru&platform=local&lang='+(english?'ru':'en')
      await page.goto(url.href)
      await page.locator('#stage canvas').waitFor()
      await page.waitForTimeout(450)
      assert.equal(await page.title(),english?'Lunovar':'Луновар')
      assert.equal(await page.evaluate(()=>!!(window.__pgs||window.__pgsExportAnalytics||window.__pgsDownloadAnalytics)),false)
      const calls=()=>page.evaluate(()=>window.calls)
      if(name!=='itch')assert((await calls()).includes(name==='vk'?'VKWebAppInit':'ready'))
      if(name.startsWith('crazygames')){
        assert((await calls()).includes('start'))
        assert((await calls()).includes('save'))
        assert(await page.evaluate(()=>!localStorage.getItem('lunovar_save_v2')))
      }
      // With a 640 × 360 viewport the two tutorial flasks straddle the centre.
      await page.mouse.click(247,221)
      if(name==='poki'||name==='gamepix')assert((await calls()).includes('start'))
      await page.mouse.click(393,221)
      await page.waitForTimeout(2600)
      if(name!=='vk'&&name!=='gamepix'&&name!=='itch')assert((await calls()).includes('stop'),name+' did not complete level 1')
      await page.screenshot({path:out+'/'+name+'.png'})
      if(name!=='poki'&&!name.startsWith('crazygames')){
        const save=await page.evaluate(()=>JSON.parse(localStorage.getItem('lunovar_save_v2')))
        assert.equal(save.level,2)
      }
      if(name==='yandex'||name==='gamepix'||name==='crazygames-full'){
        // The ad provider rejects the request. A player must still be able
        // to advance, and no bonus can be granted for a failed impression.
        await page.mouse.click(460,205)
        await page.waitForFunction(()=>window.calls.includes('unavailable'),null,{timeout:4000})
        if(name!=='crazygames-full')assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('lunovar_save_v2')).sparks),3)
      }
      if(name==='gamepix'){
        // The SDK looks in GamePix.on.<name>, then GamePix.<name>; the stub sent soundOff before the bundle loaded.
        assert.deepEqual(await page.evaluate(()=>['pause','resume','soundOn','soundOff'].map(n=>typeof window.GamePix.on[n]+typeof window.GamePix[n])),Array(4).fill('functionfunction'))
        assert.equal(await page.evaluate(()=>window.GamePixEarly),undefined)
        assert.deepEqual(await calls(),['manual',35,80,100,'ready','start','unavailable'])
        assert.equal(await page.evaluate(()=>localStorage.getItem('lunovar_events_v1')),null)
      }
      console.log(name,await calls())
      if(name!=='itch'){
        url.search='?vk_language=pt-BR&sdkTest=pt&lang=ru&analytics=1'
        await page.goto(url.href)
        await page.locator('#stage canvas').waitFor()
        assert.equal(await page.evaluate(()=>document.documentElement.lang),'pt-BR')
        assert.equal(await page.evaluate(()=>!!window.__pgsDownloadAnalytics),false)
      }
      assert.deepEqual(errors,[])
    }finally{await page.close();await server.close()}
  }
}finally{await browser.close()}
