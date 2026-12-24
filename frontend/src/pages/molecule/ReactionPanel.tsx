import { useEffect, useRef, useState } from 'react'
import type { KetcherInstance } from '../../features/molecule-editor/ui/MoleculeEditor'
import { ReactionMap } from './ReactionMap'
import { chemistryApi, type ApplyOutcome, type Concept, type MapGroup, type MechanismClass, type MechanismElement, type ReactionCenter, type ReactionChanges, type ReactionPreview, type ReactionRule } from '../../shared/api/chemistry'
import './ReactionPanel.css'

const COLORS = { broken: '#fda29b', formed: '#86e3a8', changed: '#fcd77a' }
const CUSTOM_KEY = 'mole-studio.custom-reactions'
interface CustomRule { id: string; name: string; smirks: string }

const PAGE_SIZE = 5

function loadCustom(): CustomRule[] {
 try { const value = JSON.parse(localStorage.getItem(CUSTOM_KEY) ?? '[]'); return Array.isArray(value) ? value : [] } catch { return [] }
}

// Ketcher keeps atoms and bonds in the order the RXN block lists them, so the
// backend's flat indices map onto the editor's ids by position.
function highlightCenter(editor: KetcherInstance, center: ReactionCenter): boolean {
 const struct = editor.editor.struct()
 const atomIds = Array.from(struct.atoms.keys()), bondIds = Array.from(struct.bonds.keys())
 if (atomIds.length !== center.atom_symbols.length) return false
 const element = /^[A-Z][a-z]?$/
 const mismatch = center.atom_symbols.some((symbol, index) => {
  const label = struct.atoms.get(atomIds[index])?.label ?? ''
  return element.test(symbol) && element.test(label) && symbol !== label
 })
 if (mismatch) return false
 const atoms = (indices: number[]) => indices.map(index => atomIds[index]).filter((id): id is number => id !== undefined)
 const bonds = (indices: number[]) => indices.map(index => bondIds[index]).filter((id): id is number => id !== undefined)
 const changed = new Set(center.changed_bonds)
 editor.editor.highlights.clear()
 editor.editor.highlights.create(
  { atoms: atoms(center.reactant_atoms), bonds: bonds(center.reactant_bonds), rgroupAttachmentPoints: [], color: COLORS.broken },
  { atoms: atoms(center.product_atoms), bonds: bonds(center.product_bonds), rgroupAttachmentPoints: [], color: COLORS.formed },
  { atoms: [], bonds: bonds([...changed]), rgroupAttachmentPoints: [], color: COLORS.changed },
 )
 return true
}

interface Example { title: string; reactants: string; outcome: ApplyOutcome }

