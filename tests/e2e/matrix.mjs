import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { build, preview } from 'vite'

const sizes = [[375, 667], [390, 844], [844, 390], [1440, 900]]
const locales = {ru: 'ru-RU', en: 'en-US', 'pt-BR': 'pt-BR'}
const languages = Object.keys(locales).filter(lang => !process.env.PGS_LANG || process.env.PGS_LANG === lang)
assert.ok(languages.length, 'Unsupported PGS_LANG')
let shotCount = 0
const failures = []
let server, browser
try {
  let base = process.env.E2E_URL
  if (!base) {
    await build()
    server = await preview({ preview: { host: '127.0.0.1', port: 4191, open: false } })
    base = server.resolvedUrls.local[0]
  }
  browser = await chromium.launch({ channel: process.env.PGS_CHANNEL, args: ['--enable-unsafe-swiftshader'] })
  for (const [width, height] of sizes) {
    for (const lang of languages) {
      const id = width + 'x' + height + '/' + lang
      try {
        await run(base, id, { width, height }, lang)
        console.log('PASS', id, 'lessons → victory → level 4 → error → menu → settings → language list → practice → first star → migrated profile')
      } catch (error) {
        console.error('FAIL', id, error)
        failures.push(id)
      }
    }
  }
  assert.deepEqual(failures, [], 'Failed scenarios: ' + failures.join(', '))
  if (process.env.REVIEW_IMAGES === 'true') await reviewImages(browser)
  console.log('Matrix complete:', sizes.map(s => s.join('x')).join(', '), '×', languages.join('/'), shotCount, 'native PNG · 0 errors')
} finally {
  await browser?.close()
  await server?.close()
}

// Pixi draws the board and the modal onto different Canvas2D textures.
// Keep the actual ink boxes of the last rendered frame on each texture.
// Canvas text is not visible to a DOM-only overlap check.
function observeText() {
  const layers = new Map()
  const proto = CanvasRenderingContext2D.prototype
  const { clearRect, fillText } = proto
  proto.clearRect = function (...args) {
    if (this.canvas.width === Math.min(innerWidth, 620) && this.canvas.height === innerHeight) layers.set(this, [])
    return clearRect.apply(this, args)
  }
  proto.fillText = function (text, x, y, maxWidth) {
    const layer = layers.get(this)
    if (layer && this.globalAlpha > 0) {
      const m = this.measureText(text)
      const k = Math.min(1, (maxWidth ?? Infinity) / m.width)
      const t = this.getTransform()
      const a = t.transformPoint({ x: x - m.actualBoundingBoxLeft * k, y: y - m.actualBoundingBoxAscent })
      const b = t.transformPoint({ x: x + m.actualBoundingBoxRight * k, y: y + m.actualBoundingBoxDescent })
      if (b.x > a.x && b.y > a.y) layer.push({ id: String(text), l: a.x, r: b.x, t: a.y, b: b.y })
    }
    return fillText.apply(this, arguments)
  }
  window.getTextBoxes = () => [...layers.values()]
}

function checkBoxes(label, boxes, width, height) {
  // Allow fractional pixels at edges shared by neighbours.
  for (const [i, a] of boxes.entries()) {
    assert.ok(a.l >= -1 && a.t >= -1 && a.r <= width + 1 && a.b <= height + 1,
      label + ' offscreen: ' + JSON.stringify(a))
    for (const b of boxes.slice(i + 1)) {
      const dx = Math.min(a.r, b.r) - Math.max(a.l, b.l)
      const dy = Math.min(a.b, b.b) - Math.max(a.t, b.t)
      assert.ok(dx <= 1 || dy <= 1, label + ' overlap: ' + JSON.stringify([a, b]))
    }
  }
}

