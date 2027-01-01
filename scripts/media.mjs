// Run from the project root with PGS_CHANNEL=chrome and FFmpeg on PATH.
// https://yandex.ru/dev/games/doc/ru/console/add-new-game/draft
// https://docs.crazygames.com/requirements/game-covers/
// https://developers.poki.com/guide/your-game-page
import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { once } from 'node:events'
import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { chromium } from 'playwright'
import { build } from 'vite'

const root = 'artifacts/media'
const bytes = dataUrl => Buffer.from(dataUrl.split(',')[1], 'base64')
const [bundle] = await build({
  configFile: false, logLevel: 'warn',
  build: {
    write: false, emptyOutDir: false, target: 'es2022',
    lib: { entry: 'scripts/media/renderer.js', name: 'LunovarMedia', formats: ['iife'] }
  }
})
const browser = await chromium.launch({ channel: process.env.PGS_CHANNEL })
try {
  const page = await browser.newPage()
  await page.addScriptTag({ content: bundle.output.find(file => file.type === 'chunk').code })
  for (const dir of ['yandex/ru', 'yandex/en', 'crazygames', 'poki']) {
    await mkdir(root + '/' + dir, { recursive: true })
  }

  async function artwork(file, width, height, lang, icon = false) {
    const image = bytes(await page.evaluate(opts => LunovarMedia.artwork(opts), { width, height, lang, icon }))
    assert.equal(image.readUInt32BE(16), width)
    assert.equal(image.readUInt32BE(20), height)
    await writeFile(root + '/' + file + '.png', image)
  }

  await artwork('yandex/icon', 512, 512, 'ru', true)
  for (const lang of ['ru', 'en']) await artwork('yandex/' + lang + '/cover', 800, 470, lang)
  await artwork('crazygames/landscape', 1920, 1080, 'en')
  await artwork('crazygames/square', 800, 800, 'en')
  await artwork('crazygames/portrait', 800, 1200, 'en')
  await artwork('poki/thumbnail', 1080, 1080, 'en', true)
  await preserveStorefront()

  async function jpegFrame(file, width, height) {
    const png = await readFile(file)
    assert.equal(png.readUInt32BE(16), width)
    assert.equal(png.readUInt32BE(20), height)
    return bytes(await page.evaluate(async source => {
      const image = new Image()
      image.src = source
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d', { alpha: false })
      context.drawImage(image, 0, 0)
      return canvas.toDataURL('image/jpeg', .98)
    }, 'data:image/png;base64,' + png.toString('base64')))
  }

  async function clip(dir, width, height, lang) {
    const square = dir === 'poki'
    const orientation = square ? 'thumbnail' : width > height ? 'landscape' : 'portrait'
    const file = root + '/' + dir + '/' + orientation
    const yandex = dir.startsWith('yandex/')
    const fps = square ? 60 : 24
    const sceneFrames = square ? 110 : fps * 6
    console.log('Rendering', file, width, height)

    const playback = await page.evaluateHandle(opts => LunovarMedia.recording(opts), { width, height, lang, fps, sceneFrames })
    async function* frames() {
      if (square) {
        const first = await jpegFrame(file + '.png', width, height)
        for (let i = 0; i < fps / 4; i++) yield first
      }
      const shots = [13, sceneFrames + 2, sceneFrames * 2 + 2 * fps + 20]
      for (let i = 0; i < sceneFrames * 3; i++) {
        const shot = yandex && shots.includes(i)
        const frame = bytes(await playback.evaluate((render, index) => render(index), i))
        if (shot) {
          const filename = file + '-' + (shots.indexOf(i) + 1) + '.jpg'
          await writeFile(filename, frame)
        }
        yield frame
      }
    }
    try {
      await encode(file + '.mp4', width, height, fps, frames())
    } finally {
      await playback.dispose()
    }
  }

  for (const lang of ['ru', 'en']) {
    await clip('yandex/' + lang, 1920, 1080, lang)
    await clip('yandex/' + lang, 1080, 1920, lang)
  }
  await clip('crazygames', 1920, 1080, 'en')
  await clip('crazygames', 1080, 1620, 'en')
  await clip('poki', 1080, 1080, 'en')
} finally {
  await browser.close()
}

async function preserveStorefront() {
  const files = [
    ['store/media/yandex/icon.png', 'yandex/icon.png', 512, 512],
    ['store/media/yandex/ru/cover.png', 'yandex/ru/cover.png', 800, 470],
    ['store/media/yandex/en/cover.png', 'yandex/en/cover.png', 800, 470],
    ['store/media/yandex/ru/collection-1560x520.png', 'yandex/ru/collection-1560x520.png', 1560, 520],
    ['store/media/yandex/en/collection-1560x520.png', 'yandex/en/collection-1560x520.png', 1560, 520],
    ['store/media/yandex/ru/collection-1400x1400.png', 'yandex/ru/collection-1400x1400.png', 1400, 1400],
    ['store/media/yandex/en/collection-1400x1400.png', 'yandex/en/collection-1400x1400.png', 1400, 1400],
    ['store/media/crazygames/landscape.png', 'crazygames/landscape.png', 1920, 1080],
    ['store/media/crazygames/square.png', 'crazygames/square.png', 800, 800],
    ['store/media/crazygames/portrait.png', 'crazygames/portrait.png', 800, 1200],
    ['store/media/poki/thumbnail.png', 'poki/thumbnail.png', 1080, 1080]
  ]
  for (const [src, dest, width, height] of files) {
    if (!existsSync(src)) continue
    const image = await readFile(src)
    assert.equal(image.readUInt32BE(16), width)
    assert.equal(image.readUInt32BE(20), height)
    await copyFile(src, root + '/' + dest)
  }
}

async function encode(file, width, height, fps, frames) {
  const child = spawn('ffmpeg', [
    '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps),
    '-vcodec', 'mjpeg', '-i', 'pipe:0', '-an', '-c:v', 'libx264', '-preset', 'veryfast',
    '-crf', '17', '-maxrate', '14M', '-bufsize', '20M', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file
  ], { stdio: ['pipe', 'ignore', 'inherit'] })
  const [[status]] = await Promise.all([once(child, 'close'), pipeline(frames, child.stdin)])
  assert.equal(status, 0)
  const { streams } = JSON.parse(execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'stream=width,height,duration,codec_type,avg_frame_rate', '-of', 'json', file
  ]))
  assert.equal(streams.length, 1)
  const [stream] = streams
  assert.equal(stream.codec_type, 'video')
  assert.equal(stream.width, width)
  assert.equal(stream.height, height)
  const [num, den] = stream.avg_frame_rate.split('/').map(Number)
  assert.equal(num / den, fps)
  const [min, max] = width === height ? [4, 6] : [15, 20]
  assert(Number(stream.duration) >= min && Number(stream.duration) <= max)
  assert((await stat(file)).size < 50_000_000)
}
