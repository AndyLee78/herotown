import { xpToNext } from '../../core/hero'
import { strainChance } from '../../core/dungeon'
import { atLevelCap } from '../../core/growth'
import type { TFunction } from 'i18next'
import { Award, Crown, Flower2, Gem, Hexagon, Shield, Ticket, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useState, type ReactNode, useRef, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { ESSENCES, classList, lifeRules, lowMorale, moraleOf, moraleRules, type GameState, type Gear, type Hero, type LogEntry, type VaultKey } from '../../core'
import { gameNow, subscribeGameClock } from '../clock'
import { ResourceIcon, type ResourceKind } from './icons'
import { splitOrder } from '../../core/gear'

const HeroPortrait = lazy(() => import('../VillageView').then((mod) => ({ default: mod.HeroPortrait })))

// A phone held sideways: little height, so long lists start folded (2026-12-31).
// The same words as the stylesheet's own rule.
const SIDEWAYS = '(orientation: landscape) and (max-height: 500px)'
const watchSideways = (changed: () => void) => {
  const query = window.matchMedia(SIDEWAYS)
  query.addEventListener('change', changed)
  return () => query.removeEventListener('change', changed)
}
export const useSideways = () => useSyncExternalStore(watchSideways, () => window.matchMedia(SIDEWAYS).matches)

export function HeroXp({ hero, detailed = false }: { hero: Hero; detailed?: boolean }) {
  const { t } = useTranslation()
  // At the potential's limit there is nothing more to fill (2026-12-01).
  if (atLevelCap(hero)) {
    return <span className={detailed ? 'hero-xp' : 'hero-xp fatigue'}>
      <Bar value={1} max={1} tone="good" />
      <span className="muted">{t('hero.xpMax')}</span>
    </span>
  }
  const max = xpToNext(hero.level)
  const value = Math.max(0, Math.min(max, hero.xp))
  const total = t('storage.xp', { xp: hero.xp, max })
  return <span className={detailed ? 'hero-xp' : 'hero-xp fatigue'} title={total}>
    <span role="progressbar" aria-label={t('storage.xpLabel')} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} aria-valuetext={total}>
      <Bar value={hero.xp} max={max} tone="info" />
    </span>
    <span className="muted">{detailed ? total : t('storage.xpPercent', { percent: Math.floor(value * 100 / max) })}</span>
  </span>
}

export function Portrait({ hero, large = false }: { hero: Hero; large?: boolean }) {
  return (
    <span className={large ? 'portrait large' : 'portrait'}>
      <Suspense fallback={null}>
        <HeroPortrait hero={hero} />
      </Suspense>
    </span>
  )
}

export function MoraleBar({ hero }: { hero: Hero }) {
  const { t } = useTranslation()
  const morale = moraleOf(hero)
  const low = lowMorale(hero)
  const high = morale >= moraleRules.high
  return (
    <span className="morale-meter">
      <span className="fatigue">
        <Bar value={morale} max={100} tone={low ? 'bad' : high ? 'good' : 'info'} />
        <span className="muted">{t('morale.value', { value: Math.floor(morale) })}</span>
      </span>
      {low ? <Chip tone="bad">{t('morale.low', { percent: moraleRules.lowPenalty * 100 })}</Chip> : null}
      {high ? <Chip tone="good">{t('morale.high', { percent: moraleRules.highAttack * 100 })}</Chip> : null}
    </span>
  )
}

export function SchoolInfo({ hero }: { hero: Hero }) {
  const { t } = useTranslation()
  const plan = hero.school
  return <span className="muted">{plan ? t('school.plan', {
    career: plan.career ? t(`class.${plan.career}`) : t('school.noCareer', { name: t(`class.${hero.classId}`) }),
  }) : t('school.notEnrolled')}</span>
}

