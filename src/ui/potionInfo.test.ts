import i18next from 'i18next'
import { describe, expect, it } from 'vitest'
import { POTION_IDS } from '../core/alchemy'
import en from '../locales/en.json'
import ko from '../locales/ko.json'
import { potionDetail } from './game/potionInfo'

describe('potion descriptions', () => {
  it('fill in every number in both languages', async () => {
    const i18n = i18next.createInstance()
    await i18n.init({ resources: { en: { translation: en }, ko: { translation: ko } }, lng: 'ko', interpolation: { escapeValue: false } })
    for (const lng of ['ko', 'en']) {
      const t = i18n.getFixedT(lng)
      for (const id of POTION_IDS) {
        const text = potionDetail(t, id)
        expect(text, `${lng} ${id}`).not.toMatch(/\{\{|potion\.detail/)
      }
      expect(potionDetail(t, 'heal', 55)).toContain('55')
    }
  })
})
