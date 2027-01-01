import {type Ctx, type Paint, finish, glow, gradient, oval, path, rect, star, tau, vertical} from './paint'

// The same bay at four hours of the night. All dimensions in the illustrations
// below are local to the object, so even the narrow portrait scene has a skyline.
const skies = [
  ['#0d1040','#29327b','#8661ca','#fa908d','#ffcd87','#28f4ee','#9759f4'],
  ['#081936','#104f82','#199fbd','#f99b9c','#ffe293','#75ffd2','#2d86fa'],
  ['#140d3c','#452784','#ac50aa','#fa7485','#ffc791','#d389ff','#f35cbd'],
  ['#17163f','#4951a9','#cc75bc','#ffaf77','#ffdda1','#67edfe','#ffa37e']
]

function windowLight(c:Ctx,x:number,y:number,r:number){
  c.save();c.translate(x,y);c.scale(r/8,r/8)
  glow(c,0,0,37,'#ff8d3a72')
  rect(c,-9,-14,18,29,8,'#ffdf8b','#221638',3)
  rect(c,-7,-12,14,25,7,vertical(c,-12,25,'#ff942d','#fff697','#ffb237'))
  path(c,'M-8 0H8 M0 -13V13',null,'#7e3736',2)
  rect(c,-13,12,26,4,2,'#a85853','#3d2340',1.6)
  glow(c,0,0,18,'#ffb32a4a');c.restore()
}

function tower(c:Ctx,x:number,y:number,s:number){
  c.save();c.translate(x,y);c.scale(s,s)
  const line='#251934',edge='#f7ad67'
  const wall=gradient(c,-47,0,48,0,'#2c214a','#624373','#825178','#db7966','#ffbb6e')
  const tiles=gradient(c,-57,0,51,0,'#26183f','#392462','#543089','#9645a0','#e97391')
  // The crooked copper chimney behind the hat roof.
  path(c,'M-48 -130L-54 -202L-40 -203L-28 -133Z',wall,line,3)
  path(c,'M-58 -203L-37 -205L-36 -194L-56 -192Z','#b65f62',line,2)
  path(c,'M-51 -200L-40 -201',null,edge,2)
  path(c,'M-41 -128Q-31 -54 -49 0H50Q35 -62 42 -127Z',wall,line,3)
  for(let j=0;j<34;j++){
    const x=(j*47%70)-35,y=-7-(j*41%105)
    rect(c,x,y,5+j%11,4.5,1.6,j%2?'#42224b4f':'#ffbb8144')
  }
  for(const ox of [-33,34])path(c,'M'+ox+' -119V-16',null,'#542740',4)
  path(c,'M-52 -90Q0 -75 53 -90L45 -79Q0 -66 -44 -79Z','#78355c',line,3)
  path(c,'M-51 -121L-48 -91Q5 -81 49 -92L52 -122Z',wall,line,2)
  for(let i=-2;i<=2;i++)windowLight(c,20*i,-104-i*i,6.9)
  path(c,'M-54 -87Q0 -73 54 -87',null,edge,1.8)
  // Swept ridges. Warm light only on the lee edge of each tile.
  path(c,'M31 -238Q1 -229 -19 -184Q-44 -123 -76 -124Q-12 -100 74 -126Q38 -125 22 -181Q8 -219 31 -238Z',tiles,line,4)
  path(c,'M31 -238Q1 -229 -19 -184Q-44 -123 -76 -124Q-41 -121 -19 -134Q-3 -199 31 -238Z','#281a499c')
  path(c,'M31 -237Q7 -218 22 -181Q37 -125 72 -126',null,'#ffae76',2.2)
  for(let i=0;i<5;i++){
    const d=8+i*6.2,y=-192+i*14
    path(c,'M'+(-d)+' '+y+'q'+d+' 11 '+(2*d+7)+' -1',null,'#200e395e',3)
  }
  path(c,'M-73 -124Q-10 -106 73 -126',null,edge,3)
  oval(c,31,-239,5,5,'#ffcd6f',line,2)
  path(c,'M31 -242L31 -267 Q45 -273 65 -264 Q54 -264 48 -258 Q43 -255 31 -257','#ff7452',line,1.6)
  path(c,'M31 -266Q47 -273 63 -264',null,'#ffeb9d',1.8)
  // The clock is marked with a golden star.
  glow(c,3,-150,40,'#ff944892')
  oval(c,3,-150,19,19,'#824569',line,2)
  oval(c,3,-150,15,15,'#372056',edge,2.2)
  star(c,3,-150,13,'#fff7a8',5)
  for(let i=0;i<8;i++)oval(c,3+Math.sin(i*tau/8)*16,-150+Math.cos(i*tau/8)*16,1.3,1.3,'#fff0b5')
  glow(c,3,-150,24,'#ffcc573e')
  windowLight(c,9,-52,11)
  windowLight(c,-19,-45,7)
  path(c,'M-13 0V-11A15 15 0 0 1 17 -11V0',vertical(c,-27,25,'#ea6836','#fff685'),line,3)
  glow(c,2,-8,32,'#ffba4b97')
  c.restore()
}

