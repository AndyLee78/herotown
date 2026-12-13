import { ChapterProgress } from './chapterCard'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { GameState } from '../../core/game'
import { dungeonOfBeat, loreArchive, slayersOf, STORY_DUNGEONS, type LoreBeat } from '../../core/lore'
import { personalityOf } from '../../core/personality'
import { isChild } from '../../core/hero'
import type { Hero } from '../../core/types'
import { UiIcon } from './icons'
import { Portrait, Window } from './kit'

// The village's story (Docs/lore.md): the elder and a hero speaking in turn.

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

function useNames() {
  const { i18n } = useTranslation()
  return (heroes: Hero[]) => heroes.slice(0, 3).map((hero) => hero.nickname ?? hero.name).join(i18n.language === 'ko' ? '·' : i18n.language === 'ja' ? '、' : ', ')
}

// The lines of one beat, for the window and the archive alike.
function BeatLines({ save, beat, withReply = true }: { save: GameState; beat: LoreBeat; withReply?: boolean }) {
  const { t } = useTranslation()
  const names = useNames()
  const elder = t('lore.elder')
  if (beat === 'cave.before') {
    const hero = save.roster.find((entry) => !isChild(entry) && entry.condition !== 'dead')
    return <>
      <Line speaker={elder} text={t('lore.before.lines.0')} />
      <Line speaker={elder} text={t('lore.before.lines.1')} />
      {withReply && hero ? <Line speaker={hero.nickname ?? hero.name} hero={hero} text={t(`lore.before.reply.${personalityOf(hero)}`)} /> : null}
    </>
  }
  const dungeonId = dungeonOfBeat(beat)!
  const slayers = slayersOf(save, dungeonId)
  const lead = slayers[0]
  const reply = STORY_DUNGEONS.indexOf(dungeonId) % 3
  return <>
    <Line speaker={elder} text={t(`lore.clear.${dungeonId}.lines.0`, { names: names(slayers) })} />
    {withReply && lead ? <Line speaker={lead.nickname ?? lead.name} hero={lead} text={t(`lore.replies.${personalityOf(lead)}.${reply}`)} /> : null}
    <Line speaker={elder} text={t(`lore.clear.${dungeonId}.lines.1`)} />
  </>
}

function beatTitle(t: (key: string) => string, beat: LoreBeat): string {
  const dungeonId = dungeonOfBeat(beat)
  return dungeonId ? t(`lore.clear.${dungeonId}.title`) : t('lore.before.title')
}

export function StoryWindow({ save, beat, onGo, onClose }: { save: GameState; beat: LoreBeat; onGo: () => void; onClose: () => void }) {
  const { t } = useTranslation()
  return (
    <Window title={beatTitle(t, beat)} onClose={onClose} small>
      <div className="column lore">
        <BeatLines save={save} beat={beat} />
        {beat === 'cave.before' ? (
          <>
            <p className="muted">{t('lore.before.hint')}</p>
            <div className="row">
              <button type="button" className="btn" onClick={onClose}>{t('lore.before.later')}</button>
              <button type="button" className="btn primary" onClick={onGo}>{t('lore.before.go')}</button>
            </div>
          </>
        ) : (
          <div className="row">
            <button type="button" className="btn primary" onClick={onClose}>{t('lore.ok')}</button>
          </div>
        )}
      </div>
    </Window>
  )
}

// Every beat told so far, to read again (Docs/lore.md).
export function LoreArchive({ save, onClose }: { save: GameState; onClose: () => void }) {
  const { t } = useTranslation()
  const beats = loreArchive(save)
  const [openBeat, setOpenBeat] = useState<LoreBeat | null>(beats[beats.length - 1] ?? null)
  return (
    <Window title={t('lore.archive')} onClose={onClose} small>
      <div className="column lore">
        <ChapterProgress save={save} />
        <p className="muted">{t('lore.archiveLead')}</p>
        {beats.length === 0 ? <p className="muted">{t('lore.archiveEmpty')}</p> : null}
        {beats.map((beat, index) => (
          <details key={beat} className="fold lore-entry" open={openBeat === beat} onToggle={(event) => { if ((event.currentTarget as HTMLDetailsElement).open) setOpenBeat(beat) }}>
            <summary><span className="lore-index">{index + 1}</span> {beatTitle(t, beat)}</summary>
            <div className="column lore">
              <BeatLines save={save} beat={beat} />
            </div>
          </details>
        ))}
        {beats.length > 0 && beats.length <= STORY_DUNGEONS.length ? <p className="muted">{t('lore.next')}</p> : null}
      </div>
    </Window>
  )
}

// A rumour about an uncleared dungeon on the story's path (Docs/lore.md).
export function DungeonRumor({ dungeonId, cleared }: { dungeonId: string; cleared: boolean }) {
  const { t } = useTranslation()
  if (cleared || !(STORY_DUNGEONS as readonly string[]).includes(dungeonId)) return null
  return <p className="lore-rumor"><strong>{t('lore.rumorLabel')}</strong> {t(`lore.clear.${dungeonId}.rumor`)}</p>
}
