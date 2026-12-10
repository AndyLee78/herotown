// The HUD's resources (2026-12-10): all in one row while they fit; on a
// narrow window only gold stays in the row and the rest open from a
// dropdown, instead of wrapping into a messy pile of chips.
import { ChevronDown, ChevronUp } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { GameState } from '../../core'
import { materialShown } from '../../core/unlocks'
import { Res } from './kit'
import { ResourceIcon } from './icons'

const MATERIALS = ['wood', 'stone', 'iron', 'bone', 'herb', 'crystal'] as const

export function HudResources({ save, extra }: { save: GameState; extra?: ReactNode }) {
  const { t } = useTranslation()
  const shown = MATERIALS.filter((kind) => materialShown(save, kind))
  const box = useRef<HTMLDivElement>(null)
  const measure = useRef<HTMLDivElement>(null)
  const [compact, setCompact] = useState(false)
  const [open, setOpen] = useState(false)
  // Compact when the full row would not fit in the space the HUD leaves.
  useLayoutEffect(() => {
    const check = () => {
      if (!box.current || !measure.current) return
      setCompact(measure.current.scrollWidth > box.current.clientWidth + 1)
    }
    check()
    const observer = new ResizeObserver(check)
    if (box.current) observer.observe(box.current)
    if (measure.current) observer.observe(measure.current)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (!compact) setOpen(false)
  }, [compact])
  // A tap anywhere else closes the dropdown.
  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false)
    }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [open])
  const materials = shown.map((kind) => <Res key={kind} kind={kind} amount={save.materials[kind]} />)
  return (
    <div className={compact ? 'resources compact' : 'resources'} ref={box}>
      {/* The full row, unseen, to know whether it fits. */}
      <div className="resources-measure" ref={measure} aria-hidden="true">
        <Res kind="gold" amount={save.gold} />
        {materials}
        {extra}
      </div>
      <Res kind="gold" amount={save.gold} />
      {compact ? (
        shown.length ? (
          <span className="res-more-wrap">
            <button type="button" className="res res-more" aria-expanded={open} aria-label={t('hud.materials')} onClick={() => setOpen(!open)}>
              <span className="res-more-icons">
                {shown.slice(0, 3).map((kind) => <ResourceIcon key={kind} kind={kind} size={18} />)}
              </span>
              {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {open ? <div className="res-drop" role="group" aria-label={t('hud.materials')}>{materials}</div> : null}
          </span>
        ) : null
      ) : materials}
      {extra}
    </div>
  )
}
