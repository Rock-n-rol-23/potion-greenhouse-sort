import type {Game} from '../app'
import {balance,type Booster} from '../core/economy'
import {meta} from '../core/meta'
import {canDaily} from '../core/daily'
import {observatory} from '../view/observatory'
import {familiar} from '../view/familiars'
import {moonIcon} from '../view/moon-view'
import {flask} from '../view/flask-view'
import {type Ctx,clamp,glow,label,oval,path,rect,spark,star,tau,vertical} from '../view/paint'
import type {Buttons} from '../view/layout'
import motion from '../config/motion.json'
import ads from '../config/ads.json'
import {calm} from '../view/calm'
import {sparkles} from '../view/constellation'
import {drawPractice} from './practice'
import {Panel,teal,dark,treasure} from './widgets'

export function drawUI(c:Ctx,g:Game,w:number,h:number,t:number,buttons:Buttons,hover=''){
  const s=g.save,a=s.settings,tr=(r:string,e:string,p:string)=>g.tr(r,e,p)
  const name=(item:{nameRu:string,nameEn:string,namePt:string})=>tr(item.nameRu,item.nameEn,item.namePt)
  const boost=(id:Booster)=>({undo:tr('Отмена','Undo','Desfazer'),hint:tr('Подсказка','Hint','Dica'),extraFlask:tr('Колба','Flask','Frasco')})[id]
  const elapsed=t-g.entered
  const panel=(title:string,height:number,cut=0)=>Object.assign(new Panel(c,buttons,w,h,height,title,elapsed,cut),{hover})
  const still=calm()
  const back=tr('Назад','Back','Voltar'),home=tr('На главную','Home','Início')
  const skyTitle=tr('Обсерватория','Observatory','Observatório'),settings=tr('Настройки','Settings','Configurações')
  const daily=tr('Зелье дня','Daily brew','Poção do dia')
  const priceLabel=(n:number)=>n+' '+tr(n%100>=11&&n%100<=14?'искр':n%10===1?'искра':n%10>=2&&n%10<=4?'искры':'искр',n===1?'spark':'sparks',n===1?'faísca':'faíscas')
  const cost=meta.steps[s.meta]?.costSparks,day=(s.streak-1)%meta.streakRewards.length
  const ok=tr('Понятно','Got it','Entendi'),restart=tr('Заново','Restart','Reiniciar')
  const dailyOpen=s.level>=balance.dailyUnlockLevel
  const dailyText=!dailyOpen?tr('Откроется на уровне ','Unlocks at level ','Disponível no nível ')+balance.dailyUnlockLevel
    :canDaily(s)?tr('Награда за победу','Win reward','Recompensa')+'  +'+priceLabel(balance.dailySparks)
    :tr('Выполнено. Новое зелье завтра','Complete. Come back tomorrow','Concluída! Volte amanhã')
  const streak=tr('День ','Day ','Dia ')+(day+1)+' / 7'
  const coinText=priceLabel(s.sparks)
  const adLabel=tr('Реклама','Watch ad','Ver anúncio')
  const adTone=g.platform.id==='crazygames'?'blue':'gold'
  const plainTone=g.platform.id==='crazygames'?'blue':'green'
  const practice=tr('Обучение','How to play','Como jogar')
  switch(g.screen){
    case 'practice':drawPractice(c,g.practice,a.lang,w,h,t,elapsed,buttons);break
    case 'recovery':{
      const p=panel(tr('Ход не найден','No hint found','Sem dica'),343)
      p.paragraph(tr('Не удалось найти путь к победе. Подсказка сохранена.','No solution found from here. You still have your hint.','Não encontrei uma solução. Você ainda tem sua dica.'),115,16,268)
      if(g.canUndo)p.button('undo',tr('Отменить ход','Undo move','Desfazer jogada')+'  ·  '+(s.boosters.undo||'+'),179)
      p.button('restart',restart,235,'gold')
      p.button('close',tr('К игре','Back to game','Voltar ao jogo'),291,'paper')
      p.end();break
    }
    case 'home':{
      const last=543
      const p=panel(tr('Луновар','Lunovar','Lunovar'),last+53+(g.showStore?58:0),263)
      observatory(c,0,152,294,135,s.meta,s.meta>=8?2:1,t)
      spark(c,-113,245,.88)
      p.text(coinText,245,16,teal,107,800,-50)
      p.text(tr('Звёзды','Stars','Estrelas')+'  '+s.meta+' / '+meta.steps.length,245,15,teal,142,800,69)
      p.right()
      if(g.atEnd){
        p.button('play',tr('Финал ещё раз','Replay finale','Rever o final'),295,'paper',-73,134)
        p.button('endless',tr('Дальше · ','Next · ','Próximo · ')+g.nextBonus,295,'green',73,134)
      }else p.button('play',tr('Играть  ·  Уровень ','Play  ·  Level ','Jogar  ·  Nível ')+s.level,295)
      p.button('observatory',skyTitle,355,'gold',-73,134)
      p.button('practice',practice,355,'blue',73,134)
      p.button('daily','',420,dailyOpen?'paper':'muted',0,280,57)
      if(!dailyOpen)lock(c,-112,420)
      const dx=dailyOpen?0:13
      p.text(daily,409,17,dark,232,800,dx)
      p.text(dailyText,431,14,teal,dailyOpen?265:223,700,dx)
      p.button('streak',streak,485,'paper')
      p.button('settings',settings,last,'paper')
      if(g.showStore)p.button('store',tr('Витрина · Демо','Store · Demo','Loja · Demo'),last+58,'blue')
      p.end();break
    }
    case 'pause':{
      const hasHome=s.level>3
      const p=panel(tr('Пауза','Paused','Pausa'),hasHome?342:284)
      p.button('continue',tr('Продолжить','Resume','Continuar'),116)
      p.button('restart',restart,174,'gold',-73,134)
      p.button('practice',practice,174,'blue',73,134)
      if(g.platform.lockedLang)p.button('settings',settings,232,'paper')
      else{
        p.button('settings',settings,232,'paper',-56,168)
        p.button('lang',a.lang.toUpperCase(),232,'blue',89,108)
      }
      if(hasHome)p.button('home',home,290,'paper')
      p.end();break
    }
    case 'settings':{
      const extra=g.canExportEvents?58:0
      const p=panel(settings,421+extra,202)
      const current=tr('Язык: Русский','Language: English','Idioma: Português (Brasil)')
      const locked=!!g.platform.lockedLang
      p.button('lang','',113,locked?'paper':'blue')
      p.text(current,113,17,dark,237,800,locked?0:-10)
      if(!locked)path(c,'M114 107L120 113L114 119',null,dark,3)
      const items=[
        ['music',tr('Музыка','Music','Música')],['sound',tr('Звуки','Sound effects','Efeitos sonoros')],
        ['symbols',tr('Значки на слоях','Layer symbols','Símbolos nas cores')]
      ] as const
      for(let i=0;i<items.length;i++){
        if(i===1)p.right()
        const [id,text]=items[i],y=173+60*i
        const on=id==='symbols'?g.showSymbols:a[id]
        p.text(text,y,16,dark,155,700,-57)
        p.button(id,on?tr('Вкл','On','Ligado'):tr('Выкл','Off','Desligado'),y,on?'green':'paper',87,102,44)
        p.hit(id,0,y,282,50)
      }
      p.text(tr('Значки помогают различать похожие цвета','Symbols help tell similar colours apart','Símbolos ajudam a distinguir cores parecidas'),333,14,teal,298,600)
      if(g.canExportEvents)p.button('exportEvents',tr('Скачать журнал','Download log','Baixar registro'),371,'paper')
      p.button('close',back,371+extra,'blue')
      p.end();break
    }
    case 'languages':{
      const p=panel(tr('Язык','Language','Idioma'),348)
      const options=[['ru','Русский'],['en','English'],['pt-BR','Português (Brasil)']] as const
      options.forEach(([lang,title],i)=>{
        const current=lang===a.lang,y=109+i*60
        p.button('lang-'+lang,'',y,current?'blue':'paper')
        p.text(title,y,18,dark,213,800,6)
        oval(c,-112,y,11,11,current?'#342b5f':'#fff9e6',current?'#20143c':'#a57847',1.5)
        if(current)path(c,`M-117 ${y}l3 4 7 -8`,null,'#fff6c9',2.5)
      })
      p.button('close',back,294,'green')
      p.end();break
    }
    case 'observatory':{
      const onward=g.fromWin
      const p=panel(skyTitle,onward?623:565,288),zone=meta.zones[g.zone-1],next=meta.steps[s.meta]
      const other=meta.zones[2-g.zone],ready=s.meta>=8
      p.text(name(zone),94,19,teal,172,800,-51)
      spark(c,77,93,.82);p.text(String(s.sparks),94,18,dark,45,800,111)
      observatory(c,0,184,294,136,s.meta,g.zone,t,t-g.litAt)
      p.text(tr('Звёзды ','Stars ','Estrelas ')+s.meta+' / '+meta.steps.length,274,15,teal,115,800,-89)
      for(let j=0;j<8;j++){
        const lit=s.meta>j+(g.zone-1)*8
        star(c,4+18*j,274,9,lit?'#ae6023':'#ae9abc')
        star(c,4+18*j,274,6,lit?'#ffe44c':'#eee2e9')
      }
      p.right()
      if(next&&next.zone===g.zone){
        const ready=s.sparks>=cost
        const action=ready?tr('Зажечь','Light','Acender')+' «'+name(next)+'»':tr('Нужно','Need','Custo')
        p.button('lightStar',action+'  ·  '+priceLabel(cost),317,ready?'gold':'muted')
      }else if(g.zone===1){
        p.text(tr('Лунная корона сияет!','The Moon Crown shines!','A Coroa Lunar está brilhando!'),317,17,teal)
      }else p.text(tr('Все 16 звёзд зажжены!','All 16 stars are shining!','As 16 estrelas estão brilhando!'),317,17,teal)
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
        p.text(name(friend)+'  ·  '+tr('звезда ','star ','estrela ')+friend.unlockStep,435,16,teal)
        if(s.meta>=friend.unlockStep)p.text(tr(friend.lineRu,friend.lineEn,friend.linePt),460,14,dark,285,600)
        else p.text(tr('Зажги звёзды, чтобы встретить друга','Light stars to meet a new friend','Acenda estrelas e faça um amigo'),460,14,dark,280,600)
      } else p.text(tr('Все друзья в сборе','All friends have arrived','Todos os amigos chegaram!'),445,16,teal)
      p.button('close',back,510,'paper',-73,134)
      p.button('zone',ready?name(other):tr('От 8 звёзд','At 8 stars','8 estrelas'),510,ready?'blue':'muted',73,134)
      if(onward){
        const leaving=!!g.daily||g.atEnd&&!g.inBonus
        p.button('next',leaving?home:tr('Дальше  ·  Уровень ','Next  ·  Level ','Próximo  ·  Nível ')+(g.inBonus?g.nextBonus:s.level),568,plainTone)
      }
      p.end();break
    }
    case 'win':{
      const canDouble=g.canDouble(),bonus=g.comboTargets.length?34:0
      const height=364+bonus+(canDouble?58:0)+(g.reward.chest?58:0)+(g.starReady?58:0)
      const p=panel(g.daily?tr('Зелье готово!','Brew complete!','Poção pronta!'):g.atEnd&&!g.inBonus?tr('Все уровни пройдены!','Campaign complete!','Fim da campanha!'):tr('Зелье готово!','Potion complete!','Poção pronta!'),height,285+bonus)
      const entry=clamp(elapsed/460)
      moonMedal(c,0,133,still?1:1+.2*Math.sin(Math.PI*entry)*(1-entry),t)
      if(!still)sparkles(c,0,133,elapsed/620,58)
      const reward=g.reward.sparks*(g.doubled?2:1)
      if(reward)p.sparks(reward,206,1.15)
      else p.text(tr('Уровень пройден','Level complete','Nível concluído'),206,19,teal)
      if(bonus)constellationResult(p,g)
      if(cost){
        const left=cost-s.sparks
        const progress=left<=0?tr('Можно зажечь звезду!','Ready to light a star!','Você já pode acender uma estrela!')
          :tr('До новой звезды ещё '+priceLabel(left),priceLabel(left)+' to the next star',priceLabel(left)+' para a próxima estrela')
        p.text(progress,243+bonus,17,teal,286)
        p.progress(266+bonus,s.sparks,cost)
      }else p.text(tr('Все 16 звёзд зажжены!','All 16 stars are shining!','As 16 estrelas estão brilhando!'),251+bonus,17,teal)
      const origin={x:p.x,y:p.y+206*p.scale}
      p.right()
      let y=311+bonus
      p.button('next',tr('Дальше','Next','Próximo'),y,plainTone)
      if(g.starReady){
        y+=58;p.button('observatory',skyTitle,y,'gold')
        const beat=still?.5:.5+.5*Math.sin(t/240)
        for(const side of [-1,1]){
          glow(c,side*108,y,14+5*beat,'#fffbd0d9')
          star(c,side*108,y,10+2*beat,'#9a5220')
          star(c,side*108,y,7+1.5*beat,'#fff8cf')
        }
      }
      if(g.reward.chest){
        y+=58;p.button('chest',tr('Открыть сундук','Open chest','Abrir baú'),y,'gold')
      }
      if(canDouble){y+=58;p.button('double',adLabel+'  ×2  ·  +'+priceLabel(g.reward.sparks),y,adTone)}
      p.end()
      if(elapsed<motion.fly){
        const dest=w/2-Math.min(w,520)/2+32
        for(let i=0;i<reward;i++){
          const f=clamp((elapsed/motion.fly-i*.1)/(1-.1*i))
          spark(c,origin.x+(dest-origin.x)*f+Math.sin(Math.PI*f)*42, origin.y*(1-f)+36*f,.9)
        }
      }
      break
    }
    case 'learn':{
      const kind=g.learned
      if(kind==='moonFull'||kind==='moonCycle'){
        const cycle=kind==='moonCycle'
        const title=cycle?tr('Новолуние','New moon','Lua nova'):tr('Фазы луны','Moon phases','Fases da lua')
        const body=cycle?tr('В новолуние колбы со значком полумесяца закрыты. Дождись светлой луны.',
          'During the new moon, flasks marked with a crescent are closed. Wait for the bright moon.',
          'Na lua nova, os frascos com o símbolo de lua crescente ficam fechados. Espere a lua clara.')
          :tr('Луна меняется каждые 3 хода. В полнолуние видно скрытые слои.',
            'The moon changes every 3 moves. At full moon, hidden layers become visible.',
            'A lua muda a cada 3 jogadas. Na lua cheia, as camadas ocultas ficam visíveis.')
        const p=panel(title,382,200)
        rect(c,-136,81,272,106,24,vertical(c,81,106,'#181944','#454688','#272041'),'#d69644',2)
        for(let i=0;i<13;i++)star(c,(i*61)%235-117,94+i*37%79,i%3?1.8:3,'#ffeab2')
        for(const side of [-1,1]){
          const x=side*46
          path(c,'M'+(x-4)+' 129l6 5 -6 5',null,'#e3bf88',2)
        }
        moonIcon(c,-87,134,24,'bright')
        moonIcon(c,0,134,32,'full')
        moonIcon(c,87,134,24,cycle?'new':'bright')
        p.right()
        p.paragraph(body,258,16,282)
        p.button('close',ok,334)
        p.end();break
      }
      const [title,body]={
        hidden:[tr('Скрытый слой','Hidden layer','Camada oculta'),tr('Перелей верхнее зелье, чтобы узнать цвет под ним.','Pour off the top layer to reveal the colour underneath.','Despeje a camada de cima para ver a cor de baixo.')],
        curtain:[tr('Волшебная штора','Magic curtain','Cortina mágica'),tr('Собери колбу цвета капли — штора откроется.',
          'Complete a flask the colour of the drop to open the curtain.',
          'Complete um frasco da cor da gota para abrir a cortina.')],
        frozen:[tr('Ледяная колба','Frozen flask','Frasco congelado'),tr('Собери соседнюю колбу слева или справа, чтобы растопить лёд.','Complete the flask to the left or right to melt the ice.','Complete o frasco à esquerda ou à direita para derreter o gelo.')],
      }[kind]
      const p=panel(title,385,231)
      const f=g.board.find(f=>kind==='hidden'?f.hidden?.some(Boolean):!!f[kind])
      oval(c,0,159,73,78,'#274b54','#dfac58',3)
      if(f)flask(c,f,{x:0,y:158,w:42,h:132},kind==='curtain'&&g.showSymbols)
      p.right()
      p.paragraph(body,273,16)
      p.button('close',ok,335)
      p.end();break
    }
    case 'deadlock':{
      const offset=g.phase==='new'?70:0
      const p=panel(tr('Нет ходов','No moves left','Sem jogadas'),340+offset,offset?150:0)
      if(offset){
        p.paragraph(tr('Лунные колбы откроются в Светлую луну — попробуй отмену',
          'Moon flasks reopen at the bright moon — try Undo',
          'Os frascos lunares reabrem na lua clara. Tente desfazer'),109,15)
        p.right()
      }
      p.button('undo',boost('undo'),114+offset,g.canUndo?'green':'muted')
      const ad=g.ads.canReward('deadlock',g.adKey)
      p.button('shuffle',tr('Перемешать','Shuffle','Embaralhar'),172+offset,'blue')
      p.button('restart',restart,230+offset,plainTone)
      p.button(ad?'rescue':'extraFlask',(ad?adLabel+'  ·  ':'')+tr('+1 колба','+1 flask','+1 frasco'),288+offset,g.canExtra?adTone:'muted')
      p.end();break
    }
    case 'shop':{
      const price=balance.boosterCostSparks[g.offer],show=g.ads.canReward(g.offer)
      const p=panel(boost(g.offer),show?344:286)
      p.text(tr('В запасе ','You have ','Saldo de ')+coinText,111,17,teal)
      p.button('buy',tr('Купить за ','Buy for ','Comprar por ')+priceLabel(price),173,s.sparks>=price?'green':'muted')
      p.button('close',back,231,'blue')
      if(show)p.button('refill',adLabel+'  ·  '+boost(g.offer)+' +1',289,adTone)
      p.end();break
    }
    case 'daily':{
      const p=panel(daily,330)
      moonMedal(c,0,116,.73,t)
      p.sparks(balance.dailySparks,183)
      p.button('challenge',!dailyOpen?tr('Откроется на уровне ','Unlock at level ','Disponível no nível ')+balance.dailyUnlockLevel:canDaily(s)?tr('Сыграть','Play','Jogar'):tr('Новое зелье завтра','New brew tomorrow','Nova poção amanhã'),226,canDaily(s)?'green':'muted')
      p.button('close',back,282,'paper')
      p.end();break
    }
    case 'streak':{
      const p=panel(tr('Награды за вход','Daily rewards','Prêmios diários'),465,236)
      p.text(streak,97,19,teal)
      for(let i=0;i<meta.streakRewards.length;i++){
        if(i===3)p.right()
        const reward=meta.streakRewards[i],y=139+i*39
        if(i===day)rect(c,-138,y-18,276,37,14,'#fbd474')
        p.text(tr('День ','Day ','Dia ')+(i+1),y,16,dark,100,700,-88)
        const item=(reward.sparks?'+'+reward.sparks+'  ':'')+(reward.booster?boost(reward.booster):'')
        p.text(item,y,16,teal,147,800,55)
        if(reward.sparks)spark(c,125,y,.74)
      }
      p.button('close',ok,418);p.end();break
    }
    case 'chest':{
      const chest=g.reward.chest!,bonus=!g.chestBonus&&g.ads.canReward('chest',g.adKey)
      const p=panel(tr('Сундук открыт!','Chest unlocked!','Baú aberto!'),bonus?371:313)
      treasure(c,0,127)
      p.sparks(chest.sparks,190)
      p.text(boost(chest.booster)+'  +'+(g.chestBonus?2:1),225,17,teal)
      p.button('close',ok,269,plainTone)
      if(bonus)p.button('bonus',adLabel+'  ·  '+boost(chest.booster)+' +1',326,adTone)
      p.end();break
    }
    case 'ad':{
      const p=panel(tr('Демо-реклама','Demo ad','Anúncio de teste'),246)
      const remaining=Math.max(0,g.adEnd-t)
      p.text(String(Math.ceil(remaining/1000)),108,26,teal)
      p.progress(145,ads.demoSec*1000-remaining,ads.demoSec*1000)
      p.button('close',tr('Закрыть','Close','Fechar'),195,'paper')
      p.end();break
    }
    case 'store':{
      const p=panel(tr('Витрина · Демо','Store · Demo','Loja · Demo'),335)
      p.text(tr('Без реальных платежей','No real payments','Sem pagamentos reais'),104,16,teal)
      p.button('kit',tr('Набор астронома','Astronomer’s kit','Kit do astrônomo'),164,g.kitClaimed?'muted':'gold')
      p.button('noAds',tr('Без рекламы','Remove breaks','Remover anúncios'),222,g.adsOff?'muted':'blue')
      p.button('close',back,280);p.end();break
    }
  }
  if(g.screen!=='play'&&t<g.toastUntil){
    const cx=w/2,cy=h-115,tw=Math.min(396,w-16)
    rect(c,cx-tw/2,cy-18,tw,36,18,'#211944','#fbce75',1.5)
    label(c,g.toast,cx,cy,16,'#fff4dc',tw-16,700)
  }
}

