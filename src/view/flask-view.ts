import type {PotionLights} from './particles'
import {type Ctx,clamp,glow,gradient,ink,label,mix,oval,palette,path,rect,star,tau,vertical} from './paint'
import type {Flask} from '../core/state'
import type {Bounds} from './layout'
import {complete} from '../core/rules'

const motifs = [
  '', '', 'M-5 -5H5V5H-5Z','M0 -6L6 5H-6Z','M0 -7L6 0L0 7L-6 0Z','',
  'M-2 -6H2V-2H6V2H2V6H-2V2H-6V-2H-2Z',
  'M0 -3 C-5 -11 -13 -2 0 7 C13 -2 5 -11 0 -3',
  'M0 -7Q-12 7 0 7Q12 7 0 -7',
  'M1 -7L-6 1H-1L-3 8L6 -2H1L4 -7Z',
  'M2 -6 A6 6 0 1 0 6 3 Q-3 4 2 -6','','M-6 -2H6V2H-6Z'
]
function motif(c:Ctx,id:number,y:number){
  c.save();c.translate(0,y)
  const col=[4,5,7,10,11].includes(id)?'#302333c2':'#ffffffed'
  if(id===1||id===11)oval(c,0,0,id===1?5:3,id===1?5:3,col)
  else if(id===5)star(c,0,0,7,col,5)
  else path(c,motifs[id],col)
  c.restore()
}
const bottle='M-15 -74H15V-59 C15 -53 24 -52 24 -40V61 Q24 79 8 79H-8 Q-24 79 -24 61V-40 C-24 -52 -15 -53 -15 -59Z'
const inner='M-11 -72H11V-59 C11 -51 20 -49 20 -40V60 Q20 74 8 74H-8 Q-20 74 -20 60V-40 C-20 -49 -11 -51 -11 -59Z'
export type FlaskFX={
  angle?:number,volume?:number,reveal?:number,cork?:number,selected?:boolean,sx?:number,sy?:number,
  opening?:{color:number,progress:number},moonLight?:number,moonLid?:number,lights?:PotionLights
}

function moonSeal(c:Ctx,closed:number,done:boolean){
  if(closed>0){
    c.save()
    c.globalAlpha*=closed
    path(c,bottle,'#10133456')
    c.translate(0,(done?-91:-76)-10*(1-closed))
    const silver=vertical(c,-9,18,'#fcffff','#8acfea','#3b4590','#a8efff')
    rect(c,-22,-8,44,16,6,silver,ink,2)
    rect(c,-21,-4,42,8,4,'#354577','#ddeaff',1)
    for(const side of [-1,1])star(c,side*16,0,3,'#fff5ba')
    c.restore()
  }
  // A permanent crescent distinguishes the moon flask even with symbols off.
  c.save();c.translate(0,-60-closed*(done?29:16))
  c.scale(.85+.15*closed,.85+.15*closed)
  oval(c,0,0,13,13,vertical(c,-13,26,'#fff9d7','#c18b48','#fff2b7'),ink,2)
  oval(c,0,0,10.5,10.5,closed>.5?'#1d2552':'#3f3172')
  path(c,'M2 -8 A8 8 0 1 0 8 4 Q-3 5 2 -8Z',closed>.5?'#bff4ff':'#fff2a5')
  star(c,5,-3.5,3.3,'#fffef5');c.restore()
}

// Draw two independently moving folds inside the glass. Translucent fabric
// covers the layers, with a narrow gold hem on each leading edge.
function fabric(c:Ctx,id:number,open:number){
  const color=palette[id]
  c.save();c.clip(new Path2D(inner))
  c.globalAlpha*=.94
  for(const side of [-1,1]){
    c.save();c.scale(side,1);c.translate(22*open,0)
    const fold=gradient(c,0,0,20,0,mix(color,-.47),mix(color,.18),mix(color,-.3),color,mix(color,-.42))
    c.fillStyle=fold;c.fillRect(-.4,-74,21,150)
    path(c,'M.7 -73V74',null,'#ffdf9c',1.2)
    path(c,'M7 -61Q3 -9 7 72 M17 -48Q11 11 16 72',null,'#fffce441',1.5)
    for(let i=0;i<6;i++)star(c,i%2?12:6,-45+i*21,2.8,'#fff6de8a')
    c.restore()
  }
  c.restore()
}

const drop='M0 -17C-3 -10 -12 -5 -12 3A12 12 0 0 0 12 3C12 -5 3 -10 0 -17Z'
export function keyDrop(c:Ctx,id:number,width:number,symbols:boolean){
  const color=palette[id]
  c.save();c.scale(width/24,width/24)
  path(c,drop,null,'#221736',5)
  path(c,drop,vertical(c,-13,27,mix(color,.34),color,color,mix(color,-.23)),'#fff0bb',2.2)
  path(c,'M-8 2Q-7 -2 -4 -4',null,'#ffffffdf',2.2)
  if(symbols)motif(c,id,4)
  c.restore()
}

