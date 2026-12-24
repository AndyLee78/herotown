import { ChevronLeft, Hourglass, Swords } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { GameState } from '../../core'
import type { Grave } from '../../core/game'
import { isOpen } from '../../core/unlocks'
import { Chronicle, GraveFace } from './heroScreens'
import { Chip } from './kit'
import { DeedProgress, TitleBadges, TitleChips } from './titleBadges'

export type HallView = 'legends' | 'graves'
type Choose = (id: string | null) => void

// Everyone who died, latest first. It stood under the hero list until 2026-12-24;
// now it is the hall of fame's second tab (Docs/legends.md). A tap tells their story.
export function Graveyard({ save, graveId, onGrave, onHero }: { save: GameState; graveId: string | null; onGrave: Choose; onHero: (id: string) => void }) {
  const { t } = useTranslation()
  const chosen = save.graveyard.find((grave) => grave.id === graveId)
  if (chosen) return <GraveStory key={chosen.id} save={save} grave={chosen} onGrave={onGrave} onHero={onHero} />
  if (save.graveyard.length === 0) return <p className="empty">{t('empty.graveyard')}</p>
  return (
    <ul className="plain">
      {[...save.graveyard].reverse().map((grave) => (
        <li key={grave.id}>
          <button type="button" className={grave.legend ? 'grave grave-open legend' : 'grave grave-open'} onClick={() => onGrave(grave.id)}>
            <GraveFace grave={grave} />
            <span className="hero-row-body">
              <TitleChips hero={grave} />
              <strong>{fullName(grave)}</strong>
              <GraveChips grave={grave} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

const fullName = (grave: Grave) => `${grave.name}${grave.family ? ` · ${grave.family}` : ''}${grave.nickname ? ` 「${grave.nickname}」` : ''}`

function GraveChips({ grave, full = false }: { grave: Grave; full?: boolean }) {
  const { t } = useTranslation()
  return (
    <span className="chips">
      <Chip tone="info">{t(`class.${grave.classId}`)}</Chip>
      <Chip>{t('ui.level', { level: grave.level })}</Chip>
      {full && grave.gender ? <Chip>{t(`gender.${grave.gender}`)}</Chip> : null}
      {grave.year != null ? <Chip>{t('family.year', { year: grave.year })}</Chip> : null}
      {grave.age != null ? <Chip>{t('hero.age', { age: grave.age })}</Chip> : null}
      {grave.cause ? (
        <Chip tone={grave.cause === 'battle' ? 'bad' : 'warn'}>
          {grave.cause === 'battle' ? <Swords size={12} /> : <Hourglass size={12} />}
          {t(`family.cause.${grave.cause}`)}
        </Chip>
      ) : null}
    </span>
  )
}

function GraveStory({ save, grave, onGrave, onHero }: { save: GameState; grave: Grave; onGrave: Choose; onHero: (id: string) => void }) {
  const { t } = useTranslation()
  const cause = t(`family.cause.${grave.cause ?? 'oldAge'}`)
  const ending = grave.age != null && grave.cause ? t('grave.ended', { age: grave.age, cause }) : t('grave.endedPlain')
  return (
    <div className="column">
      <div><button type="button" className="btn small" onClick={() => onGrave(null)}><ChevronLeft size={16} aria-hidden="true" /> {t('grave.back')}</button></div>
      <section className={grave.legend ? 'grave legend' : 'grave'}>
        <GraveFace grave={grave} />
        <span className="hero-row-body">
          <strong>{fullName(grave)}</strong>
          <GraveChips grave={grave} full />
        </span>
      </section>
      {grave.personality && isOpen(save, 'morale') ? (
        <p className="grave-mind"><Chip tone="info">{t(`personality.names.${grave.personality}`)}</Chip><span className="muted">{t(`personality.descriptions.${grave.personality}`)}</span></p>
      ) : null}
      <section className="card column">
        <Kin save={save} label={t('family.parents')} ids={grave.parents ?? []} onGrave={onGrave} onHero={onHero} />
        <Kin save={save} label={t('family.spouse')} ids={grave.spouseId ? [grave.spouseId] : []} onGrave={onGrave} onHero={onHero} />
        <Kin save={save} label={t('grave.friends')} ids={grave.friends ?? []} onGrave={onGrave} onHero={onHero} />
      </section>
      <Chronicle hero={grave} heading={t('grave.heading')} ending={{ at: grave.diedAt, text: ending }} />
      {grave.chronicle?.length ? null : <p className="muted">{t('grave.noStory')}</p>}
      {grave.titles?.length ? <div><TitleBadges hero={grave} /></div> : null}
      <details className="card">
        <summary>{t('grave.clears', { count: grave.clears.length })}</summary>
        {grave.clears.length ? <span className="chips">{grave.clears.map((id) => <Chip key={id}>{t(`dungeon.${id}.name`, { defaultValue: id })}</Chip>)}</span> : <p className="muted">{t('family.noClears')}</p>}
      </details>
      {grave.deeds ? <DeedProgress hero={grave} /> : null}
    </div>
  )
}

// Names on the stone: the living open their hero screen, the dead their own stone.
function Kin({ save, label, ids, onGrave, onHero }: { save: GameState; label: string; ids: string[]; onGrave: Choose; onHero: (id: string) => void }) {
  const { t } = useTranslation()
  const living = [...save.roster, ...save.retirees.map(({ hero }) => hero)]
  const people = ids.flatMap((id): { id: string; name: string; note: string; go: (() => void) | null }[] => {
    const alive = living.find((hero) => hero.id === id)
    if (alive) return [{ id, name: alive.nickname ?? alive.name, note: '', go: () => onHero(id) }]
    const dead = save.graveyard.find((entry) => entry.id === id)
    if (dead) return [{ id, name: dead.nickname ?? dead.name, note: ` (${t('family.stone')})`, go: () => onGrave(id) }]
    const left = save.departed?.find((entry) => entry.id === id)
    return left ? [{ id, name: left.name, note: ` (${t('family.left')})`, go: null }] : []
  })
  return (
    <p className="line">
      <span className="muted">{label}</span>
      {people.length === 0 ? <span className="muted">{t('grave.unknown')}</span> : null}
      <span className="chips">
        {people.map(({ id, name, note, go }) => go
          ? <button key={id} type="button" className="chip" onClick={go}>{name}{note}</button>
          : <Chip key={id}>{name}{note}</Chip>)}
      </span>
    </p>
  )
}