function cottage(c:Ctx,x:number,y:number,s:number){
  c.save();c.translate(x,y);c.scale(s,s)
  path(c,'M-36 3V-29L-13 -61L34 -35V4Z',gradient(c,-35,0,34,0,'#42285c','#ac5375','#70466d'),'#261b42',3)
  path(c,'M-47 -24L-15 -68L18 -61L47 -29L6 -30L-14 -55Z',vertical(c,-67,44,'#cf5480','#502355'),'#241837',3)
  path(c,'M-47 -24L-15 -68L18 -61L47 -29',null,'#fc9b70',2)
  windowLight(c,-14,-19,8);windowLight(c,19,-15,6)
  c.restore()
}

function fir(c:Ctx,x:number,y:number,h:number,color:Paint){
  c.save();c.translate(x,y);c.scale(h/100,h/100)
  path(c,'M-3 1V-15L-29 -12Q-15 -28 -11 -40L-22 -34L-8 -60L-15 -55Q-6 -72 0 -100Q5 -73 15 -58L9 -61L23 -34L13 -40Q20 -25 29 -19L3 -16V1Z',color)
  c.restore()
}

function crystals(c:Ctx,x:number,y:number,h:number,side:number){
  c.save();c.translate(x,y);c.scale(h/100*side,h/100)
  glow(c,0,-45,95,'#1ab0f079')
  for(const [x,y,angle,size] of [[-24,4,-.55,.78],[0,0,.21,1.12],[17,0,.78,.63],[-6,1,-.1,.48]]){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size)
    path(c,'M-12 0L-18 -70L-3 -99L15 -76L11 0Z',vertical(c,-100,100,'#e0ffff','#45d9f6','#4b42c3','#291f50'),'#150e38',2)
    path(c,'M-18 -70L-3 -99L-6 -64L-12 0Z','#e0fffab9')
    path(c,'M-6 -64L-3 -99L15 -76L11 0L5 0Z','#5330ac60')
    path(c,'M-17 -70L-6 -64L15 -76M-6 -64L-3 0',null,'#ecffff91',2)
    star(c,-7,-65,7,'#f8ffff')
    c.restore()
  }
  c.restore()
}

function aurora(c:Ctx,w:number,h:number,a:string,b:string){
  // Dense tapered curtains are rendered to the background texture just once.
  c.save();c.globalCompositeOperation='screen'
  const step=Math.max(1,Math.round(w/860))
  for(let x=0;x<w;x+=step){
    const u=x/w,k=(.175+.091*Math.sin(7*u-.5)+.04*Math.sin(13*u))*h
    const strength=.42+.15*Math.sin(41*u)+.05*Math.sin(195*u)
    c.globalAlpha=strength
    c.fillStyle=vertical(c,k-h*.31,h*.31,b+'00',b+'36',a+'7a',a+'cb',a+'00')
    c.fillRect(x,k-h*.31,step,h*.31)
  }
  c.restore()
}

function ridge(c:Ctx,w:number,h:number,phase:number,paint:Paint,rnd:()=>number){
  c.beginPath();c.moveTo(0,h)
  for(let x=0;x<=w+4;x+=4){
    const t=x/w*Math.PI
    const y=h*(.455+phase*.055+.072*Math.sin(4*t+phase)+.04*Math.cos(11*t+phase*5)+.019*Math.sin(t*23)+.01*rnd())
    c.lineTo(x,y)
  }
  c.lineTo(w,h);finish(c,paint)
}

