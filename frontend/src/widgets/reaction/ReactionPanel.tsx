import { useEffect, useRef, useState } from 'react'
import type { KetcherInstance } from '../../features/molecule-editor/ui/MoleculeEditor'
import { chemistryApi, type ApplyOutcome, type MechanismClass, type ReactionCenter, type ReactionChanges, type ReactionPreview, type ReactionRule, type SimilarReaction } from '../../entities/chemistry/api'
import './ReactionPanel.css'

const COLORS = { broken: '#fda29b', formed: '#86e3a8', changed: '#fcd77a' }
const CUSTOM_KEY = 'mole-studio.custom-reactions'
const PAGE_SIZE = 5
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
 const [stresses, setStresses] = useState<string[]>([])
 const [classes, setClasses] = useState<MechanismClass[]>([])
 const [similar, setSimilar] = useState<SimilarReaction[]>([])
 const [showAllSimilar, setShowAllSimilar] = useState(false)
 const [category, setCategory] = useState('All')
 const [stress, setStress] = useState('All')
 const [filterOpen, setFilterOpen] = useState(false)
 const [query, setQuery] = useState('')
 const [page, setPage] = useState(1)
 const [expanded, setExpanded] = useState<string | null>(null)
 const [libraryError, setLibraryError] = useState('')
 const [custom, setCustom] = useState<CustomRule[]>(loadCustom)
 const initialSmirks = useRef(smirks)
 const listTop = useRef<HTMLParagraphElement>(null)
 const filterRef = useRef<HTMLElement>(null)
 useEffect(() => {
  chemistryApi.reactionLibrary().then(data => {
   setLibrary(data.reactions); setCategories(data.categories); setStresses(data.stresses); setClasses(data.classes)
   const requested = new URLSearchParams(window.location.search).get('rule')
   const selected = data.reactions.find(rule => rule.id === requested)
   if (selected) onSmirksChange(selected.smirks)
   else if (!initialSmirks.current.trim() && data.reactions[0]) onSmirksChange(data.reactions[0].smirks)
  }).catch(() => setLibraryError('Could not load the reaction library.'))
 }, [onSmirksChange])
 useEffect(() => { localStorage.setItem(CUSTOM_KEY, JSON.stringify(custom)) }, [custom])
 useEffect(() => {
  if (!filterOpen) return
  const closeOutside = (event: PointerEvent) => { if (!filterRef.current?.contains(event.target as Node)) setFilterOpen(false) }
  const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setFilterOpen(false) }
  document.addEventListener('pointerdown', closeOutside)
  document.addEventListener('keydown', closeOnEscape)
  return () => { document.removeEventListener('pointerdown', closeOutside); document.removeEventListener('keydown', closeOnEscape) }
 }, [filterOpen])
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
    for (const source of [moleculeSmiles, rule?.example]) {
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
  if (!value) { setSimilar([]); return }
  let cancelled = false
  const debounce = setTimeout(() => { chemistryApi.similarReactions(value).then(items => { if (!cancelled) setSimilar(items) }).catch(() => { if (!cancelled) setSimilar([]) }) }, 650)
  return () => { cancelled = true; clearTimeout(debounce) }
 }, [smirks])

 const term = query.trim().toLowerCase()
 const rules = library.filter(rule => (category === 'All' || rule.category === category) && (stress === 'All' || rule.stress === stress) && (!term || `${rule.name} ${rule.transformation} ${rule.conditions} ${rule.topic}`.toLowerCase().includes(term)))
 const pageCount = Math.max(1, Math.ceil(rules.length / PAGE_SIZE))
 const current = Math.min(page, pageCount)
 const shown = rules.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
 const similarChoices = similar.filter(item => item.smirks !== smirks.trim())
 const visibleSimilar = showAllSimilar ? similarChoices : similarChoices.slice(0, 2)
 const select = (value: string) => { setShowAllSimilar(false); onSmirksChange(value) }
 const saveCustom = () => { const name = library.find(rule => rule.smirks === smirks.trim())?.name ?? `Custom rule ${custom.length + 1}`; setCustom(items => [...items, { id: crypto.randomUUID(), name, smirks: smirks.trim() }]) }
 const activeFilters = Number(category !== 'All') + Number(stress !== 'All')
 return <>
  <section className="card reaction-card">
   <div className="reaction-heading"><h2>SMIRKS</h2><a className="reaction-map-link" href="/reaction-map" aria-label="Open reaction map" title="Open reaction map"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 5 9 3l6 2 6-2v16l-6 2-6-2-6 2V5ZM9 3v16m6-14v16" /></svg></a></div>
   <div className="reaction-input-wrap"><textarea value={smirks} onChange={event => select(event.target.value)} placeholder="[C:1]=[O:2]>>[C:1]-[O:2]" aria-label="SMIRKS input" spellCheck={false} autoCapitalize="off" autoCorrect="off" /><button className="reaction-copy" type="button" onClick={() => void navigator.clipboard.writeText(smirks)} disabled={!smirks.trim()} aria-label="Copy SMIRKS" title="Copy SMIRKS"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg></button></div>
   {preview?.warning && <p className="reaction-warning">{preview.warning}</p>}
   <div className="reaction-controls"><label className="center-toggle"><input type="checkbox" checked={showCenter} onChange={event => setShowCenter(event.target.checked)} disabled={!preview} /> Highlight</label><button type="button" onClick={saveCustom} disabled={!preview || custom.some(rule => rule.smirks === smirks.trim())}>{custom.some(rule => rule.smirks === smirks.trim()) ? 'Saved' : 'Save'}</button></div>
   {similarChoices.length > 0 && <section className="similar" aria-label="Similar reactions"><h3>Similar reactions <span>{similarChoices.length}</span></h3><table><thead><tr><th>Reaction</th><th>Similarity</th></tr></thead><tbody>{visibleSimilar.map(item => <tr key={item.id}><td><button type="button" onClick={() => select(item.smirks)} title={`Load ${item.name}`}>{item.name}</button></td><td>{Math.round(item.score * 100)}%</td></tr>)}</tbody></table>{similarChoices.length > 2 && <button className="similar-expand" type="button" aria-expanded={showAllSimilar} onClick={() => setShowAllSimilar(value => !value)}>{showAllSimilar ? 'Show less' : `Show all ${similarChoices.length}`}</button>}
   </section>}
  </section>
  <section className="card reaction-library" ref={filterRef}><h2>Reaction library</h2>
   <div className="library-filters"><input value={query} onChange={event => { setQuery(event.target.value); setPage(1) }} placeholder="Search reactions" aria-label="Search reactions" /><div className="library-filter-wrap"><button className={`library-filter-trigger${activeFilters ? ' has-filters' : ''}`} type="button" onClick={() => setFilterOpen(!filterOpen)} aria-expanded={filterOpen} aria-controls="reaction-library-filter-panel" aria-label={`Filter reactions${activeFilters ? `, ${activeFilters} active` : ''}`} title="Filter reactions"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M7 12h10m-7 5h4"/><circle cx="8" cy="7" r="2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="2" fill="currentColor" stroke="none"/></svg>{activeFilters > 0 && <span className="library-filter-badge" aria-hidden="true">{activeFilters}</span>}</button></div></div>
   {filterOpen && <div className="library-filter-popover" id="reaction-library-filter-panel"><div className="library-filter-head"><strong>Filter reactions</strong><button type="button" onClick={() => { setCategory('All'); setStress('All'); setPage(1) }} disabled={!activeFilters}>Clear all</button></div><div className="library-filter-options"><div className="library-filter-group" role="group" aria-label="Reaction type"><span>Reaction type</span><div>{['All', ...categories].map(name => <button type="button" key={name} className={category === name ? 'selected' : ''} aria-pressed={category === name} onClick={() => { setCategory(name); setPage(1) }}>{name === 'All' ? 'All types' : name}</button>)}</div></div><div className="library-filter-group" role="group" aria-label="Conditions"><span>Conditions</span><div>{['All', ...stresses].map(name => <button type="button" key={name} className={stress === name ? 'selected' : ''} aria-pressed={stress === name} onClick={() => { setStress(name); setPage(1) }}>{name === 'All' ? 'All conditions' : name}</button>)}</div></div></div></div>}
   <p className="library-count" ref={listTop}>{rules.length} reactions</p>
   {libraryError && <p role="alert">{libraryError}</p>}
   {custom.length > 0 && <div className="custom-rules"><h3>My rules</h3>{custom.map(rule => <div key={rule.id}><button onClick={() => select(rule.smirks)}>{rule.name}</button><button onClick={() => setCustom(items => items.filter(item => item.id !== rule.id))} aria-label={`Remove ${rule.name}`}>×</button></div>)}</div>}
   <div className="reaction-library-list">{shown.map(rule => <article key={rule.id} className={smirks.trim() === rule.smirks ? 'active' : ''}>
    <button className="reaction-library-row" onClick={() => setExpanded(expanded === rule.id ? null : rule.id)} aria-expanded={expanded === rule.id}><span><strong>{rule.name}</strong><small>{rule.transformation}</small></span><span className="reaction-library-chevron">{expanded === rule.id ? '−' : '+'}</span></button>
    {expanded === rule.id && <div className="reaction-library-detail"><img src={`/api/reactions/${rule.id}/image`} alt={`${rule.name}: ${rule.example} gives ${rule.example_products}`} loading="lazy" /><dl><div><dt>Category</dt><dd>{rule.category} · {rule.topic}</dd></div><div><dt>Setting</dt><dd>{rule.stress}</dd></div><div><dt>Conditions</dt><dd>{rule.conditions}</dd></div><div><dt>Change</dt><dd>{rule.transformation}</dd></div></dl><p>{rule.description}</p><ChangeList changes={rule.changes} />{classes.find(item => item.id === rule.mechanism_class) && <details className="reaction-knowledge"><summary>{classes.find(item => item.id === rule.mechanism_class)?.title} · mechanism and trends</summary><strong>Steps for this rule and its stated reagents</strong><ol>{rule.mechanism.map((step,index) => <li key={index}>{step.text}</li>)}</ol><MechanismDetails item={classes.find(item => item.id === rule.mechanism_class)!} /></details>}{rule.caveat && <p className="reaction-caveat">Limit: {rule.caveat}</p>}<div className="reaction-library-actions"><button onClick={() => select(rule.smirks)}>Load reaction</button><References rule={rule} /></div></div>}
   </article>)}</div>
   {!rules.length && !libraryError && <p className="muted">No reactions match.</p>}
   {pageCount > 1 && <nav className="reaction-library-pages" aria-label="Reaction library pages"><button onClick={() => { setPage(current - 1); listTop.current?.scrollIntoView({ block:'start' }) }} disabled={current === 1}>Previous</button><span>{current} / {pageCount}</span><button onClick={() => { setPage(current + 1); listTop.current?.scrollIntoView({ block:'start' }) }} disabled={current === pageCount}>Next</button></nav>}
  </section>
 </>
}

