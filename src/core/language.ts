export const languages = ['ru', 'en', 'pt-BR'] as const
export type Language = typeof languages[number]

// Some SDKs only expose the ISO language while others return a regional tag.
export function supported(locale: unknown): Language | undefined {
  if (typeof locale !== 'string') return undefined
  const code = locale.trim().toLowerCase().split(/[-_]/, 1)[0]
  if (code === 'pt') return 'pt-BR'
  return code === 'ru' || code === 'en' ? code : undefined
}
