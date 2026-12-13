// The languages the game speaks, each under its own name (Docs/languages.md).
export const LANGUAGES = [
  { id: 'ko', name: '한국어' },
  { id: 'en', name: 'English' },
  { id: 'ja', name: '日本語' },
] as const

export type Language = (typeof LANGUAGES)[number]['id']

// The player's own choice first, then the device's languages in order.
export function pickLanguage(stored: string | null, device: readonly string[]): Language {
  for (const wanted of [stored ?? '', ...device]) {
    const found = LANGUAGES.find(({ id }) => wanted.toLowerCase().split('-')[0] === id)
    if (found) return found.id
  }
  return 'en'
}
