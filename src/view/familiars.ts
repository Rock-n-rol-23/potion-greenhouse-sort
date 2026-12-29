import { type Ctx, clamp, glow, gold, gradient, ink, oval, path, rect, star, vertical } from './paint'

const fur = '#fff0ca'
const brown = '#482837'
const both = [-1, 1]

function mirror(c: Ctx, draw: (side: number) => void) {
  for (const side of both) {
    c.save()
    c.scale(side, 1)
    draw(side)
    c.restore()
  }
}

function eyes(c: Ctx, x: number, y: number, r: number, t: number, blush: string) {
  const open = clamp(Math.abs((t + 954) % 4350 - 2175) / 87, .08)
  for (const side of both) {
    const dx = x * side
    oval(c, dx + side * 6, y + 6, r * 1.32, r * .67, blush)
    c.save()
    c.translate(dx, y)
    c.scale(1, open)
    oval(c, 0, 0, r, 1.24 * r, vertical(c, -r, 2 * r, '#111325', '#271c33', '#744148'), '#1d1828', 1.3)
    if (open > .45) {
      oval(c, -.24 * r, -.46 * r, .42 * r, .43 * r, '#fff')
      oval(c, .4 * r, .49 * r, .18 * r, .18 * r, '#fff7c8')
    }
    c.restore()
  }
}

function nose(c: Ctx, y: number, r: number) {
  c.save()
  c.translate(0, y)
  c.scale(r / 5, r / 5)
  path(c, 'M-7 4 Q-4 8 0 3 Q4 8 7 4', null, brown, 1.8)
  path(c, 'M-5 0 C-7 -6 7 -6 5 0 Q0 8 -5 0', '#2a1926')
  oval(c, -1.5, -2, 2, 1, '#fff9d5b3')
  c.restore()
}

function firefly(c: Ctx, t: number) {
  c.translate(0, 2 * Math.sin(t / 350))
  glow(c, 0, 24, 32, '#ffae2763')
  mirror(c, () => {
    c.translate(14, 8)
    c.rotate(Math.sin(t / 32) * .13)
    const wing = gradient(c, 0, 2, 26, -11, '#219699', '#93edf1', '#e2fffa')
    path(c, 'M0 1 C4 -17 27 -27 31 -17 C36 -6 24 1 0 1', wing, '#1a4962', 2)
    path(c, 'M0 1 C18 -3 32 9 25 16 Q16 24 0 1', wing, '#1a4962', 2)
    path(c, 'M3 1 Q21 -2 27 -14 M2 2 Q12 4 21 12', null, '#42afb4', 1.5)
    oval(c, 23, -15, 5, 1.6, '#ffffffb8', undefined, 1, -.48)
  })
  oval(c, 0, 22, 17, 21, vertical(c, 15, 27, '#ef8b0c', '#ffce2f', '#fffcae'), ink, 2.3)
  path(c, 'M-16 14 Q0 23 16 14 M-16 24 Q0 33 16 24', null, '#673542', 3.5)
  glow(c, 0, 33, 21 + 3 * Math.sin(t / 208), '#fff353da')
  star(c, 0, 35, 6, '#fffedc')
  mirror(c, () => {
    path(c, 'M11 -22 Q12 -39 23 -40', null, ink, 3)
    glow(c, 24, -40, 12, '#ffb71f9f')
    oval(c, 24, -40, 4, 4, gold, ink, 1.6)
    oval(c, 23, -41, 1.4, 1.4, '#fff')
    oval(c, 15, 14, 4, 7, '#365970', ink, 2, .52)
  })
  oval(c, 0, -9, 27, 22, vertical(c, -31, 39, '#5d96ae', '#244466', '#242341'), ink, 2.6)
  path(c, 'M-22 -12 C-20 -25 -4 -24 0 -17 C7 -26 21 -21 22 -10 Q25 9 0 11 Q-25 9 -22 -12', '#285167')
  oval(c, -10, -26, 7, 2, '#bfebdf88', undefined, 1, -.32)
  eyes(c, 10.5, -8, 5.7, t, '#ff9593')
  path(c, 'M-4 -1 Q0 4 4 -1', null, fur, 1.9)
  star(c, 0, -22, 4, '#ffed94')
}