export function ReactionPanel({ editor, smirks, moleculeSmiles, onSmirksChange, onError }: { editor: KetcherInstance | null; smirks: string; moleculeSmiles: string; onSmirksChange: (value: string) => void; onError: (message: string) => void }) {
 const [preview, setPreview] = useState<ReactionPreview | null>(null)
 const [example, setExample] = useState<Example | null>(null)
 const [view, setView] = useState<'example' | 'rule'>('example')
 const [showCenter, setShowCenter] = useState(true)
 const [centerDrawn, setCenterDrawn] = useState(true)
 const [library, setLibrary] = useState<ReactionRule[]>([])
 const [categories, setCategories] = useState<string[]>([])
 const [stresses, setStresses] = useState<string[]>([])
 const [concepts, setConcepts] = useState<Concept[]>([])
 const [elements, setElements] = useState<MechanismElement[]>([])
 const [groups, setGroups] = useState<MapGroup[]>([])
 const [classes, setClasses] = useState<MechanismClass[]>([])
 const [mechanismClass, setMechanismClass] = useState('All')
 const [group, setGroup] = useState('')
 const [openClass, setOpenClass] = useState<string | null>(null)
 const [mechanismSource, setMechanismSource] = useState('')
 const [openMechanism, setOpenMechanism] = useState<string | null>(null)
 const [stress, setStress] = useState('All')
 const [openConcept, setOpenConcept] = useState<string | null>(null)
 const [libraryError, setLibraryError] = useState('')
 const [category, setCategory] = useState('All')
 const [query, setQuery] = useState('')
 const [page, setPage] = useState(1)
 const listTop = useRef<HTMLParagraphElement>(null)
 const [custom, setCustom] = useState<CustomRule[]>(loadCustom)
 const [customName, setCustomName] = useState('')

 // Opening the reaction view with no rule shows the first library reaction.
 const initialSmirks = useRef(smirks)
 useEffect(() => {
  chemistryApi.reactionLibrary().then(data => {
   setLibrary(data.reactions); setCategories(data.categories); setStresses(data.stresses)
   setElements(data.elements); setMechanismSource(data.mechanism_source); setClasses(data.classes); setGroups(data.groups)
   if (!initialSmirks.current.trim() && data.reactions[0]) onSmirksChange(data.reactions[0].smirks)
  }).catch(() => setLibraryError('Could not load the reaction library.'))
  chemistryApi.concepts().then(setConcepts).catch(() => undefined)
 }, [onSmirksChange])
 useEffect(() => { localStorage.setItem(CUSTOM_KEY, JSON.stringify(custom)) }, [custom])
 useEffect(() => () => { editor?.editor.highlights.clear() }, [editor])

 // Fetch the rule template and one concrete example: the library example,
 // otherwise the drawn molecule when the rule applies to it.
 useEffect(() => {
  const value = smirks.trim()
  if (!value) return
  let cancelled = false
  const debounce = setTimeout(async () => {
   try {
    const result = await chemistryApi.reactionPreview(value)
    let next: Example | null = null
    const rule = library.find(item => item.smirks === value)
    const sources = [rule && { title: 'Library example', reactants: rule.example }, moleculeSmiles && { title: 'Drawn molecule', reactants: moleculeSmiles }]
    for (const source of sources) {
     if (!source) continue
     try {
      const outcome = (await chemistryApi.applyReaction(source.reactants, value))[0]?.outcomes[0]
      if (outcome) { next = { ...source, outcome }; break }
     } catch { /* try the next source */ }
    }
    if (cancelled) return
    setPreview(result); setExample(next); onError('')
   } catch (cause) { if (!cancelled) { setPreview(null); setExample(null); onError(cause instanceof Error ? cause.message : 'Could not draw this reaction.') } }
  }, 650)
  return () => { cancelled = true; clearTimeout(debounce) }
 }, [smirks, library, moleculeSmiles, onError])

 useEffect(() => {
  const target = view === 'example' && example ? example.outcome : preview
  if (!editor || !target) return
  let cancelled = false
  void (async () => {
   editor.editor.highlights.clear()
   try { await editor.setMolecule(target.rxn_block) } catch { if (!cancelled) onError('Could not draw this reaction.'); return }
   if (!cancelled) setCenterDrawn(showCenter ? highlightCenter(editor, target.center) : true)
  })()
  return () => { cancelled = true }
 }, [editor, view, preview, example, showCenter, onError])

 const term = query.trim().toLowerCase()
 const rules = library.filter(rule => (category === 'All' || rule.category === category)
  && (stress === 'All' || rule.stress === stress)
  && (mechanismClass === 'All' || rule.mechanism_class === mechanismClass)
  && (!group || rule.from_group === group)
  && (!term || `${rule.name} ${rule.transformation} ${rule.conditions} ${rule.topic}`.toLowerCase().includes(term)))
 const conceptById = new Map(concepts.map(concept => [concept.id, concept]))
 const elementById = new Map(elements.map(element => [element.id, element]))
 const classById = new Map(classes.map(item => [item.id, item]))
 const groupLabel = groups.find(item => item.id === group)?.label ?? group
 const customRules = custom.filter(rule => category === 'All' && (!term || rule.name.toLowerCase().includes(term)))
 const pageCount = Math.max(1, Math.ceil(rules.length / PAGE_SIZE))
 const current = Math.min(page, pageCount)
 const start = (current - 1) * PAGE_SIZE
 const shown = rules.slice(start, start + PAGE_SIZE)
 // Any change to the filters starts the list again from the first page.
 const filterBy = <T,>(apply: (value: T) => void) => (value: T) => { apply(value); setPage(1) }
 const goTo = (next: number) => { setPage(next); listTop.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }) }
 const select = (value: string, showExample = false) => { onSmirksChange(value); if (showExample) setView('example') }
 const saveCustom = () => {
  const name = customName.trim() || `Custom rule ${custom.length + 1}`
  setCustom(rules => [...rules, { id: crypto.randomUUID(), name, smirks: smirks.trim() }]); setCustomName('')
 }
 const showingExample = view === 'example' && !!example

 return <>
  <section className="card"><h2>SMIRKS</h2>
   <div className="reaction-input-wrap"><textarea value={smirks} onChange={event => select(event.target.value)} placeholder="[C:1]=[O:2]>>[C:1]-[O:2]" aria-label="SMIRKS input" spellCheck={false} autoCapitalize="off" autoCorrect="off" /><button className="reaction-copy" type="button" onClick={() => void navigator.clipboard.writeText(smirks)} disabled={!smirks.trim()} aria-label="Copy SMIRKS" title="Copy SMIRKS"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg></button></div>
   {preview && <p className="valid">✓ {preview.reactant_templates} reactant{preview.reactant_templates === 1 ? '' : 's'} → {preview.product_templates} product{preview.product_templates === 1 ? '' : 's'}{preview.warning && ` · ${preview.warning}`}</p>}
   {preview && <div className="reaction-center">
    <div className="info-tabs" aria-label="Reaction view"><button className={showingExample ? 'active' : ''} onClick={() => setView('example')} disabled={!example}>Example</button><button className={showingExample ? '' : 'active'} onClick={() => setView('rule')}>Rule template</button></div>
    {showingExample && <p className="example-line"><span>{example.title}</span><code>{example.reactants} → {example.outcome.products}</code></p>}
    {!example && <p className="muted">No example molecule fits this rule yet, so the rule template is shown.</p>}
    <label className="center-toggle"><input type="checkbox" checked={showCenter} onChange={event => setShowCenter(event.target.checked)} /> Highlight reaction center</label>
    <ChangeList changes={preview.changes} />
    {showCenter && !centerDrawn && <p className="muted">This rule could not be matched to the drawing, so the center is not highlighted.</p>}
    {preview.center.reactant_atoms.length + preview.center.product_atoms.length === 0 && <p className="muted">No bond changes found. Add atom maps (e.g. [C:1]) so atoms can be followed across the arrow.</p>}
   </div>}
   {smirks.trim() && <div className="save-rule"><input value={customName} onChange={event => setCustomName(event.target.value)} placeholder="Name this rule" aria-label="Custom rule name" /><button onClick={saveCustom}>Save rule</button></div>}
  </section>
  <section className="card"><h2>Reaction map</h2>
   <p className="map-intro">Every rule as an arrow between functional groups. Hover a group to follow what it turns into, and click a group or an arrow to see the rules behind it.</p>
   <ReactionMap
    onPickRule={id => { const rule = library.find(item => item.id === id); if (rule) select(rule.smirks, true) }}
    onPickGroup={group => { setGroup(group); setPage(1) }} />
   <span className="map-actions"><a href="/api/reactions/map" target="_blank" rel="noopener noreferrer">Open the printable map ↗</a><a href="/api/reactions/map" download="mole-studio-reaction-map.svg">Download SVG</a></span>
   {mechanismSource && <p className="map-source">{mechanismSource}</p>}
  </section>
  <section className="card"><h2>Reaction library</h2>
   {group && <p className="library-filter">Showing rules that start from <strong>{groupLabel}</strong><button onClick={() => { setGroup(''); setPage(1) }}>Clear</button></p>}
   <input className="library-search" value={query} onChange={event => filterBy(setQuery)(event.target.value)} placeholder="Search reactions" aria-label="Search reactions" />
   <div className="library-categories">{['All', ...categories].map(name => <button key={name} className={category === name ? 'active' : ''} onClick={() => filterBy(setCategory)(name)}>{name}</button>)}</div>
   <div className="library-categories stress-row">{['All', ...stresses].map(name => <button key={name} className={stress === name ? 'active' : ''} onClick={() => filterBy(setStress)(name)}>{name === 'All' ? 'Any condition' : name}</button>)}</div>
   <div className="library-categories class-row">
    <button className={mechanismClass === 'All' ? 'active' : ''} onClick={() => filterBy(setMechanismClass)('All')}>Any mechanism</button>
    {classes.map(item => <button key={item.id} className={mechanismClass === item.id ? 'active' : ''} onClick={() => filterBy(setMechanismClass)(item.id)} title={item.summary}>{item.title.split(' — ')[0]}</button>)}
   </div>
   {mechanismClass !== 'All' && classById.has(mechanismClass) && <ClassNote item={classById.get(mechanismClass)!} elementById={elementById} />}
   <p className="library-count" ref={listTop}>{rules.length ? `${start + 1}-${start + shown.length} of ${rules.length}` : '0'} reaction{rules.length === 1 ? '' : 's'}{rules.length !== library.length && ` · filtered from ${library.length}`}</p>
   {libraryError && <p className="muted">{libraryError}</p>}
   <div className="rule-list">
    {customRules.length > 0 && <h4 className="rule-group">My rules</h4>}
    {customRules.map(rule => <article key={rule.id} className={`rule${smirks.trim() === rule.smirks ? ' active' : ''}`}>
     <button className="rule-main" onClick={() => select(rule.smirks, true)}><strong>{rule.name}</strong><code>{rule.smirks}</code></button>
     <button className="rule-remove" onClick={() => setCustom(rules => rules.filter(item => item.id !== rule.id))} aria-label={`Remove ${rule.name}`} title="Remove this rule">×</button>
    </article>)}
    {customRules.length > 0 && rules.length > 0 && <h4 className="rule-group">Built-in</h4>}
    {shown.map(rule => <article key={rule.id} className={`rule${smirks.trim() === rule.smirks ? ' active' : ''}`}>
     <button className="rule-main" onClick={() => select(rule.smirks, true)}>
      <span className="rule-head"><strong>{rule.name}</strong><span className="rule-category">{rule.topic}</span></span>
      <span className="rule-field"><span>Type</span>{rule.category} · {rule.stress}</span>
      <span className="rule-field"><span>Transformation</span>{rule.transformation}</span>
      <span className="rule-field"><span>Conditions</span>{rule.conditions}</span>
      <span className="rule-field"><span>Example</span><code>{rule.example} → {rule.example_products}</code></span>
      <img className="rule-figure" src={`/api/reactions/${rule.id}/image`} alt={`${rule.name}: ${rule.example} gives ${rule.example_products}`} loading="lazy" width={560} height={170} />
      <span className="rule-description">{rule.description}</span>
      {rule.caveat && <span className="rule-caveat" title="What this rule does not model">{rule.caveat}</span>}
      <ChangeList changes={rule.changes} />
     </button>
     <span className="rule-class-row">
      <button className="class-chip" onClick={() => setOpenClass(openClass === `${rule.id}:${rule.mechanism_class}` ? null : `${rule.id}:${rule.mechanism_class}`)} aria-expanded={openClass === `${rule.id}:${rule.mechanism_class}`} title="What kind of mechanism this is">
       {classById.get(rule.mechanism_class)?.title ?? rule.mechanism_class}
      </button>
     </span>
     {openClass === `${rule.id}:${rule.mechanism_class}` && classById.has(rule.mechanism_class) && <ClassNote item={classById.get(rule.mechanism_class)!} elementById={elementById} />}
     <button className="mechanism-toggle" onClick={() => setOpenMechanism(openMechanism === rule.id ? null : rule.id)} aria-expanded={openMechanism === rule.id}>
      {openMechanism === rule.id ? 'Hide' : 'Show'} mechanism · {rule.mechanism.length} step{rule.mechanism.length === 1 ? '' : 's'}
      {rule.textbook && <span className="mechanism-ref">Brown 9e, {rule.textbook}</span>}
     </button>
     {openMechanism === rule.id && <ol className="mechanism">
      {rule.mechanism.map((step, index) => <li key={index}>
       <span className="mechanism-element" title={elementById.get(step.element)?.summary ?? ''}>{elementById.get(step.element)?.title ?? step.element}</span>
       <span>{step.text}</span>
      </li>)}
     </ol>}
     <span className="rule-concepts">
      <a className="rule-source" href={rule.source_url} target="_blank" rel="noopener noreferrer" title={`Reference: ${rule.source_title}`}>{rule.source_title} ↗</a>{rule.concepts.map(id => conceptById.get(id)).filter((concept): concept is Concept => !!concept).map(concept =>
      <button key={concept.id} className="concept-chip" onClick={() => setOpenConcept(openConcept === `${rule.id}:${concept.id}` ? null : `${rule.id}:${concept.id}`)} aria-expanded={openConcept === `${rule.id}:${concept.id}`}>{concept.title}</button>)}</span>
     {rule.concepts.map(id => conceptById.get(id)).filter((concept): concept is Concept => !!concept).map(concept =>
      openConcept === `${rule.id}:${concept.id}` && <ConceptNote key={concept.id} concept={concept} />)}
    </article>)}
    {!rules.length && !customRules.length && !libraryError && <p className="muted">No reactions match.</p>}
   </div>
   {pageCount > 1 && <Pager page={current} pageCount={pageCount} onGo={goTo} />}
  </section>
 </>
}

