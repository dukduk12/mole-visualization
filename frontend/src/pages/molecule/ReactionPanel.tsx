import { useEffect, useRef, useState } from 'react'
import type { KetcherInstance } from '../../features/molecule-editor/ui/MoleculeEditor'
import { chemistryApi, type ApplyOutcome, type ReactionCenter, type ReactionPreview, type ReactionRule, type SimilarReaction } from '../../shared/api/chemistry'
import './ReactionPanel.css'

const COLORS = { broken: '#fda29b', formed: '#86e3a8', changed: '#fcd77a' }
// Lactone hydrolysis: cutting the ring C–O bond opens the ring into one hydroxy acid.
const RING_OPENING = '[C:1](=[O:2])[O:3][CX4:4]>>[C:1](=[O:2])[OH].[OH:3][C:4]'
const CUSTOM_KEY = 'mole-studio.custom-reactions'
const PAGE_SIZE = 10
interface CustomRule { id: string; name: string; smirks: string }
interface Example { outcome: ApplyOutcome }
function loadCustom(): CustomRule[] { try { const value = JSON.parse(localStorage.getItem(CUSTOM_KEY) ?? '[]'); return Array.isArray(value) ? value : [] } catch { return [] } }

function highlightCenter(editor: KetcherInstance, center: ReactionCenter): boolean {
 const struct = editor.editor.struct()
 const atomIds = Array.from(struct.atoms.keys()), bondIds = Array.from(struct.bonds.keys())
 if (atomIds.length !== center.atom_symbols.length) return false
 const element = /^[A-Z][a-z]?$/
 if (center.atom_symbols.some((symbol, index) => { const label = struct.atoms.get(atomIds[index])?.label ?? ''; return element.test(symbol) && element.test(label) && symbol !== label })) return false
 const atoms = (indices: number[]) => indices.map(index => atomIds[index]).filter((id): id is number => id !== undefined)
 const bonds = (indices: number[]) => indices.map(index => bondIds[index]).filter((id): id is number => id !== undefined)
 editor.editor.highlights.clear()
 editor.editor.highlights.create(
  { atoms: atoms(center.reactant_atoms), bonds: bonds(center.reactant_bonds), rgroupAttachmentPoints: [], color: COLORS.broken },
  { atoms: atoms(center.product_atoms), bonds: bonds(center.product_bonds), rgroupAttachmentPoints: [], color: COLORS.formed },
  { atoms: [], bonds: bonds(center.changed_bonds), rgroupAttachmentPoints: [], color: COLORS.changed },
 )
 return true
}

