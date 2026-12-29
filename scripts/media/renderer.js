// This entry is built in memory on the release runner, never in dist.
import { Game, levels } from '../../src/app'
import { winCampaign } from '../../src/core/economy'
import { lightStar } from '../../src/core/meta'
import { newSave } from '../../src/core/save'
import { solve } from '../../src/core/solver'
import { Local } from '../../src/platform/local'
import { board } from '../../src/view/board-view'
import { scenery } from '../../src/view/night-sky'
import { cover } from './cover'

let clock = 0
// Only the isolated recording page uses a frame clock. Encoding speed cannot
// change the animation timings. Neither debug tools nor SDKs are loaded.
Object.defineProperty(performance, 'now', { value: () => clock })

function surface(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d', { alpha: false, willReadFrequently: true })
}

export function artwork({ width, height, lang, icon, intro }) {
  const { canvas } = intro && height > width ? surface(800, 1200) : surface(width, height)
  cover(canvas, lang, icon)
  if (intro) {
    const first = surface(width, height)
    first.imageSmoothingQuality = 'high'
    first.drawImage(canvas, 0, 0, width, height)
    return first.canvas.toDataURL('image/jpeg', .98)
  }
  return canvas.toDataURL('image/png')
}

export function recording({ width, height, lang, fps, sceneFrames }) {
  const w = width > height ? 960 : width === height ? 600 : 432
  const scale = width / w
  const h = height / scale
  const field = Math.min(620, w)
  const output = surface(width, height)
  const background = surface(width, height)
  background.scale(scale, scale)
  const shots = [5, 44, 71]
  let game, start, moves

  function level(id) {
    const save = newSave(lang)
    for (const previous of levels.slice(0, id - 1)) {
      winCampaign(save, previous, false)
      lightStar(save)
    }
    game = new Game(new Local(), save, true)
    moves = solve(game.board)
    if (game.screen !== 'play' || !moves || moves.length < 6) throw Error('Invalid media sequence at level ' + id)

    // Play up to the last few moves so stars and the win are visible.
    const skip = id === shots.at(-1) ? moves.length - (width === height ? 2 : 5) : 0
    for (const { from, to } of moves.splice(0, skip)) {
      game.tapFlask(from)
      clock += 250
      game.tapFlask(to)
      clock += 750
      game.tick(clock)
    }
    start = clock += 850
    scenery(background, w, h, Math.floor((id - 1) / 18))
  }

  // Three scenes of real puzzle play. No fake positions, speed
  // changes, cursor, overlays, ad UI, browser chrome or embedded audio.
  return function frame(index) {
    const segment = Math.floor(index / sceneFrames)
    const local = index % sceneFrames
    if (!local) level(shots[segment])
    clock = start + local * 1000 / fps
    game.tick(clock)
    const action = Math.floor(local / fps)
    const move = moves[action]
    if (move && local % fps === 0) game.tapFlask(move.from)
    if (move && local % fps === fps / 4) {
      game.tapFlask(move.to)
      if (!game.pouring) throw Error('Invalid recorded move at level ' + game.level.id)
    }
    if (game.screen !== 'play') throw Error('Unexpected screen during recording: ' + game.screen)
    output.drawImage(background.canvas, 0, 0)
    output.save()
    output.scale(scale, scale)
    output.translate((w - field) / 2, 0)
    board(output, game, field, h, clock, {})
    output.restore()
    return output.canvas.toDataURL('image/jpeg', .968)
  }
}
