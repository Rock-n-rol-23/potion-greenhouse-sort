import motion from '../config/motion.json'
import { type Ctx, clamp, glow, gradient, oval, path, rect, star, tau, vertical } from './paint'

type Point = [number, number]
const night = '#160f35'
const gold = '#ffde8a'
const charts: Point[][] = [
  [[142,76],[121,30],[164,50],[195,18],[226,50],[269,30],[248,76],[195,76]],
  [[138,59],[132,19],[175,37],[215,37],[258,19],[252,59],[195,87],[195,58]]
]

function sky(c: Ctx, fox: boolean) {
  const sky = fox ? ['#110f3d','#361c69','#833797','#ff967e'] : ['#0e0d38','#172a6b','#4266bb','#eb96bd']
  const aurora = fox ? '#ff70ff' : '#53f3f4'
  rect(c,0,0,300,135,0,vertical(c,0,108,...sky))
  glow(c,168,41,87,'#110c5188')
  glow(c,84,105,60,'#ff984995')
  // Translucent folds of the aurora above the mountain pass.
  c.save()
  if (fox) { c.translate(300,0); c.scale(-1,1) }
  path(c,'M0 9 Q88 54 150 4 L166 -8 H0Z',vertical(c,0,27,aurora+'00',aurora+'2a',aurora+'70'))
  path(c,'M0 19 Q69 61 136 14 Q85 48 30 0 H0Z',vertical(c,3,37,aurora+'00',aurora+'23',aurora+'7f'))
  path(c,'M0 43 Q65 55 122 14 Q36 81 0 65Z',vertical(c,24,40,aurora+'40',aurora+'00'))
  path(c,'M212 0 Q260 28 300 16 V0Z',vertical(c,0,18,aurora+'00',aurora+'69'))
  c.restore()
  for (let i=1; i<=126; i++) {
    const x = i*73%293, y = (i*107+i*i*7)%83
    const r = i%7 ? .55 : .94
    oval(c,x,y,r,r,i%3 ? '#cdc9ff8c' : '#fbf6ffc4')
  }
  glow(c,35,31,43,'#ffdb8c8f')
  path(c,'M40 14 A17 17 0 1 0 51 40 A15 15 0 0 1 40 14Z',
    vertical(c,13,36,'#fffce2','#fff4b5','#ffbc57'),'#fff6b7',.9)
  star(c,46,27,4.7,'#fffac8')
  // The lake catches a narrow strip of sunset between two ranges.
  path(c,'M0 78 L26 86 L86 69 L117 90 L129 84 L150 94 L164 89 L175 96 L207 96 L225 83 L241 91 L264 69 L273 75 L300 47 V111 H0Z',
    fox ? '#793379' : '#57488e')
  path(c,'M104 87 L129 84 L122 88 L130 87 L117 91Z M239 93 L264 69 L258 81 L251 83Z M273 75 L300 47 V62 L296 59 L292 70 L288 65Z','#ffc9f27a')
  path(c,'M0 74 L35 93 L96 86 L116 100 L142 96 L161 101 L175 97 L188 103 L210 98 L227 96 L263 88 L279 73 L300 78 V113 H0Z',
    fox ? '#422163' : '#302760')
  rect(c,0,103,300,33,0,vertical(c,103,32,fox ? '#f48cac' : '#96d8ff','#674aa3','#1c1a57'))
  for (let i=0; i<24; i++) {
    rect(c,110+i*43%128,104+i*7%28,2+(i*7)%18,.8,.4,i%2 ? '#ffbda874' : '#31216399')
  }
  path(c,'M300 78 Q277 90 248 95 L235 105 L205 108 L238 112 L225 117 L206 120 L178 135 H300Z',night)
  for (const [x,y,h] of [[235,104,6],[244,103,9],[253,101,7],[262,100,13],[272,97,11],[282,97,16],[292,93,9]]) {
    rect(c,x-4,y-h,9,h+3,0,night)
    path(c,'M'+(x-6)+' '+(y-h)+'l6 -7 6 7Z',night)
    rect(c,x-2,y-h+1,1.6,3,.6,gold)
    rect(c,x+1,y-h+1,1.6,3,.6,'#ff934f')
    glow(c,x,y-h+2,7,'#ff832662')
  }
}

