import motion from '../config/motion.json'
import { meta } from '../core/meta'
import { type Ctx, clamp, flower, glow, gold, gradient, ink, leaf, oval, path, rect, star, tau, vertical } from './paint'

const goldLight = '#ffdf86'
const bronze = '#663b32'
const grass = '#224d3a'
const mint = '#9bda60'
const water = '#8ef9fb'
const both = [-1, 1]

function backdrop(c: Ctx, moon: boolean) {
  const sky = moon ? ['#162348', '#505695', '#ae9acc'] : ['#3b99b1', '#a1d6c4', '#ffe6a0']
  rect(c, 0, 0, 300, 135, 0, vertical(c, 0, 77, ...sky))
  const lightX = moon ? 136 : 225, lightY = moon ? 26 : 31
  glow(c, lightX, lightY, 60, moon ? '#b8edff80' : '#fff4a7d9')
  oval(c, lightX, lightY, 14, 14, moon ? '#e2f9ff' : '#fffcba')
  if (moon) {
    oval(c, 131, 30, 3, 2, '#b9dcef8c')
    oval(c, 139, 19, 4, 3, '#b9dcef8c')
    for (let i = 0; i < 34; i++) star(c, i * 79 % 301, i * 53 % 59, i % 4 === 0 ? 2 : 1, '#e7ffe3')
  } else {
    path(c, 'M23 31 Q28 25 35 28 Q45 15 58 27 Q67 25 71 31Z M169 41 Q178 32 189 36 Q205 18 214 37 L235 41Z', '#fffde3a3')
    path(c, 'M208 0 L244 0 L171 113 L128 113Z M265 0 L277 0 L199 111 L189 111Z', '#fffad72b')
  }
  path(c, 'M0 40 Q46 30 91 59 Q134 43 179 53 Q251 28 300 48 V95 H0Z', moon ? '#454a82' : '#7db6a0')
  path(c, 'M0 49 Q51 44 121 71 Q177 49 238 58 Q270 45 300 41 V92 H0Z', moon ? '#293d68' : '#478776')
  for (let i = 0; i < 18; i++) {
    const x = i * 18, y = 34 + Math.sin(i * 11.9) * 10 + (150 - Math.abs(150 - x)) * .18
    c.save()
    c.translate(x, y)
    path(c, 'M0 0 L9 19 L5 18 L13 34 L7 32 L16 45 H-17 L-8 33 L-14 34 L-5 17 L-10 19Z', moon ? '#203559' : '#2d6864')
    c.restore()
  }
  // Glass panels and a pair of brass arches frame the two rooms.
  for (const side of both) {
    c.save()
    c.translate(150, 0)
    c.scale(side, 1)
    for (const d of ['M31 -4 Q45 8 45 34 V88', 'M90 -4 Q111 12 111 44 V90', 'M0 36 H150 M0 67 H150']) {
      path(c, d, null, '#1638459e', 2.8)
      path(c, d, null, '#daab748a', 1)
    }
    path(c, 'M96 -4 Q137 12 137 53 V98', null, ink, 7)
    path(c, 'M96 -4 Q137 12 137 53 V98', null, '#965437', 4)
    path(c, 'M94 -4 Q135 12 135 53 V98', null, '#efcb87', 1)
    c.restore()
  }
  rect(c, 0, 76, 300, 7, 0, vertical(c, 76, 7, '#e5b575', '#492739'), '#133b44', 1.4)
  const terrace = moon ? ['#617298', '#26385a'] : ['#bd8c66', '#68423d']
  rect(c, 0, 83, 300, 52, 0, vertical(c, 83, 52, ...terrace))
  for (let i = -6; i <= 6; i++) {
    c.beginPath()
    c.moveTo(150 + i * 24, 83)
    c.lineTo(150 + i * 49, 135)
    c.lineWidth = 1.3
    c.strokeStyle = '#251e3559'
    c.stroke()
  }
  for (const y of [88, 97, 112, 132]) rect(c, 0, y, 300, 1.4, 0, '#251e3559')
  // Layered silhouettes leave a clear opening for the fountain or pond.
  for (const side of both) {
    c.save()
    c.translate(side < 0 ? 0 : 300, 0)
    c.scale(side < 0 ? 1 : -1, 1)
    path(c, 'M0 33 Q47 56 60 79 Q111 75 125 84 L0 93Z', moon ? '#183549' : '#235639')
    for (let i = 0; i < 18; i++) {
      leaf(c, i * 6, 89, Math.cos(i * 3.7) * .9, 47 - i * 2 + Math.sin(i * 2) * 10, '#123841', moon ? '#286373' : '#77ab53')
    }
    path(c, 'M0 77 Q14 117 69 114 Q91 113 147 135 H0Z', '#122f3b')
    for (let i = 0; i < 14; i++) {
      leaf(c, i * 9, 140, .54 + Math.sin(i * 8), 37 - i * 1.95, '#102537', moon ? '#287787' : '#469456')
    }
    c.restore()
  }
}