function hedgehog(c: Ctx, t: number) {
  c.translate(0, 1.5 * Math.sin(t / 428))
  const quills = vertical(c, -43, 84, '#e38a55', '#933e32', '#482335')
  path(c, 'M-40 10 L-46 -1 L-40 -5 L-44 -18 L-34 -18 L-34 -30 L-25 -27 L-21 -39 L-10 -34 L-2 -45 L6 -37 L17 -42 L22 -31 L34 -32 L34 -21 L44 -18 L40 -8 L47 0 L40 6 L44 17 L35 19 L34 31 Q0 51 -35 31 L-36 21 L-45 16Z', quills, brown, 2.5)
  mirror(c, () => {
    path(c, 'M5 -27 L15 -35 L13 -27 M26 -14 L37 -15 L31 -9 M31 4 L40 3 L35 11', '#ffc0719e')
    oval(c, 18, 37, 9, 6, '#b96942', brown, 2)
    oval(c, 17, 36, 5, 3, '#de9061')
  })
  oval(c, 0, 23, 23, 18, vertical(c, 21, 22, '#da8759', fur), brown, 2.5)
  c.save()
  c.rotate(.05 + Math.sin(t / 701) * .09)
  mirror(c, () => {
    oval(c, 24, -15, 7.4, 8.6, '#f6bf82', brown, 2)
    oval(c, 25, -14, 4.3, 5.5, '#e78172')
  })
  path(c, 'M0 -15 C12 -31 29 -15 31 -3 C37 16 15 22 0 22 C-18 22 -37 15 -31 -3 C-27 -20 -12 -28 0 -15', vertical(c, -20, 42, '#ffc280', '#ffdda0', '#e49c64'), brown, 2.3)
  path(c, 'M-26 5 Q-13 9 -9 4 Q0 -2 9 4 Q13 9 26 5 Q23 18 0 20 Q-23 18 -26 5', fur)
  eyes(c, 14, -2, 4.8, t + 300, '#ed8972')
  nose(c, 5, 5.7)
  c.restore()
  // The first constellation, now small enough to hold.
  glow(c, 0, 28, 20, '#ffbb367f')
  path(c, 'M-10 33L-13 22L-6 26L0 18L6 26L13 22L10 33Z', vertical(c, 21, 12, '#fffcb9', gold, '#fb832c'), '#6c311c', 2)
  rect(c, -10, 32, 20, 4, 2, gold, '#6c311c', 1.4)
  star(c, 0, 28, 5, '#2560a0')
  mirror(c, () => oval(c, 12, 28, 7, 5, '#ffcf92', brown, 2, -.35))
}

