import {type Ctx,glow,ink,mix,oval,path,rect,star,vertical} from './paint'
export {scenery,moonSpot} from './moon-coast'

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

// Keep the route clear of the header and of the first playable row.
export function skyRoute(c:Ctx,xs:number[],bottom:number,h:number,scale:number,ceiling=h<590?59:74){
  const gap=Math.max(18,bottom-ceiling)
  const r=Math.min(19,11+scale*8,gap*.35,xs.length>1?(xs[1]-xs[0])*.36:20)
  const nodes=xs.map((x,i)=>({
    x, y:ceiling+gap*(.5+(xs.length===1?0:.17*Math.sin(1.3+i*2.35))),r
  }))
  skyLine(c,nodes)
  return nodes
}

export function skyLine(c:Ctx,nodes:{x:number,y:number}[]){
  c.save()
  c.beginPath()
  nodes.forEach(({x,y})=>c.lineTo(x,y))
  c.strokeStyle='#241739a8';c.lineWidth=4;c.stroke()
  c.strokeStyle='#ffe1a6';c.lineWidth=1.5;c.stroke()
  c.restore()
}

export function skyStar(c:Ctx,x:number,y:number,r:number,color:string,done:boolean,age:number,wave:number,bound=Infinity){
  c.save();c.translate(x,y)
  const s=Math.min(bound/18,r/18*(1+wave*.21+(done?.34*Math.sin(age*Math.PI):0)))
  c.scale(s,s)
  const rim=vertical(c,-20,40,'#fff4bb','#e79c47','#ffe088')
  glow(c,0,0,done?46:28,done?'#ffe078ce':'#292357b0')
  if(done){
    const rays=Math.min(28,bound/s)
    star(c,0,0,rays,'#ffe993',8)
    star(c,0,0,rays*.8,'#fff9d9',8)
  }
  oval(c,0,0,16,16,'#231746','#211237',4)
  oval(c,0,0,16,16,null,done?'#fff5bd':rim,1.8)
  const jewel='M0 -14L4 -5L13 -3L6 4L8 12L0 8L-8 12L-6 4L-13 -3L-4 -5Z'
  path(c,jewel,vertical(c,-13,26,mix(color,.54),color,mix(color,-.14)),done?'#ffffe7':'#f4e8ffce',1.3)
  path(c,'M0 -12V0L-11 -2L-3 -4Z','#ffffff7d')
  path(c,'M0 0L7 11L0 7L-7 11Z','#24153833')
  if(done){
    star(c,0,0,9,'#fffcd4')
    const k=Math.min(1,bound/(26*s))
    star(c,14*k,-13*k,6*k,'#fff')
  }
  c.restore()
}
