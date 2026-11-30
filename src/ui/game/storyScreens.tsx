import { useTranslation } from 'react-i18next'
import type { GameState } from '../../core/game'
import { bossSlayers, type LoreBeat } from '../../core/lore'
import { personalityOf } from '../../core/personality'
import { isChild } from '../../core/hero'
import type { Hero } from '../../core/types'
import { UiIcon } from './icons'
import { Portrait, Window } from './kit'

// A story beat told as a few lines between the village elder and a hero
// (Docs/lore.md).

function Line({ speaker, hero, text }: { speaker: string; hero?: Hero; text: string }) {
  return (
    <div className={hero ? 'lore-line hero' : 'lore-line'}>
      <span className="lore-face">{hero ? <Portrait hero={hero} /> : <UiIcon name="town" size={30} />}</span>
      <div className="lore-bubble">
        <strong>{speaker}</strong>
        <span>{text}</span>
      </div>
    </div>
  )
}

export function StoryWindow({ save, beat, onGo, onClose }: { save: GameState; beat: LoreBeat; onGo: () => void; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  const elder = t('lore.elder')
  if (beat === 'cave.before') {
    const hero = save.roster.find((entry) => !isChild(entry) && entry.condition !== 'dead')
    return (
      <Window title={t('lore.before.title')} onClose={onClose} small>
        <div className="column lore">
          <Line speaker={elder} text={t('lore.before.lines.0')} />
          <Line speaker={elder} text={t('lore.before.lines.1')} />
          {hero ? <Line speaker={hero.nickname ?? hero.name} hero={hero} text={t(`lore.before.reply.${personalityOf(hero)}`)} /> : null}
          <p className="muted">{t('lore.before.hint')}</p>
          <div className="row">
            <button type="button" className="btn" onClick={onClose}>{t('lore.before.later')}</button>
            <button type="button" className="btn primary" onClick={onGo}>{t('lore.before.go')}</button>
          </div>
        </div>
      </Window>
    )
  }
  const slayers = bossSlayers(save)
  const lead = slayers[0]
  const names = slayers.slice(0, 3).map((hero) => hero.nickname ?? hero.name).join(i18n.language.startsWith('ko') ? '·' : ', ')
  return (
    <Window title={t('lore.after.title')} onClose={onClose} small>
      <div className="column lore">
        <Line speaker={elder} text={t('lore.after.lines.0', { names })} />
        {lead ? <Line speaker={lead.nickname ?? lead.name} hero={lead} text={t(`lore.after.reply.${personalityOf(lead)}`)} /> : null}
        <Line speaker={elder} text={t('lore.after.lines.1')} />
        <p className="muted">{t('lore.after.note')}</p>
        <div className="row">
          <button type="button" className="btn primary" onClick={onClose}>{t('lore.after.ok')}</button>
        </div>
      </div>
    </Window>
  )
}