function owl(c: Ctx, t: number) {
  const plumage = vertical(c, -35, 76, '#6cd8d6', '#307a9a', '#183759')
  mirror(c, () => {
    oval(c, 14, 38, 8, 5, '#f4a143', brown, 2)
    path(c, 'M13 38 V42 M17 38 V42', null, '#a85b32', 1.4)
  })
  oval(c, 0, 12, 32, 28, plumage, ink, 2.6)
  oval(c, 0, 20, 22, 18, vertical(c, 15, 24, '#83bfd4', '#d8ffff'))
  for (const x of [-10, 0, 10]) path(c, 'M' + (x - 4) + ' 24 q4 7 8 0 q-4 3 -8 0', '#50899f')
  mirror(c, side => {
    c.translate(26, 5)
    c.rotate(.12 + side * .1 * Math.sin(t / 260))
    path(c, 'M0 -5 Q17 1 12 28 Q-6 21 0 -5', plumage, ink, 2.4)
    path(c, 'M3 8 Q9 11 12 18', null, '#75b7c6', 2.2)
  })
  c.rotate(Math.sin(t / 698) * .115)
  path(c, 'M-35 -40 Q-15 -28 0 -32 Q19 -28 35 -40 L32 -19 C48 21 12 22 0 21 C-12 22 -48 21 -32 -19Z', plumage, ink, 2.7)
  path(c, 'M0 -14 C10 -36 35 -22 32 -2 Q31 16 0 19 Q-31 16 -32 -2 C-35 -22 -10 -36 0 -14', '#fff4da', '#1f5378', 1.8)
  mirror(c, () => oval(c, 14, -5, 12.2, 13.2, vertical(c, -16, 22, '#ed872f', '#ffe883'), ink, 1.8))
  eyes(c, 14, -5, 8.4, t + 1119, '#f3826338')
  path(c, 'M-5 7 Q0 0 5 7 L0 14Z', '#ffad3b', brown, 1.7)
  star(c, 0, -24, 5, '#ffed94')
}

function fox(c: Ctx, t: number) {
  const copper = vertical(c, -30, 64, '#ffa52d', '#ef6a23', '#b13529')
  c.save()
  c.translate(15, 30)
  c.rotate(Math.sin(t / 277) * .12)
  path(c, 'M-12 7 Q6 -4 27 -24 Q44 8 11 12Z', copper, brown, 2.5)
  path(c, 'M10 -6 L21 -9 L17 -12 L26 -22 Q34 -7 26 2 L20 -4 L17 -1Z', fur)
  c.restore()
  c.translate(-4, 0)
  oval(c, 0, 23, 23, 18, copper, brown, 2.5)
  oval(c, 0, 26, 11, 14, fur)
  mirror(c, () => oval(c, 14, 38, 8.4, 5.4, '#76332d', brown, 1.8))
  path(c, 'M-18 18 Q-3 25 17 18 L23 22 L9 26 L12 33 Q-7 27 -18 24Z', '#2daea5', '#174f5d', 2)
  star(c, -4, 25, 6, gold, 5)
  c.rotate(-.045 + .07 * Math.sin(t / 418))
  mirror(c, side => {
    c.save()
    c.translate(20, -18)
    c.rotate(side === 1 ? .16 * Math.pow(Math.max(0, Math.sin(t / 224)), 18) : 0)
    path(c, 'M-14 -5 Q-7 -19 9 -25 Q16 -10 10 8Z', copper, brown, 2.7)
    path(c, 'M-6 -5 Q1 -16 7 -17 Q10 -11 7 -1Z', '#ffc193')
    c.restore()
  })
  path(c, 'M-29 -16 Q0 -39 29 -16 L34 -3 L30 -3 L39 5 Q23 19 0 21 Q-23 19 -39 5 L-30 -3 L-34 -3Z', copper, brown, 2.6)
  path(c, 'M-36 5 C-16 1 -16 7 -8 7 Q0 0 8 7 C17 7 16 1 36 5 Q19 18 0 20 Q-19 18 -36 5', fur)
  eyes(c, 14, -3, 5, t + 635, '#f58461')
  nose(c, 6, 5.4)
  mirror(c, () => {
    path(c, 'M10 -13 Q13 -16 17 -14', null, '#ffe49c', 2.8)
    for (let i = 0; i < 3; i++) oval(c, 14 + i * 4, 8 + (i % 2) * 2, 1, 1, '#c5795e')
  })
}

const portraits: Record<string, (c: Ctx, t: number) => void> = { firefly, hedgehog, owl, fox }

/** Transparent portraits, centred in a size × size square. Time is in ms. */
export function familiar(c: Ctx, id: string, x: number, y: number, size: number, t: number) {
  c.save()
  c.translate(x, y)
  c.scale(size / 100, size / 100)
  oval(c, 0, 41, 29, 5, '#71442526')
  portraits[id]?.(c, t)
  c.restore()
}
