import { useEffect, useRef } from 'react'
import { useT } from '../i18n/language'
import './ErrorDialog.css'

export function ErrorDialog({ message, onClose }: { message: string; onClose: () => void }) {
  const t=useT()
  const closeButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeButton.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKeyDown)
    return () => { window.removeEventListener('keydown', onKeyDown); previousFocus?.focus() }
  }, [onClose])

  return <div className="dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="error-dialog" role="alertdialog" aria-modal="true" aria-labelledby="load-error-title" aria-describedby="load-error-message">
      <div className="dialog-icon" aria-hidden="true">!</div>
      <h2 id="load-error-title">{t('Could not load SMILES','SMILES를 불러올 수 없습니다')}</h2>
      <p id="load-error-message">{message}</p>
      <button ref={closeButton} onClick={onClose}>OK</button>
    </div>
  </div>
}
