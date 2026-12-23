import { Hourglass, Swords } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { GameState } from '../../core'
import { GraveFace } from './heroScreens'
import { Chip } from './kit'
import { TitleBadges } from './titleBadges'

export type HallView = 'legends' | 'graves'

// Everyone who died, latest first. It stood under the hero list until 2026-12-24;
// now it is the hall of fame's second tab (Docs/legends.md).
export function Graveyard({ save }: { save: GameState }) {
  const { t } = useTranslation()
  if (save.graveyard.length === 0) return <p className="empty">{t('empty.graveyard')}</p>
  return (
    <ul className="plain">
      {[...save.graveyard].reverse().map((grave) => (
        <li key={grave.id} className={grave.legend ? 'grave legend' : 'grave'}>
          <GraveFace grave={grave} />
          <span className="hero-row-body">
            <TitleBadges hero={grave} />
            <strong>{grave.family ? `${grave.name} · ${grave.family}` : grave.name}</strong>
            <span className="chips">
              <Chip tone="info">{t(`class.${grave.classId}`)}</Chip>
              <Chip>{t('ui.level', { level: grave.level })}</Chip>
              {grave.year != null ? <Chip>{t('family.year', { year: grave.year })}</Chip> : null}
              {grave.age != null ? <Chip>{t('hero.age', { age: grave.age })}</Chip> : null}
              {grave.cause ? (
                <Chip tone={grave.cause === 'battle' ? 'bad' : 'warn'}>
                  {grave.cause === 'battle' ? <Swords size={12} /> : <Hourglass size={12} />}
                  {t(`family.cause.${grave.cause}`)}
                </Chip>
              ) : null}
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
}