async function run(base, id, viewport, lang) {
  const dir = 'artifacts/matrix/' + id
  await mkdir(dir, { recursive: true })
  const { width, height } = viewport
  const mobile = width < 1000
  const page = await browser.newPage({
    viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, locale: locales[lang]
  })
  const errors = []
  page.on('pageerror', e => errors.push(e.stack || e.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  await page.addInitScript(observeText)
  const state = () => page.evaluate(() => window.__pgs.getState())
  const until = async (screen, expected = {}) => {
    await page.waitForFunction(({ screen, expected }) => {
      const s = window.__pgs?.getState()
      return s && !s.busy && s.screen === screen && Object.keys(s.buttons).length > 0 &&
        Object.entries(expected).every(([key, value]) => s[key] === value)
    }, { screen, expected }, { timeout: 12000 })
    return state()
  }
  const tap = async key => {
    const { buttons } = await state()
    assert.ok(buttons[key], 'Missing button ' + key)
    const { x, y } = buttons[key]
    if (mobile) await page.touchscreen.tap(x, y)
    else await page.mouse.click(x, y)
  }
  const shot = async (name, delay = 400) => {
    await page.waitForTimeout(delay)
    const { layers, overflow, language } = await page.evaluate(() => ({
      layers: window.getTextBoxes(),
      overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth,
      language: document.documentElement.lang
    }))
    const png = await page.screenshot({ path: dir + '/' + name + '.png', scale: 'css' })
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height])
    assert.equal(language, lang)
    assert.ok(overflow <= 0, 'Horizontal overflow on ' + name)
    const { buttons } = await state()
    const controls = Object.entries(buttons).map(([id, { x, y, w, h }]) =>
      ({ id, l: x - w / 2, r: x + w / 2, t: y - h / 2, b: y + h / 2 }))
    checkBoxes(name + ' controls', controls, width, height)
    for (const boxes of layers) checkBoxes(name + ' text', boxes, Math.min(width, 620), height)
    shotCount++
    return layers.flat().map(box => box.id).join(' ')
  }

  try {
    const url = new URL(base)
    const ru = lang === 'ru', pt = lang === 'pt-BR'
    const source = pt ? /Toque no frasco 1/ : ru ? /Нажми на колбу 1/ : /Tap flask 1/
    // Rely on the browser locale. Don't force language with a query parameter.
    for (const level of [1, 2]) {
      url.search = '?level=' + level + '&debug=1'
      await page.goto(url.href)
      await until('play', { level })
      const title = await shot('00-lesson-' + level)
      assert.ok(title.includes((pt ? 'Lição ' : ru ? 'Урок ' : 'Lesson ') + level + '/3'))
      assert.match(title, source)
      assert.match(title, pt ? /Pular/ : ru ? /Пропустить/ : /Skip/)
      assert.match(title, level === 1 ? (pt ? /4 camadas/ : ru ? /4 слоя/ : /4 layers/)
        : (pt ? /cores do topo/ : ru ? /верхние цвета/ : /top colours/))
    }
    url.search = '?level=3&debug=1'
    await page.goto(url.href)
    const lesson = pt ? /Lição 3.*Frasco vazio/i : ru ? /Урок 3\s*\/\s*3.*В пустую колбу/i : /Lesson 3\s*\/\s*3.*empty flask/i
    for (let moves = 0; moves < 4; moves++) {
      const { guideMove } = await until('play', { level: 3, moves, selected: -1 })
      assert.ok(guideMove)
      if (!moves) {
        const text = await shot('01-source')
        assert.match(text, lesson)
        assert.match(text, source)
      }
      await tap('flask' + guideMove.from)
      const chosen = await until('play', { selected: guideMove.from })
      assert.deepEqual(chosen.guideMove, guideMove, 'Source and target must stay in place')
      if (!moves) {
        const text = await shot('02-target')
        assert.match(text, lesson)
        assert.match(text, pt ? /Despeje no frasco 2/ : ru ? /Перелей в колбу 2/ : /Pour into flask 2/)
      }
      await tap('flask' + guideMove.to)
    }
    const victory = await until('win', { level: 3 })
    assert.equal(victory.save.sparks, 3)
    const winText = await shot('03-win', 850)
    assert.match(winText, /\+2/)
    assert.match(winText, pt ? /estrela.*Próximo/i : ru ? /звезд.*Дальше/i : /star.*Next/i)
    await tap('next')
    const fourth = await until('play', { level: 4, moves: 0 })
    await shot('04-level')
    await tap('flask' + fourth.board.findIndex(f => !f.layers.length))
    const invalid = await until('play', { level: 4, moves: 0 })
    const message = await shot('05-feedback', 170)
    assert.equal(invalid.moves, 0)
    assert.deepEqual(invalid.board, fourth.board)
    assert.match(invalid.toast, pt ? /Frasco vazio/i : ru ? /пустая/i : /empty/i)
    assert.ok(message.includes(invalid.toast), 'Missing visible feedback')
    await tap('pause')
    await until('pause')
    await tap('home')
    const home = await until('home')
    assert.ok(!home.buttons.letter && !home.buttons.daily)
    const menu = await shot('06-home')
    assert.match(menu, pt ? /Poção do dia.*Disponível no nível 10/i : ru ? /Зелье дня.*Откроется на уровне 10/i : /Daily.*Unlocks at level 10/i)
    assert.doesNotMatch(menu, /Письма|Letters|Cartas/i)
    await tap('settings')
    await until('settings')
    const settings = await shot('06-settings')
    assert.ok(settings.includes(pt ? 'Idioma: Português (Brasil)' : ru ? 'Язык: Русский' : 'Language: English'))
    await tap('lang')
    const picker = await until('languages')
    for (const code of Object.keys(locales)) assert.ok(picker.buttons['lang-' + code])
    assert.match(await shot('06-languages'), /Русский.*English.*Português/)
    await tap('lang-' + lang)
    const chosen = await until('settings')
    assert.equal(chosen.save.settings.lang, lang)
    assert.equal(chosen.save.settings.languageChosen, true)
    await tap('close')
    await until('home')
    await tap('practice')
    await until('practice')
    assert.match(await shot('06-practice'), pt ? /Prática/ : ru ? /Практика/ : /Practice/)
    await tap('close')
    await until('home')
    await tap('observatory')
    await until('observatory')
    assert.match(await shot('07-observatory'), /0\s*\/\s*16/)
    await tap('lightStar')
    assert.match(await shot('08-star', 1050), /1\s*\/\s*16/)
    const { save } = await state()
    assert.equal(save.meta, 1)
    assert.equal(save.sparks, 0)

    // Resume an actual v1 profile in this isolated browser, outside preview mode.
    const { sparks, ...baseSave } = save
    const old = JSON.stringify({ ...baseSave, version: 1, level: 10, seeds: 7, meta: 9,
      seen: ['hidden'], letters: [8], familiars: ['firefly', 'hedgehog'] })
    await page.evaluate(raw => localStorage.setItem('lunovar_save_v1', raw), old)
    url.search = '?debug=1'
    await page.goto(url.href)
    const resumed = await until('home', { level: 10 })
    assert.equal(resumed.save.sparks, 7)
    assert.equal(resumed.save.meta, 9)
    assert.deepEqual(resumed.save.letters, [8])
    assert.equal(await page.evaluate(() => localStorage.getItem('lunovar_save_v1')), old)
    assert.ok(resumed.buttons.letter && resumed.buttons.daily)
    const unlocked = await shot('09-unlocked')
    assert.match(unlocked, pt ? /Poção do dia.*Cartas/ : ru ? /Зелье дня.*Письма/ : /Daily brew.*Letters/)
    await tap('letter')
    await until('letter')
    assert.match(await shot('10-letter'), pt ? /Carta do astrônomo/ : ru ? /Письмо астронома/ : /Astronomer/)
    await tap('close')
    await until('home')
    await tap('daily')
    assert.ok((await until('daily')).buttons.challenge)
    await shot('11-daily')
    await tap('close')
    await until('home')
    await tap('observatory')
    await until('observatory')
    assert.match(await shot('12-fox'), pt ? /Raposa Celeste/ : ru ? /Небесный лис/ : /Sky Fox/)

    if (pt) {
      for (const [level, title] of [[8, 'Camada oculta'], [18, 'Cortina mágica'], [32, 'Frasco congelado'], [46, 'Selo de cor']]) {
        url.search = '?level=' + level + '&debug=1'
        await page.goto(url.href)
        await until('learn', {level})
        assert.ok((await shot('card-' + level)).includes(title))
        await tap('close')
        await until('play', { level })
      }
    }
    assert.deepEqual(errors, [])
  } catch (e) {
    await page.screenshot({ path: dir + '/failure.png' }).catch(() => {})
    console.error('Browser errors', errors, 'State', await state().catch(() => null))
    throw e
  } finally {
    await page.close()
  }
}

// Optional compact proofs for review clients that read job output but cannot
// unpack Actions artifacts. Only include the fixed, synthetic test profile.
async function reviewImages(browser) {
  const scratch = await browser.newPage()
  const proofs = languages.flatMap(lang => [
    ...sizes.map(([w,h]) => w + 'x' + h + '/' + lang + '/00-lesson-1'),
    '375x667/' + lang + '/06-home', '844x390/' + lang + '/06-home',
    '375x667/' + lang + '/06-settings', '844x390/' + lang + '/06-settings',
    '375x667/' + lang + '/06-languages'
  ])
  console.log('::group::Review thumbnails (WebP)')
  for (const path of proofs) {
    const png = await readFile('artifacts/matrix/' + path + '.png')
    const encoded = await scratch.evaluate(async data => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + data
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      canvas.getContext('2d').drawImage(img, 0, 0)
      return canvas.toDataURL('image/webp', 0.86).split(',')[1]
    }, png.toString('base64'))
    for (let i = 0; i < encoded.length; i += 6000) {
      console.log('WEBP', path, i, encoded.slice(i, i + 6000))
    }
  }
  console.log('::endgroup::')
  await scratch.close()
}
