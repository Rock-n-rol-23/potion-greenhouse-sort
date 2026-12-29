import {afterEach,expect,it,vi} from 'vitest'
import {newSave,loadLocal,saveLocal,SAVE_KEY} from '../../src/core/save'

afterEach(()=>vi.unstubAllGlobals())

it.each([false,true])('imports a v1 checkpoint from the other public URL exactly once (zone array %s)',zones=>{
  const s=newSave('en')
  Object.assign(s,{level:19,meta:9,seeds:7,letters:[8,16],familiars:['firefly','hedgehog'],seen:['hidden']})
  const legacy=JSON.stringify(zones?{...s,settings:{...s.settings,lang:null},meta:[8,1],seenMechanics:s.seen}:s)
  const storage=new Map([['pgs_save_v1',legacy]])
  vi.stubGlobal('localStorage',{getItem:(key:string)=>storage.get(key)??null,setItem:(k:string,v:string)=>storage.set(k,v)})
  const save=loadLocal()!
  expect(save).toMatchObject({level:19,meta:9,seeds:7,letters:[8,16],familiars:['firefly','hedgehog'],seen:['hidden']})
  save.level++
  save.settings.languageChosen=true
  save.settings.lang='ru'
  saveLocal(save)
  expect(storage.get('pgs_save_v1')).toBe(legacy)
  expect(SAVE_KEY).not.toBe('pgs_save_v1')
  expect(loadLocal()).toEqual(save)
})

it('imports an endless checkpoint without resetting the campaign or overwriting the old key',()=>{
  const legacy={...newSave('en'),level:86,meta:[8,8],seeds:85}
  vi.stubGlobal('localStorage',{getItem:(key:string)=>key==='pgs_save_v1'?JSON.stringify(legacy):null})
  expect(loadLocal()).toMatchObject({level:73,endlessLevel:86,meta:16,seeds:85})
})
