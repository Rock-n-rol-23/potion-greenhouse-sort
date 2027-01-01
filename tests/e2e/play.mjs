import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { build, preview } from 'vite'

const images = 'artifacts/screens'
await mkdir(images, { recursive: true })
let server, browser
try {
  let url = process.env.E2E_URL
  if (!url) {
    if (!process.env.CI || !existsSync('dist/index.html')) await build()
    server = await preview({ preview: { host: '127.0.0.1', port: 4187, open: false } })
    url = server.resolvedUrls.local[0]
  }
  browser = await chromium.launch({ channel: process.env.PGS_CHANNEL, args: ['--enable-unsafe-swiftshader'] })
  for (const [width, height] of [[375, 667], [1440, 900]]) {
    if(process.env.PGS_WIDTH && Number(process.env.PGS_WIDTH)!==width)continue
    const viewport = { width, height }
    console.log('Checking', viewport)
    await scenario(url, viewport, null, campaign)
    for (const [level, flag] of [[8, 'hidden'], [18, 'curtain'], [32, 'frozen']]) {
      await scenario(url, viewport, level, helpers => mechanic(helpers, level, flag))
    }
    await scenario(url, viewport, 57, noMoves)
    await scenario(url, viewport, 10, menus)
    await scenario(url, viewport, 10, hintsAndTraining)
    if (width===375) {
      // An embed may initially be narrower than its numbered constellation.
      // Loading must finish even then, and the first real resize must paint it.
      await scenario(url,viewport,47,async ({page,board})=>{
        await page.setViewportSize({width:32,height:64})
        await page.reload()
        await page.waitForFunction(()=>!!window.__pgs)
        await page.setViewportSize(viewport)
        await board()
      })
      await scenario(url,{width:640,height:360},10,menus)
      await scenario(url,{width:320,height:480},null,language)
    }
  }
} finally {
  await browser?.close()
  await server?.close()
}

async function scenario(base, viewport, level, run) {
  // Each scenario starts with a separate origin store, including mechanic cards.
  const mobile = viewport.width < 600
  const context = await browser.newContext({
    viewport, hasTouch: mobile, isMobile: mobile, locale: mobile ? 'ru-RU' : 'en-US'
  })
  const page = await context.newPage()
  const errors = []
  const prefix = images + '/' + viewport.width + 'x' + viewport.height + '-'
  const url = new URL(base)
  url.searchParams.set('debug', '1')
  url.searchParams.set('demo', '1')
  if (!mobile) url.searchParams.set('lang', 'en')
  if (level) url.searchParams.set('level', String(level))
  else url.searchParams.delete('level')
  page.on('pageerror', error => errors.push(error.stack || String(error)))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('request', request => {
    if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== url.origin) {
      errors.push('External request: ' + request.url())
    }
  })
  await page.addInitScript(() => {
    // Observe real WebAudio lifecycle without replacing sound generation.
    window.AudioContext = class extends AudioContext {
      constructor(...args) {
        super(...args)
        window.testAudio = this
      }
    }
  })
  const state = () => page.evaluate(() => window.__pgs.getState())
  const until = async (screen, expected = {}) => {
    await page.waitForFunction(({ screen, expected }) => {
      const s = window.__pgs?.getState()
      return s && (!s.busy || screen === 'ad') && (!screen || s.screen === screen)
        && Object.entries(expected).every(([key, value]) => s[key] === value)
    }, { screen, expected }, { timeout: 15000 })
    return state()
  }
  const click = async id => {
    await page.waitForFunction(id => {
      const s = window.__pgs.getState()
      return !s.busy && !!s.buttons[id]
    }, id, { timeout: 7000 })
    const { x, y, w, h } = (await state()).buttons[id]
    assert.ok(x >= 0 && x < viewport.width && y >= 0 && y < viewport.height,
      'Offscreen control ' + id + ' at ' + JSON.stringify({ x, y }))
    if (/^flask/.test(id)) assert.ok(w >= 44 && h >= 44, 'Small target: ' + id)
    if (mobile) await page.touchscreen.tap(x, y)
    else await page.mouse.click(x, y)
  }
  const shot = async label => {
    // Wait for screen entry animation and the following rendered frame.
    await page.waitForTimeout(375)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'Horizontal overflow: ' + label)
    return page.screenshot({ path: prefix + label + '.png' })
  }
  const board = async () => {
    await until('play')
    await page.waitForFunction(() => {
      const s = window.__pgs.getState()
      return s.board.length && s.board.every((_, i) => !!s.buttons['flask' + i])
    })
    const { board, buttons } = await state()
    const boxes = board.map((_, i) => buttons['flask' + i])
    for (const b of boxes) {
      assert.ok(b && b.w >= 44 && b.h >= 44, 'Every flask requires a 44px target')
      assert.ok(b.x - b.w / 2 >= -1 && b.x + b.w / 2 <= viewport.width + 1)
    }
    const left = Math.min(...boxes.map(b => b.x - b.w / 2))
    const right = Math.max(...boxes.map(b => b.x + b.w / 2))
    assert.ok(right - left <= 521 && Math.abs(left + right - viewport.width) <= 2,
      'Board should be centered and at most 520px wide')
  }
  try {
    await page.goto(url.href)
    const first = await until(null, { level: level || 1 })
    console.log('Opened level', first.level, first.screen)
    await run({ page, first, state, until, click, shot, board })
    assert.deepEqual(errors, [])
  } catch (error) {
    await page.screenshot({ path: prefix + 'failure-' + (level || 1) + '.png' }).catch(() => {})
    console.error('Failed', url.href, errors, await state().catch(() => 'No debug state'))
    throw error
  } finally {
    await context.close()
  }
}

