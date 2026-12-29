import {afterEach, describe, expect, it, vi} from 'vitest'
import {complete, won} from '../../src/core/rules'
import {Practice, drawPractice} from '../../src/ui/practice'
import type {Buttons} from '../../src/view/layout'
import type {Ctx} from '../../src/view/paint'

const tap=(p:Practice,...flasks:number[])=>flasks.forEach(i=>p.act('practice'+i))
afterEach(()=>vi.unstubAllGlobals())

describe('Practice',()=>{
  it('teaches one, two and three pours with a valid guide for both taps',()=>{
    const p=new Practice()
    for(let step=0;step<3;step++){
      expect(p.step).toBe(step)
      for(let j=0;j<=step;j++){
        expect(p.guide).toBeGreaterThanOrEqual(0)
        tap(p,p.guide)
        expect(p.selected).toBeGreaterThanOrEqual(0)
        tap(p,p.guide)
        expect(p.selected).toBe(-1)
        expect(p.feedback).toBeUndefined()
      }
      expect(won(p.board)).toBe(true)
      expect(p.finished).toBe(step===2)
      p.act('practiceNext')
    }
    expect(p.finished).toBe(true)
    p.act('practiceAgain')
    expect(p).toEqual(new Practice())
  })

  it('allows mirrored solutions and responds to misclicks without altering a puzzle',()=>{
    const p=new Practice()
    tap(p,1,0)
    p.act('practiceNext')
    const board=p.board
    tap(p,1)
    expect(p.feedback).toBe('blocked')
    tap(p,0,2)
    expect(p.feedback).toBe('different')
    expect(p.board).toBe(board)
    expect(p.selected).toBe(0)
    tap(p,1)
    expect(complete(p.board[1])).toBe(true)
    expect(p.board[0].layers).toEqual([4,4])
    tap(p,1)
    expect(p.feedback).toBe('sealed')
    tap(p,2,0)
    p.act('practiceNext')
    tap(p,2)
    expect(p.feedback).toBe('empty')
    tap(p,1,0)
    expect(p.feedback).toBe('full')
    tap(p,2,0,1,2,0)
    expect(p.finished).toBe(true)
  })

  it('keeps practice instances isolated and permits cancellation and restart',()=>{
    const p=new Practice(), another=new Practice()
    p.act('practiceNext')
    tap(p,0,0)
    expect(p.selected).toBe(-1)
    tap(p,0,1)
    expect(another.solved).toBe(false)
    p.act('practiceReset')
    expect(p).toEqual(another)
  })

  it.each(['ru','en','pt-BR'] as const)('publishes usable, non-overlapping controls in %s',lang=>{
    const gradient={addColorStop:()=>{}}
    const c=new Proxy({} as Ctx,{
      get:(_,key)=>key==='measureText'?(s:string)=>({width:s.length*9}):()=>gradient
    })
    vi.stubGlobal('Path2D',class {})
    const p=new Practice()
    for(const [w,h] of [[320,568],[375,812],[480,270],[620,320],[620,360],[620,720]]){
      const buttons:Buttons={}
      drawPractice(c,p,lang,w,h,600,600,buttons)
      const controls=Object.values(buttons)
      expect(Object.keys(buttons)).toEqual(['practice0','practice1','practiceReset','close'])
      for(const [i,b] of controls.entries()){
        expect(Math.min(b.w,b.h)).toBeGreaterThanOrEqual(44)
        expect(Math.abs(b.x-w/2)+b.w/2).toBeLessThanOrEqual(w/2)
        expect(Math.abs(b.y-h/2)+b.h/2).toBeLessThanOrEqual(h/2)
        for(const other of controls.slice(i+1)){
          expect(Math.abs(b.x-other.x)>=(b.w+other.w)/2 ||
            Math.abs(b.y-other.y)>=(b.h+other.h)/2).toBe(true)
        }
      }
    }
  })
})
