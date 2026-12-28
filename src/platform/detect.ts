import type { PlatformAdapter } from './adapter'
import { CrazyGames } from './crazygames'
import { Local } from './local'
import { Poki } from './poki'
import { Yandex } from './yandex'

export function detect(): PlatformAdapter {
  const selected = new URLSearchParams(window.location.search).get('platform')
  switch (selected || import.meta.env.VITE_PLATFORM) {
    case 'local': return new Local()
    case 'yandex': return new Yandex()
    case 'poki': return new Poki()
    case 'crazygames': return new CrazyGames()
  }
  if (window.YaGames) return new Yandex()
  if (window.PokiSDK) return new Poki()
  if (window.CrazyGames?.SDK) return new CrazyGames()
  return new Local()
}
