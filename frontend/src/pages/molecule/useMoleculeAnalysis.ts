import { useEffect, useMemo, useState } from 'react'
import { chemistryApi, ChemistryRequestError, type Properties } from '../../entities/chemistry/api'

type AnalysisFailure = { kind: 'error'; status?: number; retryAt?: number }
type SettledAnalysis = AnalysisFailure | { kind: 'ready'; properties: Properties }
export type Analysis = SettledAnalysis | { kind: 'empty' | 'loading' }

function getRetryTime(header: string | null): number | undefined {
  if (header === null) return
  const time = /^\d+$/.test(header) ? Date.now() + Number(header) * 1000 : Date.parse(header)
  if (Number.isFinite(time)) return Math.min(time, 8.64e15)
}

export function useMoleculeAnalysis(smiles: string) {
  const [attempt, setAttempt] = useState(0)
  const request = useMemo(() => ({ smiles, attempt }), [smiles, attempt])
  const [result, setResult] = useState<{ request: typeof request; analysis: SettledAnalysis }>()

  useEffect(() => {
    if (!request.smiles) return
    const controller = new AbortController()
    const { signal } = controller
    chemistryApi.properties(request.smiles, signal)
      .then(properties => {
        if (!signal.aborted) setResult({ request, analysis: { kind: 'ready', properties } })
      })
      .catch(error => {
        if (signal.aborted) return
        const analysis: AnalysisFailure = { kind: 'error' }
        if (error instanceof ChemistryRequestError) {
          analysis.status = error.status
          if (error.status === 429) analysis.retryAt = getRetryTime(error.retryAfter)
        }
        setResult({ request, analysis })
      })
    return () => controller.abort()
  }, [request])

  const analysis: Analysis = result?.request === request
    ? result.analysis
    : { kind: smiles ? 'loading' : 'empty' }

  function retry() {
    if (analysis.kind === 'error' && (analysis.retryAt === undefined || Date.now() >= analysis.retryAt)) {
      setAttempt(value => value + 1)
    }
  }

  return { analysis, retry }
}
