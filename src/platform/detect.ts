import type { PlatformAdapter } from './adapter'
import { CrazyGames } from './crazygames'
import { GamePix } from './gamepix'
import { GamePush } from './gamepush'
import { GameDistribution } from './gamedistribution'
import { GameMonetize } from './gamemonetize'
import { VK } from './vk'
import { Local } from './local'
import { Poki } from './poki'
import { Yandex } from './yandex'

export function detect(): PlatformAdapter {
  if (import.meta.env.VITE_PLATFORM === 'gamepix') return new GamePix()
  if (import.meta.env.VITE_PLATFORM === 'gamepush') return new GamePush()
  // Compile-time check: only the dedicated archive keeps this adapter in the bundle.
  if (import.meta.env.VITE_PLATFORM === 'gamedistribution') return new GameDistribution()
  if (import.meta.env.VITE_PLATFORM === 'gamemonetize') return new GameMonetize()
  const selected = new URLSearchParams(window.location.search).get('platform')
  switch (import.meta.env.VITE_PLATFORM || selected) {
    case 'vk': return new VK()
    case 'itch':
    case 'local': return new Local()
    case 'yandex': return new Yandex()
    case 'poki': return new Poki()
    case 'crazygames': return new CrazyGames()
  }
  if (window.vkBridge) return new VK()
  if (window.YaGames) return new Yandex()
  if (window.PokiSDK) return new Poki()
  if (window.CrazyGames?.SDK) return new CrazyGames()
  return new Local()
}