async function campaign({ page, first, state, until, click, shot, board }) {
  assert.equal(first.screen, 'play')
  assert.equal(first.level, 1)
  assert.equal(await page.evaluate(() => !!window.testAudio), false)
  await board()
  assert.equal(first.teaching,true)
  assert.ok(first.guideMove)
  await shot('level-1')
  await click('flask0')
  await until('play', { selected: 0 })
  await click('flask1')
  const victory = await until('win')
  assert.equal(victory.save.level, 2)
  assert.equal(victory.save.sparks - first.save.sparks, 2)
  await shot('victory')
  const { double, next } = (await state()).buttons
  assert.deepEqual([double.w, double.h], [next.w, next.h], 'Watching is optional')
  const start = Date.now()
  await click('double')
  await until('ad')
  await page.waitForFunction(() => window.testAudio?.state === 'suspended', null, { timeout: 2000 })
  await shot('rewarded')
  const doubled = await until('win')
  assert.ok(Date.now() - start >= 2900, 'Reward must wait for demo playback')
  assert.equal(doubled.save.sparks, victory.save.sparks + 2)
  await page.waitForFunction(() => window.testAudio?.state === 'running')
  assert.deepEqual(Object.keys(doubled.buttons).sort(), ['next', 'observatory'])
  assert.deepEqual([doubled.buttons.observatory.w, doubled.buttons.observatory.h],
    [doubled.buttons.next.w, doubled.buttons.next.h], 'Observatory matches Next')
  if (page.viewportSize().width >= 600) {
    const { x, y, w } = doubled.buttons.next
    const patch = () => page.screenshot({ clip: { x: x - w * .42, y: y - 6, width: 24, height: 12 } })
    await page.mouse.move(2, 2)
    await page.waitForTimeout(700)
    const idle = await patch()
    await page.waitForTimeout(200)
    assert.ok(idle.equals(await patch()), 'The button face is static without the pointer')
    await page.mouse.move(x, y)
    assert.equal(await page.evaluate(() => document.querySelector('canvas').style.cursor), 'pointer')
    await page.waitForTimeout(200)
    assert.ok(!idle.equals(await patch()), 'Hover should highlight the button')
    await shot('victory-hover')
    await page.mouse.move(2, 2)
    await page.waitForTimeout(200)
    assert.ok(idle.equals(await patch()), 'The highlight should clear when the pointer leaves')
  }
  await click('observatory')
  await until('observatory')
  await page.waitForFunction(() => !!window.__pgs.getState().buttons.close)
  const sky = await state()
  assert.equal(sky.fromWin, true)
  assert.ok(sky.buttons.next && sky.buttons.close)
  await click('close')
  await until('win')
  await click('observatory')
  await until('observatory')
  await click('lightStar')
  await page.waitForFunction(() => window.__pgs.getState().save.meta === 1)
  await page.waitForTimeout(950)
  await shot('observatory')
  const grown = await state()
  assert.equal(grown.save.sparks, doubled.save.sparks - 3)
  await click('next')
  await until('play', { level: 2 })
  await click('observatory')
  await until('observatory')
  await page.waitForFunction(() => !!window.__pgs.getState().buttons.close)
  const fromBoard = await state()
  assert.equal(fromBoard.fromWin, false)
  assert.ok(!fromBoard.buttons.next)
  await click('close')
  await until('play', { level: 2 })
  await page.reload()
  const second = await until('play', { level: 2 })
  assert.equal(second.save.meta, 1)
  assert.equal(second.save.sparks, grown.save.sparks)
  await board()
  const before = await shot('before-star')
  // Incompatible but selectable source transfers selection, second tap cancels.
  await click('flask0')
  await until('play', { selected: 0 })
  await click('flask2')
  await until('play', { selected: 2, moves: 0 })
  await click('flask2')
  await until('play', { selected: -1, moves: 0 })
  await click('flask0')
  await until('play', { selected: 0 })
  await click('flask1')
  const poured = await until('play', { moves: 1 })
  assert.deepEqual(poured.board[1].layers, [4, 4, 4, 4])
  await page.waitForTimeout(825)
  assert.ok(!before.equals(await shot('after-star')))
  await click('undo')
  const undone = await until('play', { moves: 0 })
  assert.deepEqual(undone.board, second.board)
  assert.equal(undone.save.boosters.undo, second.save.boosters.undo - 1)
  await click('hint')
  await page.waitForFunction(() => !!window.__pgs.getState().buttons.playHint)
  assert.equal((await state()).save.boosters.hint,second.save.boosters.hint)
  await click('playHint')
  await until('play',{moves:1})
  await click('skipGuide')
  assert.equal((await until('play',{teaching:false})).guideMove,undefined)
  await click('extraFlask')
  await page.waitForFunction(() => window.__pgs.getState().board.length === 4)
  assert.equal((await state()).save.boosters.extraFlask, 0)
  const events = await page.evaluate(() => window.__pgsExportAnalytics().map(e => e.event))
  for (const event of ['session_start', 'level_start', 'level_complete', 'rewarded_complete', 'meta_step', 'booster_use', 'language', 'hint_used', 'tutorial_skip', 'invalid_move', 'rewarded_offer']) {
    assert.ok(events.includes(event), 'Missing analytics event: ' + event)
  }
  // This hook bypasses the real pacing clock only in a debug demo.
  await page.evaluate(() => {
    void window.__pgs.demoInterstitial().then(shown => { window.testShown = shown })
  })
  await until('ad')
  await shot('interstitial')
  await page.waitForFunction(() => window.testShown === true, null, { timeout: 7000 })
  await until('play')
}

