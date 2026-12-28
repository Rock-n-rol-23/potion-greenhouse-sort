import {type Ctx,clamp,flower,glow,gradient,ink,leaf,oval,path,rect,star,tau,vertical} from './paint'

function lantern(c:Ctx,x:number,y:number,s:number){
  c.save(); c.translate(x,y); c.scale(s,s)
  path(c,'M0 -650V-32',null,'#181f2c',3)
  oval(c,0,-26,6,7,null,'#d8974f',2)
  glow(c,0,0,96,'#ffb23888')
  const metal=gradient(c,-18,0,18,0,'#58323a','#ffc16a','#88503c','#4b2928')
  path(c,'M-14 -13 L14 -13 10 15 0 21 -10 15Z',vertical(c,-12,35,'#ff9737','#fff99a','#ff922e'),ink,2)
  oval(c,0,4,6,11,'#fffecc')
  path(c,'M-8 -15 L-6 16 M8 -15 L6 16',null,'#996239',2)
  path(c,'M-18 -12 L-12 -17 Q0 -31 12 -17 L18 -12Z M-13 14H13L0 26Z',metal,ink,2)
  oval(c,0,25,3,4,'#e1954c',ink,1.5)
  glow(c,0,1,38,'#ffcb5059');c.restore()
}
function vine(c:Ctx,x:number,y:number,h:number,s:number){
  c.save();c.translate(x,y)
  c.beginPath();c.moveTo(0,0)
  for(let i=1;i<h;i++)c.lineTo(9*Math.sin(i/29),i)
  c.strokeStyle='#164039';c.lineWidth=3;c.stroke()
  for(let i=5;i<h;i+=13){
    const side=i%2?-1:1
    leaf(c,9*Math.sin(i/29),i,side*(2.04+Math.cos(i*.07)*.4),s*(1-i/h*.47),'#0a3c3b',i%3?'#568e4c':'#87ac5e')
  }
  c.restore()
}
export function scenery(c:Ctx,w:number,h:number){
  let k=9686
  const rnd=()=> (k=k*16807%2147483647)/2147483647
  const cx=w/2, radius=Math.max(224,Math.min(h*.56,w*.36)), floor=h*.82
  const big=w>680,s=Math.min(h/760,w/440)
  c.fillStyle=vertical(c,0,h,'#1F3B4D','#386786','#72b5b0','#2F6B4F','#123537');c.fillRect(0,0,w,h)
  const mx=cx+Math.min(w*.32,radius*.52),my=h*.21
  glow(c,mx,my,h*.3,'#ffed9e47')
  c.save();c.translate(mx,my);c.scale(s,s);c.rotate(.24)
  path(c,'M8 -28 A29 29 0 1 0 25 17 A27 27 0 0 1 8 -28','#fff2bb')
  glow(c,-4,0,54,'#fff3b543')
  c.restore()
  for(let i=0;i<w*.14;i++){
    const x=rnd()*w,y=rnd()*h*.54
    if(i%9===0)star(c,x,y,rnd()*3+2,'#ffebad')
    else oval(c,x,y,1,.9,'#fffecc99')
  }
  for(let j=0;j<4;j++){
    c.beginPath();c.moveTo(0,h)
    for(let i=0;i<=w+5;i+=4){
      const y=(.49+j*.074+Math.cos(i*.015+1+j)*.037+Math.cos(i*.035-j)*.02)*h
      c.lineTo(i,y-rnd()*9)
      if(j>0&&rnd()>.69){
        for(let a=0;a<3;a++)c.lineTo(i-7+a*2,y-a*11)
        c.lineTo(i,y-rnd()*56-36)
        for(let a=2;a>=0;a--)c.lineTo(i+7-a*2,y-a*11)
      }
    }
    c.lineTo(w,h);c.fillStyle=['#47828a','#336a74','#215262','#143844'][j];c.fill()
  }
  // Ribs of the conservatory, the etched arch and copper mullions.
  c.save();c.translate(cx,0)
  const rib=(start:number,end:number,peak:number,width:number)=>{
    for(const [lw,color] of [[width+3,'#112735'],[width,'#583931'],[width*.28,'#bd8051']] as const){
      c.beginPath();c.moveTo(-start,h);c.lineTo(-start,end)
      c.bezierCurveTo(-start,peak, start,peak,start,end);c.lineTo(start,h)
      c.strokeStyle=color;c.lineWidth=lw;c.stroke()
    }
  }
  for(let i=-7;i<=7;i++){
    if(!i)continue
    const x=i*radius*.39
    path(c,'M'+x+' '+h+'V'+(h*.36)+' Q'+x+' 60 '+(x*.63)+' -35',null,'#142f3dcc',6)
    path(c,'M'+(x+2)+' '+h+'V'+(h*.36)+' Q'+(x+2)+' 60 '+(x*.63+2)+' -35',null,'#a67a52ac',1.5)
  }
  for(const y of [.37,.66,.79]){
    rect(c,-w/2,y*h,w,6,0,'#183644');rect(c,-w/2,y*h,w,1,0,'#93684a')
  }
  rib(radius+20,h*.47,-h*.165,22);rib(radius,h*.47,-h*.12,6)
  c.restore()
  c.fillStyle=vertical(c,h*.04,h*.96,'#001a3300','#0a283d50','#081e31c4','#0b202c')
  c.fillRect(0,0,w,h)
  // A shaded recess keeps the potions legible without a panel behind them.
  c.save();c.translate(cx,h*.57);c.scale(1,h/730)
  glow(c,0,0,Math.max(300,Math.min(520,w*.65)),'#071e32e0')
  c.restore()
  for(let side=-1;side<=1;side+=2){
    c.save();c.translate(cx,0);c.scale(side,1)
    const lx=big?Math.min(w*.395,radius*.92):w*.446
    for(let i=0;i<w/2-76;i+=24){
      const x=cx-i+rnd()*7
      if(x<radius*.61&&big)break
      if(i<65||big)vine(c,x,-10,(.06+rnd()*.21)*h,big?20+14*rnd():19)
    }
    if(big){
      for(let i=0;i<3;i++){
        const bx=radius+68+i*146
        vine(c,bx,-4,h*(.46+.29*rnd()),36)
        lantern(c,bx+56,h*(.29+.17*rnd()),.88)
      }
    }
    lantern(c,lx,h*(side>0?.27:.235),big?1.32:.72)
    for(let j=0;j<(big?4:2);j++){
      for(let i=0;i<(big?42:13);i++){
        const x=cx-rnd()*(big?Math.max(63,cx-313):w*.084)
        const y=h*(.5+.18*j)+rnd()*.195*h
        const base=big?77:45
        leaf(c,x,y,rnd()*2.5-1.55,base*(.57+rnd()*.93),j>1?'#071f2c':'#0e383b',['#336752','#1f5351','#346d5b','#527c46'][i%4])
        if(i%5===0)flower(c,x-7,y-15,rnd()*(big?17:8)+4,j%2?'#df9a46':'#a57aba',5)
      }
    }
    c.restore()
  }
  c.fillStyle=vertical(c,floor,h-floor,'#0c263000','#09232bde','#081d28');c.fillRect(0,floor,w,h-floor)
  for(let side=-1;side<=1;side+=2){
    c.save();c.translate(cx,h);c.scale(side,1)
    const inner=big?226:Math.min(155,w*.39)
    for(let i=0;i<75;i++){
      const x=inner+(cx-inner+25)*rnd(),y=20-rnd()*(big?75:20)
      const sz=(big?65:32)+rnd()*Math.min(82,(x-inner)*.65+14)
      leaf(c,x,y,-rnd()*1.7,sz,'#091e2d',['#15474a','#216053','#407a50','#245d4e'][i%4])
      if(i%9===0)flower(c,x,y-sz*.58,sz*.136,['#feaf43','#ff7799','#9671ca','#fc8655'][i%4],5)
    }
    c.restore()
  }
}
export function shelf(c:Ctx,x:number,y:number,w:number,mini=false){
  c.save();c.translate(x,y);c.scale(w/300,mini?.62:1)
  rect(c,-144,7,288,12,6,'#0b1b29a6')
  const brass=vertical(c,0,19,'#ffdc81','#b87339','#633328','#f5b559')
  path(c,'M-145 0H145L136 15Q0 22 -136 15Z',vertical(c,2,15,'#a9643d','#673529','#301e25'),ink,2.4)
  rect(c,-150,-4,300,12,6,vertical(c,-5,14,'#ffa857','#bb7142','#77402e','#ab6441'),ink,2)
  rect(c,-146,-3,292,2,1,'#ffe597')
  for(let i of [-1,1]){
    rect(c,i*121-6,1,12,16,3,brass,'#472925',1)
    oval(c,i*121,8,2,2,'#ffe896')
    for(let j=0;j<4;j++)rect(c,i*69-14+j*4,1+j*3,30,1,1,'#50262388')
  }
  star(c,0,12,6,'#ffe396')
  c.restore()
}
export function plant(c:Ctx,x:number,y:number,scale:number,col:string,growth:number,wave=0){
  c.save();c.translate(x,y);c.scale(scale,scale)
  const t=clamp(growth*2),bud=clamp(growth*2-1)
  if(growth>0)glow(c,0,-60,66,col+'70')
  if(wave)glow(c,0,-55,55,'#fff2a47a')
  // Copper pot with a gemstone matching the potion.
  path(c,'M-20 -24 H20 L15 -3 Q0 4 -15 -3Z',gradient(c,-20,0,20,0,'#553334','#ed9866','#c16743','#7e413c'),ink,2)
  rect(c,-23,-30,46,11,4,vertical(c,-30,11,'#ffe6a2','#df9954','#ab5d35'),ink,2)
  oval(c,0,-29,20,3,'#513638','#e79555',1)
  path(c,'M-15 -12 Q0 -3 15 -12',null,'#ffca6b',1.5)
  path(c,'M0 -20 L7 -13 0 -6 -7 -13Z',col,'#ffe593',2)
  const top=-54-t*22
  path(c,'M0 -29 Q-4 -48 0 '+top,null,'#79ad5a',4)
  leaf(c,0,-35,-1.27,29+t*7,'#367038','#b6da57')
  leaf(c,0,-41,1.1,26+t*8,'#357245','#a5e976')
  if(t>.1)leaf(c,0,-47-9*t,-.92,24*t,'#237343','#90c554')
  glow(c,0,top,25,col+'83')
  if(bud<.45){
    oval(c,0,top,7,10,vertical(c,top-10,20,'#ffe2cd',col),'#492941',1.5)
    leaf(c,1,top+9,-.68,15,'#397137','#8dd15a')
    leaf(c,0,top+10,.78,15,'#3a744c','#a1c646')
  }
  if(bud>0)flower(c,0,top,22*Math.sin(bud*1.62)+2*wave,col)
  c.restore()
}