function fern(c: Ctx) {
  for (const side of [-2, 2, -1, 1, 0]) {
    c.save()
    c.rotate(side * .52)
    c.scale(.92, 1 - Math.abs(side) * .19)
    path(c, 'M0 0 Q-6 -36 5 -54', null, '#244732', 3)
    for (let i = 0; i < 6; i++) {
      const y = -4 - i * 7.5
      for (const direction of both) {
        leaf(c, .0035 * (y + 22) ** 2 - 2, y, direction * (1.27 - i * .11), 19 - i * 1.8, grass, i % 2 ? '#78ca53' : '#c7ed6d')
      }
    }
    path(c, 'M0 0 Q-6 -36 5 -54', null, '#ebed83', 1.2)
    leaf(c, 3, -47, .3, 13, '#419b45', '#c2ec5c')
    c.restore()
  }
}

function bells(c: Ctx) {
  for (let i = -2; i <= 2; i++) leaf(c, 0, 0, i * .61, 43 - Math.abs(i) * 7, grass, mint)
  for (let i = -1; i <= 1; i++) {
    c.save()
    c.rotate(i * .46)
    c.scale(i < 0 ? -1 : 1, i === 0 ? 1 : .77)
    path(c, 'M0 0 Q-10 -56 11 -55 Q23 -55 21 -43', null, '#789349', 3)
    for (const [x, y] of [[2, -36], [10, -48], [19, -44]]) {
      c.save()
      c.translate(x, y)
      path(c, 'M-5 0 Q0 -8 5 0 L8 10 Q4 8 2 12 Q-1 8 -3 12 Q-5 9 -7 10Z', vertical(c, -3, 15, '#5131bc', '#908aff', '#bbcaff'), '#282353', 1.3)
      oval(c, 0, 12, 1.7, 2.5, gold)
      c.restore()
    }
    c.restore()
  }
}

function lantern(c: Ctx) {
  path(c, 'M0 -70 V-23', null, ink, 2)
  oval(c, 0, -22, 5, 5, null, '#804534', 2.3)
  const metal = gradient(c, -17, 0, 17, 0, bronze, '#ffd777', '#b26842', bronze)
  glow(c, 0, 4, 38, '#fff087a8')
  path(c, 'M-13 -10 H13 L10 13 Q0 22 -10 13Z', vertical(c, -10, 22, '#ff9c41', '#fff896', '#ffb429'), bronze, 2)
  path(c, 'M-6 -11 L-5 16 M6 -11 L5 16', null, '#9d543e', 2)
  path(c, 'M0 -20 L17 -10 H-17 Z M-13 13 H13 L0 22Z', metal, ink, 1.8)
  star(c, 0, 1, 7, '#fffef0')
}

