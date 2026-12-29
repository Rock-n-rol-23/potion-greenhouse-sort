import {afterEach,expect,it,vi} from 'vitest'
import {newSave,loadLocal,saveLocal,chooseSave,SAVE_KEY,PREVIOUS_KEY} from '../../src/core/save'

afterEach(()=>vi.unstubAllGlobals())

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
