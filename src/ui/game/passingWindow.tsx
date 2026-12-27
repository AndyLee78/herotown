import { Flower2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { GameState } from '../../core'
import { passingNews, type PassingNews } from '../../core/passing'
import { josa } from '../josa'
import { GraveFace } from './heroScreens'
import { Chip, Window, gearNameClass, itemLabel } from './kit'

// Who died since the player last looked (Docs/generations.md, 2026-12-24):
// a passing toast was easy to miss, and nothing told of the empty post.
export function PassingWindow({ save, onGraves, onRetreat, onClose }: { save: GameState; onGraves: (id?: string) => void; onRetreat: () => void; onClose: () => void }) {
  const { t } = useTranslation()
  const news = passingNews(save)
  const vacant = news.some((entry) => entry.vacant || entry.coach || entry.mayor)
  return (
    <Window title={t('passing.title')} icon={<Flower2 size={22} color="#6b4a7a" aria-hidden="true" />} onClose={onClose} small>
      <div className="column">
        {news.map((entry) => <PassingCard key={entry.id} entry={entry} onStory={() => onGraves(entry.id)} />)}
        <div className="actions">
          {vacant && save.buildings.retreat > 0 ? <button type="button" className="btn gold" onClick={onRetreat}>{t('passing.retreat')}</button> : null}
          <button type="button" className="btn" onClick={() => onGraves()}>{t('passing.graves')}</button>
          <button type="button" className={vacant ? 'btn' : 'btn primary'} onClick={onClose}>{t('passing.ok')}</button>
        </div>
      </div>
    </Window>
  )
}

function PassingCard({ entry, onStory }: { entry: PassingNews; onStory: () => void }) {
  const { t, i18n } = useTranslation()
  const { grave, gear, family, friends } = entry
  const called = grave.nickname ?? grave.name
  const name = i18n.language.startsWith('ko') ? josa(called, '이') : called
  const place = entry.dungeonId ? t(entry.dungeonId === 'invasion' ? 'casualty.invasion' : `dungeon.${entry.dungeonId}.name`) : ''
  const names = (people: { name: string; nickname?: string }[]) => people.map((hero) => hero.nickname ?? hero.name).join(', ')
  return (
    <article className={entry.legend ? 'passing legend' : 'passing'}>
      <div className="passing-head">
        <GraveFace grave={grave} />
        <span className="hero-row-body">
          <strong>{place ? t('casualty.line.lost', { name: called, place }) : t('family.passed', { name, age: grave.age ?? '?' })}</strong>
          <span className="chips">
            <Chip tone="info">{t(`class.${grave.classId}`)}</Chip>
            <Chip>{t('ui.level', { level: grave.level })}</Chip>
            {entry.retired ? <Chip>{t('passing.retired')}</Chip> : null}
            <Chip tone={grave.cause === 'battle' ? 'bad' : 'warn'}>{t(`family.cause.${grave.cause ?? 'oldAge'}`)}</Chip>
          </span>
        </span>
      </div>
      <ul className="plain passing-facts">
        {entry.rest ? <li><b>{t('passing.rest')}</b></li> : null}
        {entry.legend ? <li><b>{t('passing.legend')}</b></li> : null}
        {entry.vacant ? <li className="passing-post">{t('passing.post', { building: t(`building.${entry.post}`) })}</li> : null}
        {entry.coach ? <li className="passing-post">{t('passing.coach')}</li> : null}
        {entry.mayor ? <li className="passing-post">{t('passing.mayor')}</li> : null}
        {gear.length ? <li>{t('passing.heirlooms')} {gear.map((item, index) => <span key={item.id}>{index ? ', ' : ''}<span className={gearNameClass(item)}>{itemLabel(t, item, grave.classId)}</span></span>)}</li> : null}
        {family.length ? <li>{t('passing.family', { names: names(family) })}</li> : null}
        {friends.length ? <li>{t('passing.friends', { names: names(friends) })}</li> : null}
        {family.length || friends.length ? <li className="muted small">{t('morale.grief')}</li> : null}
      </ul>
      <div className="passing-more"><button type="button" className="btn tiny" onClick={onStory}>{t('grave.story')}</button></div>
    </article>
  )
}
