import {afterEach,expect,it,vi} from 'vitest'
import {newSave,loadLocal,saveLocal,chooseSave,SAVE_KEY,PREVIOUS_KEY} from '../../src/core/save'
import {visit,winDaily} from '../../src/core/daily'

afterEach(()=>vi.unstubAllGlobals())

function profileStorage() {
  const date='2026-12-29'
  const v1={...newSave('ru'),level:26,meta:6,sparks:17,updatedAt:300,streak:4,
    lastVisitDate:date,dailyDoneDate:date,familiars:['firefly'],letters:[8,16,24]}
  const {sparks,...rest}=v1
  const previous={...rest,version:1,seeds:sparks}
  const store=new Map([[PREVIOUS_KEY,JSON.stringify(previous)],
    ['pgs_save_v1',JSON.stringify({...previous,level:63,seeds:999})]])
  vi.stubGlobal('localStorage',{
    getItem:(key:string)=>store.get(key)??null,
    setItem:(key:string,value:string)=>store.set(key,value)
  })
  return {store,v1,date}
}

it.each(['{broken','{"version":2}'])('backs up a damaged v2 and recovers the whole v1 checkpoint (%s)',raw=>{
  const {store,v1,date}=profileStorage()
  store.set(SAVE_KEY,raw)
  const save=loadLocal()!
  expect(store.get(SAVE_KEY+'_corrupt')).toBe(raw)
  expect(save).toEqual(v1)
  expect(visit(save,date)).toBeNull()
  expect(winDaily(save,date)).toBe(0)
  expect(save).toEqual(v1)
  saveLocal(save)
  expect(loadLocal()).toEqual(save)
})

it('keeps the furthest save, breaks ties by time and prefers v2 at an exact tie',()=>{
  const {store,v1}=profileStorage()
  const v2={...newSave('en'),level:25,updatedAt:400,sparks:11,meta:5}
  store.set(SAVE_KEY,JSON.stringify(v2))
  expect(loadLocal()).toEqual(v1)
  const tied={...v2,level:v1.level,updatedAt:v1.updatedAt}
  store.set(SAVE_KEY,JSON.stringify({...tied,updatedAt:299}))
  expect(loadLocal()).toEqual(v1)
  store.set(SAVE_KEY,JSON.stringify(tied))
  expect(loadLocal()).toEqual(tied)
  store.set(PREVIOUS_KEY,'{')
  expect(loadLocal()).toEqual(tied)
})

it('only imports the other public game if neither local nor cloud Lunovar data is valid',()=>{
  const {store}=profileStorage()
  const cloud={...newSave('en'),level:28,sparks:12}
  expect(loadLocal(cloud)).toEqual(cloud)
  store.set(PREVIOUS_KEY,'{}')
  store.set(SAVE_KEY,'{')
  expect(loadLocal(cloud)).toEqual(cloud)
  expect(loadLocal()).toMatchObject({level:63,sparks:999})
  vi.stubGlobal('localStorage',{getItem(){throw new Error('blocked')}})
  expect(loadLocal(cloud)).toEqual(cloud)
})

it.each([false,true])('imports a v1 checkpoint from the other public URL exactly once (zone array %s)',zones=>{
  const {sparks,...s}=newSave('en')
  Object.assign(s,{version:1,level:19,meta:9,seeds:7,letters:[8,16],familiars:['firefly','hedgehog'],seen:['hidden']})
  const legacy=JSON.stringify(zones?{...s,settings:{...s.settings,lang:null},meta:[8,1],seenMechanics:s.seen}:s)
  const storage=new Map([['pgs_save_v1',legacy]])
  vi.stubGlobal('localStorage',{getItem:(key:string)=>storage.get(key)??null,setItem:(k:string,v:string)=>storage.set(k,v)})
  const save=loadLocal()!
  expect(save).toMatchObject({version:2,level:19,meta:9,sparks:7,letters:[8,16],familiars:['firefly','hedgehog'],seen:['hidden']})
  save.level++
  save.settings.languageChosen=true
  save.settings.lang='ru'
  saveLocal(save)
  expect(storage.get('pgs_save_v1')).toBe(legacy)
  expect(SAVE_KEY).not.toBe('pgs_save_v1')
  expect(loadLocal()).toEqual(save)
})

it('imports an endless checkpoint without resetting the campaign or overwriting the old key',()=>{
  const {sparks,...s}=newSave('en')
  const legacy={...s,version:1,level:86,meta:[8,8],seeds:85}
  vi.stubGlobal('localStorage',{getItem:(key:string)=>key==='pgs_save_v1'?JSON.stringify(legacy):null})
  expect(loadLocal()).toMatchObject({level:73,endlessLevel:86,meta:16,sparks:85})
})

it.each(Array.from({length:17},(_,i)=>i))('keeps the complete v1 profile at step %i, locally and in the cloud',meta=>{
  const current=newSave('ru')
  Object.assign(current,{level:73,endlessLevel:114,meta,sparks:37,streak:9,letters:[8,16,24,32],
    familiars:['firefly','hedgehog','owl','fox'].filter((_,i)=>meta>=[3,8,12,16][i]),
    seen:['hidden','fixedColor','skipGuide'],lastVisitDate:'2026-12-29',dailyDoneDate:'2026-12-29',updatedAt:100})
  current.settings.languageChosen=true
  current.settings.music=false
  current.boosters={hint:8,extraFlask:0,undo:12}
  const {sparks,...other}=current
  const previous={...other,version:1,seeds:sparks}
  const raw=JSON.stringify(previous)
  const store=new Map([[PREVIOUS_KEY,raw]])
  vi.stubGlobal('localStorage',{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v)})
  expect(chooseSave(null,previous)).toEqual(current)
  const migrated=loadLocal()!
  expect(migrated).toEqual(current)
  migrated.sparks-=2
  saveLocal(migrated)
  expect(store.get(PREVIOUS_KEY)).toBe(raw)
  expect(loadLocal()).toEqual(migrated)
  expect(JSON.parse(store.get(SAVE_KEY)!)).not.toHaveProperty('seeds')
})

it.each([SAVE_KEY,PREVIOUS_KEY,'pgs_save_v1'])('normalizes pt in %s without resetting the profile',key=>{
  const {sparks,...s}=newSave('pt-BR')
  const raw=JSON.stringify({...s,version:key===SAVE_KEY?2:1,level:28,
    ...(key===SAVE_KEY?{sparks:17}:{seeds:17}),meta:key==='pgs_save_v1'?[8,1]:9,
    settings:{...s.settings,lang:'pt',languageChosen:true}})
  vi.stubGlobal('localStorage',{getItem:(k:string)=>key===k?raw:null})
  expect(loadLocal()).toMatchObject({level:28,sparks:17,meta:9,settings:{lang:'pt-BR',languageChosen:true}})
})

it('keeps legacy letter numbers without tying a local or cloud checkpoint to the retired content',()=>{
  const {v1,store}=profileStorage()
  for(const letters of [[8,16,24,32,999],[8,'old',null],undefined,null,{invalid:true},'bad']){
    const raw={...v1,letters}
    const expected={...v1,letters:Array.isArray(letters)?letters.filter(Number.isInteger):[]}
    expect(chooseSave(null,raw)).toEqual(expected)
    store.set(SAVE_KEY,JSON.stringify(raw))
    expect(loadLocal()).toEqual(expected)
    expect(store.has(SAVE_KEY+'_corrupt')).toBe(false)
  }
})
