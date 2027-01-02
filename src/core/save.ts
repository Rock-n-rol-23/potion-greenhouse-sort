import { balance } from './economy'
import { meta } from './meta'
import { supported, type Language } from './language'

export interface SaveData {
  version: 2
  level: number // next level, one past the last level after campaign completion
  endlessLevel?: number
  sparks: number
  boosters: typeof balance.startBoosters
  meta: number
  familiars: string[]
  letters: number[] // Legacy metadata only. Never used to validate or grant progress.
  streak: number
  lastVisitDate: string
  dailyDoneDate: string
  constellationLevels?: number[]
  constellationDate?: string
  constellationToday?: number
  seen: string[]
  settings: { lang: Language, languageChosen?: boolean, music: boolean, sound: boolean, symbols: boolean, autoSymbols?: boolean }
  updatedAt: number
}

export const SAVE_KEY = 'lunovar_save_v2'
export const PREVIOUS_KEY = 'lunovar_save_v1'
const LEGACY_KEY = 'pgs_save_v1'

export function newSave(lang: Language): SaveData {
  return {
    version: 2, level: 1, sparks: balance.startSparks, boosters: { ...balance.startBoosters },
    meta: 0, familiars: [], letters: [], streak: 0, lastVisitDate: '', dailyDoneDate: '',
    seen: [], settings: { lang, music: true, sound: true, symbols: false }, updatedAt: 0,
  }
}

function count(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function validDate(value: unknown): value is string {
  if (value === '') return true
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0, 10) === value
}

/** Validate the whole record before comparing local and cloud progress. */
function decode(input: unknown): SaveData | null {
  if (!input || typeof input !== 'object') return null
  const raw = input as Partial<Omit<SaveData, 'version'>> & { version?: number, seeds?: number }
  // Only the name of the currency changed. Steps and companion IDs map 1:1.
  const data = raw.version === 0 || raw.version === 1
    ? { ...raw, sparks:raw.seeds, version:raw.version === 1 ? 2 : 0 }
    : raw
  if (!count(data.level) || data.level < 1 || data.level > balance.campaignLevels + 1) return null
  if (!count(data.sparks)) return null
  if (data.endlessLevel !== undefined && (!count(data.endlessLevel)
      || data.level !== balance.campaignLevels+1 || data.endlessLevel < data.level)) return null

  const letters = Array.isArray(data.letters) ? data.letters.filter(count) : []
  // A v0 checkpoint contained only the campaign cursor and the original balance.
  if (data.version === 0) {
    const s = newSave(supported(data.settings?.lang) ?? 'en')
    s.level = data.level
    s.sparks = data.sparks
    s.letters = letters
    if (count(data.updatedAt)) s.updatedAt = data.updatedAt
    return s
  }
  const { boosters, settings, seen = [] } = data
  const lang = supported(settings?.lang)
  if (data.version !== 2 || !count(data.updatedAt) || !count(data.streak)
    || !count(data.meta) || data.meta > meta.steps.length
    || !validDate(data.lastVisitDate) || !validDate(data.dailyDoneDate)
    || !boosters || !count(boosters.undo) || !count(boosters.hint) || !count(boosters.extraFlask)
    || !settings || !lang
    || ![settings.music, settings.sound, settings.symbols].every(b => typeof b === 'boolean')
    || !Array.isArray(seen) || !seen.every(v => typeof v === 'string')
    || !Array.isArray(data.familiars) || !data.familiars.every(id => meta.familiars.some(f => f.id === id))
  ) return null
  // The optional reward ledger is independent of the campaign cursor. Keep
  // valid claims even if another part of this extension is malformed.
  const ledger: Pick<SaveData, 'constellationLevels' | 'constellationDate' | 'constellationToday'> = {}
  if (Array.isArray(data.constellationLevels)) {
    ledger.constellationLevels = [...new Set(data.constellationLevels.filter(
      id => count(id) && id >= 4 && id <= balance.campaignLevels
    ))]
  }
  if (validDate(data.constellationDate) && count(data.constellationToday)) {
    ledger.constellationDate = data.constellationDate
    ledger.constellationToday = data.constellationToday
  }
  return {
    ...ledger,
    version: 2, level: data.level, ...(data.endlessLevel ? {endlessLevel:data.endlessLevel} : {}), sparks: data.sparks, boosters: { ...boosters },
    meta: data.meta, familiars: data.familiars.slice(), letters,
    streak: data.streak, lastVisitDate: data.lastVisitDate, dailyDoneDate: data.dailyDoneDate,
    seen: seen.slice(), settings: { ...settings, lang }, updatedAt: data.updatedAt,
  }
}

export function chooseSave(local: unknown, cloud: unknown): SaveData | null {
  return prefer(decode(local), decode(cloud))
}

// Select one complete checkpoint. Never add balances or combine reward flags.
export function prefer(a: SaveData | null, b: SaveData | null): SaveData | null {
  if (!a || !b) return a ?? b
  const x = a.endlessLevel ?? a.level, y = b.endlessLevel ?? b.level
  if (x !== y) return x > y ? a : b
  return a.updatedAt >= b.updatedAt ? a : b
}

// Read both versions within ONE storage account. A tab still running v1 can
// advance after the first import. On an exact tie keep the v2 checkpoint.
export function readCheckpoints(storage: Pick<Storage, 'getItem'>, onCorrupt?: (key: string, raw: string) => void) {
  const current = storage.getItem(SAVE_KEY)
  const previous = storage.getItem(PREVIOUS_KEY)
  function read(key: string, raw: string | null) {
    if (raw === null) return null
    let save: SaveData | null = null
    try { save = decode(JSON.parse(raw)) } catch { /* malformed JSON */ }
    if (!save) onCorrupt?.(key, raw)
    return save
  }
  return {
    save: prefer(read(SAVE_KEY, current), read(PREVIOUS_KEY, previous)),
    empty: current === null && previous === null
  }
}

export function loadLocal(cloud: SaveData | null = null): SaveData | null {
  try {
    const local = readCheckpoints(localStorage, (key, raw) => {
      try { localStorage.setItem(key + '_corrupt', raw) } catch { /* quota exhausted */ }
    })
    const save = prefer(local.save, cloud)
    if (save) return save
    // Only import the separate root game if no Lunovar profile is available.
    const old = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? 'null')
    if (old?.version === 1 && Array.isArray(old.meta) && old.meta.length === 2
        && old.meta.every((n:unknown) => count(n) && n <= 8) && old.settings) {
      const {lang,music,sound,symbols} = old.settings
      const beyond=count(old.level) && old.level>balance.campaignLevels
      return decode({...old, level:beyond?balance.campaignLevels+1:old.level,
        endlessLevel:beyond?old.level:undefined, meta:old.meta[0]+old.meta[1],seen:old.seenMechanics ?? [],
        settings:{lang:lang ?? 'en',languageChosen:!!supported(lang),music,sound,symbols}})
    }
    return decode(old)
  } catch {
    // Storage can be denied in an iframe or private browsing.
    return cloud
  }
}

export function saveLocal(s: SaveData): void {
  s.updatedAt = Math.max(Date.now(), s.updatedAt + 1)
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)) } catch { /* keep in memory */ }
}
