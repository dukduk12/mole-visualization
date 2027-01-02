import { useEffect, useState } from 'react'
import { useT } from '../../shared/i18n/language'
import type { Analysis } from './useMoleculeAnalysis'
import './AnalysisStatus.css'

export function AnalysisStatus({ analysis, onRetry }: { analysis: Analysis; onRetry: () => void }) {
  const t = useT()
  if (analysis.kind === 'ready') return null

  if (analysis.kind === 'error') {
    const message = analysis.status === 429
      ? t('Too many analysis requests', '분석 요청이 너무 많아요')
      : analysis.status !== undefined && analysis.status >= 500
        ? t('Analysis service unavailable', '분석 서비스에 연결할 수 없어요')
        : t('Something went wrong with analysis', '분석 중 문제가 생겼어요')

    return (
      <div className="analysis-status analysis-status-error">
        <span className="analysis-status-warning" aria-hidden="true">!</span>
        <span role="status">{message}</span>
        <AnalysisRetry key={analysis.retryAt} retryAt={analysis.retryAt} onRetry={onRetry} />
      </div>
    )
  }

  return (
    <div className="analysis-status" role="status">
      {analysis.kind === 'loading' ? (
        <><span className="analysis-status-spinner" aria-hidden="true" />{t('Analyzing molecule…', '분자 분석 중…')}</>
      ) : (
        <><span className="analysis-status-empty" aria-hidden="true">⬡</span><span>{t('Draw a molecule', '분자를 그려주세요')}</span></>
      )}
    </div>
  )
}

function AnalysisRetry({ retryAt, onRetry }: { retryAt?: number; onRetry: () => void }) {
  const t = useT()
  const [now, setNow] = useState(Date.now)
  const seconds = Math.max(0, Math.ceil(((retryAt ?? now) - now) / 1000))

  useEffect(() => {
    if (retryAt === undefined) return
    const timer = window.setInterval(() => {
      const time = Date.now()
      setNow(time)
      if (time >= retryAt) window.clearInterval(timer)
    }, 250)
    return () => window.clearInterval(timer)
  }, [retryAt])

  return (
    <span className="analysis-retry">
      <button className="analysis-retry-button" type="button"
        aria-label={t('Retry molecule analysis', '분자 분석 다시 시도')}
        aria-disabled={seconds > 0}
        onClick={onRetry}>
        <span aria-hidden="true">↻</span>
        {seconds > 0 && <small>{t(`${seconds}s`, `${seconds}초`)}</small>}
      </button>
      <span className="analysis-retry-tooltip" aria-hidden="true">{t('Retry', '다시 시도')}</span>
    </span>
  )
}
