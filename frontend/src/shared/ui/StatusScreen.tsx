import './StatusScreen.css'

type StatusScreenProps = {
  kind: 'loading' | 'error' | 'not-found'
  title: string
  message: string
  onRetry?: () => void
}

export function StatusScreen({ kind, title, message, onRetry }: StatusScreenProps) {
  return <main className="status-screen" role={kind === 'loading' ? 'status' : 'alert'} aria-live={kind === 'loading' ? 'polite' : 'assertive'}>
    <div className="status-screen-card">
      <div className={`status-screen-symbol ${kind}`} aria-hidden="true">
        <span className="status-atom status-atom-a" /><span className="status-atom status-atom-b" /><span className="status-atom status-atom-c" />
        <span className="status-bond status-bond-a" /><span className="status-bond status-bond-b" />
      </div>
      <span className="status-screen-brand">Mole Studio</span>
      <h1>{title}</h1>
      <p>{message}</p>
      {kind === 'loading' ? <span className="status-screen-progress" aria-hidden="true"><i /></span> : <div className="status-screen-actions">
        {onRetry && <button type="button" onClick={onRetry}>Try again</button>}
        <a href="/">Back to editor</a>
      </div>}
    </div>
  </main>
}
