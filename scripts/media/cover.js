import { scenery, shelf } from '../../src/view/night-sky'
import { flask } from '../../src/view/flask-view'
import { glow, oval, path, star, vertical } from '../../src/view/paint'

// A separate key-art composition. No menus, counters, store logos or HUD.
function moon(c, x, y, radius) {
  c.save()
  c.translate(x, y)
  c.scale(radius / 100, radius / 100)
  glow(c, 0, 0, 190, '#ffc0577a')
  const crescent = 'M37 -93 A100 100 0 1 0 91 42 A82 82 0 0 1 37 -93Z'
  path(c, crescent, vertical(c, -100, 200, '#fffad7', '#fff48a', '#ffa545'), '#ffe294', 2)
  path(c, 'M-71 -42 Q-91 -12 -69 27 M-43 58 L-34 63', null, '#fff9d3', 5)
  star(c, 41, -19, 25, '#fffbd4')
  star(c, 78, -58, 10, '#ffd36c')
  c.restore()
}

function sparkle(c, x, y, r) {
  glow(c, x, y, r * 2.1, '#ffcc4c9c')
  star(c, x, y, r, '#fff5a5')
  star(c, x, y, r * .65, '#ffffff')
}

function crystals(c, x, y, direction, scale) {
  c.save()
  c.translate(x, y)
  c.scale(direction * scale, scale)
  for(const [x,y,angle,s] of [[-32,2,-.8,.6],[-12,3,-.3,1],[9,3,.32,.72]]){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s)
    glow(c,0,-45,58,'#9a8cff99')
    path(c,'M-14 -15 L-16 -57 L0 -83 L16 -57 L14 -15 L0 0Z',vertical(c,-84,84,'#d2fcff','#6698e1','#6434b7','#1d1b63'),'#231656',3)
    path(c,'M0 -83L16 -57L1 -43L-16 -57Z','#9cdfff')
    path(c,'M-16 -57L0 -83L1 -43Z','#efffff')
    path(c,'M0 0L1 -43L16 -57L14 -15Z','#574acc')
    sparkle(c,1,-43,8)
    c.restore()
  }
  c.restore()
}


function pouringBottle(c) {
  const bottle = { x: 339, y: 97, w: 91, h: 197 }
  const angle = -1.8
  // The stream and the free surface stay vertical and horizontal respectively.
  c.save()
  const frame = c.getTransform()
  c.translate(bottle.x, bottle.y)
  c.rotate(angle)
  c.scale(bottle.w / 50, bottle.h / 160)
  c.clip(new Path2D('M-11 -78 H11 V-59 C11 -51 20 -49 20 -40 V60 Q20 74 8 74 H-8 Q-20 74 -20 60 V-40 C-20 -49 -11 -51 -11 -59Z'))
  c.setTransform(frame)
  path(c, 'M225 84 Q284 96 338 85 T460 84 V200 H225Z', vertical(c, 78, 77, '#fff875', '#ffb000', '#e27518'), '#fff8c1', 3)
  for (const [x, y, r] of [[274, 110, 3], [326, 97, 4], [395, 98, 2], [313, 113, 2]]) {
    oval(c, x, y, r, r, '#fffabe')
  }
  c.restore()
  flask(c, { capacity: 4, layers: [] }, bottle, false, { angle })
}

function vignette(c) {
  glow(c, 239, 253, 325, '#8758ff88')
  moon(c, 126, 136, 85)
  shelf(c, 247, 433, 430)
  for (const [x, y, w, h, layers] of [
    [124, 332, 92, 200, [6, 7, 4, 3]],
    [366, 325, 92, 214, [1, 5, 8, 2]],
    [245, 300, 108, 265, [8, 2, 7, 4]]
  ]) {
    oval(c, x, 429, w * .6, 5, '#1c122c70')
    flask(c, { capacity: 4, layers }, { x, y, w, h }, false, { volume: x === 245 ? 3.55 : 4 })
  }
  glow(c, 245, 168, 65, '#ffd434d4')
  path(c, 'M244 120 Q252 145 245 175', null, '#ffbe22', 14)
  path(c, 'M245 120 Q253 145 246 175', null, '#fff19c', 6)
  pouringBottle(c)
  crystals(c, 59, 429, .9, .68)
  crystals(c, 421, 425, -1, .85)
  for (const [x, y, r] of [[215, 144, 13], [276, 117, 11], [245, 176, 17], [313, 194, 12],
    [432, 260, 14], [70, 251, 17], [30, 172, 7], [443, 51, 18], [204, 394, 12], [177, 313, 10]]) {
    sparkle(c, x, y, r)
  }
}

function icon(c) {
  moon(c, 203, 196, 153)
  glow(c, 257, 260, 290, '#ff73ce78')
  c.save()
  c.translate(245, 257)
  c.rotate(.4)
  flask(c, { capacity: 4, layers: [2, 8, 7, 4] }, { x: 0, y: 0, w: 175, h: 374 }, false)
  c.restore()
  crystals(c, 349, 388, -1, 1.24)
  sparkle(c, 398, 157, 28)
  sparkle(c, 105, 291, 23)
  sparkle(c, 220, 66, 15)
}

function lettering(c, title, x, y, width) {
  c.save()
  c.translate(x, y)
  c.rotate(-.065)
  c.font = 'italic 900 108px Georgia, "DejaVu Serif", serif'
  const scale = width / c.measureText(title).width
  c.scale(scale, scale)
  c.lineJoin = 'round'
  c.textAlign = 'center'
  const stroke = (offset, weight, color) => {
    c.lineWidth = weight
    c.strokeStyle = color
    c.strokeText(title, 0, 35 + offset)
  }
  stroke(7, 20, '#171335')
  stroke(0, 20, '#171335')
  stroke(5, 10, '#ab482b')
  stroke(0, 9, '#6f322e')
  stroke(-1, 3, '#ffe6aa')
  c.fillStyle = vertical(c, -45, 87, '#fffceb', '#fff5b6', '#ffd959', '#ff9233')
  c.fillText(title, 0, 35)
  c.restore()
}

export function cover(canvas, lang, isIcon = false) {
  const c = canvas.getContext('2d')
  const { width: w, height: h } = canvas
  const wide = w > h * 1.3
  const size = wide ? Math.min(w * .5, h * .98) : isIcon ? w : Math.min(h * .79, w * .94)
  scenery(c, w, h, 0, false)
  c.fillStyle = vertical(c, 0, h, '#2213469e', '#26145352', '#0d1539b8')
  c.fillRect(0, 0, w, h)
  const cx = wide ? w * .727 : w * .5
  const cy = wide || isIcon ? h * .5 : h * .255 + size * .5
  c.save()
  c.translate(cx - size / 2, cy - size / 2)
  c.scale(size / 500, size / 500)
  if (isIcon) icon(c)
  else vignette(c)
  c.restore()
  if (!isIcon) {
    const title = lang === 'ru' ? 'Луновар' : 'Lunovar'
    const tx = wide ? w * .266 : w * .5
    const ty = wide ? h * .455 : h * .145
    const tw = wide ? w * .424 : w * .83
    lettering(c, title, tx, ty, tw)
    sparkle(c, tx - tw * .37, ty - tw * .123, tw * .035)
    sparkle(c, tx + tw * .28, ty + tw * .139, tw * .026)
  }
}
