import { supported, type Language } from '../core/language'
import type { SaveData } from '../core/save'
import config from '../config/ads.json'

export type PlatformId = 'poki' | 'yandex' | 'crazygames' | 'vk' | 'gamepix' | 'gamepush' | 'local' | 'gamedistribution' | 'gamemonetize'

export interface PlatformAdapter {
  readonly id: PlatformId
  readonly managesSaves?: boolean
  readonly purchasesEnabled: boolean
  readonly adsAvailable: boolean
  // Set by a platform whose SDK reports rewarded ads separately from interstitials.
  readonly rewardedAvailable?: boolean
  init(): Promise<void>
  loadingFinished(): void
  gameplayStart(): void
  gameplayStop(): void
  showInterstitial(): Promise<boolean>
  showRewarded(): Promise<boolean>
  loadData(): Promise<SaveData | null>
  saveData(data: SaveData): Promise<void>
  getLang(): Language
  // A language the portal requires. It overrides a choice saved elsewhere and hides the switch.
  readonly lockedLang?: Language
  // For an SDK that arrives after the game has started.
  onLanguage?(listener: (lang: Language) => void): void
  onPause?(listener: (paused: boolean) => void): void
}

export function language(locale?: string): Language {
  const browser = globalThis.navigator
  return supported(locale) ?? supported(browser?.language || browser?.languages?.[0]) ?? 'en'
}

// An automatically detected language may be present in older saves too.
// Only an explicit switch in the game should override the next launch.
export function launchLanguage(
  platform: Pick<PlatformAdapter, 'getLang' | 'lockedLang'>,
  settings?: SaveData['settings'],
  preview?: string | null
): Language {
  if (platform.lockedLang) return platform.lockedLang
  const chosen = settings?.languageChosen === true && supported(settings.lang)
  if (chosen) return chosen
  const requested = supported(preview)
  if (requested) return requested
  try { return supported(platform.getLang()) ?? language() } catch { return language() }
}

// SDK failures, ad blockers or connectivity loss must never lock the board.
export async function attempt<T>(run: () => T | Promise<T>, fallback: T, ms = 1600): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([run(), new Promise<T>(resolve => {
      timer = setTimeout(() => resolve(fallback), ms)
    })])
  } catch {
    return fallback
  } finally {
    clearTimeout(timer)
  }
}

export function notify(run: () => unknown): void {
  try { void Promise.resolve(run()).catch(() => {}) } catch { /* optional SDK */ }
}

// ?platform selects a test adapter. Only a dedicated platform build may fetch an SDK.
export async function loadScript(platform: PlatformId, src: string) {
  if (import.meta.env.VITE_PLATFORM !== platform || /(^|\.)github\.io$/.test(location.hostname)) return
  await attempt(() => new Promise<void>(resolve => {
    const script = document.createElement('script')
    script.src = src
    script.onload = script.onerror = () => resolve()
    document.head.append(script)
  }), undefined)
}

// The short timeout covers requests that never open. Allow a longer interval once
// playback really starts and ignore all late or duplicate terminal callbacks.
export function adResult(request: (opened: () => void, done: (seen: boolean) => void) => unknown) {
  return new Promise<boolean>(resolve => {
    let finished = false
    let timer: ReturnType<typeof setTimeout>
    const done = (seen: boolean) => {
      if (finished) return
      finished = true
      clearTimeout(timer)
      resolve(seen === true)
    }
    const deadline = (seconds: number) => {
      if (finished) return
      clearTimeout(timer)
      timer = setTimeout(() => done(false), seconds * 1000)
    }
    deadline(config.loadTimeoutSec)
    try {
      const result = request(() => deadline(config.playbackTimeoutSec), done)
      Promise.resolve(result).catch(() => done(false))
    } catch {
      done(false)
    }
  })
}

export const hostAudio = {
  muted: false,
  sfx: false,
  music: false,
  set(muted: boolean) {
    this.muted = muted
    globalThis.dispatchEvent?.(new Event('pgs-audio-policy'))
  },
  // Separate host switches for effects and music, on top of the player's own settings.
  channels(sfx: boolean, music: boolean) {
    this.sfx = sfx
    this.music = music
    globalThis.dispatchEvent?.(new Event('pgs-audio-policy'))
  }
}
