import { useEffect, useState } from 'react'
import { chemistryApi, type ApplyResult } from '../../../entities/chemistry/api'
import './ReactionCandidates.css'

export function ReactionCandidates({ smiles, onSelect }: { smiles: string; onSelect: (smirks: string) => void }) {
 const [results, setResults] = useState<ApplyResult[] | null>(null)
 const [busy, setBusy] = useState(false)
 const [error, setError] = useState('')
 const [expanded, setExpanded] = useState(false)
 useEffect(() => { setResults(null); setError(''); setExpanded(false) }, [smiles])
 if (!smiles.trim()) return null
 const find = async () => {
  setBusy(true); setError('')
  try { setResults(await chemistryApi.applyReaction(smiles)) }
  catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not check reaction rules.') }
  finally { setBusy(false) }
 }
 const shown = expanded ? results : results?.slice(0, 5)
 return <section className="card reaction-candidates" aria-label="Matching reaction rules">
  <div className="reaction-candidates-heading"><h2>Matching rules</h2><button type="button" onClick={() => void find()} disabled={busy}>{busy ? 'Checking…' : results ? 'Check again' : 'Check molecule'}</button></div>
  {results === null && !error && <p>Check which library templates match the current molecule.</p>}
  {error && <p role="alert">{error}</p>}
  {results?.length === 0 && <p>No single-molecule template matches.</p>}
  {shown && shown.length > 0 && <><p>{results!.length} template matches · experimental outcome is not predicted</p><div className="reaction-candidates-list">{shown.map(item => <button key={item.rule_id ?? item.smirks} type="button" onClick={() => onSelect(item.smirks)}><span>{item.name}</span><small>{item.category}</small></button>)}</div>{results!.length > 5 && <button className="reaction-candidates-more" type="button" onClick={() => setExpanded(value => !value)}>{expanded ? 'Show less' : `Show all ${results!.length}`}</button>}</>}
 </section>
}
