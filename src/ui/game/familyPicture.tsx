import { Download, Share2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { familyPicture, type GameState } from '../../core'
import { canShareImage, inApp, saveImage, shareImage } from '../nativeApp'
import { play } from '../sound'
import { CREST_SHIELD, crestGlyph } from './houseScreens'
import { Window } from './kit'

// The picture of a family, to keep or to show around (Docs/generations.md, 2026-12-26).

const ADDRESS = 'andylee78.github.io/herotown'
const FILE = 'herotown-family.jpg'

export function FamilyPictureButton({ save, family, small = false }: { save: GameState; family: string; small?: boolean }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  // Nobody left in town to stand for the family: nothing to draw.
  const ready = useMemo(() => familyPicture(save, family) != null, [save, family])
  if (!ready) return null
  return (
    <>
      <button type="button" className={small ? 'btn tiny gold' : 'btn small gold'} onClick={() => { play('open'); setOpen(true) }}>{t('familyPicture.open')}</button>
      {open ? createPortal(<PictureWindow save={save} family={family} onClose={() => { play('close'); setOpen(false) }} />, document.body) : null}
    </>
  )
}

type Drawn = { url: string; file: File }

function PictureWindow({ save, family, onClose }: { save: GameState; family: string; onClose: () => void }) {
  const { t, i18n } = useTranslation()
  // The game goes on behind the window; the picture stays as it was when opened.
  const [still] = useState(save)
  const [leadId, setLead] = useState<string>()
  const [drawn, setDrawn] = useState<Drawn | 'failed' | null>(null)
  const [note, setNote] = useState<'saved' | 'failed' | null>(null)
  const picture = useMemo(() => familyPicture(still, family, leadId), [still, family, leadId])

  useEffect(() => {
    if (!picture) return
    let stale = false
    let url = ''
    setDrawn(null)
    setNote(null)
    const facts = [
      t('familyPicture.people', { count: picture.people }),
      picture.legends.length > 0 ? t('familyPicture.legends', { count: picture.legends.length }) : null,
      picture.house ? t('familyPicture.line', { line: t(`bloodline.${picture.house.bloodline}.name`) }) : null,
      picture.best ? t('familyPicture.best', { dungeon: t(`dungeon.${picture.best}.name`) }) : null,
    ].filter((fact): fact is string => fact != null)
    void (async () => {
      const { drawFamilyPicture } = await import('../voxel/familyPicture')
      if (stale) return
      const canvas = await drawFamilyPicture(picture, {
        title: t('houses.houseOf', { name: picture.name }),
        headline: picture.generations > 1 ? t('familyPicture.headline', { number: picture.generations }) : t('familyPicture.first'),
        facts,
        motto: t('familyPicture.motto'),
        address: `HeroTown · ${ADDRESS}`,
        row: (number) => t('familyPicture.row', { number }),
        more: (count) => `+${count}`,
      }, picture.house ? { shield: CREST_SHIELD, glyph: crestGlyph(picture.house.crest) } : undefined)
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92))
      if (!blob) throw new Error('no picture')
      if (stale) return
      url = URL.createObjectURL(blob)
      setDrawn({ url, file: new File([blob], FILE, { type: 'image/jpeg' }) })
    })().catch(() => { if (!stale) setDrawn('failed') })
    return () => {
      stale = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [picture, t, i18n.language])

  if (!picture) return null
  const done = drawn && drawn !== 'failed' ? drawn : null
  const share = async () => {
    if (!done) return
    setNote(await shareImage(done.file) ? null : 'failed')
  }
  return (
    <Window title={t('familyPicture.title')} onClose={onClose} small>
      <div className="column family-picture">
        {picture.leads.length > 1 ? (
          <label className="line">
            <span>{t('familyPicture.lead')}</span>
            <select value={picture.lead} onChange={(event) => setLead(event.target.value)}>
              {picture.leads.map((hero) => <option key={hero.id} value={hero.id}>{hero.name} ({t('ui.level', { level: hero.level })})</option>)}
            </select>
          </label>
        ) : null}
        <div className="family-picture-frame" aria-busy={drawn == null}>
          {done ? <img src={done.url} alt={t('familyPicture.alt', { name: picture.name, number: picture.generations })} /> : <p className="muted">{t(drawn === 'failed' ? 'familyPicture.failed' : 'familyPicture.drawing')}</p>}
        </div>
        <div className="actions">
          {/* The app hands the picture to Android's share sheet, which also saves it. */}
          {inApp ? null : <button type="button" className={canShareImage ? 'btn' : 'btn gold'} disabled={!done} onClick={() => { if (done) { saveImage(done.url, FILE); setNote('saved') } }}><Download size={16} aria-hidden="true" /> {t('familyPicture.save')}</button>}
          {canShareImage ? <button type="button" className="btn gold" disabled={!done} onClick={() => void share()}><Share2 size={16} aria-hidden="true" /> {t('familyPicture.share')}</button> : null}
        </div>
        {note ? <p className="muted small" role="status">{t(note === 'saved' ? 'familyPicture.saved' : 'familyPicture.shareFailed')}</p> : null}
      </div>
    </Window>
  )
}
