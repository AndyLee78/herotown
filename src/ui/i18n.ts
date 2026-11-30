import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../locales/en.json'
import ko from '../locales/ko.json'
import { resolveParticles } from './josa'

const stored = localStorage.getItem('locale')
const browserKorean = navigator.language.toLowerCase().startsWith('ko')
const lng = stored === 'en' || stored === 'ko' ? stored : browserKorean ? 'ko' : 'en'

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

export default i18n