async function mechanic({ first, click, until, board, shot, page }, level, flag) {
  assert.equal(first.screen, 'learn')
  await shot('card-' + flag)
  await click('close')
  const s = await until('play', { level })
  assert.ok(s.board.some(f => flag === 'hidden' ? f.hidden?.some(Boolean) : f[flag]))
  await board()
  await shot('level-' + level + '-' + flag)
  if (level === 8) {
    await page.evaluate(() => window.__pgs.solve())
    await until('win')
  }
}

async function noMoves({ first, click, until, shot, board }) {
  if (first.screen === 'learn') await click('close')
  await board()
  for (const [from, to, moves] of [[5, 1, 1], [6, 3, 2]]) {
    await click('flask' + from)
    await until('play', { selected: from })
    await click('flask' + to)
    await until(moves === 1 ? 'play' : 'deadlock', { moves })
  }
  await shot('deadlock')
  await click('restart')
  const reset = await until('play', { moves: 0 })
  assert.deepEqual(reset.board, first.board)
}

async function menus({ first, click, until, shot, page }) {
  if (first.screen === 'learn') await click('close')
  await until('play')
  await click('pause')
  await until('pause')
  await click('settings')
  const settings = await until('settings')
  await shot('settings')
  await click('lang')
  await until('languages')
  await click('lang-pt-BR')
  await until('settings')
  await page.waitForFunction(lang => window.__pgs.getState().save.settings.lang !== lang,
    settings.save.settings.lang)
  await click('symbols')
  await page.waitForFunction(value => window.__pgs.getState().save.settings.symbols !== value,
    settings.save.settings.symbols)
  await click('close')
  await until('pause')
  await click('home')
  await until('home')
  await shot('home')
  await click('practice')
  await until('practice')
  await shot('home-training')
  await click('close')
  await until('home')
  await click('daily')
  await until('daily')
  await shot('daily')
}