export function moonSpot(w:number,h:number){
  const wide=w>=820&&w/h>.93
  return {
    x:w*(wide?.813:.84),y:h*(wide?.235:.213),
    r:Math.min(h*(wide?.094:.078),w*(wide?.069:.089))
  }
}

export function scenery(c:Ctx,w:number,h:number,chapter=0,showMoon=true){
  if(w<=0||h<=0)return
  let k=9686+chapter*144
  const rnd=()=> (k=k*16807%2147483647)/2147483647
  const [night,blue,violet,rose,gold,a,b]=skies[chapter%4]
  const wide=w>=820&&w/h>.93,landscape=w>h*1.25
  const {x:moonX,y:moonY,r}=moonSpot(w,h)
  const coast=h*(wide?.586:.493)
  c.fillStyle=vertical(c,0,coast,night,blue,violet,rose,gold);c.fillRect(0,0,w,h)
  aurora(c,w,h,a,b)
  for(let i=0;i<w*.36;i++){
    const x=w*rnd(),y=h*rnd()*.39,s=.3+rnd()*.95
    if(i%13===0){glow(c,x,y,11,'#c4f4ff61');star(c,x,y,s*3.3,'#ffefbd')}
    else oval(c,x,y,s,s,'#fff7e8bb')
  }
  if(showMoon){
    glow(c,moonX,moonY,r*2.8,'#ffb6948a')
    glow(c,moonX,moonY,r*1.48,'#fff792d2')
    oval(c,moonX,moonY,r,r,vertical(c,moonY-r,r*2,'#fffee1','#fff9c0','#ffbe77'),'#fff7c4',2)
    for(let i=0;i<25;i++){
      const angle=rnd()*tau,d=r*(.3+.52*rnd()),z=r*(.03+.1*rnd())
      oval(c,moonX+Math.sin(angle)*d,moonY+Math.cos(angle)*d,z,z*.87,i%3?'#ffc08155':'#fffde979')
    }
  }
  // Long peach-coloured wisps lit by the moon.
  for(let j=0;j<16;j++){
    const x=rnd()*w,y=h*(.23+.18*rnd()),s=(.16+.31*rnd())*Math.min(w/420,h/470)
    c.save();c.translate(x,y);c.scale(s,s*.67)
    path(c,'M-142 6Q-102 0 -75 -2Q-55 -23 -25 -13Q0 -52 38 -18Q63 -23 84 -1L167 5Z',
      vertical(c,-40,44,'#ffe39797','#ffa6aa3d','#eb9ddd00'))
    c.restore()
  }
  ridge(c,w,h,-.3,vertical(c,h*.29,h*.29,'#654ca2','#cf7eae'),rnd)
  ridge(c,w,h,.43,vertical(c,h*.32,h*.25,'#473c95','#9262a8'),rnd)
  for(let j=0;j<2;j++){
    const color=j?'#352969':'#524184'
    for(let x=-5;x<w+6;x+=3+rnd()*6){
      const y=coast+4-(.02+.031*Math.sin(x/w*14+j)+.027*Math.cos(x/w*7))*h
      const z=(.012+rnd()*.047)*h
      fir(c,x,y,z,color);rect(c,x-5,y-10,15,coast+h*.25-y,0,color)
    }
  }
  // Water and broken reflections.
  c.fillStyle=vertical(c,coast,h-coast,'#c580c7','#5151a2','#272c70','#141534','#100d28')
  c.fillRect(0,coast,w,h-coast)
  for(let i=0;i<w*.61;i++){
    const f=rnd(),x=rnd()*w,y=coast+f*h*.35
    const light=Math.abs(x-moonX)<r*(.55+1.05*f)*rnd()
    rect(c,x,y,4+rnd()*(10+27*f),1+rnd()*1.7,1,light?'#ffdbabb8':'#ddb3f83f')
  }
  const s=Math.min(h/(wide?620:landscape?830:1070),w/(wide?935:615))
  // A land bridge connects the tower to the wooded headland.
  const tx=w*(wide?.14:.105),ty=h*(wide?.652:landscape?.51:.395)
  c.save();c.translate(tx,ty);c.scale(s,s)
  path(c,'M-550 -150Q-135 -53 -79 -10Q-33 -24 29 -4L105 -8L145 18L136 33L159 47L126 62L110 121L141 136L128 163L-550 430Z',
    vertical(c,-25,248,'#532f68','#2a2355','#111734'))
  path(c,'M-184 -61L-61 -8Q12 -27 96 -14L143 16L62 12L24 18L-185 11Z','#27214b')
  path(c,'M-39 -10L97 -14L142 16L96 0L55 3L0 -2Z','#99629f')
  path(c,'M57 23L99 6L82 101L46 137Z M105 13L133 23L126 53L112 74Z','#926ca236')
  c.restore()
  for(let i=0;i<22;i++)fir(c,tx-(43+rnd()*150)*s,ty+s*10,(60+150*rnd())*s,'#201944')
  tower(c,tx,ty,s);cottage(c,tx+54*s,ty+3*s,.83*s)
  cottage(c,tx-52*s,ty+14*s,.67*s)
  for(let i=0;i<5;i++)fir(c,tx+(.6+rnd()*.5)*100*s,ty+18*s,(33+55*rnd())*s,'#171839')
  // Islands, a fishing village, and points of light across the inlet.
  const dy=coast+h*.03
  for(let i=0;i<2;i++){
    const ox=w*(i?.985:.735),oy=dy+h*(i?.106:0)
    oval(c,ox,oy,w*.153,h*.022,'#332457')
    for(let j=0;j<25;j++)fir(c,ox+w*(rnd()-.5)*.27,oy,h*(.02+.096*rnd()),'#332457')
    for(let j=0;j<6;j++){
      const x=ox+w*(rnd()-.5)*.22
      cottage(c,x,oy+1,(.23+.45*rnd())*s)
      glow(c,x,oy,17*s,'#ffa65966')
      for(let l=0;l<6;l++)rect(c,x-3+7*rnd(),oy+h*.024+l*3,3+rnd()*10,1.4,1,'#ffc48076')
    }
  }
  const base=h*.87
  for(const side of [-1,1]){
    c.save();c.translate(side===1?0:w,0);c.scale(side,1)
    for(let j=0;j<2;j++){
      const treeColor=j?'#0d102b':'#1b1743'
      const end=w*(wide?.34:.235)
      for(let x=-12;x<end;x+=6+rnd()*9){
        const u=1-x/end,y=h*(.98-u*(j?.1:.165))
        fir(c,x,y,h*(.02+u*u*(rnd()*.32+.11)),treeColor)
        rect(c,x-7,y-10,24,h-y+12,0,treeColor)
      }
    }
    c.restore()
  }
  // Preserve the bottle silhouette through the bright horizon.
  c.save();c.translate(w/2,h*.56);c.scale(Math.min(w*.66,440),h*.52)
  const veil=c.createRadialGradient(0,0,.01,0,0,1)
  veil.addColorStop(0,'#17153af1');veil.addColorStop(.37,'#151840c1')
  veil.addColorStop(.72,'#1513434a');veil.addColorStop(1,'#17143600')
  c.fillStyle=veil;c.fillRect(-1,-1,2,2);c.restore()
  c.fillStyle=vertical(c,base-h*.17,h*.30,'#0e0b2900','#100e2a95','#0f0d28')
  c.fillRect(0,base-h*.17,w,h*.30)
  for(const dir of [-1,1]){
    c.save();c.translate(dir===1?0:w,h);c.scale(dir,1)
    const span=wide?(w-390)*.465:w*.12
    for(let j=0;j<5;j++){
      const size=Math.min(span*(wide?.42:1.28),h*.155)*(.65+.55*rnd())
      if(wide||j===0)crystals(c,span*(j*.19+.03),-size*(wide?.26:.79),size,dir)
    }
    for(let j=0;j<span*.6;j++){
      const x=rnd()*span*1.11,y=-rnd()*Math.min(54,span*.44)
      oval(c,x,y,5+rnd()*16,5+rnd()*22,['#121337','#291947','#2d2863','#131433'][j%4],undefined,1,rnd()*2)
      if(j%3===0){glow(c,x,y-16,15,'#ff71ea8c');star(c,x,y-16,3+rnd()*3,'#ffc5dc')}
    }
    c.restore()
  }
}