function ClassNote({ item, elementById }: { item: MechanismClass; elementById: Map<string, MechanismElement> }) {
 const rows: [string, string][] = [['Rate', item.rate], ['Which substrates', item.substrate],
  ['Stereochemistry', item.stereochemistry], ['How to spot it', item.recognise]]
 return <div className="class-note">
  <strong>{item.title}</strong>
  <p className="class-summary">{item.summary}</p>
  <p className="class-steps">{item.steps.map(step => elementById.get(step)?.title ?? step).join(' → ')}</p>
  <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  <p className="class-source">{item.family} · Brown 9e, {item.source.replace('Brown, Organic Chemistry 9e, ', '')}</p>
 </div>
}

function Pager({ page, pageCount, onGo }: { page: number; pageCount: number; onGo: (page: number) => void }) {
 // Always offer the first and last page, with a short window around the current one.
 const window = [page - 1, page, page + 1].filter(value => value > 1 && value < pageCount)
 const numbers = [1, ...window, pageCount].filter((value, index, all) => all.indexOf(value) === index)
 return <nav className="pager" aria-label="Reaction library pages">
  <button onClick={() => onGo(page - 1)} disabled={page === 1} aria-label="Previous page">Previous</button>
  <span className="pager-pages">{numbers.map((value, index) => <span key={value}>
   {index > 0 && value - numbers[index - 1] > 1 && <span className="pager-gap">…</span>}
   <button className={value === page ? 'active' : ''} onClick={() => onGo(value)} aria-current={value === page ? 'page' : undefined}>{value}</button>
  </span>)}</span>
  <button onClick={() => onGo(page + 1)} disabled={page === pageCount} aria-label="Next page">Next</button>
 </nav>
}

function ConceptNote({ concept }: { concept: Concept }) {
 return <div className="concept-note">
  <strong>{concept.title}</strong>
  <p className="concept-summary">{concept.summary}</p>
  {concept.body.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
  <ul>{concept.examples.map(example => <li key={example}>{example}</li>)}</ul>
 </div>
}

function ChangeList({ changes }: { changes: ReactionChanges }) {
 const items = [...changes.broken.map(label => ['broken', 'Broken', label]), ...changes.formed.map(label => ['formed', 'Formed', label]), ...changes.changed.map(label => ['changed', 'Changed', label])]
 if (!items.length) return null
 return <span className="change-list">{items.map(([kind, title, label], index) => <span key={index} className={`change change-${kind}`} title={kind === 'changed' ? 'Bond order or charge change' : `${title} bond`}>{title} {label}</span>)}</span>
}
