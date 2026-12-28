import {type Ctx,clamp,glow,gradient,ink,label,mix,oval,palette,path,rect,star,tau,vertical} from './paint'
import type {Flask} from '../core/state'
import type {Bounds} from './layout'
import {complete} from '../core/rules'

const motifs = [
  '', '', 'M-5 -5H5V5H-5Z','M0 -6L6 5H-6Z','M0 -7L6 0L0 7L-6 0Z','',
  'M-2 -6H2V-2H6V2H2V6H-2V2H-6V-2H-2Z',
  'M0 -3 C-5 -11 -13 -2 0 7 C13 -2 5 -11 0 -3',
  'M0 -7Q-12 7 0 7Q12 7 0 -7',
  'M-5 5Q-9 -6 6 -6Q7 8 -5 5M-5 5L2 -2',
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
export type FlaskFX={angle?:number,volume?:number,reveal?:number,cork?:number,selected?:boolean}
export function flask(c:Ctx,f:Flask,box:Bounds,symbols:boolean,fx:FlaskFX={}){
  const {x,y,w,h}=box
  const angle=fx.angle??0, volume=fx.volume??f.layers.length
  c.save();c.translate(x,y);c.rotate(angle);c.scale(w/50,h/160)
  const metal=gradient(c,-22,0,22,0,'#995026','#ffd277','#fff2b0','#c77934','#f8b054')
  const contents=f.layers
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
    const col=hidden?'#28304c':palette[id]
    const top=yAt(Math.min(volume,i+1)),bottom=yAt(i)
    c.save();c.transform(1,-skew,0,1,0,0)
    const liquid=gradient(c,-20,0,20,0,mix(col,-.22),mix(col,.14),col,mix(col,-.22))
    c.fillStyle=liquid
    c.fillRect(-24,top,48,bottom-top+(i===0?100:1))
    oval(c,0,top,21,3.8,mix(col,.28),mix(col,.49),.85)
    if(i===Math.ceil(volume)-1&&angle!==0){
      const direction=angle>0?1:-1
      c.beginPath(); c.moveTo(direction*24,top+6);c.lineTo(direction*24,-80+direction*24*skew)
      c.lineTo(direction*6,-80+6*direction*skew);c.lineTo(direction*9,top+1)
      c.closePath();c.fillStyle=liquid;c.fill()
    }
    c.restore()
    const mid=top+14
    if(!hidden){
      oval(c,-9,mid-2,1.8,2.3,'#ffffef68')
      oval(c,10,mid+6,1.4,1.4,'#ffffff82')
      if(symbols&&bottom-top>16)motif(c,id,mid)
    }
    if(hidden||i===contents.length-1&&fx.reveal!==undefined){
      c.save();c.globalAlpha*=hidden?1:1-clamp(fx.reveal??1)
      if(!hidden)rect(c,-20,top,40,30,3,'#28304c')
      label(c,'?',0,mid,22,'#f2edff',30,900);c.restore()
    }
  }
  c.restore()
  if(f.curtain){
    path(c,inner,gradient(c,-20,0,20,0,'#642742','#bd4665','#792244','#d75f7b','#692644'),'#ffc466',1)
    for(let i=-2;i<3;i++)path(c,'M'+(i*7)+' -49 Q0 -5 '+(i*10)+' 71',null,'#63203988',2)
    rect(c,-23,-2,46,10,5,metal,ink,1.5)
  }
  if(f.frozen){
    path(c,bottle,'#83dbfff0','#cafbff',2.2)
    path(c,'M-21 -33L18 -50L-21 18L21 -10L-16 67L-21 54Z M22 8L6 71L19 62Z','#d8faff9c')
    for(let j=0;j<6;j++){path(c,'M0 0V-19M-5 -14L0 -9L5 -14',null,'#326893',3);c.rotate(tau/6)}
  }
  if(f.curtain||f.fixedColor){
    const id=(f.curtain||f.fixedColor)!
    c.save();c.translate(0,f.curtain?3:-56)
    oval(c,0,0,13,13,metal,ink,1.7)
    oval(c,0,0,10,10,palette[id],'#4e3634',1.4)
    motif(c,id,0);c.restore()
  }
  path(c,'M-12 -52 Q-18 -48 -18 -40V28 M-18 37V44 M15 63Q15 70 9 71',null,'#ffffffbe',3.4)
  path(c,'M-14 -48V-17 M20 -38V49',null,'#dbffff6c',1.4)
  for(let j=1;j<4;j++)rect(c,12,73-j*30,6,1.6,.8,'#ffffffa8')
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
  c.restore()
}