async function language({page,first,click,shot,until}){
  assert.equal(first.save.settings.lang,'ru')
  await click('lang')
  await until('languages')
  await click('lang-en')
  await page.waitForFunction(()=>document.documentElement.lang==='en')
  assert.equal(await page.title(),'Lunovar')
  await page.reload()
  assert.equal((await until('play')).save.settings.lang,'en')
  await shot('english-reload')
  await click('pause')
  await until('pause')
  await click('lang')
  await until('languages')
  await click('lang-ru')
  await page.waitForFunction(()=>document.documentElement.lang==='ru')
  assert.equal(await page.title(),'Луновар')
  await shot('russian-pause')
  await click('settings')
  await until('settings')
  await click('lang')
  await until('languages')
  await click('lang-pt-BR')
  await until('settings')
  const url = new URL(page.url())
  url.searchParams.set('analytics','1')
  await page.goto(url.href)
  assert.equal((await until('play')).save.settings.lang,'pt-BR')
  assert.equal(await page.evaluate(()=>document.documentElement.lang),'pt-BR')
  await click('pause')
  await until('pause')
  await click('settings')
  await until('settings')
  const pending = page.waitForEvent('download')
  await click('exportEvents')
  const download = await pending
  const report = JSON.parse(readFileSync(await download.path(), 'utf8'))
  assert.equal(report.funnel.players.started_1, 1)
  assert.ok(report.events.some(e=>e.event==='language' && e.language==='pt-BR' && e.source==='manual'))
  assert.ok(report.events.some(e=>e.event==='language' && e.language==='pt-BR' && e.source==='saved'))
  await download.delete()
}

async function hintsAndTraining({ first, click, until, state, shot, page }) {
  if(first.screen==='learn')await click('close')
  const initial=await until('play')
  assert.equal(initial.guideMove,undefined)
  await click('hint')
  await page.waitForFunction(()=>!!window.__pgs.getState().buttons.playHint)
  const {from,to}=(await state()).hint
  await shot('hint-source')
  await click('flask'+from)
  await until('play',{selected:from})
  await click('hint')
  const active=await until('play',{selected:from})
  assert.equal(active.save.boosters.hint,initial.save.boosters.hint-1)
  await shot('hint-target')
  await click('pause')
  await until('pause')
  await click('practice')
  await until('practice')
  for(const [i,taps] of [[1,[0,1]],[2,[0,1,0,2]],[3,[0,2,1,0,2,1]]]){
    await shot('practice-'+i)
    for(const n of taps)await click('practice'+n)
    if(i<3)await click('practiceNext')
  }
  await page.waitForFunction(()=>!!window.__pgs.getState().buttons.practiceAgain)
  await shot('practice-complete')
  await click('close')
  await until('pause')
  await click('continue')
  const resumed=await until('play',{selected:from})
  assert.deepEqual(resumed.board,active.board)
  assert.deepEqual(resumed.save,active.save)
  assert.deepEqual(resumed.hint,active.hint)
  await click('flask'+to)
  await until('play',{moves:1})
  await click('hint')
  await click('playHint')
  const assisted=await until('play',{moves:2})
  assert.equal(assisted.save.boosters.hint,initial.save.boosters.hint-2)
  assert.equal(assisted.hint,undefined)
}