function arch(c: Ctx) {
  const d = 'M-59 0 V-22 C-59 -102 59 -102 59 -22 V0'
  path(c, d, null, '#2d3540', 8)
  path(c, d, null, '#aa693f', 5)
  path(c, d, null, '#ffcf72', 2)
  for (const side of both) {
    c.save()
    c.scale(side, 1)
    for (let i = 0; i < 16; i++) {
      const a = Math.min(i * .15, Math.PI * .5)
      const x = 59 * Math.sin(a)
      const y = -82 + 60 * (1 - Math.cos(a)) + Math.max(i - 11, 0) * 5
      leaf(c, x, y, a - .4 * i, 14, grass, mint)
      leaf(c, x, y, a + i * .55, 17, grass, '#78b648')
      if (i % 3 === 2) flower(c, x, y, 5, '#ff7c67', 5)
    }
    c.restore()
  }
  flower(c, 0, -81, 7, '#ffd658')
}

function lilies(c: Ctx) {
  for (let i = -3; i <= 3; i++) leaf(c, 0, 0, .41 * i, 32 + i * 2, grass, '#a8ca3f')
  for (const [x, y, r] of [[-17, -26, 12], [1, -41, 15], [17, -18, 11]]) {
    c.save()
    c.translate(x, y)
    c.scale(r / 15, r / 15)
    for (let j = 0; j < 6; j++) {
      c.rotate(tau / 6)
      path(c, 'M0 1 Q-9 -7 0 -16 Q10 -9 0 1', vertical(c, -16, 15, '#ffe660', '#ff8636', '#ca3220'), '#7b321f', 1.1)
      oval(c, .6, -7, .8, 1, bronze)
    }
    star(c, 0, 0, 6, '#ffe45c', 6)
    c.restore()
  }
}

function fountain(c: Ctx) {
  const metal = gradient(c, -15, 0, 15, 0, '#754136', '#ffe89a', '#d09249', bronze)
  oval(c, 0, 6, 44, 9, '#271e3359')
  path(c, 'M-17 7 Q0 -7 -5 -32 H5 Q0 -7 17 7Z', metal, bronze, 2)
  for (const [y, w] of [[-17, 38], [-40, 23]]) {
    c.save()
    c.translate(0, y)
    c.scale(w / 38, w / 38)
    path(c, 'M-38 0 Q-31 14 0 17 Q31 14 38 0Z', vertical(c, 0, 17, '#e39e52', '#995331', '#f2c064'), bronze, 2)
    oval(c, 0, 0, 38, 7, '#64d6d0', bronze, 2)
    oval(c, 0, 0, 35.5, 5.5, '#50b4c2', '#fff6b7', 1.8)
    for (const x of [-19, 0, 19]) star(c, x, 10, 3, goldLight)
    c.restore()
  }
  path(c, 'M-16 -37 Q-24 -37 -23 -19 M16 -37 Q23 -37 22 -19 M0 -42 Q-13 -74 -18 -43 M0 -42 Q15 -76 18 -42 M0 -42 V-69', null, '#4ea9c4', 4.2)
  path(c, 'M-16 -37 Q-24 -37 -23 -19 M16 -37 Q23 -37 22 -19 M0 -42 Q-13 -74 -18 -43 M0 -42 Q15 -76 18 -42 M0 -42 V-69', null, '#cafff6', 1.8)
  oval(c, 0, -68, 3, 5, water, '#defdff', 1)
}

function moss(c: Ctx) {
  for (let i = 0; i < 11; i++) {
    const x = -59 + i * 12, y = -4 + Math.cos(i * 8) * 4
    oval(c, x, y, 16, 9, vertical(c, y - 8, 15, '#b2d650', '#418139', '#275039'))
  }
  for (let i = 0; i < 11; i++) {
    const x = -59 + i * 12, y = -4 + Math.cos(i * 8) * 4
    leaf(c, x, y - 6, Math.sin(i * 5), 8, '#386b3c', mint)
    if (i % 2) flower(c, x + 1, y - 4, 4, '#fff2ac', 5)
  }
}

