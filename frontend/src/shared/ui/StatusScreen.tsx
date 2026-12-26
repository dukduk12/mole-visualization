import './StatusScreen.css'
import { useT } from '../i18n/language'

type StatusScreenProps = {
  kind: 'loading' | 'error' | 'not-found'
  title: string
  message: string
  onRetry?: () => void
}

export function StatusScreen({ kind, title, message, onRetry }: StatusScreenProps) {
  const t=useT()
  return <main className="status-screen" role={kind === 'loading' ? 'status' : 'alert'} aria-live={kind === 'loading' ? 'polite' : 'assertive'}>
    <div className="status-screen-card">
      <div className={`status-screen-symbol ${kind}`} aria-hidden="true">
        <span className="status-atom status-atom-a" /><span className="status-atom status-atom-b" /><span className="status-atom status-atom-c" />
        <span className="status-bond status-bond-a" /><span className="status-bond status-bond-b" />
      </div>
      <span className="status-screen-brand">Mole Studio</span>
      <h1>{t(title)}</h1>
      <p>{t(message)}</p>
      {kind === 'loading' ? <span className="status-screen-progress" aria-hidden="true"><i /></span> : <div className="status-screen-actions">
        {onRetry && <button type="button" onClick={onRetry}>{t('Try again','다시 시도')}</button>}
        <a href="/">{t('Back to editor','편집기로 돌아가기')}</a>
      </div>}
    </div>
  </main>
}
