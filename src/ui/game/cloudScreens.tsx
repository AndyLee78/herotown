import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { CloudStatus } from '../cloud'
import { codeLogin, googleLogin, unreachable, type SaveSummary } from '../cloudSync'
import { privacyUrl } from '../nativeApp'
import { Window } from './kit'

function when(at: number, language: string): string {
  return new Date(at).toLocaleString(language.startsWith('ko') ? 'ko-KR' : 'en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}

// Cloud save in the settings (Docs/cloud-save.md).
export function CloudCard({ cloud }: { cloud: CloudStatus }) {
  const { t, i18n } = useTranslation()
  const [removing, setRemoving] = useState<'save' | 'account' | null>(null)
  const [address, setAddress] = useState('')
  const [code, setCode] = useState('')
  if (!cloud.configured) {
    return <p className="muted">{t('cloud.off')}</p>
  }
  if (!cloud.email) {
    return (
      <div className="card column cloud-card">
        {cloud.deleted ? <span className="banner">{t('cloud.accountDeleted')}</span> : null}
        <span>{t('cloud.lead')}</span>
        {googleLogin ? (
          <>
            <button type="button" className="btn primary" disabled={cloud.busy} onClick={cloud.google}>{t('cloud.google')}</button>
            <span className="muted">{t('cloud.orEmail')}</span>
          </>
        ) : null}
        {cloud.sent ? <span className="banner">{t(codeLogin ? 'cloud.sentCode' : 'cloud.sent')}</span> : null}
        {cloud.sent && codeLogin ? (
          <div className="row">
            <input inputMode="numeric" autoComplete="one-time-code" maxLength={10} placeholder={t('cloud.code')} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))} />
            <button type="button" className="btn primary small" disabled={cloud.busy || code.length < 6} onClick={() => cloud.verify(address.trim(), code)}>
              {t('cloud.verify')}
            </button>
          </div>
        ) : null}
        <div className="row">
          <input type="email" inputMode="email" autoComplete="email" placeholder={t('cloud.email')} value={address} onChange={(event) => setAddress(event.target.value)} />
          <button type="button" className="btn primary small" disabled={cloud.busy || !/.+@.+\..+/.test(address)} onClick={() => cloud.signIn(address.trim())}>
            {t('cloud.signIn')}
          </button>
        </div>
        <a className="muted" href={privacyUrl} target="_blank" rel="noreferrer">{t('cloud.privacy')}</a>
        {cloud.error ? <span className="muted">{/rate limit/i.test(cloud.error) ? t('cloud.rateLimit') : unreachable(cloud.error) ? t('cloud.unreachable') : t('cloud.error', { message: cloud.error })}</span> : null}
      </div>
    )
  }
  return (
    <div className="card column cloud-card">
      <span>{t('cloud.signedIn', { email: cloud.email })}</span>
      {cloud.conflict ? (
        <div className="row">
          <span className="banner warn">{t('cloud.waiting')}</span>
          <button type="button" className="btn small primary" onClick={() => cloud.showConflict(true)}>{t('cloud.choose')}</button>
        </div>
      ) : null}
      <span className="muted">{cloud.busy ? t('cloud.syncing') : cloud.lastSyncAt ? t('cloud.last', { time: when(cloud.lastSyncAt, i18n.language) }) : t('cloud.never')}</span>
      {cloud.error ? <span className="muted">{unreachable(cloud.error) ? t('cloud.unreachable') : t('cloud.error', { message: cloud.error })}</span> : null}
      <div className="row">
        <button type="button" className="btn small" disabled={cloud.busy || cloud.conflict != null} onClick={cloud.syncNow}>{t('cloud.syncNow')}</button>
        <button type="button" className="btn small" onClick={cloud.signOut}>{t('cloud.signOut')}</button>
        <button type="button" className="btn small" disabled={cloud.busy} onClick={() => setRemoving('save')}>{t('cloud.remove')}</button>
        <button type="button" className="btn small" disabled={cloud.busy} onClick={() => setRemoving('account')}>{t('cloud.deleteAccount')}</button>
      </div>
      {removing ? (
        <div className="column">
          <span className="banner warn">{t(removing === 'account' ? 'cloud.deleteAccountWarn' : 'cloud.removeWarn')}</span>
          <div className="row">
            <button type="button" className="btn small" disabled={cloud.busy} onClick={() => { setRemoving(null); if (removing === 'account') cloud.deleteAccount(); else cloud.remove() }}>{t(removing === 'account' ? 'cloud.deleteAccountConfirm' : 'cloud.removeConfirm')}</button>
            <button type="button" className="btn small" onClick={() => setRemoving(null)}>{t('cloud.back')}</button>
          </div>
        </div>
      ) : null}
      <span className="muted">{t('cloud.auto')}</span>
      <a className="muted" href={privacyUrl} target="_blank" rel="noreferrer">{t('cloud.privacy')}</a>
    </div>
  )
}

function Side({ label, summary, now }: { label: string; summary: SaveSummary; now?: boolean }) {
  const { t, i18n } = useTranslation()
  return (
    <div className="card column cloud-side">
      <strong>{label}</strong>
      <span>{t('cloud.summary', { town: summary.town, heroes: summary.heroes, gold: summary.gold.toLocaleString() })}</span>
      <span className="muted">{now ? t('cloud.playing', { device: summary.device }) : t('cloud.savedOn', { time: when(summary.savedAt, i18n.language), device: summary.device })}</span>
    </div>
  )
}

// Another device saved since this one last synced: the player keeps one.
export function CloudConflictWindow({ cloud }: { cloud: CloudStatus }) {
  const { t } = useTranslation()
  const [confirming, setConfirming] = useState<'local' | 'cloud' | null>(null)
  const conflict = cloud.conflict
  if (!conflict || !cloud.conflictOpen) return null
  return (
    <Window title={t('cloud.conflictTitle')} onClose={() => { setConfirming(null); cloud.showConflict(false) }} small>
      <div className="column cloud-conflict">
        <p>{t('cloud.conflictLead')}</p>
        <Side label={t('cloud.thisDevice')} summary={conflict.local} now />
        <Side label={t('cloud.cloudSave')} summary={conflict.cloud} />
        {confirming ? (
          <>
            <p className="banner warn">{t(confirming === 'cloud' ? 'cloud.confirmCloud' : 'cloud.confirmLocal')}</p>
            <div className="row">
              <button type="button" className="btn primary" disabled={cloud.busy} onClick={() => cloud.resolve(confirming)}>{t('cloud.confirm')}</button>
              <button type="button" className="btn" onClick={() => setConfirming(null)}>{t('cloud.back')}</button>
            </div>
          </>
        ) : (
          <div className="row">
            <button type="button" className="btn primary" onClick={() => setConfirming('cloud')}>{t('cloud.keepCloud')}</button>
            <button type="button" className="btn" onClick={() => setConfirming('local')}>{t('cloud.keepLocal')}</button>
          </div>
        )}
      </div>
    </Window>
  )
}