// A framed game window: wooden title bar, close button, scrolling body.
export function Window({ title, icon, onClose, children, footer, small = false }: { title: string; icon?: ReactNode; onClose?: () => void; children: ReactNode; footer?: ReactNode; small?: boolean }) {
  const { t } = useTranslation()
  // A new screen starts at its top, not where the last one was scrolled (UX pass 2026-11-30).
  const body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0
  }, [title])
  useEffect(() => {
    if (!onClose) {
      return
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="backdrop" onPointerDown={(event) => event.target === event.currentTarget && onClose?.()}>
      <section className={small ? 'window small' : 'window'} role="dialog" aria-modal="true" aria-label={title}>
        <header className="window-head">
          {icon ? <span className="window-icon">{icon}</span> : null}
          <h2>{title}</h2>
          {onClose ? (
            <button type="button" className="close" onClick={onClose} aria-label={t('action.close')}>
              <X size={22} strokeWidth={3} />
            </button>
          ) : null}
        </header>
        <div className="window-body" ref={body}>{children}</div>
        {/* Tabs that stay at the window's foot while the body scrolls. */}
        {footer ? <nav className="window-foot">{footer}</nav> : null}
      </section>
    </div>
  )
}

export function Res({ kind, amount, short = false, light = false }: { kind: ResourceKind; amount: number | string; short?: boolean; light?: boolean }) {
  return (
    <span className={['res', light ? 'light' : '', short ? 'short' : ''].filter(Boolean).join(' ')}>
      <ResourceIcon kind={kind} size={light ? 18 : 24} />
      <span>{amount}</span>
    </span>
  )
}

type Cost = Partial<Record<'gold' | 'wood' | 'stone' | 'iron' | 'bone' | 'herb' | 'crystal' | VaultKey, number>>
export const vaultKinds = [...ESSENCES, 'abyss', 'scale', 'crown', 'core', 'valor', 'token', 'lethe'] as const
const vaultIcons = { scale: Shield, crown: Crown, core: Hexagon, valor: Award, token: Ticket, lethe: Flower2 }

export function VaultAmount({ kind, amount, short = false }: { kind: VaultKey; amount: number | string; short?: boolean }) {
  const { t } = useTranslation()
  const Icon = kind in vaultIcons ? vaultIcons[kind as keyof typeof vaultIcons] : Gem
  return <span className={`chip vault-${kind}${short ? ' short' : ''}`}><Icon size={14} aria-hidden="true" />{t(`vault.${kind}`)} {amount}</span>
}

function isVaultKind(kind: ResourceKind | VaultKey): kind is VaultKey {
  return vaultKinds.some((key) => key === kind)
}

function costParts(cost: Cost, save: GameState): [ResourceKind | VaultKey, number, number][] {
  return [
    ['gold', cost.gold ?? 0, save.gold],
    ['wood', cost.wood ?? 0, save.materials.wood],
    ['stone', cost.stone ?? 0, save.materials.stone],
    ['iron', cost.iron ?? 0, save.materials.iron],
    ['bone', cost.bone ?? 0, save.materials.bone],
    ['herb', cost.herb ?? 0, save.materials.herb],
    ['crystal', cost.crystal ?? 0, save.materials.crystal],
    ...vaultKinds.map((kind): [VaultKey, number, number] => [kind, cost[kind] ?? 0, save.vault[kind]]),
  ]
}

export function CostList({ cost, save }: { cost: Cost; save: GameState }) {
  return (
    <span className="cost">
      {costParts(cost, save)
        .filter(([, amount]) => amount > 0)
        .map(([kind, amount, have]) => isVaultKind(kind) ? (
          <VaultAmount key={kind} kind={kind} amount={amount} short={have < amount} />
        ) : (
          <Res key={kind} kind={kind} amount={amount} short={have < amount} light />
        ))}
    </span>
  )
}

export function affordable(cost: Cost, save: GameState): boolean {
  return costParts(cost, save).every(([, amount, have]) => have >= amount)
}

// Whether a cost takes anything from the vault: essences, shards, spoils.
export function takesVault(cost: Cost): boolean {
  return vaultKinds.some((kind) => (cost[kind] ?? 0) > 0)
}

export function VaultCost({ cost }: { cost: Cost }) {
  return <>{vaultKinds.map((kind) => (cost[kind] ? <VaultAmount key={kind} kind={kind} amount={cost[kind]} /> : null))}</>
}

// Asks once more before rare materials are spent: a day's essences went with
// one tap, and the player thought they had vanished (Docs/smith.md, 2026-12-14).
export function RareConfirm({ cost, save, note, yes, disabled = false, onYes, onNo }: {
  cost: Cost; save: GameState; note: string; yes: string; disabled?: boolean; onYes: () => void; onNo: () => void
}) {
  const { t } = useTranslation()
  return (
    <div className="column rare-confirm" role="group" aria-label={t('rareCost.ask')}>
      <strong>{t('rareCost.ask')}</strong>
      <span className="chips">
        {vaultKinds.map((kind) => (cost[kind] ? <VaultAmount key={kind} kind={kind} amount={`${save.vault[kind]} → ${save.vault[kind] - cost[kind]}`} /> : null))}
      </span>
      <span className="muted small">{note}</span>
      <div className="chips">
        <button type="button" className="btn primary small" disabled={disabled || !affordable(cost, save)} onClick={onYes}>{yes}</button>
        <button type="button" className="btn small" onClick={onNo}>{t('ui.cancel')}</button>
      </div>
    </div>
  )
}

export function Bar({ value, max, tone = 'good' }: { value: number; max: number; tone?: 'good' | 'warn' | 'bad' | 'info' }) {
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0
  return (
    <span className={`bar ${tone}`} role="presentation">
      <span style={{ width: `${ratio * 100}%` }} />
    </span>
  )
}

export function Chip({ children, tone }: { children: ReactNode; tone?: 'good' | 'warn' | 'bad' | 'info' }) {
  return <span className={tone ? `chip ${tone}` : 'chip'}>{children}</span>
}

export function useNow(active: boolean): number {
  const [now, setNow] = useState(gameNow())
  useEffect(() => {
    if (!active) {
      return
    }
    const pull = () => setNow(gameNow())
    const timer = window.setInterval(pull, 1000)
    const unsubscribe = subscribeGameClock(pull)
    return () => {
      window.clearInterval(timer)
      unsubscribe()
    }
  }, [active])
  return now
}

// Why a hero's gear cannot change now, and for how long; null when it can.
// Only an expedition locks it (core gearLocked, 2026-12-13).
export function useGearWait(save: GameState): (heroId: string) => string | null {
  const { t } = useTranslation()
  const now = useNow(save.expeditions.length > 0)
  return (heroId) => {
    const trip = save.expeditions.find((entry) => entry.heroIds.includes(heroId))
    return trip ? t('tavern.busy.expedition', { time: waitLabel(trip.returnAt - now) }) : null
  }
}

export function GearWait({ save, heroId }: { save: GameState; heroId: string }) {
  const { t } = useTranslation()
  const wait = useGearWait(save)(heroId)
  return wait ? <p className="muted small">{wait} · {t('storage.away')}</p> : null
}

export function waitLabel(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}` : `${minutes}:${String(seconds).padStart(2, '0')}`
}

// Same rule as core: only wounds ask before leaving; fatigue just weakens (Docs/fatigue.md).
export function needsWarning(hero: Hero): boolean {
  return hero.condition === 'injured' || hero.condition === 'critical'
}

export function fatigueTone(hero: Hero): 'good' | 'warn' | 'bad' {
  return hero.fatigue >= lifeRules.fatigue.exhaustedAt ? 'bad' : hero.fatigue >= lifeRules.fatigue.tiredAt ? 'warn' : 'good'
}

export function conditionTone(hero: Hero): 'good' | 'warn' | 'bad' | undefined {
  if (hero.condition === 'healthy') return 'good'
  if (hero.condition === 'fatigued') return 'warn'
  return 'bad'
}

export function fatigueText(t: TFunction, hero: Hero): string {
  const penalty =
    hero.fatigue >= lifeRules.fatigue.exhaustedAt
      ? lifeRules.fatigue.exhaustedPenalty
      : hero.fatigue >= lifeRules.fatigue.tiredAt
        ? lifeRules.fatigue.tiredPenalty
        : 0
  const fatigue = Math.round(hero.fatigue)
  // Going out exhausted may hurt (Docs/fatigue.md, 2026-12-10).
  const chance = Math.round(strainChance(hero.fatigue) * 100)
  if (chance > 0) return t('hero.fatigueStrain', { fatigue, percent: Math.round(penalty * 100), chance })
  return penalty > 0 ? t('hero.fatigueEffect', { fatigue, percent: Math.round(penalty * 100) }) : t('hero.fatigue', { fatigue })
}

export function recoveryText(t: TFunction, hero: Hero, now: number): string | null {
  if (hero.condition !== 'injured' && hero.condition !== 'critical') {
    return null
  }
  const hours = Math.max(0, Math.ceil(((hero.recoverAt ?? now) - now) / 3_600_000))
  return t('hero.recoverIn', { condition: t(`condition.${hero.condition}`), hours })
}

export function itemLabel(t: TFunction, item: Gear, fallback: Hero['classId'], heirBonus = 0): string {
  const owner = item.id.split('.')[0] ?? fallback
  const classes: string[] = classList.map(({ id }) => id)
  const classId = classes.includes(owner) ? owner : fallback
  // Uniques go by their own name (Docs/identity.md 5c).
  const name = item.unique ? t(`unique.${item.unique}`) : item.recipeId === 'starter' ? t(`gear.${classId}.${item.slot}`) : recipeLabel(t, item.recipeId, item.type)
  const extra = [
    t(`grade.${item.grade}`),
    item.element ? t(`element.${item.element}`) : '',
    item.enhance > 0 ? `+${item.enhance}` : '',
  ].filter(Boolean)
  const heirloom = item.heirloom
  const title = heirloom ? t('heirloom.name', { owner: heirloom.family ?? heirloom.ownerName, item: name }) : name
  if (heirloom) extra.push(t('heirloom.generation', { count: heirloom.generations }))
  if (heirBonus > 0) extra.push(t('heirloom.bonus', { percent: Math.round(heirBonus * 100) }))
  return `${title} (${extra.join(', ')})`
}

export function recipeLabel(t: TFunction, order: string, gearType?: Gear['type']): string {
  const { recipeId, type } = splitOrder(order)
  const kind = gearType ?? type
  return kind ? t('gearDetail.typed', {
    material: t(`gearDetail.material.${recipeId.split('.')[0]}`),
    type: t(`gearDetail.type.${kind}`),
  }) : t(`item.${recipeId}`)
}

export function gearGradeClass(grade: string, fallback?: string) {
  return grade === 'epic' || grade === 'legend' ? `gear-grade-${grade}` : fallback
}

export function gearNameClass(item: Gear) {
  return item.unique ? 'gear-unique' : gearGradeClass(item.grade)
}

export function formatEntry(t: TFunction, entry: LogEntry): string {
  const potion = entry.params.potion
  const refs = entry.params.refs
  const summoned =
    typeof refs === 'string' && refs.length > 0
      ? refs
          .split(',')
          .map((id) => t(`enemy.${id.trim()}`))
          .join(', ')
      : ''
  const line = t(entry.key, {
    ...entry.params,
    actor: labelFrom(t, entry.params, 'actor'),
    target: labelFrom(t, entry.params, 'target'),
    potion: typeof potion === 'string' ? t(`potion.${potion}`) : potion,
    ordeal: typeof entry.params.ordeal === 'string' ? t(`ordeal.${entry.params.ordeal}.name`) : entry.params.ordeal,
    ultimate: typeof entry.params.ultimate === 'string' ? t(`ultimate.name.${entry.params.ultimate}`) : entry.params.ultimate,
    summoned,
  })
  return typeof entry.params.absorbed === 'number' && entry.params.absorbed > 0
    ? `${line} ${t('identity.absorbed', { amount: entry.params.absorbed })}`
    : line
}

function labelFrom(t: TFunction, params: LogEntry['params'], prefix: 'actor' | 'target'): string {
  const name = params[`${prefix}Name`]
  if (typeof name === 'string') {
    return name
  }
  const key = params[`${prefix}Key`]
  if (typeof key === 'string') {
    return t('unit.indexed', { name: t(key), index: params[`${prefix}Index`] })
  }
  return ''
}

export function clampPercent(value: string): number {
  const parsed = Number.parseInt(value, 10)
  return Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : 0
}
