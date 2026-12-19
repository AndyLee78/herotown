import { useTranslation } from 'react-i18next'
import { MARKET_MATERIALS, busyHeroIds, canDeploy, endgameRules, warned, type GameAction, type GameState } from '../../core'
import { Chip, Res, VaultAmount, waitLabel } from './kit'
import { invasionTest, twoFronts } from '../../core/invasion'
import { testThreats } from '../../core/intel'

export function InvasionCard({ save, now, onAction }: { save: GameState; now: number; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const invasion = save.invasion
  if (!invasion) return null
  const rules = endgameRules.invasion
  const warning = warned(save, now)
  const busy = busyHeroIds(save)
  const ready = new Set(save.roster.filter((hero) => canDeploy(hero) && hero.condition !== 'critical' && !busy.has(hero.id)).map(({ id }) => id))
  const selected = invasion.defenders.filter((id) => save.presets.some((preset) => preset.id === id))
  const south = (invasion.defendersB ?? []).filter((id) => save.presets.some((preset) => preset.id === id))
  const split = twoFronts(invasion)
  // Folded to its title and the time left; the rest took up the town screen (2026-12-20).
  return <details className={warning ? 'card invasion-card invasion-warning' : 'card invasion-card'}>
    <summary>
      <strong>{t('invasion.title')}</strong>
      <Chip tone={warning ? 'bad' : 'info'}>{t('invasion.next', { time: waitLabel(invasion.nextAt - now) })}</Chip>
    </summary>
    <div className="column">
    {warning ? <div className="chips"><Chip tone="bad">{t('invasion.warning')}</Chip></div> : null}
    {/* Told days ahead, so the village can prepare (Docs/combat-depth.md 5). */}
    <span className="banner warn">{t('invasion.leaderTest', { tests: testThreats(invasionTest(invasion.count)).map((id) => t(`intel.threat.${id}.name`)).join(' · ') })}</span>
    {split ? <span className="banner warn">{t('invasion.twoFronts')}</span> : null}
    <strong>{split ? t('invasion.east') : null}{t('invasion.defenders', { used: selected.length, max: rules.maxDefenders })}</strong>
    <div className="invasion-parties">
      {save.presets.map((preset, index) => {
        const checked = selected.includes(preset.id)
        const home = preset.slots.filter(({ id }) => ready.has(id)).length
        return <label className="invasion-party" key={preset.id}>
          <input type="checkbox" checked={checked} disabled={!checked && selected.length >= rules.maxDefenders}
            onChange={() => onAction({ type: 'defend', presetIds: checked ? selected.filter((id) => id !== preset.id) : [...selected, preset.id] })} />
          <span>{t('battle.preset', { number: index + 1 })} · {t('invasion.home', { ready: home, total: preset.slots.length })}{south.includes(preset.id) ? ` · ${t('invasion.atSouth')}` : ''}</span>
        </label>
      })}
    </div>
    {selected.length === 0 ? <span className="muted">{t('invasion.fallback')}</span> : null}
    {split ? <>
      <strong>{t('invasion.south')}{t('invasion.defenders', { used: south.length, max: rules.maxDefenders })}</strong>
      <div className="invasion-parties">
        {save.presets.map((preset, index) => {
          const checked = south.includes(preset.id)
          const home = preset.slots.filter(({ id }) => ready.has(id)).length
          return <label className="invasion-party" key={preset.id}>
            <input type="checkbox" checked={checked} disabled={!checked && south.length >= rules.maxDefenders}
              onChange={() => onAction({ type: 'defend', front: 'b', presetIds: checked ? south.filter((id) => id !== preset.id) : [...south, preset.id] })} />
            <span>{t('battle.preset', { number: index + 1 })} · {t('invasion.home', { ready: home, total: preset.slots.length })}{selected.includes(preset.id) ? ` · ${t('invasion.atEast')}` : ''}</span>
          </label>
        })}
      </div>
      {south.length === 0 ? <span className="muted">{t('invasion.southFallback')}</span> : null}
    </> : null}
    <InvasionOutcome save={save} />
    </div>
  </details>
}

// The last invasion: held or not, how many waves, what it won or cost.
export function InvasionOutcome({ save }: { save: GameState }) {
  const { t } = useTranslation()
  const invasion = save.invasion
  const last = invasion?.last
  if (!invasion || !last) return null
  const rules = endgameRules.invasion
  return <div className="column">
    <div className="chips">
      <Chip tone={last.won ? 'good' : 'bad'}>{t(last.won ? 'invasion.won' : 'invasion.lost', { waves: last.waves, total: rules.waves.length })}</Chip>
      {last.fronts ? <Chip>{t('invasion.fronts', { east: t(last.fronts[0] ? 'invasion.held' : 'invasion.broken'), south: t(last.fronts[1] ? 'invasion.held' : 'invasion.broken') })}</Chip> : null}
      {last.won ? <VaultAmount kind="valor" amount={`+${rules.valor + rules.valorPer * Math.max(0, invasion.count - 1)}`} /> : null}
    </div>
    {last.lost ? <div className="chips">
      <Res kind="gold" amount={`−${last.lost.gold}`} light />
      {last.lost.materials ? MARKET_MATERIALS.map((kind) => {
        const amount = last.lost?.materials?.[kind] ?? 0
        return amount > 0 ? <Res key={kind} kind={kind} amount={`−${amount}`} light /> : null
      }) : <span>{t('invasion.materialLoss', { percent: rules.loss * 100 })}</span>}
    </div> : null}
  </div>
}

// A defence fought while the player was here: told on a card at the side
// until read (2026-12-18). One fought while away is in the absence report.
export function InvasionNews({ save, onAction, onOpen }: { save: GameState; onAction: (action: GameAction) => void; onOpen: () => void }) {
  const { t } = useTranslation()
  const last = save.invasion?.last
  if (!save.invasion?.news || !last) return null
  return <aside className={last.won ? 'proposal invasion-news' : 'proposal invasion-news lost'}>
    <strong>{t('invasion.newsTitle')}</strong>
    <p>{t(last.won ? 'invasion.newsWon' : 'invasion.newsLost')}</p>
    <InvasionOutcome save={save} />
    <div className="actions">
      <button type="button" className="btn small" onClick={() => { onAction({ type: 'heardInvasion' }); onOpen() }}>{t('invasion.newsOpen')}</button>
      <button type="button" className="btn primary small" onClick={() => onAction({ type: 'heardInvasion' })}>{t('invasion.newsOk')}</button>
    </div>
  </aside>
}
