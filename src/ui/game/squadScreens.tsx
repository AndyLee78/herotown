import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { dungeonById, type GameAction, type GameState } from '../../core'
import { gameNow } from '../clock'
import { josa } from '../josa'
import { meetsRule, squadRules, type Challenge } from '../../core/squad'
import { Chip, Res, VaultAmount } from './kit'

// This week's joint expedition and challenges (Docs/squad.md).
export function SquadBoard({ save, onAction }: { save: GameState; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const squad = save.squad
  if (!squad || (!squad.joint && squad.challenges.length === 0)) {
    return (
      <div className="card column">
        <strong>{t('squad.title')}</strong>
        <span className="muted">{t('squad.locked')}</span>
      </div>
    )
  }
  return (
    <div className="column squad-board">
      <strong>{t('squad.title')}</strong>
      {squad.joint ? <JointCard save={save} onAction={onAction} /> : null}
      {squad.challenges.map((challenge) => (
        <ChallengeCard key={challenge.id} save={save} challenge={challenge} onAction={onAction} />
      ))}
    </div>
  )
}

function PresetSelect({ save, value, onChange, exclude }: { save: GameState; value: string; onChange: (id: string) => void; exclude?: string }) {
  const { t } = useTranslation()
  return (
    <select value={value} onChange={(event) => onChange(event.target.value)}>
      {save.presets.map((preset, index) =>
        preset.id === exclude ? null : (
          <option key={preset.id} value={preset.id}>
            {/* Just the party's name: "Party 1 · 5" read as parties 1 and 5 (2026-12-19). */}
            {t('battle.preset', { number: index + 1 })}
          </option>
        ),
      )}
    </select>
  )
}

function JointCard({ save, onAction }: { save: GameState; onAction: (action: GameAction) => void }) {
  const { t, i18n } = useTranslation()
  const korean = i18n.language.startsWith('ko')
  const joint = save.squad!.joint!
  const [first, setFirst] = useState(save.presets[0]?.id ?? '')
  const [second, setSecond] = useState(save.presets[1]?.id ?? '')
  const gold = Math.round(joint.dungeons.reduce((sum, id) => sum + dungeonById(id).gold, 0) * squadRules.joint.goldShare)
  const going = (joint.trips?.length ?? 0) > 0 && !joint.done
  return (
    <div className="card column">
      <div className="chips">
        <Chip tone="info">{t('squad.joint')}</Chip>
        {joint.done ? <Chip tone={(joint.wins ?? 0) >= 2 ? 'good' : 'bad'}>{t((joint.wins ?? 0) >= 2 ? 'squad.won' : 'squad.failed')}</Chip> : going ? <Chip tone="warn">{t('squad.going')}</Chip> : null}
      </div>
      <span>
        {t('squad.jointLead', {
          a: korean ? josa(t(`dungeon.${joint.dungeons[0]}.name`), '과') : t(`dungeon.${joint.dungeons[0]}.name`),
          b: korean ? josa(t(`dungeon.${joint.dungeons[1]}.name`), '을') : t(`dungeon.${joint.dungeons[1]}.name`),
        })}
      </span>
      <span className="chips">
        <Res kind="gold" amount={gold} light />
        <VaultAmount kind="valor" amount={squadRules.joint.valor} />
      </span>
      {!joint.done && !going ? (
        <div className="row">
          <PresetSelect save={save} value={first} onChange={setFirst} exclude={second} />
          <PresetSelect save={save} value={second} onChange={setSecond} exclude={first} />
          <button type="button" className="btn primary small" onClick={() => onAction({ type: 'jointDepart', presetIds: [first, second], now: gameNow() })}>
            {t('squad.go')}
          </button>
        </div>
      ) : null}
    </div>
  )
}

function ChallengeCard({ save, challenge, onAction }: { save: GameState; challenge: Challenge; onAction: (action: GameAction) => void }) {
  const { t } = useTranslation()
  const [preset, setPreset] = useState(save.presets[0]?.id ?? '')
  const party = (save.presets.find((entry) => entry.id === preset)?.slots ?? []).flatMap((slot) => save.roster.find((hero) => hero.id === slot.id) ?? [])
  const fits = meetsRule(challenge, party)
  const dungeon = dungeonById(challenge.dungeonId)
  return (
    <div className="card column">
      <div className="chips">
        <Chip>{t('squad.challenge')}</Chip>
        {challenge.done ? <Chip tone="good">{t('squad.done')}</Chip> : null}
      </div>
      <span>
        {t(`dungeon.${challenge.dungeonId}.name`)} · {t(`squad.rule.${challenge.rule}`, { class: challenge.classId ? t(`class.${challenge.classId}`) : '', age: squadRules.challenge.youngAge, size: squadRules.challenge.maxSize, level: dungeon.recommendedLevel })}
      </span>
      <span className="chips">
        <Res kind="gold" amount={Math.round(dungeon.gold * squadRules.challenge.goldShare)} light />
        <VaultAmount kind="valor" amount={squadRules.challenge.valor} />
      </span>
      {!challenge.done ? (
        <div className="row">
          <PresetSelect save={save} value={preset} onChange={setPreset} />
          <button type="button" className="btn primary small" disabled={!fits} onClick={() => onAction({ type: 'challengeDepart', challengeId: challenge.id, presetId: preset, now: gameNow() })}>
            {t('squad.go')}
          </button>
          {!fits ? <span className="muted">{t('squad.notFit')}</span> : null}
        </div>
      ) : null}
    </div>
  )
}