function telescope(c: Ctx) {
  c.save()
  c.translate(57,70)
  c.rotate(-.53)
  const brass = vertical(c,-10,20,'#bf672f','#fff0ae','#f4ba4b','#79312c','#e18a44')
  const enamel = vertical(c,-9,18,'#252968','#7fc5fb','#354999','#191b46','#6772ba')
  rect(c,0,-6,33,12,3,enamel,night,2.2)
  rect(c,5,-7,5,14,1.6,brass,night,1.3)
  rect(c,15,-8,24,16,2,enamel,night,1.8)
  rect(c,14,-9,5,18,1.6,brass,night,1.4)
  rect(c,31,-11,11,22,2.5,brass,night,1.7)
  oval(c,41.5,0,5.3,10.5,brass,night,1.2)
  oval(c,42.5,0,3.6,8.4,vertical(c,-8,16,'#1b2d84','#59e6ff','#075eb3'),night,1.1)
  oval(c,42,-3.3,1.5,2.9,'#d4ffff')
  path(c,'M21 -4L29 -4 M34 -7L37 -7',null,'#fff0cb',1.2)
  star(c,25,1,3,gold)
  c.restore()
}

function dome(c: Ctx) {
  // Brass dome, inset arches and two narrow galleries on the cliff.
  const brass = vertical(c,80,6,'#fff5aa','#ffb558','#9d4340')
  const stone = gradient(c,20,0,85,0,'#271538','#804467','#c07a79','#52305b','#261238')
  path(c,'M26 82L20 128H97L84 82Z',stone,night,2)
  for (const x of [31,43,55,67,79]) {
    const y = 89-Math.abs(x-55)*.08
    glow(c,x,y+7,13,'#ff8f328a')
    rect(c,x-4,y,8,17,4,'#ffba62',night,1.7)
    rect(c,x-3,y+1,6,14,3,vertical(c,y,14,'#f87b2d','#fffcb1','#f27433'))
    path(c,'M'+(x-4)+' '+(y+7)+'h8 M'+x+' '+y+'v16',null,'#973d35',.9)
  }
  path(c,'M22 105 Q55 112 88 105 L91 110 Q56 116 19 110Z','#bb6e53',night,1.6)
  path(c,'M21 106 Q55 113 89 106',null,gold,1.3)
  const enamel = gradient(c,22,46,85,79,'#ffbe7c','#965681','#636ccc','#2f2b78','#171747')
  path(c,'M22 82 A33 33 0 0 1 88 82 Q55 87 22 82Z',enamel,night,2.3)
  path(c,'M23 81 Q31 53 54 50 M55 50 Q37 54 38 82 M55 50 Q74 54 73 82 M55 49 V82',null,'#21183a',3)
  path(c,'M23 81 Q31 53 54 50 M55 50 Q37 54 38 82 M55 50 Q74 54 73 82 M55 49 V82',null,'#edaa60',1.45)
  rect(c,49,46,12,4,2,'#ffc66e',night,1.5)
  path(c,'M55 34V47',null,night,2.7)
  path(c,'M55 34V47',null,gold,1.2)
  star(c,55,37,5,'#ffe290')
  oval(c,57,70,10,11,'#a15d42',night,1.4)
  oval(c,57,70,8,9,night,'#fac979',1.4)
  telescope(c)
  path(c,'M18 79 Q55 84 92 79 L89 85 Q55 91 21 85Z',brass,night,1.5)
  path(c,'M20 80 Q55 85 90 80',null,'#ffde90',1.3)
  oval(c,55,84,5,5,'#38206b',gold,1)
  star(c,55,84,4.5,'#fff1a7')
  path(c,'M0 109 L15 105 L30 112 L57 114 L83 111 L97 113 L108 123 L136 127 L144 136 H0Z',night)
  path(c,'M0 109 L17 105 L30 112 L15 111 L10 119Z M75 113 L97 113 L108 123 L92 118 L76 121Z M99 126 L110 124 L136 127 L112 129Z','#71427b')
  for (const x of [11,96]) {
    rect(c,x-1,95,2,18,.5,night)
    glow(c,x,99,11,'#fd993daa')
    rect(c,x-2.5,95,5,8,1.5,'#ffda7d',night,1.3)
    path(c,'M'+(x-4)+' 95l4 -5 4 5Z',night)
  }
}

// Reuse the distant sky and architecture. Only the animated stars and the
// approaching spark need to be repainted while the panel is open.
const scenes = new Map<number, HTMLCanvasElement>()
function landscape(c: Ctx, zone: number) {
  let image = scenes.get(zone)
  if (!image && typeof document !== 'undefined') {
    image = document.createElement('canvas')
    image.width = 900
    image.height = 405
    const brush = image.getContext('2d')
    if (brush) {
      brush.scale(3,3)
      sky(brush,zone===2)
      dome(brush)
      scenes.set(zone,image)
    } else image = undefined
  }
  if (image) c.drawImage(image,0,0,300,135)
  else { sky(c,zone===2); dome(c) }
}