function shimmer(c:Ctx,top:number){
  // Use the bottle's local frame so light follows it as it tilts.
  const sheen=gradient(c,-16,0,-7,0,'#ffffff00','#fffdef53','#fffdeb00')
  c.fillStyle=sheen;c.fillRect(-16,top+2,9,74-top)
}
export function flask(c:Ctx,f:Flask,box:Bounds,symbols:boolean,fx:FlaskFX={}){
  const {x,y,w,h}=box
  const angle=fx.angle??0, volume=fx.volume??f.layers.length
  c.save();c.translate(x,y);c.rotate(angle);c.scale(w/50,h/160)
  if(fx.sx||fx.sy){c.translate(0,79);c.scale(fx.sx??1,fx.sy??1);c.translate(0,-79)}
  const metal=gradient(c,-22,0,22,0,'#995026','#ffd277','#fff2b0','#c77934','#f8b054')
  const contents=f.layers
  const key=f.curtain||fx.opening?.color
  const done=complete(f)&&volume===f.capacity
  if(fx.selected||done)glow(c,0,0,86,fx.selected?'#ffe97e85':'#ffdc693e')
  path(c,bottle,'#DDF3FF40',fx.selected?'#ffdc77':ink,fx.selected?6:5)
  path(c,bottle,gradient(c,-25,0,25,0,'#aee9ff7d','#dbfbff26','#ceeafa04','#77cfff70'),'#b7e8fa',2.1)
  c.save();c.clip(new Path2D(inner))
  // Draw layers in the tilted local frame with a horizontal meniscus.
  const skew=Math.tan(angle)*w/50*160/h
  const yAt=(i:number)=>74-i*30
  for(let i=0;i<Math.ceil(volume);i++){
    const id=contents[i],hidden=f.hidden?.[i]
    const light=fx.moonLight??0
    const col=hidden?'#28304c':palette[id]
    const top=yAt(Math.min(volume,i+1)),bottom=yAt(i)
    c.save();c.transform(1,-skew,0,1,0,0)
    const liquid=gradient(c,-20,0,20,0,mix(col,-.22),mix(col,.14),col,mix(col,-.22))
    c.fillStyle=liquid
    c.fillRect(-24,top,48,bottom-top+(i===0?100:1))
    oval(c,0,top,21,3.8,mix(col,.28),mix(col,.49),.85)
    if(hidden&&light){
      // Fade the colour over the original shade, without exposing the layer in game state.
      const hue=palette[id]
      c.save();c.globalAlpha*=light*.74
      c.fillStyle=gradient(c,-20,0,20,0,mix(hue,-.22),mix(hue,.14),hue,mix(hue,-.22))
      c.fillRect(-24,top,48,bottom-top+1)
      oval(c,0,top,21,3.8,mix(hue,.28),mix(hue,.49),.85)
      c.restore()
    }
    if(i===Math.ceil(volume)-1&&angle!==0){
      const direction=angle>0?1:-1
      c.beginPath(); c.moveTo(direction*24,top+6);c.lineTo(direction*24,-80+direction*24*skew)
      c.lineTo(direction*6,-80+6*direction*skew);c.lineTo(direction*9,top+1)
      c.closePath();c.fillStyle=liquid;c.fill()
    }
    c.restore()
    const mid=top+14
    if(i===Math.ceil(volume)-1&&!hidden&&bottom-top>=22&&Math.abs(angle)<.05&&!key&&!f.frozen){
      shimmer(c,top)
      if(!f.lunar||!fx.moonLid)fx.lights?.place(x,y,w,h,top)
    }
    if(!hidden){
      oval(c,-9,mid-2,1.8,2.3,'#ffffef68')
      oval(c,10,mid+6,1.4,1.4,'#ffffff82')
      if(symbols&&bottom-top>16)motif(c,id,mid)
    }
    if(hidden||i===contents.length-1&&fx.reveal!==undefined){
      c.save();c.globalAlpha*=hidden?1-.52*light:1-clamp(fx.reveal??1)
      if(!hidden)rect(c,-20,top,40,30,3,'#28304c')
      label(c,'?',0,mid,22,'#f2edff',30,900);c.restore()
    }
  }
  c.restore()
  const opening=fx.opening?.progress??0
  if(key)fabric(c,key,1-(1-opening)**3)
  if(f.frozen){
    path(c,bottle,'#83dbfff0','#cafbff',2.2)
    path(c,'M-21 -33L18 -50L-21 18L21 -10L-16 67L-21 54Z M22 8L6 71L19 62Z','#d8faff9c')
    for(let j=0;j<6;j++){path(c,'M0 0V-19M-5 -14L0 -9L5 -14',null,'#326893',3);c.rotate(tau/6)}
  }
  path(c,'M-12 -52 Q-18 -48 -18 -40V28 M-18 37V44 M15 63Q15 70 9 71',null,'#ffffffbe',3.4)
  path(c,'M-14 -48V-17 M20 -38V49',null,'#dbffff6c',1.4)
  for(let j=1;j<4;j++)rect(c,12,73-j*30,6,1.6,.8,'#ffffffa8')
  if(key){
    // Undo the bottle's non-uniform scaling. Even the shortest landscape
    // bottle keeps the same readable droplet in CSS pixels.
    c.save();c.scale(50/w,160/h)
    c.globalAlpha*=1-opening
    keyDrop(c,key,clamp(w*.68,24,32),symbols)
    c.restore()
  }
  if(done){
    const cork=fx.cork??1
    c.save();c.translate(0,-(1-cork)*41);c.globalAlpha*=cork
    path(c,'M-14 -93H14L11 -71H-11Z',vertical(c,-93,20,'#f2b568','#874529'),ink,2)
    oval(c,0,-93,14,4,'#ffcc80',ink,1.8)
    for(let i=0;i<7;i++)oval(c,(i*7)%19-9,-90+i%3*3,1,.8,'#783117')
    c.restore()
  }
  rect(c,-20,-79,40,12,5,done?metal:vertical(c,-79,12,'#e0ffff','#a2cad4','#5d879c'),ink,2)
  oval(c,0,-77,17,3,done?'#ac6e38':'#264357','#e9ffff',1.6)
  rect(c,-17,-74,6,4,2,'#ffffffc9')
  if(done){path(c,'M-6 4L-1 9L8 -3',null,'#fffad4',4)}
  if(f.lunar)moonSeal(c,fx.moonLid??0,done)
  c.restore()
}
