import type { SaveData } from '../core/save'
import { language, type PlatformAdapter, type PlatformId } from './adapter'

// Local persistence is handled by core/save, independently of cloud availability.
export class Local implements PlatformAdapter {
  readonly id: PlatformId = 'local'
  readonly purchasesEnabled = false
  adsAvailable = false

  async init() {}
  loadingFinished() {}
  gameplayStart() {}
  gameplayStop() {}
  async showInterstitial() { return false }
  async showRewarded() { return false }
  async loadData(): Promise<SaveData | null> { return null }
  async saveData(_data: SaveData) {}
  getLang() { return language() }
}