function chart(c: Ctx, points: Point[], count: number, t: number, p: number, fox: boolean) {
  // The fox has a seven-star outline and the eighth star at its nose.
  const outline = fox ? points.slice(0,7) : points
  const d = 'M'+outline.map(([x,y])=>x+' '+y).join('L')+'Z'
  const litCount = p<.42 ? count-1 : count
  const full = litCount===8
  path(c,d,fox ? vertical(c,19,68,'#ff8d344d',full?'#ff8033ca':'#ff803343') : '#fee1841f')
  if (fox) {
    path(c,'M140 31L162 41L144 49Z M250 31L228 41L246 49Z',full?'#ffb391':'#ffaf995a')
    path(c,'M138 59Q168 49 195 64Q222 49 252 59L195 87Z',full?'#ffe2a69a':'#ffd5af35')
    path(c,'M158 46Q165 54 173 51 M232 46Q225 54 217 51',null,full?'#fff5ad':'#ffce8c90',2.8)
  } else {
    path(c,'M195 40L205 55L195 69L185 55Z',full?'#2ad5e0':'#9fe5ff2a',full?gold:'#aad7f76e',1.3)
    path(c,'M195 40L195 55L185 55Z',full?'#c2fbff':'#adddff54')
    path(c,'M195 69L195 55L205 55Z',full?'#068acf':'#338aff54')
  }
  c.setLineDash([2,4])
  path(c,d,null,'#c8eeffab',1.4)
  c.setLineDash([])
  if (litCount>1) {
    const lit = 'M'+outline.slice(0,litCount).map(([x,y])=>x+' '+y).join('L')+(litCount>=outline.length?'Z':'')
    path(c,lit,null,'#df62226e',4)
    path(c,lit,null,gold,1.6)
  }
  for (const [i,[x,y]] of points.entries()) {
    const pulse = Math.sin(t/510+i*2.2)
    if (i<litCount) {
      glow(c,x,y,16+2*pulse,'#ffaa2ecc')
      star(c,x,y,10+pulse,'#ffa121')
      star(c,x,y,7.5+pulse,'#ffec78')
      star(c,x,y,5.9,'#fffbc4')
      oval(c,x,y,2,2,'#fff')
    } else {
      const next = i===litCount
      if (next) {
        glow(c,x,y,17+pulse*3,'#73ffff87')
        oval(c,x,y,8+pulse,8+pulse,null,'#8dfcffac',1.1)
      }
      oval(c,x,y,5,5,'#24184d',next ? '#b8ffff' : '#aba7e7',1.2)
      star(c,x,y,next?5:3.8,next ? '#b9ffff' : '#8885c0')
    }
  }
  if (count===0 || p>=1) return
  const [x,y] = points[count-1]
  const r = 1-(1-clamp(p/.42))**2
  const sx = 94+(x-94)*r, sy = 49+(y-49)*r-Math.sin(r*Math.PI)*22
  glow(c,sx,sy,19,'#fff597ca')
  star(c,sx,sy,9,'#fffccf')
  for (let i=0; i<8; i++) {
    const a = i*tau/8
    const scatter = clamp((p-.42)/.58)
    const reach = 6+25*scatter
    star(c,x+Math.cos(a)*reach,y+Math.sin(a)*reach,Math.sin(scatter*Math.PI)*3.4,gold)
  }
}

/** Global star count, one-based constellation index, times in milliseconds. */
export function observatory(c: Ctx, x: number, y: number, w: number, h: number,
  steps: number, zone: number, t: number, lastPurchaseElapsed = Infinity) {
  c.save()
  c.translate(x-w/2,y-h/2)
  c.scale(w/300,h/135)
  c.beginPath()
  c.roundRect(1,1,298,133,16)
  c.clip()
  landscape(c,zone)
  for (let i=0; i<12; i++) {
    const ox = 22+(i*109)%263, oy = 12+(i*47)%66
    star(c,ox,oy,1.7+Math.sin(t/420+i*1.8),'#d2fcffde')
  }
  const n = steps-(zone-1)*8
  const p = n>0 && n<=8 ? clamp(lastPurchaseElapsed/motion.illuminate) : 1
  chart(c,charts[zone-1],clamp(n,0,8),t,p,zone===2)
  rect(c,1,1,298,133,16,null,'#5c392e',4)
  rect(c,3.3,3.3,293.4,128.4,14.3,null,'#f6ca70',1.5)
  c.restore()
}
