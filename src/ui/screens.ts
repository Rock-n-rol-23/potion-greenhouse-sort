import type {Game} from '../app'
import {balance,type Booster} from '../core/economy'
import {meta} from '../core/meta'
import {canDaily} from '../core/daily'
import {garden} from '../view/garden'
import {familiar} from '../view/familiars'
import {flask} from '../view/flask-view'
import {type Ctx,clamp,flower,glow,label,leaf,oval,palette,path,rect,seed,star,tau} from '../view/paint'
import type {Buttons} from '../view/layout'
import motion from '../config/motion.json'
import ads from '../config/ads.json'
import {drawPractice} from './practice'
import {Panel,teal,dark,treasure} from './widgets'

export function drawUI(c:Ctx,g:Game,w:number,h:number,t:number,buttons:Buttons){
  const s=g.save,a=s.settings,ru=a.lang==='ru',tr=(r:string,e:string)=>ru?r:e
  const name=(item:{nameRu:string,nameEn:string})=>tr(item.nameRu,item.nameEn)
  const boost=(id:Booster)=>({undo:tr('Отмена','Undo'),hint:tr('Подсказка','Hint'),extraFlask:tr('Колба','Flask')})[id]
  const elapsed=t-g.entered
  const panel=(title:string,height:number,cut=0)=>new Panel(c,buttons,w,h,height,title,elapsed,cut)
  const back=tr('Назад','Back'),home=tr('На главную','Home')
  const growTitle=tr('Сад','Garden'),settings=tr('Настройки','Settings')
  const daily=tr('Зелье дня','Daily brew')
  const priceLabel=(n:number)=>n+' '+tr(n%100>=11&&n%100<=14?'семян':n%10===1?'семя':n%10>=2&&n%10<=4?'семени':'семян',n===1?'seed':'seeds')
  const cost=meta.steps[s.meta]?.costSeeds,day=(s.streak-1)%meta.streakRewards.length
  const ok=tr('Понятно','Got it'),restart=tr('Заново','Restart')
  const dailyOpen=s.level>=balance.dailyUnlockLevel
  const dailyText=dailyOpen?(canDaily(s)?daily:tr('Выполнено','Completed')):tr('С ур. ','Level ')+balance.dailyUnlockLevel
  const streak=tr('День ','Day ')+(day+1)+' / 7'
  const letterTitle=tr('Письмо садовницы','Gardener’s letter')
  const coinText=priceLabel(s.seeds)
  const adLabel=tr('Реклама','Watch ad')
  const adTone=g.platform.id==='crazygames'?'blue':'gold'
  const plainTone=g.platform.id==='crazygames'?'blue':'green'
  const practice=tr('Обучение','How to play')
  switch(g.screen){
    case 'practice':drawPractice(c,g.practice,ru,w,h,t,elapsed,buttons);break
    case 'recovery':{
      const p=panel(tr('Ход не найден','No hint found'),343)
      p.paragraph(tr('Не удалось найти путь к победе. Подсказка сохранена.','No solution found from here. You still have your hint.'),115,16,268)
      if(g.canUndo)p.button('undo',tr('Отменить ход','Undo move')+'  ·  '+(s.boosters.undo||'+'),179)
      p.button('restart',restart,235,'gold')
      p.button('close',tr('К игре','Back to game'),291,'paper')
      p.end();break
    }
    case 'home':{
      const p=panel(tr('Луновар','Lunovar'),g.showStore?583:525,263)
      garden(c,0,152,294,135,s.meta,s.meta>=8?2:1,t)
      seed(c,-113,245,.88)
      p.text(coinText,245,16,teal,107,800,-50)
      p.text(growTitle+'  '+s.meta+'/'+meta.steps.length,245,15,teal,142,800,69)
      p.right()
      if(g.atEnd){
        p.button('play',tr('Финал ещё раз','Replay finale'),295,'paper',-73,134)
        p.button('endless',tr('Дальше · ','Next · ')+g.nextBonus,295,'green',73,134)
      }else p.button('play',tr('Играть  ·  Уровень ','Play  ·  Level ')+s.level,295)
      p.button('garden',cost&&s.seeds>=cost?tr('Улучшить сад','Grow garden'):growTitle,355,'gold',-73,134)
      p.button('practice',practice,355,'blue',73,134)
      p.button('streak',streak,414,'paper',-73,134)
      p.button('daily',dailyText,414,'paper',73,134)
      p.button('letter',tr('Письма','Letters')+'  '+s.letters.length,472,s.letters.length?'paper':'muted',-73,134)
      p.button('settings',settings,472,'paper',73,134)
      if(g.showStore)p.button('store',tr('Витрина · Демо','Store · Demo'),530,'blue')
      p.end();break
    }
    case 'pause':{
      const hasHome=s.level>3
      const p=panel(tr('Пауза','Paused'),hasHome?342:284)
      p.button('continue',tr('Продолжить','Resume'),116)
      p.button('restart',restart,174,'gold',-73,134)
      p.button('practice',practice,174,'blue',73,134)
      p.button('settings',settings,232,'paper',-56,168)
      p.button('lang',tr('English','Русский'),232,'blue',89,108)
      if(hasHome)p.button('home',home,290,'paper')
      p.end();break
    }
    case 'settings':{
      const p=panel(settings,421,202)
      const items=[
        ['lang',tr('Язык','Language')],['music',tr('Музыка','Music')],
        ['sound',tr('Звуки','Sound effects')],['symbols',tr('Значки на слоях','Layer symbols')]
      ] as const
      for(let i=0;i<items.length;i++){
        if(i===2)p.right()
        const [id,text]=items[i],y=113+60*i
        const automatic=id==='symbols'&&g.colors.length>=9
        const on=automatic||a[id]
        p.text(text,y,16,dark,155,700,-57)
        p.button(id,id==='lang'?tr('English','Русский'):automatic?tr('Авто','Auto'):on?tr('Вкл','On'):tr('Выкл','Off'),y,automatic?'muted':on?'green':'paper',87,102,44)
        if(!automatic)p.hit(id,0,y,282,50)
      }
      p.text(tr('При 9 цветах и больше значки видны всегда','Symbols stay on for 9 or more colours'),333,14,teal,298,600)
      p.button('close',back,371,'blue')
      p.end();break
    }
    case 'garden':{
      const p=panel(growTitle,565,288),zone=meta.zones[g.zone-1],next=meta.steps[s.meta]
      const other=meta.zones[2-g.zone],ready=s.meta>=8
      p.text(name(zone),94,19,teal,172,800,-51)
      seed(c,77,93,.82);p.text(String(s.seeds),94,18,dark,45,800,111)
      garden(c,0,184,294,136,s.meta,g.zone,t,t-g.grownAt)
      p.text(tr('Шаг ','Step ')+s.meta+' / '+meta.steps.length,274,15,teal,115,800,-89)
      for(let j=0;j<8;j++)oval(c,4+18*j,274,6,6,s.meta>j+(g.zone-1)*8?'#64be57':'#debd82','#8f613c',1.2)
      p.right()
      if(next&&next.zone===g.zone){
        p.button('grow',name(next)+'  ·  '+priceLabel(cost),317,s.seeds>=cost?'green':'muted')
      }else if(g.zone===1){
        p.text(tr('На мысе всё цветёт!','The cape is in full bloom!'),317,17,teal)
      }else p.text(tr('Все растения расцвели!','Your garden is in full bloom!'),317,17,teal)
      for(let j=0;j<meta.familiars.length;j++){
        const f=meta.familiars[j],x=(j-1.5)*71,known=s.familiars.includes(f.id)
        oval(c,x,386,29,29,known?'#ffc865':'#eacda0',g.portrait===j?'#317c59':'#b88b5a',2)
        c.save();if(!known)c.globalAlpha=.32
        familiar(c,f.id,x,385,54,t);c.restore()
        if(!known)label(c,'?',x,388,21,'#624331')
        p.hit('portrait'+j,x,386,64,62)
      }
      const friend=meta.familiars[g.portrait]??meta.familiars.find(f=>f.unlockStep>s.meta)
      if(friend){
        p.text(name(friend)+'  ·  '+tr('шаг ','step ')+friend.unlockStep,435,16,teal)
        if(s.meta>=friend.unlockStep)p.text(tr(friend.lineRu,friend.lineEn),460,14,dark,285,600)
        else p.text(tr('Откроется после улучшения сада','Unlock by growing the garden'),460,14,dark,280,600)
      } else p.text(tr('Все друзья в сборе','All friends have arrived'),445,16,teal)
      p.button('close',back,510,'paper',-73,134)
      p.button('zone',ready?name(other):tr('С шага 8','At step 8'),510,ready?'blue':'muted',73,134)
      p.end();break
    }
    case 'win':{
      const canDouble=g.canDouble(),extra=g.reward.chest||g.reward.letter
      const height=418+(canDouble?58:0)+(extra?58:0)
      const p=panel(g.daily?tr('Зелье готово!','Brew complete!'):g.atEnd&&!g.inBonus?tr('Все уровни пройдены!','Campaign complete!'):tr('Зелье готово!','Potion complete!'),height,285)
      for(let i=0;i<12;i++){
        const a=i*tau/12+t*.00025
        star(c,Math.cos(a)*67,137+Math.sin(a)*46,4+Math.sin(t/210+i)*2,'#ea9f27')
      }
      glow(c,0,135,64,'#ffc53d83')
      leaf(c,-4,156,-1.8,45,'#216f49','#a3cc56');leaf(c,2,153,1.43,48,'#287053','#b8e265')
      flower(c,0,135,36,palette[g.colors.at(-1)??7],7)
      const reward=g.reward.seeds*(g.doubled?2:1)
      if(reward)p.seeds(reward,206,1.15)
      else p.text(tr('Уровень пройден','Level complete'),206,19,teal)
      if(cost){
        p.text(name(meta.steps[s.meta])+'   '+s.seeds+' / '+cost,248,16,teal)
        p.progress(271,s.seeds,cost)
      }else p.text(tr('Сад полностью восстановлен','Garden restored'),255,16,teal)
      const seedOrigin={x:p.x,y:p.y+206*p.scale}
      p.right()
      let y=309
      if(extra){
        p.button(g.reward.chest?'chest':'letter',g.reward.chest?tr('Открыть сундук','Open chest'):letterTitle,y,'gold')
        y+=58
      }
      p.button('garden',cost&&s.seeds>=cost?tr('Улучшить сад','Grow the garden'):growTitle,y,'blue')
      y+=58;p.button('next',g.daily||(g.atEnd&&!g.inBonus)||g.level.id===3?home:tr('Дальше','Next'),y,plainTone)
      if(canDouble){y+=58;p.button('double',adLabel+'  ·  +'+priceLabel(g.reward.seeds),y,adTone)}
      p.end()
      if(elapsed<motion.fly){
        const dest=w/2-Math.min(w,520)/2+32
        for(let i=0;i<reward;i++){
          const f=clamp((elapsed/motion.fly-i*.1)/(1-.1*i))
          seed(c,seedOrigin.x+(dest-seedOrigin.x)*f+Math.sin(Math.PI*f)*42, seedOrigin.y*(1-f)+36*f,.9)
        }
      }
      break
    }
    case 'learn':{
      const [title,body]={
        hidden:[tr('Скрытый слой','Hidden layer'),tr('Перелей верхнее зелье, чтобы узнать цвет под ним.','Pour off the top layer to reveal the colour underneath.')],
        curtain:[tr('Волшебная штора','Magic curtain'),tr('Собери полную колбу цвета значка, чтобы открыть штору.','Complete a flask matching the seal to open this curtain.')],
        frozen:[tr('Ледяная колба','Frozen flask'),tr('Собери соседнюю колбу слева или справа, чтобы растопить лёд.','Complete the flask to the left or right to melt the ice.')],
        fixedColor:[tr('Цветная печать','Colour seal'),tr('В эту колбу можно наливать только зелье цвета печати.','Only potion matching the seal can enter this flask.')]
      }[g.learned]
      const p=panel(title,385,231)
      const f=g.board.find(f=>g.learned==='hidden'?f.hidden?.some(Boolean):!!f[g.learned])
      oval(c,0,159,73,78,'#274b54','#dfac58',3)
      if(f)flask(c,f,{x:0,y:158,w:42,h:132},false)
      p.right()
      p.paragraph(body,273,16)
      p.button('close',ok,335)
      p.end();break
    }
    case 'deadlock':{
      const p=panel(tr('Нет ходов','No moves left'),340)
      p.button('undo',boost('undo'),114,g.canUndo?'green':'muted')
      const ad=g.ads.canReward('deadlock',g.adKey)
      p.button('shuffle',tr('Перемешать','Shuffle'),172,'blue')
      p.button('restart',restart,230,plainTone)
      p.button(ad?'rescue':'extraFlask',(ad?adLabel+'  ·  ':'')+tr('+1 колба','+1 flask'),288,g.canExtra?adTone:'muted')
      p.end();break
    }
    case 'shop':{
      const price=balance.boosterCostSeeds[g.offer],show=g.ads.canReward(g.offer)
      const p=panel(boost(g.offer),show?344:286)
      p.text(tr('В запасе ','You have ')+coinText,111,17,teal)
      p.button('buy',tr('Купить за ','Buy for ')+price+' '+tr(price<5?'семени':'семян','seeds'),173,s.seeds>=price?'green':'muted')
      p.button('close',back,231,'blue')
      if(show)p.button('refill',adLabel+'  ·  '+boost(g.offer)+' +1',289,adTone)
      p.end();break
    }
    case 'daily':{
      const p=panel(daily,330)
      flower(c,0,124,31,'#8E44D0',6)
      p.seeds(balance.dailySeeds,183)
      p.button('challenge',!dailyOpen?tr('Откроется на уровне ','Unlock at level ')+balance.dailyUnlockLevel:canDaily(s)?tr('Сыграть','Play'):tr('Новое зелье завтра','New brew tomorrow'),226,canDaily(s)?'green':'muted')
      p.button('close',back,282,'paper')
      p.end();break
    }
    case 'streak':{
      const p=panel(tr('Награды за вход','Daily rewards'),465,236)
      p.text(streak,97,19,teal)
      for(let i=0;i<meta.streakRewards.length;i++){
        if(i===3)p.right()
        const reward=meta.streakRewards[i],y=139+i*39
        if(i===day)rect(c,-138,y-18,276,37,14,'#fbd474')
        p.text(tr('День ','Day ')+(i+1),y,16,dark,100,700,-88)
        const item=(reward.seeds?'+'+reward.seeds+'  ':'')+(reward.booster?boost(reward.booster):'')
        p.text(item,y,16,teal,147,800,55)
        if(reward.seeds)seed(c,125,y,.74)
      }
      p.button('close',ok,418);p.end();break
    }
    case 'chest':{
      const chest=g.reward.chest!,bonus=!g.chestBonus&&g.ads.canReward('chest',g.adKey)
      const p=panel(tr('Сундук открыт!','Chest unlocked!'),bonus?371:313)
      treasure(c,0,127)
      p.seeds(chest.seeds,190)
      p.text(boost(chest.booster)+'  +'+(g.chestBonus?2:1),225,17,teal)
      p.button('close',ok,269,plainTone)
      if(bonus)p.button('bonus',adLabel+'  ·  '+boost(chest.booster)+' +1',326,adTone)
      p.end();break
    }
    case 'letter':{
      const l=meta.letters.find(l=>l.afterLevel===s.letters[g.letter])!
      const p=panel(letterTitle,380,245)
      p.text((g.letter+1)+' / '+s.letters.length,100,15,teal)
      p.paragraph(tr(l.textRu,l.textEn),191,16,264)
      p.right()
      leaf(c,0,276,-1.27,24,'#498454','#a9c267');leaf(c,0,276,1.26,24,'#498454','#a9c267')
      flower(c,0,273,14,'#d76e67')
      if(s.letters.length>1){p.button('page',tr('Другое','Next letter'),331,'gold',73,134);p.button('close',back,331,'green',-73,134)}
      else p.button('close',back,331)
      p.end();break
    }
    case 'ad':{
      const p=panel(tr('Демо-реклама','Demo ad'),246)
      const remaining=Math.max(0,g.adEnd-t)
      p.text(String(Math.ceil(remaining/1000)),108,26,teal)
      p.progress(145,ads.demoSec*1000-remaining,ads.demoSec*1000)
      p.button('close',tr('Закрыть','Close'),195,'paper')
      p.end();break
    }
    case 'store':{
      const p=panel(tr('Витрина · Демо','Store · Demo'),335)
      p.text(tr('Без реальных платежей','No real payments'),104,16,teal)
      p.button('kit',tr('Набор садовника','Gardener’s kit'),164,g.kitClaimed?'muted':'gold')
      p.button('noAds',tr('Без рекламы','Remove breaks'),222,g.adsOff?'muted':'blue')
      p.button('close',back,280);p.end();break
    }
  }
  if(t<g.toastUntil){
    rect(c,w/2-151,h-106,302,40,20,'#132d37fa','#eac46f',1.5)
    label(c,g.toast,w/2,h-86,15,'#fff4dc',283)
  }
}
