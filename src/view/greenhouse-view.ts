import {type Ctx,clamp,flower,glow,gradient,ink,leaf,oval,path,rect,star,tau,vertical} from './paint'
export {scenery} from './moon-coast'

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