function bramble(c: Ctx) {
  for (let i = -3; i <= 3; i++) leaf(c, 0, 0, i * .5, 48 - i * i * 2, '#1c503a', '#77ca45')
  for (const [x, y] of [[-18, -15], [2, -30], [13, -9]]) {
    for (const [dx, dy] of [[-5, -4], [1, -6], [6, -1], [-4, 2], [2, 5], [1, 0]]) {
      oval(c, x + dx, y + dy, 4.8, 4.8, vertical(c, y + dy - 4, 9, '#bd7ddd', '#623379', '#28243c'), '#37264b', 1)
      oval(c, x + dx - 1, y + dy - 2, 1.3, 1, '#f8c3ef')
    }
  }
}

function lavender(c: Ctx) {
  for (let i = -3; i <= 3; i++) {
    c.save()
    c.rotate(i * .26)
    const len = 59 - i * i * 1.7
    path(c, 'M0 0 V-' + len, null, '#79ba85', 2)
    leaf(c, 0, 0, -.14, 27, '#174548', '#85d78e')
    for (let j = 0; j < 7; j++) {
      const side = j % 2 ? 1 : -1
      oval(c, side * 1.9, j * 3.6 - len, 3.4, 5, j % 3 ? '#c3a6fc' : '#9574ee', '#503c8b', 1, side * .5)
    }
    c.restore()
  }
}

function pool(c: Ctx) {
  oval(c, 0, 3, 103, 23, '#15334f', '#0d283d', 2)
  oval(c, 0, -2, 102, 22, vertical(c, -21, 40, '#425291', '#4090ab', '#29709e'), '#8cb8c2', 2)
  for (let i = 0; i < 23; i++) {
    const a = i / 23 * tau
    oval(c, Math.sin(a) * 102, Math.cos(a) * 22 - 2, 12, 5, vertical(c, Math.cos(a) * 22 - 7, 10, '#92b1bc', '#32516d'), '#173854', 1)
  }
  for (let i = 0; i < 15; i++) {
    rect(c, Math.sin(i * 9) * 68, Math.cos(i * 2) * 13 - 4, 18 + i % 4, 1.4, .7, '#8df8eb86')
  }
}

function lotus(c: Ctx) {
  for (const [x, y, k] of [[-61, 0, .9], [54, 1, .85], [-33, 9, .55]]) {
    c.save()
    c.translate(x, y)
    c.scale(k, k)
    oval(c, 0, 0, 21, 5, '#489269', '#144553', 1.6)
    oval(c, -14, 1, 5, 1, '#b5ea7c')
    for (let i = -3; i <= 3; i++) {
      c.save()
      c.rotate(i * .43)
      path(c, 'M0 0 Q-10 -11 0 -19 Q10 -11 0 0', vertical(c, -19, 19, '#fff4eb', '#f8a7d0', '#bc437b'), '#7e3972', 1)
      c.restore()
    }
    star(c, 0, -4, 5, '#ffe67a', 6)
    c.restore()
  }
}

function willow(c: Ctx) {
  path(c, 'M-21 3 Q9 -10 -9 -40 L-30 -62 L-4 -49 Q0 -64 27 -71 Q5 -54 8 -38 C20 -20 0 -14 19 4Z', gradient(c, -12, 0, 14, 0, '#6abac6', '#c7e7ce', '#457990'), '#183349', 2)
  path(c, 'M-9 -3 Q6 -14 4 -35 L3 -46', null, '#38818a', 2)
  path(c, 'M-59 -40 Q-65 -60 -47 -59 Q-45 -77 -30 -74 Q-15 -89 -4 -78 Q9 -89 17 -77 Q42 -80 41 -62 Q59 -60 55 -38 Q39 -34 38 -42 Q22 -30 13 -45 Q-6 -34 -18 -48 Q-28 -32 -33 -41 Q-48 -24 -59 -40Z',
    vertical(c, -81, 51, '#aee9ce', '#468d8c', '#153e5a'), '#1e475c', 1.5)
  for (let i = -7; i <= 7; i++) {
    const x = i * 7, y = -68 + .44 * i ** 2 + Math.sin(i * 8) * 5
    const len = i === 0 ? 3 : 4 + (i * i + 2) % 6
    path(c, 'M' + x + ' ' + y + ' v' + (len * 4.6), null, '#2d626a', 1.3)
    for (let j = 0; j < len; j++) {
      leaf(c, x, y + 4.6 * j, 3.1 + Math.sin(i + j * 9) * .39, 13, '#225864', j === 0 || j === len - 1 ? '#d4efd1' : '#86d3b1')
    }
  }
}