function constellationResult(p:Panel,g:Game){
  const c=p.c,y=242,done=g.comboComplete
  const text=g.comboAwarded?g.tr('Созвездие: +1','Constellation: +1','Constelação: +1')
    :done?g.tr('Созвездие собрано','Constellation complete','Constelação completa')
    :g.tr('Созвездие не собрано','Constellation not completed','Constelação não completada')
  rect(c,-140,y-15,280,30,15,done?'#352865':'#e8dbcb',done?'#ecb851':'#c5b3a9',1.3)
  if(done){
    for(let i=0;i<3;i++)star(c,-118+i*17,y,i===1?10:7,'#ffda62')
  }else{
    const n=g.comboTargets.length
    for(let i=0;i<n;i++){
      const x=-101+(i-(n-1)/2)*18
      oval(c,x,y,8,8,'#75667b')
      p.text(String(i+1),y,11,'#ffffff',13,800,x)
    }
  }
  p.text(text,y,15,done?'#fff3c8':'#605764',195,800,29)
}

function lock(c:Ctx,x:number,y:number){
  c.save();c.translate(x,y)
  path(c,'M-6 -1V-6A6 6 0 0 1 6 -6V-1',null,'#594866',3)
  rect(c,-10,-3,20,15,4,vertical(c,-3,14,'#776484','#403457'),'#402f47',1)
  oval(c,0,3,2.5,2.5,'#fff4ce')
  rect(c,-1,4,2,4,1,'#fff4ce')
  c.restore()
}

