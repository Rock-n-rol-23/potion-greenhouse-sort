export type Ctx = CanvasRenderingContext2D
export type Paint = string | CanvasGradient
export const ink = '#1B2430'
export const cream = '#FFF4DC'
export const gold = '#FFD45A'
export const palette = ['#000000','#E53935','#1E6FE0','#43A047','#F6C51A','#FB8C00','#8E44D0','#F06292','#1FB6C9','#8D5A3B','#A4D65E','#F1F1F1','#2C3E70']
export const tau = 2*Math.PI
export const clamp = (v:number, min=0,max=1)=>Math.max(min,Math.min(max,v))
export function mix(hex:string,amount:number){
  const n=parseInt(hex.slice(1),16)
  const f=(v:number)=>Math.round((v&255)*(1-Math.abs(amount))+Math.max(amount,0)*255)
  return 'rgb('+[f(n>>16),f(n>>8),f(n)].join(',')+')'
}
export function gradient(c:Ctx,x:number,y:number,x2:number,y2:number,...colors:string[]){
  const g=c.createLinearGradient(x,y,x2,y2)
  colors.forEach((p,i)=>g.addColorStop(i/(colors.length-1),p))
  return g
}
export const vertical=(c:Ctx,y:number,h:number,...colors:string[])=>gradient(c,0,y,0,y+h,...colors)
export function finish(c:Ctx,fill:Paint|null,edge?:Paint,lw=1,p?:Path2D){
  c.lineCap=c.lineJoin='round'
  if(fill){c.fillStyle=fill;p?c.fill(p):c.fill()}
  if(edge){c.lineWidth=lw;c.strokeStyle=edge;p?c.stroke(p):c.stroke()}
}
export function path(c:Ctx,s:string,fill:Paint|null,edge?:Paint,lw=1){
  finish(c,fill,edge,lw,new Path2D(s))
}
export function oval(c:Ctx,x:number,y:number,w:number,h:number,fill:Paint|null,edge?:Paint,lw=1,a=0){
  c.beginPath(); c.ellipse(x,y,w,h,a,0,tau); finish(c,fill,edge,lw)
}
export function rect(c:Ctx,x:number,y:number,w:number,h:number,r:number,fill:Paint|null,edge?:Paint,lw=1){
  c.beginPath(); c.roundRect(x,y,w,h,r);finish(c,fill,edge,lw)
}
export function glow(c:Ctx,x:number,y:number,r:number,col:string){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
export function star(c:Ctx,x:number,y:number,r:number,color:Paint,n=4){
  c.beginPath()
  for(let i=0;i<n*2;i++){
    const a=i*Math.PI/n, s=i%2?r*(n===4?.26:.5):r
    c.lineTo(x+Math.sin(a)*s,y-Math.cos(a)*s)
  }
  c.closePath();finish(c,color)
}
export function leaf(c:Ctx,x:number,y:number,a:number,s:number,base:string,top:string){
  c.save();c.translate(x,y);c.rotate(a);c.scale(s/40,s/40)
  path(c,'M0 0 Q-22 -25 3 -40 Q23 -5 0 0',vertical(c,-40,40,top,base),'#0b22264a',1)
  path(c,'M0 0 Q-6 -12 3 -40 Q23 -5 0 0','#071b2e36')
  path(c,'M0 1 Q-6 -12 2 -34',null,'#ffffca45',1.2)
  c.restore()
}
export function flower(c:Ctx,x:number,y:number,r:number,col:string,petals=6){
  c.save();c.translate(x,y);c.scale(r/20,r/20)
  const paint=vertical(c,-20,18,mix(col,.52),col,mix(col,-.36))
  for(let i=0;i<petals;i++){
    oval(c,0,-10,7,11,paint,'#431d405e',1)
    oval(c,-2,-16,2.5,1.5,'#fffbf581')
    c.rotate(tau/petals)
  }
  oval(c,0,0,6,6,'#ffbe38','#a85523',1.2)
  oval(c,-1,-2,3.5,2.6,'#fff3a1')
  c.restore()
}
export function label(c:Ctx,str:string,x:number,y:number,size:number,col:Paint=cream,max=500,weight=800,edge?:string){
  c.save()
  c.font=weight+' '+size+'px system-ui, "Segoe UI", Arial, sans-serif'
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  if(edge){c.strokeStyle=edge;c.lineWidth=3;c.strokeText(str,x,y,max)}
  c.fillStyle=col;c.fillText(str,x,y,max);c.restore()
}
export function seed(c:Ctx,x:number,y:number,size=1){
  c.save();c.translate(x,y);c.scale(size,size);c.rotate(.45)
  path(c,'M0 -13 C-3 -9 -15 2 -7 10 Q0 17 7 10 C15 3 4 -10 0 -13',vertical(c,-11,24,'#ffffa0','#ffc72e','#e07c23'),'#633b23',1.6)
  path(c,'M0 10 Q2 4 0 -8 M0 5 L5 0 M0 1 L-4 -4',null,'#a35a22',1.7)
  path(c,'M-6 5 Q-7 2 -3 -5',null,'#fffbd0',2)
  c.restore()
}
