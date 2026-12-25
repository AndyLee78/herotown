import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { GameState } from '../../core'
import type { Genes } from '../../core/genes'
import type { ClassId, Gender } from '../../core/types'
import { play } from '../sound'
import { GraveFace } from './heroScreens'

// A short opening for a brand new village (Docs/onboarding.md, 2026-12-26):
// heroes age, and only their blood goes on. Three taps, or one to skip.

const KEY = 'herotown.prologue'

type Face = { id: string; classId: ClassId; gender: Gender; age: number; genes: Genes }

const genes = (hair: string, skin: string, style: number, beard = false): Genes => ({ hair, skin, eye: '#3c6fa8', style, beard, height: 1, balding: false })
const red = genes('#a8352a', '#ecc39b', 0, true)
const blond = genes('#e0b85a', '#f7dcc0', 0)
const dark = genes('#2a2019', '#ab7149', 1)

const heroes = (age: number): Face[] => [
  { id: 'prologue-a', classId: 'warrior', gender: 'male', age, genes: red },
  { id: 'prologue-b', classId: 'mage', gender: 'female', age, genes: blond },
  { id: 'prologue-c', classId: 'archer', gender: 'male', age, genes: dark },
]

const SCENES: readonly { id: string; faces: Face[]; line?: boolean }[] = [
  { id: 'once', faces: heroes(30) },
  { id: 'faded', faces: heroes(74) },
  {
    id: 'blood',
    line: true,
    faces: [
      { id: 'prologue-1', classId: 'warrior', gender: 'male', age: 74, genes: red },
      { id: 'prologue-2', classId: 'warrior', gender: 'female', age: 32, genes: { ...red, beard: false } },
      { id: 'prologue-3', classId: 'warrior', gender: 'male', age: 8, genes: { ...red, beard: false, style: 1 } },
    ],
  },
]

export function prologueDue(save: GameState): boolean {
  if (save.roster.length || save.history.length || save.graveyard.length || save.retirees.length) return false
  try {
    return localStorage.getItem(KEY) !== String(save.seed)
  } catch {
    return true
  }
}

export function Prologue({ save, onDone }: { save: GameState; onDone: (meet: boolean) => void }) {
  const { t } = useTranslation()
  const [at, setAt] = useState(0)
  const scene = SCENES[at]!
  const last = at === SCENES.length - 1
  const finish = (meet: boolean) => {
    try {
      localStorage.setItem(KEY, String(save.seed))
    } catch {
      // Private mode can refuse storage; the opening then returns on the next visit.
    }
    onDone(meet)
  }
  return (
    <div className="prologue" role="dialog" aria-modal="true" aria-label={t('app.title')}>
      <button type="button" className="prologue-skip" onClick={() => { play('close'); finish(false) }}>{t('prologue.skip')}</button>
      <div className={`prologue-scene ${scene.id}`} key={scene.id}>
        <div className="prologue-faces">
          {scene.faces.map((face, index) => (
            <span key={face.id} style={{ animationDelay: `${index * 0.25}s` }}>
              {scene.line && index ? <i aria-hidden="true">›</i> : null}
              <GraveFace grave={face} />
            </span>
          ))}
        </div>
        <p aria-live="polite">{t(`prologue.${scene.id}`)}</p>
      </div>
      <div className="prologue-foot">
        <span className="prologue-dots" aria-hidden="true">{SCENES.map((entry, index) => <i key={entry.id} className={index === at ? 'on' : undefined} />)}</span>
        <button type="button" className="btn primary" autoFocus onClick={() => (last ? finish(true) : setAt(at + 1))}>{t(last ? 'prologue.go' : 'prologue.next')}</button>
      </div>
    </div>
  )
}
