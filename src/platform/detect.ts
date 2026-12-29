import type { PlatformAdapter, PlatformId } from './adapter';
import { CrazyGamesAdapter } from './crazygames';
import { LocalAdapter } from './local';
import { PokiAdapter } from './poki';
import { YandexAdapter } from './yandex';

declare const __BUILD_PLATFORM__: string;

function requested(): PlatformId | null {
  const value = new URLSearchParams(location.search).get('platform');
  if (value === 'poki' || value === 'yandex' || value === 'crazygames' || value === 'local') return value;
  if (__BUILD_PLATFORM__ === 'poki' || __BUILD_PLATFORM__ === 'yandex' || __BUILD_PLATFORM__ === 'crazygames') {
    return __BUILD_PLATFORM__;
  }
  return null;
}

function guess(): PlatformId {
  const host = location.hostname;
  if (host.includes('poki')) return 'poki';
  if (host.includes('yandex') || host.includes('yandex.net')) return 'yandex';
  if (host.includes('crazygames')) return 'crazygames';
  if (window.PokiSDK) return 'poki';
  if (window.YaGames) return 'yandex';
  if (window.CrazyGames) return 'crazygames';
  return 'local';
}

export function createAdapter(): PlatformAdapter {
  const id = requested() ?? guess();
  if (id === 'poki') return new PokiAdapter();
  if (id === 'yandex') return new YandexAdapter();
  if (id === 'crazygames') return new CrazyGamesAdapter();
  return new LocalAdapter();
}

export function queryFlag(name: string): boolean {
  return new URLSearchParams(location.search).get(name) === '1';
}

export function queryLevel(): number | null {
  const raw = new URLSearchParams(location.search).get('level');
  if (!raw) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 ? n : null;
}