function orchids(c: Ctx) {
  for (let i = -3; i <= 3; i++) leaf(c, 0, 0, i * .45, 34, grass, '#69be85')
  path(c, 'M0 0 C-4 -20 -43 -13 -28 -45 M-4 -2 Q17 -28 11 -44', null, '#66b876', 3)
  for (const [x, y] of [[-26, -43], [9, -34], [-17, -22], [0, -13]]) {
    flower(c, x, y, 11, '#c047c7', 5)
    oval(c, x, y + 3, 4, 5, '#ffe7fc')
    oval(c, x, y + 2, 2.1, 3.2, '#ffb13c')
  }
}

function jasmine(c: Ctx) {
  for (let i = 0; i < 7; i++) {
    const x = 10 + i * 12
    const len = 68 - i * 7 + Math.sin(i * 4) * 13
    path(c, 'M' + x + ' -4 v' + len, null, '#366453', 2)
    for (let y = 0; y < len; y += 6) {
      const side = y % 12 ? 1 : -1
      leaf(c, x, y, side * 2.33, 15, '#0d4044', '#69b27f')
    }
    flower(c, x, len, 6, '#fff5ca', 5)
    flower(c, x - 3, len - 17, 4, '#c9efff', 5)
    glow(c, x, len, 12, '#fff3ae52')
  }
}

function bridge(c: Ctx) {
  const metal = vertical(c, -32, 39, '#fbd177', '#de8c4b', '#953f35')
  path(c, 'M-81 1 C-41 -43 41 -43 81 1 L74 6 C40 -23 -40 -23 -74 6Z', metal, '#4b2a40', 2.5)
  for (let i = -4; i <= 4; i++) {
    const x = i * 19, y = -32 + 1.8 * i * i
    rect(c, x - 2.5, y - 18, 5, 23, 2, '#ce744d', bronze, 1.2)
  }
  path(c, 'M-76 -18 Q0 -79 76 -18', null, '#633735', 5)
  path(c, 'M-76 -18 Q0 -79 76 -18', null, '#ffc464', 2.5)
  for (let i = -4; i <= 4; i++) oval(c, i * 19, -51.5 + 1.9 * i * i, 2.3, 2.4, gold, bronze, 1)
  path(c, 'M-80 0 C-42 -42 42 -42 80 0', null, '#ffdb80', 3)
}

function starflower(c: Ctx) {
  path(c, 'M0 0 Q-6 -15 0 -48', null, '#519c5b', 4)
  leaf(c, -1, 0, .97, 33, '#1c6e60', mint)
  leaf(c, -2, -9, -1.07, 29, '#1c6e60', mint)
  glow(c, 0, -48, 45, '#ffc248c7')
  c.translate(0, -48)
  for (let i = 0; i < 8; i++) {
    path(c, 'M0 0 Q-8 -7 0 -21 Q8 -7 0 0', vertical(c, -21, 22, '#fffbd0', '#ffde4e', '#e08113'), '#c0873c', 1)
    c.rotate(tau / 8)
  }
  oval(c, 0, 0, 8, 8, '#ed900f')
  star(c, 0, 0, 11, '#fffcd7')
}

type Item = [number, number, (c: Ctx) => void]
const items: Record<string, Item> = {
  fern: [40, 111, fern], bellflower: [255, 106, bells], lantern: [58, 33, lantern],
  ivy: [150, 96, arch], lilies: [86, 116, lilies], fountain: [150, 104, fountain],
  moss: [150, 127, moss], bramble: [217, 118, bramble],
  lavender: [36, 116, lavender], pool: [147, 99, pool], lotus: [147, 109, lotus],
  willow: [247, 87, willow], orchid: [264, 123, orchids], jasmine: [0, 0, jasmine],
  bridge: [150, 89, bridge], starflower: [151, 129, starflower],
}

