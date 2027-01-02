import { useEffect, useRef, useState } from 'react'
import type { KetcherInstance } from '../../features/molecule-editor/ui/MoleculeEditor'
import { chemistryApi, type ApplyOutcome, type MechanismClass, type ReactionCenter, type ReactionPreview, type ReactionRule, type SimilarReaction } from '../../entities/chemistry/api'
import { ReactionLibraryDetail } from './ReactionLibraryDetail'
import { useT } from '../../shared/i18n/language'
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

export function ReactionPanel({ editor, smirks, moleculeSmiles, preserveDrawing, onSmirksChange, onError }: { editor: KetcherInstance | null; smirks: string; moleculeSmiles: string; preserveDrawing: boolean; onSmirksChange: (value: string) => void; onError: (message: string) => void }) {
 const t = useT()
 const [preview, setPreview] = useState<ReactionPreview | null>(null)
 const [example, setExample] = useState<Example | null>(null)
 const [showCenter, setShowCenter] = useState(true)
 const [library, setLibrary] = useState<ReactionRule[]>([])
 const [categories, setCategories] = useState<string[]>([])
 const [stresses, setStresses] = useState<string[]>([])
 const [classes, setClasses] = useState<MechanismClass[]>([])
 const [similar, setSimilar] = useState<SimilarReaction[]>([])
 const [category, setCategory] = useState('All')
 const [stress, setStress] = useState('All')
 const [filterOpen, setFilterOpen] = useState(false)
 const [query, setQuery] = useState('')
 const [page, setPage] = useState(1)
 const [expanded, setExpanded] = useState<string | null>(null)
 const [libraryError, setLibraryError] = useState('')
 const [custom, setCustom] = useState<CustomRule[]>(loadCustom)
 const initialSmirks = useRef(smirks)
 const initialDraft = useRef(preserveDrawing)
 const listTop = useRef<HTMLDivElement>(null)
 const filterRef = useRef<HTMLElement>(null)
 useEffect(() => {
  chemistryApi.reactionLibrary().then(data => {
   setLibrary(data.reactions); setCategories(data.categories); setStresses(data.stresses); setClasses(data.classes)
   if (initialDraft.current) return
   const requested = new URLSearchParams(window.location.search).get('rule')
   const selected = data.reactions.find(rule => rule.id === requested)
   if (selected) onSmirksChange(selected.smirks)
   else if (!initialSmirks.current.trim() && data.reactions[0]) onSmirksChange(data.reactions[0].smirks)
  }).catch(() => setLibraryError('Could not load the reaction library.'))
 }, [onSmirksChange])
 useEffect(() => {
  try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(custom)) } catch { /* custom rules remain available in memory */ }
 }, [custom])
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
  if (!editor || !target || preserveDrawing) return
  let cancelled = false
  void (async () => {
   editor.editor.highlights.clear()
   try { await editor.setMolecule(target.rxn_block) } catch { if (!cancelled) onError('Could not draw this reaction.'); return }
   if (!cancelled && showCenter) highlightCenter(editor, target.center)
  })()
  return () => { cancelled = true }
 }, [editor, preview, example, showCenter, onError, preserveDrawing])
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
 const select = (value: string) => onSmirksChange(value)
 const saveCustom = () => { const name = library.find(rule => rule.smirks === smirks.trim())?.name ?? `Custom rule ${custom.length + 1}`; setCustom(items => [...items, { id: crypto.randomUUID(), name, smirks: smirks.trim() }]) }
 const activeFilters = Number(category !== 'All') + Number(stress !== 'All')
 return <>
  <section className="card reaction-card">
   <div className="reaction-heading"><h2>SMIRKS</h2><a className="reaction-map-link" href="/reaction-map" aria-label="Open reaction map" title="Open reaction map"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 5 9 3l6 2 6-2v16l-6 2-6-2-6 2V5ZM9 3v16m6-14v16" /></svg></a></div>
   <div className="reaction-input-wrap"><textarea value={smirks} onChange={event => select(event.target.value)} placeholder="[C:1]=[O:2]>>[C:1]-[O:2]" aria-label="SMIRKS input" spellCheck={false} autoCapitalize="off" autoCorrect="off" /><button className="reaction-copy" type="button" onClick={() => void navigator.clipboard.writeText(smirks)} disabled={!smirks.trim()} aria-label="Copy SMIRKS" title="Copy SMIRKS"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg></button></div>
   {preview?.warning && <p className="reaction-warning">{preview.warning}</p>}
   <div className="reaction-controls"><label className="center-toggle"><input type="checkbox" checked={showCenter} onChange={event => setShowCenter(event.target.checked)} disabled={!preview} /> {t('Highlight','강조')}</label><button type="button" onClick={saveCustom} disabled={!preview || custom.some(rule => rule.smirks === smirks.trim())}>{custom.some(rule => rule.smirks === smirks.trim()) ? t('Saved','저장됨') : t('Save','저장')}</button></div>
   {similar.length > 0 && <section className="similar" aria-label="Similar reactions"><h3>{t('Similar reactions','유사 반응')}</h3><table><thead><tr><th>{t('Reaction','반응')}</th><th>{t('Similarity','유사도')}</th></tr></thead><tbody>{similar.map(item => <tr key={item.id}><td><button type="button" onClick={() => select(item.smirks)} title={`Load ${item.name}`}>{item.name}</button></td><td>{Math.round(item.score * 100)}%</td></tr>)}</tbody></table>
   </section>}
  </section>
  <section className="card reaction-library" ref={filterRef}><h2>{t('Reaction library','반응 라이브러리')}</h2>
   <div className="library-filters"><input value={query} onChange={event => { setQuery(event.target.value); setPage(1) }} placeholder={t("Search reactions","반응 검색")} aria-label={t("Search reactions","반응 검색")} /><div className="library-filter-wrap"><button className={`library-filter-trigger${activeFilters ? ' has-filters' : ''}`} type="button" onClick={() => setFilterOpen(!filterOpen)} aria-expanded={filterOpen} aria-controls="reaction-library-filter-panel" aria-label={t("Filter reactions","반응 필터")} title={t("Filter reactions","반응 필터")}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M7 12h10m-7 5h4"/><circle cx="8" cy="7" r="2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="2" fill="currentColor" stroke="none"/></svg>{activeFilters > 0 && <span className="library-filter-badge" aria-hidden="true">{activeFilters}</span>}</button>
   {filterOpen && <div className="library-filter-popover" id="reaction-library-filter-panel"><div className="library-filter-head"><strong>{t("Filter reactions","반응 필터")}</strong><button type="button" onClick={() => { setCategory('All'); setStress('All'); setPage(1); setFilterOpen(false) }} disabled={!activeFilters}>{t("Clear all","모두 해제")}</button></div><div className="library-filter-options"><div className="library-filter-group" role="group" aria-label="Reaction type"><span>{t("Reaction type","반응 유형")}</span><div>{['All', ...categories].map(name => <button type="button" key={name} className={category === name ? 'selected' : ''} aria-pressed={category === name} onClick={() => { setCategory(name); setPage(1); setFilterOpen(false) }}>{name === 'All' ? t('All types','전체 유형') : name}</button>)}</div></div><div className="library-filter-group" role="group" aria-label="Conditions"><span>{t("Conditions","조건")}</span><div>{['All', ...stresses].map(name => <button type="button" key={name} className={stress === name ? 'selected' : ''} aria-pressed={stress === name} onClick={() => { setStress(name); setPage(1); setFilterOpen(false) }}>{name === 'All' ? t('All conditions','전체 조건') : name}</button>)}</div></div></div></div>}</div></div>
   <div className="library-results" ref={listTop}><p className="library-count" role="status">{rules.length}{t(" reactions","개 반응")}</p>{category !== 'All' && <button type="button" onClick={() => { setCategory('All'); setPage(1) }} aria-label={`Remove ${category} filter`}>{category} <span aria-hidden="true">×</span></button>}{stress !== 'All' && <button type="button" onClick={() => { setStress('All'); setPage(1) }} aria-label={`Remove ${stress} filter`}>{stress} <span aria-hidden="true">×</span></button>}</div>
   {libraryError && <p role="alert">{libraryError}</p>}
   {custom.length > 0 && <div className="custom-rules"><h3>{t("My rules","내 규칙")}</h3>{custom.map(rule => <div key={rule.id}><button onClick={() => select(rule.smirks)}>{rule.name}</button><button onClick={() => setCustom(items => items.filter(item => item.id !== rule.id))} aria-label={`Remove ${rule.name}`}>×</button></div>)}</div>}
   <div className="reaction-library-list">{shown.map(rule => <article key={rule.id} className={smirks.trim() === rule.smirks ? 'active' : ''}>
    <button className="reaction-library-row" onClick={() => setExpanded(expanded === rule.id ? null : rule.id)} aria-expanded={expanded === rule.id}><span><strong>{rule.name}</strong><small>{rule.transformation}</small></span><span className="reaction-library-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg></span></button>
    {expanded === rule.id && <ReactionLibraryDetail rule={rule} mechanism={classes.find(item => item.id === rule.mechanism_class)} onLoad={() => select(rule.smirks)} />}
   </article>)}</div>
   {!rules.length && !libraryError && <p className="muted">{t("No reactions match the current search and filters.")}</p>}
   {pageCount > 1 && <nav className="reaction-library-pages" aria-label="Reaction library pages"><button onClick={() => { setPage(current - 1); listTop.current?.scrollIntoView({ block:'start' }) }} disabled={current === 1}>{t("Previous","이전")}</button><span>{current} / {pageCount}</span><button onClick={() => { setPage(current + 1); listTop.current?.scrollIntoView({ block:'start' }) }} disabled={current === pageCount}>{t("Next","다음")}</button></nav>}
  </section>
 </>
}
