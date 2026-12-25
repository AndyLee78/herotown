import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../locales/en.json'
import ko from '../locales/ko.json'
import { resolveParticles } from './josa'
import { pickLanguage, type Language } from './languages'
import { addNameTable } from './names'

const lng = pickLanguage(localStorage.getItem('locale'), navigator.languages ?? [navigator.language])

// "이(가)" and the like settle once a name is filled in (Korean only).
const particles = {
  type: 'postProcessor' as const,
  name: 'josa',
  process: (value: string, _key: string | string[], _options: unknown, translator: { language?: string }) =>
    translator.language?.startsWith('ko') ? resolveParticles(value) : value,
}

void i18n.use(initReactI18next).use(particles).init({
  resources: {
    en: { translation: en },
    ko: { translation: ko },
  },
  lng,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  postProcess: ['josa'],
})

// Languages beyond the first two load when they are wanted.
async function load(language: Language): Promise<void> {
  if (language !== 'ja' || i18n.hasResourceBundle('ja', 'translation')) return
  const [{ default: ja }, { default: names }] = await Promise.all([import('../locales/ja.json'), import('../locales/names.ja.json')])
  addNameTable('ja', names)
  i18n.addResourceBundle('ja', 'translation', ja)
}

export async function setLanguage(language: Language): Promise<void> {
  await load(language)
  await i18n.changeLanguage(language)
}

// Until this settles the first screen would show the fallback language.
export const languageReady: Promise<void> = lng === 'ja' ? setLanguage(lng).catch(() => {}) : Promise.resolve()

export default i18n