function item(c: Ctx, kind: string, scale: number) {
  const [x, y, draw] = items[kind]
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  draw(c)
  c.restore()
}

function scene(c: Ctx, steps: number, zone: number) {
  backdrop(c, zone === 2)
  for (const step of meta.steps) {
    if (step.id <= steps && step.zone === zone) item(c, step.kind, 1)
  }
}

// Cache a single painted layer per room. Only motion and the growing item need
// work every frame, even when all sixteen upgrades have been purchased.
const rooms = new Map<number, { steps: number, image: HTMLCanvasElement }>()
function paintedRoom(c: Ctx, steps: number, zone: number) {
  if (typeof document === 'undefined') return scene(c, steps, zone)
  let room = rooms.get(zone)
  if (!room || room.steps !== steps) {
    const image = room?.image ?? document.createElement('canvas')
    image.width = 600
    image.height = 270
    const brush = image.getContext('2d')
    if (!brush) return scene(c, steps, zone)
    brush.scale(2, 2)
    scene(brush, steps, zone)
    room = { image, steps }
    rooms.set(zone, room)
  }
  c.drawImage(room.image, 0, 0, 300, 135)
}

function lights(c: Ctx, t: number, steps: number, zone: number) {
  const purchased = (kind: string) => meta.steps.some(s => s.zone === zone && s.id <= steps && s.kind === kind)
  if (purchased('lantern')) glow(c, 58, 33, 33 + 6 * Math.sin(t / 533), '#ffda4175')
  if (purchased('fountain')) {
    for (const side of both) {
      const p = t / 750 % 1
      oval(c, 150 + side * 22, 87, 3 + p * 6, 1 + p, null, '#d1ffffa8', 1)
      oval(c, 150 + side * 22, 68 + p * p * 18, 1.5, 2, '#f1fff0')
    }
  }
  if (purchased('starflower')) glow(c, 151, 81, 22 + Math.cos(t / 514) * 4, '#fff2a3b0')
  for (let i = 0; i < 12; i++) {
    const x = 22 + i * 23 + Math.sin(t / 1021 + i * 4) * 6
    const y = 26 + i * 53 % 83 + Math.cos(t / 873 + i * 3) * 6
    const size = 1.6 + Math.sin(t / 487 + i)
    glow(c, x, y, 4 * size, '#ffe87770')
    star(c, x, y, size, '#fff9bc')
  }
}

/** Global purchased count, one-based zone, time in milliseconds. */
export function garden(c: Ctx, x: number, y: number, w: number, h: number,
  steps: number, zone: number, t: number, lastPurchaseElapsed = Infinity) {
  c.save()
  c.translate(x - w / 2, y - h / 2)
  c.scale(w / 300, h / 135)
  c.beginPath()
  c.roundRect(1, 1, 298, 133, 16)
  c.clip()
  const last = meta.steps[steps - 1]
  const p = clamp(lastPurchaseElapsed / motion.grow)
  const growing = p < 1 && last?.zone === zone
  const settled = growing ? steps - 1 : steps
  paintedRoom(c, settled, zone)
  if (growing) {
    const scale = p < .65 ? 1.05 - .45 * (1 - p / .65) ** 3 : 1 + .05 * Math.cos((p - .65) / .35 * Math.PI / 2)
    item(c, last.kind, scale)
    const [ax, ay] = items[last.kind]
    const sx = clamp(ax, 40, 260), sy = clamp(ay - 20, 36, 102)
    for (let i = 0; i < 9; i++) {
      const a = tau * i / 9
      const r = 14 + 30 * p
      star(c, sx + Math.cos(a) * r, sy + Math.sin(a) * r, 5 * Math.sin(Math.PI * p), goldLight)
    }
  }
  lights(c, t, settled, zone)
  rect(c, 1, 1, 298, 133, 16, null, '#5c392e', 4)
  rect(c, 3.3, 3.3, 293.4, 128.4, 14.3, null, '#f6ca70', 1.5)
  c.restore()
}
