import { useTranslation } from 'react-i18next'
import { trinketNeeds, trinketOrdered, trinketUnlocked, type GameAction, type GameState } from '../../core'
import { trinketById } from '../../core/data'
import { gameNow } from '../clock'
import { Chip, CostList, affordable, itemLabel, useGearWait } from './kit'

// The magic workshop's fit card (2026-12-11), as the smith's: for each party,
// the trinkets its dungeon calls for. One in storage is worn at once; else
// the workshop makes one for that hero, worn as soon as it is done.
export function TrinketFitCard({ save, onAction }: { save: GameState; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const needs = trinketNeeds(save)
  const gearWait = useGearWait(save)
  const queueFull = save.magic != null && save.automation.queues.magic.length >= save.buildings.magic
  return (
    <section className="card column smith-fit">
      <strong>{t('magicFit.title')}</strong>
      <span className="muted">{t('magicFit.lead')}</span>
      {needs.length === 0 ? <span className="muted">{t('magicFit.none')}</span> : null}
      {/* What waits in storage first, as at the smith (2026-12-11). */}
      {needs.map(({ presetId, number, dungeonId, hero, trinketId, threat, stored }) => {
        const wait = gearWait(hero.id)
        const name = hero.nickname ?? hero.name
        const item = stored ? itemLabel(t, stored, hero.classId) : t(`item.trinket.${trinketId}`)
        const chips = (
          <span className="chips">
            <Chip>{t('battle.preset', { number })} · {t(`dungeon.${dungeonId}.name`)}</Chip>
            {threat ? <Chip tone="warn">{t('magicFit.threat', { threat: t(`intel.threat.${threat}.name`) })}</Chip> : null}
            {stored ? <Chip tone="good">{t('smithFit.inStash')}</Chip> : null}
            {wait ? <Chip tone="warn">{stored ? wait : t('smithFit.away')}</Chip> : null}
          </span>
        )
        if (stored) {
          return (
            <div className="smith-fit-row" key={`${presetId}-${hero.id}-${stored?.id ?? trinketId}`}>
              <div className="column grow">
                <span>{t('smithFit.row', { name, item })}</span>
                {chips}
              </div>
              <button type="button" className="btn primary small" disabled={wait != null}
                onClick={() => onAction({ type: 'equip', heroId: hero.id, gearId: stored.id })}>
                {t('smithFit.wear')}
              </button>
            </div>
          )
        }
        const trinket = trinketId ? trinketById(trinketId) : undefined
        if (!trinket || !trinketId) return null
        const cost = { gold: trinket.gold, crystal: trinket.crystal }
        const locked = !trinketUnlocked(save, trinketId)
        const making = trinketOrdered(save, hero.id, trinketId)
        return (
          <div className="smith-fit-row" key={`${presetId}-${hero.id}-${trinketId}`}>
            <div className="column grow">
              <span>{t('smithFit.row', { name, item })}</span>
              {chips}
              {locked ? <span className="muted small">{t('magic.locked', { level: trinket.magicLevel })}</span> : <CostList cost={cost} save={save} />}
            </div>
            <button type="button" className="btn primary small" disabled={locked || making || queueFull || !affordable(cost, save)}
              onClick={() => onAction({ type: 'enchant', trinketId, forHeroId: hero.id, now: gameNow() })}>
              {making ? t('smithFit.making') : t('smithFit.make')}
            </button>
          </div>
        )
      })}
    </section>
  )
}
