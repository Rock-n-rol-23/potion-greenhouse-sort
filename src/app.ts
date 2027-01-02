import { phaseAt, phaseLength, lunarClosed, type MoonPhase } from './core/moon'
import { awardConstellation, canAwardConstellation, comboProgress, comboTargets } from './core/constellation'
import { supported } from './core/language'
import type { PlatformAdapter } from './platform/adapter'
import { type SaveData, saveLocal } from './core/save'
import { type Level, type Flask, type Mechanic, type Move } from './core/state'
import { amount, canSelect, pour, won, deadlock, complete } from './core/rules'
import { unlock } from './core/mechanics'
import { solve, shuffle } from './core/solver'
import { balance, buyBooster, grantBooster, useBooster, winCampaign, type Booster, type WinReward } from './core/economy'
import { lightStar, meta } from './core/meta'
import { canDaily, dailyLevel, endlessLevel, today, visit, winDaily } from './core/daily'
import { Ads, type Placement } from './services/ads'
import { Analytics } from './services/analytics'
import { AudioEngine } from './services/audio'
import pack from './config/levels.json'
import adConfig from './config/ads.json'
import gen from './config/generation.json'
import motion from './config/motion.json'
import { Practice } from './ui/practice'
import type { Buttons } from './view/layout'

export const levels = pack.levels as Level[]
export type Screen = 'play'|'pause'|'home'|'observatory'|'daily'|'streak'|'chest'|'learn'|'settings'|'languages'|'win'|'deadlock'|'recovery'|'practice'|'shop'|'ad'|'store'
type Pouring = Move & {start:number, next:Flask[], count:number, sound:boolean}
type Snapshot = {board:Flask[],moves:number,completed:number[]}
type MoonCard = 'moonFull'|'moonCycle'
type MoonLesson = 'watch'|'full'|'soon'|'closed'
export const boosters:Booster[] = ['undo','hint','extraFlask']
const now=()=>performance.now()