export function ReactionPanel({ editor, smirks, moleculeSmiles, onSmirksChange, onError }: { editor: KetcherInstance | null; smirks: string; moleculeSmiles: string; onSmirksChange: (value: string) => void; onError: (message: string) => void }) {
 const [preview, setPreview] = useState<ReactionPreview | null>(null)
 const [example, setExample] = useState<Example | null>(null)
 const [showCenter, setShowCenter] = useState(true)
 const [library, setLibrary] = useState<ReactionRule[]>([])
 const [categories, setCategories] = useState<string[]>([])
 const [similar, setSimilar] = useState<SimilarReaction[]>([])
 const [selectedSimilar, setSelectedSimilar] = useState<string | null>(null)
 const [category, setCategory] = useState('All')
 const [query, setQuery] = useState('')
 const [page, setPage] = useState(1)
 const [expanded, setExpanded] = useState<string | null>(null)
 const [libraryError, setLibraryError] = useState('')
 const [custom, setCustom] = useState<CustomRule[]>(loadCustom)
 const [customName, setCustomName] = useState('')
 const initialSmirks = useRef(smirks)
 const listTop = useRef<HTMLParagraphElement>(null)
 useEffect(() => {
  chemistryApi.reactionLibrary().then(data => {
   setLibrary(data.reactions); setCategories(data.categories)
   const requested = new URLSearchParams(window.location.search).get('rule')
   const selected = data.reactions.find(rule => rule.id === requested)
   if (selected) onSmirksChange(selected.smirks)
   else if (!initialSmirks.current.trim() && data.reactions[0]) onSmirksChange(data.reactions[0].smirks)
  }).catch(() => setLibraryError('Could not load the reaction library.'))
 }, [onSmirksChange])
 useEffect(() => { localStorage.setItem(CUSTOM_KEY, JSON.stringify(custom)) }, [custom])
 useEffect(() => () => { editor?.editor.highlights.clear() }, [editor])
 useEffect(() => {
  const value = smirks.trim()
  if (!value) { setPreview(null); setExample(null); return }
  let cancelled = false
  const debounce = setTimeout(async () => {
   try {
    const result = await chemistryApi.reactionPreview(value)
    let next: Example | null = null
    const rule = library.find(item => item.smirks === value)
    for (const source of [rule?.example, moleculeSmiles]) {
     if (!source) continue
     try { const outcome = (await chemistryApi.applyReaction(source, value))[0]?.outcomes[0]; if (outcome) { next = { outcome }; break } } catch { /* try next source */ }
    }
    if (cancelled) return
    setPreview(result); setExample(next); onError('')
   } catch (cause) { if (!cancelled) { setPreview(null); setExample(null); onError(cause instanceof Error ? cause.message : 'Could not draw this reaction.') } }
  }, 650)
  return () => { cancelled = true; clearTimeout(debounce) }
 }, [smirks, library, moleculeSmiles, onError])
 useEffect(() => {
  const target = example?.outcome ?? preview
  if (!editor || !target) return
  let cancelled = false
  void (async () => {
   editor.editor.highlights.clear()
   try { await editor.setMolecule(target.rxn_block) } catch { if (!cancelled) onError('Could not draw this reaction.'); return }
   if (!cancelled && showCenter) highlightCenter(editor, target.center)
  })()
  return () => { cancelled = true }
 }, [editor, preview, example, showCenter, onError])
 useEffect(() => {
  const value = smirks.trim()
  setSelectedSimilar(null)
  if (!value) { setSimilar([]); return }
  let cancelled = false
  const debounce = setTimeout(() => { chemistryApi.similarReactions(value).then(items => { if (!cancelled) setSimilar(items) }).catch(() => { if (!cancelled) setSimilar([]) }) }, 650)
  return () => { cancelled = true; clearTimeout(debounce) }
 }, [smirks])

 const term = query.trim().toLowerCase()
 const rules = library.filter(rule => (category === 'All' || rule.category === category) && (!term || `${rule.name} ${rule.transformation} ${rule.conditions} ${rule.topic}`.toLowerCase().includes(term)))
 const pageCount = Math.max(1, Math.ceil(rules.length / PAGE_SIZE))
 const current = Math.min(page, pageCount)
 const shown = rules.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
 const selected = similar.find(item => item.id === selectedSimilar)
 const select = (value: string) => onSmirksChange(value)
 const saveCustom = () => { const name = customName.trim() || `Custom rule ${custom.length + 1}`; setCustom(items => [...items, { id: crypto.randomUUID(), name, smirks: smirks.trim() }]); setCustomName('') }
 return <>
  <section className="card reaction-card">
   <div className="reaction-heading"><h2>SMIRKS</h2><a href="/reaction-map">반응 지도 보기 ↗</a></div>
   <div className="reaction-input-wrap"><textarea value={smirks} onChange={event => select(event.target.value)} placeholder="[C:1]=[O:2]>>[C:1]-[O:2]" aria-label="SMIRKS input" spellCheck={false} autoCapitalize="off" autoCorrect="off" /><button className="reaction-copy" type="button" onClick={() => void navigator.clipboard.writeText(smirks)} disabled={!smirks.trim()} aria-label="Copy SMIRKS" title="Copy SMIRKS"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg></button></div>
   {preview?.warning && <p className="reaction-warning">{preview.warning}</p>}
   {preview && <label className="center-toggle"><input type="checkbox" checked={showCenter} onChange={event => setShowCenter(event.target.checked)} /> Highlight reaction center</label>}
   {smirks.trim() && <details className="save-rule-details"><summary>Save custom rule</summary><div className="save-rule"><input value={customName} onChange={event => setCustomName(event.target.value)} placeholder="Rule name" aria-label="Custom rule name" /><button onClick={saveCustom} disabled={custom.some(rule => rule.smirks === smirks.trim())}>{custom.some(rule => rule.smirks === smirks.trim()) ? 'Saved' : 'Save'}</button></div></details>}
   {similar.length > 0 && <section className="similar" aria-label="Similar reactions"><h3>Similar reactions</h3><table><thead><tr><th>Reaction</th><th>Similarity</th></tr></thead><tbody>{similar.map(item => <tr key={item.id}><td><button className={selectedSimilar === item.id ? 'active' : ''} onClick={() => setSelectedSimilar(selectedSimilar === item.id ? null : item.id)} aria-expanded={selectedSimilar === item.id}>{item.name}</button></td><td>{Math.round(item.score * 100)}%</td></tr>)}</tbody></table>
    {selected && <div className="similar-preview"><h4>{selected.name}</h4><img src={`/api/reactions/${selected.id}/image`} alt={`${selected.name} reaction structure`} /><div className="reaction-library-actions"><button onClick={() => select(selected.smirks)}>Load this reaction</button>{library.find(rule => rule.id === selected.id)?.source_url && <a href={library.find(rule => rule.id === selected.id)?.source_url} target="_blank" rel="noopener noreferrer">Reference ↗</a>}</div></div>}
   </section>}
   <details className="save-rule-details ring-opening"><summary>Ring opening in SMIRKS</summary>
    <p>Write the bond you cut inside one template. If that bond is in a ring, the rest of the ring still joins the two ends, so you get one open-chain molecule. In an open chain, the same rule gives two molecules.</p>
    <code>{RING_OPENING}</code>
    <p className="ring-opening-run"><code>O=C1CCCO1</code> → <code>O=C(O)CCCO</code><span>ethyl acetate: <code>CC(=O)OCC</code> → <code>CC(=O)O.CCO</code></span></p>
    <p className="ring-opening-note">RDKit copies the untouched atoms into every product template, so a cut ring would come out twice. Mole Studio runs the products as one piece and splits them afterwards.</p>
    <button onClick={() => select(RING_OPENING)}>Load this rule</button>
   </details>
  </section>
  <section className="card reaction-library"><h2>Reaction library</h2>
   <div className="library-filters"><input value={query} onChange={event => { setQuery(event.target.value); setPage(1) }} placeholder="Search reactions" aria-label="Search reactions" /><select value={category} onChange={event => { setCategory(event.target.value); setPage(1) }} aria-label="Reaction type"><option value="All">All types</option>{categories.map(name => <option key={name} value={name}>{name}</option>)}</select></div>
   <p className="library-count" ref={listTop}>{rules.length} reactions</p>
   {libraryError && <p role="alert">{libraryError}</p>}
   {custom.length > 0 && <div className="custom-rules"><h3>My rules</h3>{custom.map(rule => <div key={rule.id}><button onClick={() => select(rule.smirks)}>{rule.name}</button><button onClick={() => setCustom(items => items.filter(item => item.id !== rule.id))} aria-label={`Remove ${rule.name}`}>×</button></div>)}</div>}
   <div className="reaction-library-list">{shown.map(rule => <article key={rule.id} className={smirks.trim() === rule.smirks ? 'active' : ''}>
    <button className="reaction-library-row" onClick={() => setExpanded(expanded === rule.id ? null : rule.id)} aria-expanded={expanded === rule.id}><span><strong>{rule.name}</strong><small>{rule.transformation}</small></span><span className="reaction-library-chevron">{expanded === rule.id ? '−' : '+'}</span></button>
    {expanded === rule.id && <div className="reaction-library-detail"><img src={`/api/reactions/${rule.id}/image`} alt={`${rule.name}: ${rule.example} gives ${rule.example_products}`} loading="lazy" /><dl><div><dt>Type</dt><dd>{rule.category}</dd></div><div><dt>Conditions</dt><dd>{rule.conditions}</dd></div></dl>{rule.caveat && <p className="reaction-caveat">{rule.caveat}</p>}<div className="reaction-library-actions"><button onClick={() => select(rule.smirks)}>Load reaction</button>{rule.source_url && <a href={rule.source_url} target="_blank" rel="noopener noreferrer">Reference ↗</a>}</div></div>}
   </article>)}</div>
   {!rules.length && !libraryError && <p className="muted">No reactions match.</p>}
   {pageCount > 1 && <nav className="reaction-library-pages" aria-label="Reaction library pages"><button onClick={() => { setPage(current - 1); listTop.current?.scrollIntoView({ block:'start' }) }} disabled={current === 1}>Previous</button><span>{current} / {pageCount}</span><button onClick={() => { setPage(current + 1); listTop.current?.scrollIntoView({ block:'start' }) }} disabled={current === pageCount}>Next</button></nav>}
  </section>
 </>
}
