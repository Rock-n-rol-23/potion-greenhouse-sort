import { balance } from './economy'
import { meta } from './meta'

export interface SaveData {
  version: 2
  level: number // next level, one past the last level after campaign completion
  endlessLevel?: number
  sparks: number
  boosters: typeof balance.startBoosters
  meta: number
  familiars: string[]
  letters: number[]
  streak: number
  lastVisitDate: string
  dailyDoneDate: string
  seen: string[]
  settings: { lang: 'ru' | 'en', languageChosen?: boolean, music: boolean, sound: boolean, symbols: boolean }
  updatedAt: number
}

export const SAVE_KEY = 'lunovar_save_v2'
export const PREVIOUS_KEY = 'lunovar_save_v1'
const LEGACY_KEY = 'pgs_save_v1'

export function newSave(lang: 'ru' | 'en'): SaveData {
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

  // A v0 checkpoint contained only the campaign cursor and the original balance.
  if (data.version === 0) {
    const s = newSave(data.settings?.lang === 'ru' ? 'ru' : 'en')
    s.level = data.level
    s.sparks = data.sparks
    s.letters = meta.letters.filter(l => l.afterLevel < s.level).map(l => l.afterLevel)
    if (count(data.updatedAt)) s.updatedAt = data.updatedAt
    return s
  }
  const { boosters, settings, seen = [] } = data
  if (data.version !== 2 || !count(data.updatedAt) || !count(data.streak)
    || !count(data.meta) || data.meta > meta.steps.length
    || !validDate(data.lastVisitDate) || !validDate(data.dailyDoneDate)
    || !boosters || !count(boosters.undo) || !count(boosters.hint) || !count(boosters.extraFlask)
    || !settings || !['ru', 'en'].includes(settings.lang)
    || ![settings.music, settings.sound, settings.symbols].every(b => typeof b === 'boolean')
    || !Array.isArray(seen) || !seen.every(v => typeof v === 'string')
    || !Array.isArray(data.familiars) || !data.familiars.every(id => meta.familiars.some(f => f.id === id))
    || !Array.isArray(data.letters) || !data.letters.every(n => meta.letters.some(l => l.afterLevel === n))
  ) return null
  return {
    version: 2, level: data.level, ...(data.endlessLevel ? {endlessLevel:data.endlessLevel} : {}), sparks: data.sparks, boosters: { ...boosters },
    meta: data.meta, familiars: data.familiars.slice(), letters: data.letters.slice(),
    streak: data.streak, lastVisitDate: data.lastVisitDate, dailyDoneDate: data.dailyDoneDate,
    seen: seen.slice(), settings: { ...settings }, updatedAt: data.updatedAt,
  }
}

export function chooseSave(local: unknown, cloud: unknown): SaveData | null {
  const a = decode(local)
  const b = decode(cloud)
  if (!a || !b) return a ?? b
  const x = a.endlessLevel ?? a.level, y = b.endlessLevel ?? b.level
  if (x !== y) return x > y ? a : b
  return a.updatedAt >= b.updatedAt ? a : b
}

export function loadLocal(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY) ?? localStorage.getItem(PREVIOUS_KEY)
    if (raw === null) {
      // The original branch used a step count. The other public build stored
      // a count per area. Import once without ever writing its key.
      const old = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? 'null')
      if (old?.version === 1 && Array.isArray(old.meta) && old.meta.length === 2
          && old.meta.every((n:unknown) => count(n) && n <= 8) && old.settings) {
        const {lang,music,sound,symbols} = old.settings
        const beyond=count(old.level) && old.level>balance.campaignLevels
        return decode({...old, level:beyond?balance.campaignLevels+1:old.level,
          endlessLevel:beyond?old.level:undefined, meta:old.meta[0]+old.meta[1],seen:old.seenMechanics ?? [],
          settings:{lang:lang ?? 'en',languageChosen:lang==='ru'||lang==='en',music,sound,symbols}})
      }
      return decode(old)
    }
    let value: unknown
    try { value = JSON.parse(raw) } catch { /* back up malformed input too */ }
    const save = decode(value)
    if (!save) localStorage.setItem(SAVE_KEY + '_corrupt', raw)
    return save
  } catch {
    // Storage can be denied in an iframe or private browsing.
    return null
  }
}

export function saveLocal(s: SaveData): void {
  s.updatedAt = Math.max(Date.now(), s.updatedAt + 1)
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)) } catch { /* keep in memory */ }
}