export class Game {
  screen:Screen='play'
  private stack:Screen[]=[]
  entered=now()
  started=now()
  board:Flask[]=[]
  level:Level=levels[0]
  colors:number[]=[]
  daily=''
  selected=-1
  selectedAt=0
  shake=-1
  shakenAt=-Infinity
  pouring?:Pouring
  landed={to:-1,at:-Infinity}
  hint?:Move
  practice=new Practice()
  private advice?:{board:Flask[],moves:number,move?:Move}
  busyAd=false
  private queued=-1
  private history:Snapshot[]=[]
  moves=0
  extra=0
  used:Booster[]=[]
  combo=0
  // Completed colours are immutable snapshots, independent of the visual ignition timer.
  private completed:number[]=[]
  comboTargets:number[]=[]
  private order={count:0,broken:false}
  private bannerUntil=0
  comboChangedAt=-Infinity
  comboAwarded=false
  phaseChangedAt=-Infinity
  previousPhase:MoonPhase='bright'
  private ruleReview=false
  private lessonActive=false
  private lessonCredited=false
  lastReveal=-1
  revealedAt=-Infinity
  litStars=new Map<number,number>()
  victory=-Infinity
  reward:WinReward={sparks:0,chest:null}
  doubled=false
  chestBonus=false
  learned:Mechanic|MoonCard='hidden'
  offer:Booster='undo'
  zone=1
  portrait=-1
  litAt=-Infinity
  adEnd=0
  demoDone?:(ok:boolean)=>void
  toast=''
  toastUntil=0
  buttons:Buttons={}
  audio=new AudioEngine()
  ads:Ads
  stats:Analytics
  private acting=false
  private active=false
  private hostPaused=false
  private blurred=false
  private pendingWin=false
  private demoNoAds=false
  private demoKit=false
  constructor(readonly platform:PlatformAdapter,readonly save:SaveData,readonly preview=false){
    this.ads=new Ads(platform, ()=>this.demo())
    this.stats=new Analytics(platform.id,()=>({
      level:this.level.id,difficulty:this.level.difficulty,moves:this.moves,
      duration_ms:Math.round(now()-this.started),boosters_used:[...this.used],
      mode:this.preview?'preview':this.daily?'daily':this.inBonus?'endless':'campaign',
      language:this.save.settings.lang
    }))
    this.level=levels[Math.min(save.level,levels.length)-1]
    this.stats.track('session_start')
    this.stats.track('language',{source:this.preview?'preview':save.settings.languageChosen?'saved':'auto'})
    const gift=visit(save)
    if(gift){this.stats.track('streak_claim',{day:save.streak,...gift});this.persist()}
    this.applySettings()
    platform.onPause?.(paused=>{this.hostPaused=paused;this.sync()})
    platform.onLanguage?.(lang=>{
      const settings=this.save.settings
      if(settings.lang===lang||(settings.languageChosen&&!platform.lockedLang))return
      settings.lang=lang
      if(platform.lockedLang)delete settings.languageChosen
      this.applySettings();this.persist()
    })
    if(save.level>3&&!preview){
      this.board=this.level.flasks
      this.colors=this.colorList()
      this.go('home')
      if(gift)this.open('streak')
    } else this.start(this.level)
  }
  tr(ru:string,en:string,pt:string){
    const lang=this.save.settings.lang
    return lang==='ru'?ru:lang==='pt-BR'?pt:en
  }
  get onHome(){return this.screen==='home'||this.stack.includes('home')}
  get fromWin(){return this.screen==='observatory'&&this.stack.at(-1)==='win'}
  get starReady(){
    const next=meta.steps[this.save.meta]
    return !!next&&this.save.sparks>=next.costSparks
  }
  get canExportEvents(){
    return !import.meta.env.VITE_PLATFORM && typeof window.__pgsDownloadAnalytics==='function' &&
      new URLSearchParams(window.location.search).get('analytics')==='1'
  }
  get busy(){return !!this.pouring||this.pendingWin||this.busyAd||this.hostPaused}
  get atEnd(){return this.save.level>levels.length}
  get nextBonus(){return this.save.endlessLevel??levels.length+1}
  get inBonus(){return this.level.id>levels.length&&!this.daily}
  get canExtra(){return this.extra<balance.extraFlaskMaxPerLevel}
  get canUndo(){return this.history.length>0}
  get showSymbols(){
    const {symbols,autoSymbols}=this.save.settings
    return symbols||(autoSymbols!==false&&this.colors.length>=9)
  }
  get comboCount(){return this.order.count}
  get comboBroken(){return this.order.broken}
  get comboComplete(){return this.comboTargets.length>0&&!this.comboBroken&&this.comboCount===this.comboTargets.length}
  get comboBanner(){return now()<this.bannerUntil}
  get phase(){
    // Freeze the winning pour in its original phase, including the victory animation.
    return phaseAt(this.level.moon,this.victory===-Infinity?this.moves:this.moves-1)
  }
  get moonLesson():MoonLesson|undefined{
    if(!this.lessonActive)return
    if(this.phase==='new')return 'closed'
    if(this.phase==='full')return this.level.moon?.mode==='cycle'?'soon':'full'
    return 'watch'
  }
  get teaching(){
    return !this.daily&&this.level.id<=3&&!this.save.seen.includes('skipGuide')
  }
  // Boards are replaced on every transfer, undo, shuffle or extra flask.
  // Solve once for a position, never once per animation frame.
  private suggestedMove():Move|undefined{
    if(this.advice?.board!==this.board||this.advice.moves!==this.moves){
      this.advice={board:this.board,moves:this.moves,move:solve(this.board,undefined,undefined,this.level.moon,this.moves)?.[0]}
    }
    // Both markers belong to the move, never to the highlighted flask.
    return this.advice.move
  }
  get guideMove():Move|undefined{
    if(this.screen!=='play'||this.pouring||this.pendingWin)return
    const moonGuide=this.moonLesson==='watch'&&(this.moves>0||this.level.moon?.mode==='cycle')
    return this.hint??(this.teaching||moonGuide?this.suggestedMove():undefined)
  }
  get showStore(){return this.platform.id==='yandex'&&this.ads.demo}
  get kitClaimed(){return this.demoKit}
  get adsOff(){return this.demoNoAds}
  private colorList(){return [...new Set(this.board.flatMap(f=>f.layers))].sort((a,b)=>a-b)}
  persist(){
    if(this.preview)return
    if(this.platform.managesSaves)this.save.updatedAt=Math.max(Date.now(),this.save.updatedAt+1)
    else saveLocal(this.save)
    void this.platform.saveData(structuredClone(this.save)).catch(()=>{})
  }
  focus(focused:boolean){this.blurred=!focused;this.sync()}
  private sync(){
    const muted=this.busyAd||this.hostPaused||this.blurred||document.hidden
    this.audio.pause(this.platform.id==='crazygames'?this.hostPaused||this.blurred||document.hidden:muted)
    const playing=!muted&&(this.acting||this.platform.id==='crazygames')&&this.screen==='play'&&!this.pendingWin
    if(this.active===playing)return
    this.active=playing
    this.ads.setPlaying(playing)
    if(playing)this.platform.gameplayStart()
    else this.platform.gameplayStop()
  }
  private applySettings(){
    const {music,sound,lang}=this.save.settings
    this.audio.settings(music,sound)
    document.documentElement.lang=lang
    document.title=this.tr('Луновар','Lunovar','Lunovar')
    document.querySelector?.('#stage canvas')?.setAttribute('aria-label',document.title)
  }
  private set(screen:Screen){
    this.screen=screen;this.entered=now();this.buttons={}
    this.toastUntil=0
    this.sync()
  }
  private go(screen:Screen){this.stack=[];this.set(screen)}
  private open(screen:Screen){this.stack.push(this.screen);this.set(screen)}
  private back(){this.set(this.stack.pop()??'play')}
  private say(ru:string,en:string,pt:string){this.toast=this.tr(ru,en,pt);this.toastUntil=now()+1800}
  private start(level:Level,daily=''){
    this.level=level;this.daily=daily;this.board=level.flasks
    this.colors=this.colorList();this.history=[];this.litStars.clear()
    this.moves=this.extra=this.combo=0;this.used=[]
    this.advice=undefined
    this.comboTargets=daily||this.inBonus?[]:comboTargets(level)
    this.completed=[];this.order={count:0,broken:false};this.comboAwarded=false
    this.comboChangedAt=this.phaseChangedAt=-Infinity;this.previousPhase='bright'
    this.ruleReview=this.lessonActive=this.lessonCredited=false;this.bannerUntil=0
    this.selected=this.queued=this.shake=-1;this.hint=this.pouring=undefined
    this.landed={to:-1,at:-Infinity}
    this.victory=this.revealedAt=-Infinity;this.doubled=this.chestBonus=false
    this.started=now();this.pendingWin=false;this.go('play')
    this.stats.track('level_start',{daily:!!daily})
    const first=level.mechanics.find(m=>gen.introduce[m]===level.id&&!this.save.seen.includes(m))
    if(first){this.learned=first;this.open('learn')}
    if(!daily&&level.id===4&&!this.save.seen.includes('comboIntro')){
      this.bannerUntil=now()+motion.comboBanner
      this.save.seen.push('comboIntro');this.persist()
    }
    if(!daily&&level.moon&&(level.id===12||level.id===16)){
      const card=level.moon.mode==='full'?'moonFull':'moonCycle'
      if(!this.save.seen.includes(card)){this.learned=card;this.open('learn')}
    }
    if(level.id===1)this.stats.track('ftue_step',{step:'first_flask'})
  }
  private markPlay(){this.acting=true;this.sync()}
  tapFlask(i:number){
    if(this.screen!=='play'||!this.board[i]||this.hostPaused||this.busyAd||this.pendingWin)return
    const t=now()
    if(this.pouring){
      if(t-this.pouring.start>=motion.defer)this.queued=i
      return
    }
    this.markPlay()
    this.toastUntil=0
    if(lunarClosed(this.board[i],this.level.moon,this.moves)){
      this.shake=i;this.shakenAt=t
      this.stats.track('invalid_move',{reason:'lunar_closed'})
      this.stats.track('phase_blocked_move',{flask:i})
      this.say('Лунная колба закрыта до Светлой луны','Moon flask closed until the bright moon','Frasco lunar fechado até a lua clara')
      return
    }
    if(this.selected===i){this.selected=-1;return}
    // Following marker 1 should always choose that flask, even if the
    // previously selected flask could pour into it in the reverse direction.
    if((this.hint??(this.moonLesson?this.guideMove:undefined))?.from===i)this.selected=-1
    const from=this.selected,count=amount(this.board,from,i,this.level.moon,this.moves)
    if(count){
      this.pouring={start:t,from,to:i,count,next:pour(this.board,from,i,this.level.moon,this.moves),sound:false}
      this.selected=-1;this.hint=undefined;return
    }
    const target=this.board[i]
    if(!canSelect(target)||from>=0){
      this.shake=i;this.shakenAt=t
      const invalid=(reason:string,ru:string,en:string,pt:string)=>{
        this.stats.track('invalid_move',{reason})
        if(!this.teaching)this.say(ru,en,pt)
      }
      if(target.frozen)invalid('frozen','Сначала растопи лёд','Melt the ice first','Derreta o gelo primeiro')
      else if(target.curtain)invalid('curtain','Собери колбу этого цвета — штора откроется',
        'Complete a flask of this colour to open the curtain','Complete um frasco desta cor para abrir a cortina')
      else if(target.layers.length===target.capacity)invalid('full','Колба заполнена','This flask is full','O frasco está cheio')
      else if(from<0&&!target.layers.length)invalid('empty','Колба пустая — выбери колбу с зельем','Empty flask — choose one with potion','Frasco vazio. Escolha um com poção')
      else invalid('different_color','Сверху другой цвет','Different colour on top','A cor do topo é diferente')
    }
    // As before, a selectable, incompatible target becomes the new source.
    if(canSelect(target)){
      this.selected=i;this.selectedAt=t;this.audio.tap()
      if(this.level.id===1)this.stats.track('ftue_step',{step:'target'})
    }
  }
  tick(t:number){
    if(this.hostPaused&&!this.demoDone)return
    const p=this.pouring
    if(p&&!p.sound&&t-p.start>=motion.approach){this.audio.pour();p.sound=true}
    if(p&&t-p.start>=motion.pour)this.finishPour(p,t)
    if(this.pendingWin&&t-this.victory>=motion.victory){
      this.pendingWin=false;this.go('win')
      if(this.canDouble())this.stats.track('rewarded_offer',{placement:this.daily?'daily':'win'})
    }
    if(this.demoDone&&t>=this.adEnd)this.demoDone(true)
  }
  private finishPour(p:Pouring,t:number){
    const before=this.phase
    this.history.push({board:this.board,moves:this.moves,completed:this.completed})
    this.bannerUntil=this.toastUntil=0
    const revealed=this.board[p.from].hidden?.[p.next[p.from].layers.length-1]
    this.board=p.next;this.moves++;this.pouring=undefined
    this.landed={to:p.to,at:t}
    this.stats.move()
    if(revealed){this.lastReveal=p.from;this.revealedAt=t}
    const sealed=this.board[p.to]
    if(complete(sealed)){
      this.litStars.set(sealed.layers[0],t)
      this.audio.complete(Math.min(++this.combo,5))
      if(!this.recordColor(sealed.layers[0],t))this.audio.chime()
    } else this.combo=0
    const queued=this.queued;this.queued=-1
    if(won(this.board)){
      this.pendingWin=true;this.victory=t;this.sync();this.audio.win()
      if(this.inBonus){
        // Keep the completed campaign cursor separate from the repeatable series.
        this.reward={sparks:0,chest:null}
        if(this.level.id===this.nextBonus&&this.level.id<Number.MAX_SAFE_INTEGER){
          this.save.endlessLevel=this.level.id+1
          this.reward.sparks=balance.sparksPerWin[this.level.difficulty]+(this.used.length?0:balance.noBoosterBonus)
          this.save.sparks+=this.reward.sparks
        }
      }else this.reward=this.daily?{sparks:winDaily(this.save,this.daily),chest:null}
        :winCampaign(this.save,this.level,this.used.length>0)
      if(this.comboComplete){
        this.comboAwarded=awardConstellation(this.save,this.level.id)
        this.stats.track('constellation_complete',{rewarded_spark:this.comboAwarded})
      }
      this.persist()
      this.stats.track(this.daily?'daily_complete':'level_complete',{sparks:this.reward.sparks})
      if(this.level.id===1)this.stats.track('ftue_step',{step:'victory'})
      return
    }
    this.updateMoon(before,t,p,!!revealed)
    if(deadlock(this.board,this.level.moon,this.moves)){
      if(this.phase==='new')this.stats.track('phase_deadlock',{phase:this.phase})
      this.stats.track('level_fail_deadlock');this.go('deadlock')
      if(this.ads.canReward('deadlock',this.adKey))this.stats.track('rewarded_offer',{placement:'deadlock'})
    }else if(queued>=0)this.tapFlask(queued)
  }
  private recordColor(color:number,t:number){
    if(!this.comboTargets.length)return false
    const broken=this.comboBroken
    this.completed=[...this.completed,color]
    this.order=comboProgress(this.comboTargets,this.completed)
    if(broken||!this.comboTargets.includes(color))return false
    this.comboChangedAt=t
    if(this.comboBroken){
      this.stats.track('constellation_broken')
      this.say('Порядок нарушен — отмени ход, чтобы исправить','Wrong order — undo a move to fix it','Ordem errada. Desfaça uma jogada para corrigir')
    }else if(this.comboComplete){
      this.audio.constellation()
      if(canAwardConstellation(this.save,this.level.id)){
        this.say('Созвездие собрано! +1','Constellation complete! +1','Constelação completa! +1')
      }else this.say('Созвездие собрано!','Constellation complete!','Constelação completa!')
      return true
    }
    return false
  }
  private updateMoon(before:MoonPhase,t:number,move?:Move,revealed=false){
    const moon=this.level.moon
    if(!moon)return
    if(before!==this.phase){
      this.previousPhase=before;this.phaseChangedAt=t
      this.audio.phase()
      this.stats.track('phase_change',{phase:this.phase,undo:!move})
    }
    if(!this.lessonActive||!move)return
    // Let the player see the full/new moon banner during the first relevant turn.
    const usedMoon=moon.lunar.includes(move.from)||moon.lunar.includes(move.to)
    const finished=moon.mode==='full'?revealed||this.moves>=phaseLength:this.moves>phaseLength
    if((usedMoon||finished)&&!this.lessonCredited){
      this.lessonCredited=true
      this.stats.track('moon_lesson_complete')
    }
    if(finished)this.lessonActive=false
  }
  private undo(){
    const before=this.phase,wasBroken=this.comboBroken
    const snapshot=this.history.pop()!
    this.board=snapshot.board;this.moves=snapshot.moves;this.completed=snapshot.completed
    this.order=comboProgress(this.comboTargets,this.completed)
    this.toastUntil=this.bannerUntil=0;this.comboChangedAt=-Infinity
    if(wasBroken&&!this.comboBroken)this.stats.track('constellation_fixed_by_undo')
    this.updateMoon(before,now())
  }
  private clearSelection(){
    this.hint=undefined;this.selected=-1;this.litStars.clear();this.revealedAt=-Infinity;this.combo=0
  }
  private addExtra(){
    this.extra++
    const expand=(board:Flask[])=>{
      const next=[...board,{capacity:gen.capacity,layers:[]}]
      // New rows can put an ice flask next to an already finished potion.
      next.forEach((f,i)=>{if(complete(f))unlock(next,i)})
      return next
    }
    this.board=expand(this.board)
    // Keep the purchased space through undo, including snapshots taken before the purchase.
    this.history=this.history.map(s=>({...s,board:expand(s.board)}))
  }
  private boost(key:Booster,free=false){
    if(key==='undo'&&!this.canUndo){this.say('Пока нечего отменять','No moves to undo','Nada para desfazer');return}
    if(key==='extraFlask'&&!this.canExtra){this.say('Лимит колб на этом уровне','Flask limit reached','Limite de frascos atingido');return}
    const training=key==='hint'&&this.teaching
    if(key==='hint'&&this.hint){
      if(this.selected!==this.hint.from)this.tapFlask(this.hint.from)
      return
    }
    const hint=key==='hint'?this.suggestedMove():undefined
    if(key==='hint'&&!hint){
      this.open('recovery')
      return
    }
    if(!training&&!free&&!this.save.boosters[key]){
      this.offer=key;this.open('shop')
      if(this.ads.canReward(key))this.stats.track('rewarded_offer',{placement:key})
      return
    }
    if(!training&&!free&&!useBooster(this.save,key))return
    if(hint){
      this.hint=hint
      if(this.selected!==hint.from)this.selected=-1
      this.toastUntil=0
    }else this.clearSelection()
    if(key==='extraFlask')this.addExtra()
    if(key==='undo')this.undo()
    if(!training){
      this.used.push(key);this.persist();this.stats.track('booster_use',{booster:key})
    }
    if(hint)this.stats.track('hint_used',{tutorial:training,from:hint.from,to:hint.to})
    if(this.screen!=='play')this.go('play')
    this.markPlay()
  }
  get adKey(){return this.daily||String(this.level.id)}
  canDouble(){return !this.doubled&&this.reward.sparks>0&&this.ads.canReward(this.daily?'daily':'win',this.adKey)}
  private demo(){
    this.open('ad');this.adEnd=now()+adConfig.demoSec*1000
    return new Promise<boolean>(resolve=>{
      this.demoDone=ok=>{this.demoDone=undefined;this.back();resolve(ok)}
    })
  }
  private async ad(run:()=>Promise<boolean>){
    if(this.busyAd)return false
    this.busyAd=true;this.sync()
    try{return await run()}catch{return false}finally{this.busyAd=false;this.sync()}
  }
  async demoInterstitial(){return this.ads.demo?this.ad(()=>this.demo()):false}
  private async rewarded(place:Placement,apply:()=>void){
    if(!this.ads.canReward(place,this.adKey))return
    const ok=await this.ad(()=>this.ads.reward(place,this.adKey))
    if(ok){apply();this.stats.track('rewarded_complete',{placement:place});this.persist()}
    // GamePush asks for a message that no ad was found.
    else if(import.meta.env.VITE_PLATFORM==='gamepush')this.say('Реклама не найдена','No ad found','Nenhum anúncio encontrado')
    else this.say('Бонус не получен','No bonus granted','Você não recebeu o bônus')
  }
  private async next(){
    if(this.daily||(this.atEnd&&!this.inBonus)){this.go('home');return}
    if(!this.demoNoAds&&await this.ad(()=>this.ads.interstitial(this.level.id)))this.stats.track('interstitial_shown')
    this.start(this.inBonus?endlessLevel(levels,this.nextBonus):levels[this.save.level-1])
  }
  act(id:string){
    if(id==='close'&&this.screen==='ad'){this.demoDone?.(now()>=this.adEnd);return}
    if(id==='mute'){
      const s=this.save.settings,on=s.music||s.sound
      s.music=!on;s.sound=!on
      this.applySettings();this.persist()
      this.stats.track('settings_change',{setting:'mute',value:!on})
      return
    }
    if(id.startsWith('flask')){this.tapFlask(Number(id.slice(5)));return}
    if(this.busy)return
    this.audio.tap()
    if(this.screen==='practice'&&id!=='close'){this.practice.act(id);return}
    if(boosters.includes(id as Booster)){this.boost(id as Booster);return}
    if(id.startsWith('portrait')){
      this.portrait=Number(id.slice(8));return
    }
    switch(id){
      case 'practice':
        if(this.screen==='pause'||this.screen==='home'){
          this.practice=new Practice();this.open('practice')
          this.stats.track('ftue_step',{step:'practice'})
        }
        break
      case 'comboRule':
        if(this.screen==='play'&&this.comboTargets.length){
          this.toastUntil=0;this.bannerUntil=now()+motion.comboBanner
        }
        break
      case 'moonRule':
        if(this.screen==='play'&&this.level.moon){
          this.learned=this.level.moon.mode==='full'?'moonFull':'moonCycle'
          this.ruleReview=true
          this.open('learn');this.stats.track('moon_rule_open')
        }
        break
      case 'skipMoon':
        if(this.screen==='play'&&this.lessonActive){
          this.lessonActive=false
          if(!this.lessonCredited)this.stats.track('moon_lesson_skip')
        }
        break
      case 'skipGuide':
        if(this.screen==='play'&&this.teaching){
          this.save.seen.push('skipGuide');this.persist()
          this.stats.track('tutorial_skip')
          this.stats.track('ftue_step',{step:'skip'})
        }
        break
      case 'playHint':{
        const hint=this.hint
        if(this.screen==='play'&&hint&&amount(this.board,hint.from,hint.to,this.level.moon,this.moves)){
          if(this.selected!==hint.from)this.tapFlask(hint.from)
          this.tapFlask(hint.to)
        }
        break
      }
      case 'pause':this.open('pause');break
      case 'close':case 'continue':
        if(this.screen==='learn'&&!this.ruleReview&&!this.save.seen.includes(this.learned)){
          if(this.learned==='moonFull'||this.learned==='moonCycle')this.lessonActive=true
          this.save.seen.push(this.learned);this.persist()
          this.stats.track('ftue_step',{step:this.learned})
        }
        this.ruleReview=false;this.back();break
      case 'restart':
        this.stats.track('level_restart',this.comboBroken?{reason:'constellation'}:{})
        this.start(this.level,this.daily);break
      case 'home':
        if(this.screen==='pause')this.stats.track('level_exit')
        this.go('home');break
      case 'settings':this.open('settings');break
      case 'endless':if(this.atEnd){this.markPlay();this.start(endlessLevel(levels,this.nextBonus))}break
      case 'play':this.markPlay();this.start(levels[Math.min(levels.length,this.save.level)-1]);break
      case 'lang':if(!this.platform.lockedLang)this.open('languages');break
      case 'lang-ru':case 'lang-en':case 'lang-pt-BR':{
        if(this.screen!=='languages'||this.platform.lockedLang)return
        const lang=supported(id.slice(5))!
        const settings=this.save.settings,previous=settings.lang
        if(previous!==lang||!settings.languageChosen){
          settings.lang=lang;settings.languageChosen=true
          this.applySettings();this.persist()
          this.stats.track('language',{source:'manual',previous})
          this.stats.track('settings_change',{setting:'lang',value:lang})
        }
        this.back();break
      }
      case 'exportEvents':
        if(!import.meta.env.VITE_PLATFORM&&this.screen==='settings'&&this.canExportEvents){
          try{window.__pgsDownloadAnalytics()}
          catch{this.say('Не удалось скачать журнал','Download failed','Falha ao baixar o registro')}
        }
        break
      case 'symbols':case 'sound':case 'music':{
        const s=this.save.settings
        if(id==='symbols'){
          s.symbols=!this.showSymbols
          s.autoSymbols=false
        }else s[id]=!s[id]
        this.applySettings();this.persist();this.stats.track('settings_change',{setting:id,value:s[id]});break
      }
      case 'next':if(this.screen==='win'||this.fromWin)void this.next();break
      case 'double':
        if(this.canDouble())void this.rewarded(this.daily?'daily':'win',()=>{
          this.save.sparks+=this.reward.sparks;this.doubled=true
        });break
      case 'observatory':
        this.stats.track('observatory_open',{source:this.screen})
        this.zone=this.save.meta>=8?2:1;this.portrait=-1;this.litAt=-Infinity;this.open('observatory');break
      case 'zone':if(this.save.meta>=8){this.zone=3-this.zone;this.portrait=-1}break
      case 'lightStar':{
        if(this.zone!==meta.steps[this.save.meta]?.zone||!lightStar(this.save))break
        this.litAt=now();this.persist();this.audio.chime()
        this.stats.track('meta_step',{step:this.save.meta})
        this.portrait=meta.familiars.findIndex(f=>f.unlockStep===this.save.meta)
        if(this.portrait>=0)this.stats.track('familiar_unlock',{id:meta.familiars[this.portrait].id})
        break
      }
      case 'streak':this.open('streak');break
      case 'daily':this.open('daily');break
      case 'challenge':if(canDaily(this.save)){const d=today();this.start(dailyLevel(levels,d),d)}break
      case 'chest':this.open('chest')
        if(this.ads.canReward('chest',this.adKey))this.stats.track('rewarded_offer',{placement:'chest'})
        break
      case 'bonus':
        if(this.reward.chest&&!this.chestBonus)void this.rewarded('chest',()=>{
          grantBooster(this.save,this.reward.chest!.booster);this.chestBonus=true
        });break
      case 'rescue':
        if(this.canExtra)void this.rewarded('deadlock',()=>this.boost('extraFlask',true));break
      case 'shuffle':{
        const mixed=shuffle(this.board,undefined,this.level.moon,this.moves)
        if(mixed!==this.board){
          this.board=mixed;this.clearSelection();this.go('play')
        } else this.say('Не удалось перемешать. Попробуй отмену','Could not shuffle. Try Undo','Não deu para misturar. Tente desfazer')
        break
      }
      case 'buy':
        if(buyBooster(this.save,this.offer)){this.persist();this.back();this.boost(this.offer)}
        break
      case 'refill':void this.rewarded(this.offer,()=>{
        grantBooster(this.save,this.offer);this.back();this.boost(this.offer)
      });break
      case 'store':if(this.showStore)this.open('store');break
      case 'kit':if(this.showStore&&!this.demoKit){this.demoKit=true;boosters.forEach(b=>grantBooster(this.save,b));this.persist()}break
      case 'noAds':if(this.showStore)this.demoNoAds=true;break
    }
  }
  async autoSolve(){
    const path=solve(this.board,undefined,undefined,this.level.moon,this.moves)
    if(!path)return false
    for(const move of path){
      if(this.screen!=='play'||this.busy)return false
      this.selected=-1;this.tapFlask(move.from);this.tapFlask(move.to)
      while(this.pouring)await new Promise(resolve=>setTimeout(resolve,20))
    }
    return won(this.board)
  }
  state(){
    return {screen:this.screen,level:this.level.id,board:this.board,selected:this.selected,
      busy:this.busy,moves:this.moves,save:this.save,buttons:this.buttons,fromWin:this.fromWin,
      phase:this.phase,moonLesson:this.moonLesson,comboTargets:this.comboTargets,comboCount:this.comboCount,
      comboComplete:this.comboComplete,comboBroken:this.comboBroken,comboAwarded:this.comboAwarded,
      comboBanner:this.comboBanner,showSymbols:this.showSymbols,
      hint:this.hint,guideMove:this.guideMove,teaching:this.teaching,toast:now()<this.toastUntil?this.toast:''}
  }
}