function ChangeList({ changes }: { changes: ReactionChanges }) {
 const items = [...changes.broken.map(label => ['broken', 'Broken', label]), ...changes.formed.map(label => ['formed', 'Formed', label]), ...changes.changed.map(label => ['changed', 'Changed', label])]
 return items.length ? <div className="change-list">{items.map(([kind,title,label],index) => <span key={index} className={`change change-${kind}`}>{title} {label}</span>)}</div> : null
}

function MechanismDetails({ item }: { item: MechanismClass }) {
 return <div className="mechanism-details"><p>{item.summary}</p><dl><div><dt>When</dt><dd>{item.substrate}</dd></div><div><dt>Rate</dt><dd>{item.rate}</dd></div><div><dt>Recognise</dt><dd>{item.recognise}</dd></div><div><dt>Stereochemistry</dt><dd>{item.stereochemistry}</dd></div></dl>{item.priorities.map(ladder => <div className="mechanism-priority" key={ladder.label}><strong>{ladder.label}</strong><span>{ladder.order.join(ladder.kind === 'order' ? ' > ' : ' → ')}</span><small>{ladder.note}</small></div>)}</div>
}

function References({ rule }: { rule: ReactionRule }) {
 const external = rule.source_url && !rule.source_url.includes('wikipedia.org')
 return <span className="reaction-references">{rule.textbook && <a href="https://www.cengage.com/c/organic-chemistry-9e-brown-iverson-anslyn-foote/9780357451861/" target="_blank" rel="noopener noreferrer" title="Publisher page; section citation is from the textbook">Brown 9e, §{rule.textbook} ↗</a>}{external && <a href={rule.source_url} target="_blank" rel="noopener noreferrer">{rule.source_title} ↗</a>}</span>
}