function moonMedal(c:Ctx,x:number,y:number,s:number,t:number){
  c.save();c.translate(x,y);c.scale(s,s)
  glow(c,0,0,69,'#fcc865af')
  for(let i=0;i<10;i++){
    const a=i*tau/10+t*.00017
    star(c,Math.cos(a)*76,Math.sin(a)*49,5+Math.sin(t/210+i)*2,'#c17c2c')
  }
  const rim=vertical(c,-49,98,'#ffea9b','#ffaa42','#9f562a','#ffd567')
  oval(c,0,2,50,49,rim,'#67422b',2)
  oval(c,0,0,45,45,vertical(c,-45,90,'#1b1649','#4e429c','#8d69de'),'#ffe99c',2)
  oval(c,0,0,40,40,null,'#f8d9858a',1)
  glow(c,0,0,38,'#fff09654')
  path(c,'M-4 -29 A30 30 0 1 0 29 8 A26 26 0 0 1 -4 -29Z',
    vertical(c,-29,59,'#fffadf','#ffe478','#f3982a'),'#fff8bf',1.6)
  path(c,'M-21 -14 Q-29 -3 -23 9',null,'#ffffe0',3)
  spark(c,12,-11,1.05+.09*Math.sin(t/290))
  star(c,26,-2,3,'#fffce1');star(c,-27,17,4,'white')
  c.restore()
}
