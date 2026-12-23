import { useCallback, useEffect, useRef, useState } from 'react'
import { MoleculeEditor, type KetcherInstance } from '../../features/molecule-editor/ui/MoleculeEditor'
import { SmilesInput } from '../../features/smiles-input/ui/SmilesInput'
import { chemistryApi, type FunctionalGroup, type Properties, type ReactionInfo, type StructureFeature } from '../../shared/api/chemistry'
import { ErrorDialog } from '../../shared/ui/ErrorDialog'
import './MoleculePage.css'
const starter='CC(=O)Oc1ccccc1C(=O)O'
const functionalGroups: {feature:FunctionalGroup;label:string}[] = [
 {feature:'fg_hydroxyl',label:'Hydroxyl'},
 {feature:'fg_phenol',label:'Phenol'},
 {feature:'fg_ether',label:'Ether'},
 {feature:'fg_carbonyl',label:'Carbonyl'},
 {feature:'fg_aldehyde',label:'Aldehyde'},
 {feature:'fg_ketone',label:'Ketone'},
 {feature:'fg_amine',label:'Amine'},
 {feature:'fg_amide',label:'Amide'},
 {feature:'fg_carboxylic_acid',label:'Carboxylic acid'},
 {feature:'fg_ester',label:'Ester'},
 {feature:'fg_nitrile',label:'Nitrile'},
 {feature:'fg_nitro',label:'Nitro'},
 {feature:'fg_halide',label:'Organic halide'},
 {feature:'fg_thiol',label:'Thiol'},
 {feature:'fg_thioether',label:'Thioether'},
 {feature:'fg_sulfonamide',label:'Sulfonamide'},
 {feature:'fg_sulfone',label:'Sulfone'},
 {feature:'fg_phosphate',label:'Phosphate'},
 {feature:'fg_alkene',label:'Alkene'},
 {feature:'fg_alkyne',label:'Alkyne'},
]
export function MoleculePage(){
 const [editor,setEditor]=useState<KetcherInstance|null>(null)
 const [smiles,setSmiles]=useState(starter),[input,setInput]=useState(starter)
 const [properties,setProperties]=useState<Properties|null>(null)
 const [infoTab,setInfoTab]=useState<'basic'|'structure'>('basic')
 const [selectedFeature,setSelectedFeature]=useState<StructureFeature|null>(null)
 const [showAllGroups,setShowAllGroups]=useState(false)
 const [infoFilter,setInfoFilter]=useState('groups')
 const [loadError,setLoadError]=useState('')
 const [numberedSvg,setNumberedSvg]=useState('')
 const [numberingBusy,setNumberingBusy]=useState(false)
 const [smirks,setSmirks]=useState(''),[reaction,setReaction]=useState<ReactionInfo|null>(null)
 const [error,setError]=useState(''),[busy,setBusy]=useState(false)
 const [mode,setMode]=useState<'molecule'|'reaction'>('molecule')
 const modeRef=useRef(mode)
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null)
 const refresh=useCallback(async(instance:KetcherInstance)=>{try{const value=await instance.getSmiles();setSmiles(value);setInput(value);setSelectedFeature(null);setNumberedSvg('');setError('')}catch{setError('This drawing cannot be converted to SMILES. Save reactions as RXN files.')}},[])
 useEffect(()=>{if(!editor)return;const subscription=editor.editor.subscribe('change',()=>{if(modeRef.current==='reaction')return;if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>void refresh(editor),400)});void editor.setMolecule(starter).then(()=>refresh(editor)).catch(()=>setError('Could not load the initial molecule.'));return()=>{if(timer.current)clearTimeout(timer.current);editor.editor.unsubscribe('change',subscription)}},[editor,refresh])
 useEffect(()=>{if(!smiles){setProperties(null);return}let active=true;chemistryApi.properties(smiles).then(data=>{if(active)setProperties(data)}).catch(()=>{if(active)setProperties(null)});return()=>{active=false}},[smiles])
 async function load(){if(!editor)return;if(!input.trim()){setLoadError('Enter a SMILES string before loading.');return}setBusy(true);try{await chemistryApi.properties(input.trim());await editor.setMolecule(input.trim());await refresh(editor);setLoadError('')}catch(cause){setLoadError(cause instanceof Error?cause.message:'Check the SMILES syntax and try again.')}finally{setBusy(false)}}
 async function showFeature(feature:StructureFeature){
  if(!editor)return
  if(selectedFeature===feature){editor.editor.selection(null);setSelectedFeature(null);return}
  try{
   const molfile=await editor.getMolfile()
   const result=await chemistryApi.highlight(molfile,feature)
   const struct=editor.editor.struct()
   const atomIds=Array.from(struct.atoms.keys())
   const bondIds=Array.from(struct.bonds.keys())
   const atoms=result.atom_indices.map(index=>atomIds[index]).filter((id):id is number=>id!==undefined)
   const bonds=result.bond_indices.map(index=>bondIds[index]).filter((id):id is number=>id!==undefined)
   const hasSelection=atoms.length>0||bonds.length>0
   editor.editor.selection(hasSelection?{atoms,bonds}:null)
   setSelectedFeature(hasSelection?feature:null)
   setError('')
  }catch{setError('Could not highlight this structure feature.')}
 }
 async function toggleNumbering(){
  if(numberedSvg){setNumberedSvg('');return}
  if(!editor)return
  setNumberingBusy(true)
  try{const result=await chemistryApi.numberedStructure(await editor.getMolfile());setNumberedSvg(result.svg);setError('')}
  catch(cause){setError(cause instanceof Error?cause.message:'Could not number this structure.')}
  finally{setNumberingBusy(false)}
 }
 async function download(format:'ket'|'rxn'){if(!editor)return;try{const content=format==='ket'?await editor.getKet():await editor.getRxn();const url=URL.createObjectURL(new Blob([content],{type:'text/plain'}));const link=document.createElement('a');link.href=url;link.download=`molecule.${format}`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch{setError(format==='rxn'?'Draw a reaction arrow before exporting an RXN file.':'Could not save the file.')}}
 useEffect(()=>{
  if(mode!=='reaction'||!editor||!smirks.trim())return
  let cancelled=false
  const debounce=setTimeout(async()=>{
   try{
    const preview=await chemistryApi.reactionPreview(smirks.trim())
    if(cancelled)return
    await editor.setMolecule(preview.rxn_block)
    if(cancelled)return
    setReaction(preview)
    setError('')
   }catch(cause){if(!cancelled){setReaction(null);setError(cause instanceof Error?cause.message:'Could not draw this reaction.')}}
  },650)
  return()=>{cancelled=true;clearTimeout(debounce)}
 },[mode,smirks,editor])
 const filters=[['groups','Groups'],['rings','Rings'],['other','Atoms'],['stereo','Stereo'],['scaffold','Scaffold']]
 const visible=(filter:string)=>infoFilter===filter
 return (
  <div className="page">
   <header className="topbar">
    <div className="brand"><span>⬡</span> Mole Studio</div>
    <div className="top-actions"><button title={mode === 'molecule' ? 'Save atoms, bonds, and layout in a Ketcher file' : 'Save the reaction as an RXN file'} onClick={() => void download(mode === 'molecule' ? 'ket' : 'rxn')}>{mode === 'molecule' ? 'Save (.ket)' : 'Save reaction (.rxn)'}</button></div>
   </header>
   <main className="workspace">
    <section className="canvas-panel">
     <div className="panel-head">
      <h1>Editor</h1>
      <div className="panel-controls">
       <div className="segmented" aria-label="Editor mode">
        <button className={mode === 'molecule' ? 'active' : ''} onClick={() => { modeRef.current='molecule'; setMode('molecule'); setSelectedFeature(null); setError('') }}>Molecule</button>
        <button className={mode === 'reaction' ? 'active' : ''} onClick={() => { modeRef.current='reaction'; setMode('reaction'); setSelectedFeature(null); setNumberedSvg(''); setError('') }}>Reaction</button>
       </div>
      </div>
     </div>
     <div className="editor-visible"><MoleculeEditor onInit={setEditor} />{numberedSvg && <div className="numbered-canvas"><div className="numbered-canvas-head"><strong>Atom numbers</strong><button onClick={()=>setNumberedSvg('')} aria-label="Close atom numbers">×</button></div><img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(numberedSvg)}`} alt="Molecule with numbered atoms" /></div>}</div>
    </section>
    <aside className="inspector">
     {mode === 'molecule' && <>
      <section className="card"><h2>SMILES</h2>
       <SmilesInput value={input} onChange={setInput} />
       <div className="row"><button className="primary" onClick={() => void load()} disabled={!editor || busy}>Load</button><button onClick={() => void navigator.clipboard.writeText(smiles)} disabled={!smiles}>Copy</button><button onClick={()=>void toggleNumbering()} disabled={!editor||numberingBusy} aria-pressed={!!numberedSvg} title="Show numbered atoms in the editor">{numberedSvg?'Hide numbers':'Numbers'}</button></div>
       {input.trim() && <a className="external-link" href={`https://pubchem.ncbi.nlm.nih.gov/#query=${encodeURIComponent(input.trim())}&input_type=smiles`} target="_blank" rel="noopener noreferrer">PubChem Search ↗</a>}
      </section>
      <section className="card"><h2>Molecule information</h2><div className="info-tabs" aria-label="Molecule information tabs"><button className={infoTab==='basic'?'active':''} onClick={()=>{setInfoTab('basic');editor?.editor.selection(null);setSelectedFeature(null)}}>Basic</button><button className={infoTab==='structure'?'active':''} onClick={()=>{setInfoTab('structure');setInfoFilter('groups')}}>Structure</button></div>{infoTab==='structure' && <div className="info-filters" aria-label="Information filter">{filters.map(([key,label])=><button key={key} className={infoFilter===key?'active':''} onClick={()=>{setInfoFilter(key);editor?.editor.selection(null);setSelectedFeature(null)}} aria-pressed={infoFilter===key}>{label}</button>)}</div>}{properties ? <div className={`property-list${infoTab==='basic'?' basic-info':''}`}>
       {infoTab==='basic' ? <>
        <Property label="Molecular formula" value={properties.formula} />
        <Property label="Molecular weight" value={`${properties.molecular_weight.toFixed(2)} g/mol`} />
        <Property label="Exact mass" value={`${properties.exact_mass.toFixed(4)} Da`} />
        <Property label="LogP" value={properties.logp.toFixed(2)} />
        <Property label="TPSA" value={`${properties.tpsa.toFixed(2)} Å²`} />
        <Property label="H-bond donors / acceptors" value={`${properties.h_bond_donors} / ${properties.h_bond_acceptors}`} />
       </> : <>
        {visible('rings') && <section className="info-section"><h3>Ring types</h3>
        <Feature label="Aromatic rings" value={String(properties.aromatic_ring_count)} feature="aromatic_rings" selected={selectedFeature} onClick={showFeature} />
        <Feature label="Total rings" value={String(properties.ring_count)} feature="rings" selected={selectedFeature} onClick={showFeature} />
        <Feature label="Saturated rings" value={String(properties.saturated_ring_count)} feature="saturated_rings" selected={selectedFeature} onClick={showFeature} />
        <Feature label="Heterocycles" value={String(properties.heterocycle_count)} feature="heterocycles" selected={selectedFeature} onClick={showFeature} />
        </section>}
        {visible('other') && <section className="info-section"><h3>Other structure</h3>
        <Feature label="Aromatic atoms" value={String(properties.aromatic_atom_count)} feature="aromatic_atoms" selected={selectedFeature} onClick={showFeature} />
        <Feature label="Formal charge" value={String(properties.formal_charge)} feature="formal_charge" selected={selectedFeature} onClick={showFeature} />
        <Feature label="Heteroatoms" value={String(properties.heteroatom_count)} feature="heteroatoms" selected={selectedFeature} onClick={showFeature} />
        <Feature label="Rotatable bonds" value={String(properties.rotatable_bonds)} feature="rotatable_bonds" selected={selectedFeature} onClick={showFeature} />
        <Feature label="Fraction Csp³" value={`${(properties.fraction_csp3*100).toFixed(1)}%`} feature="sp3_carbons" selected={selectedFeature} onClick={showFeature} description="The fraction of carbon atoms with sp³ hybridization." />
        </section>}
        {visible('groups') && <section className="info-section"><div className="property-group-head"><h3>Functional groups</h3><button className="group-toggle" onClick={()=>setShowAllGroups(value=>!value)}>{showAllGroups?'Show detected':`Show all ${functionalGroups.length}`}</button></div>
        {functionalGroups.filter(({feature})=>showAllGroups||properties.functional_groups[feature]>0).map(({feature,label})=><Feature key={feature} label={label} value={String(properties.functional_groups[feature])} feature={feature} selected={selectedFeature} onClick={showFeature} />)}
        {!showAllGroups && functionalGroups.every(({feature})=>properties.functional_groups[feature]===0) && <p className="muted">None detected</p>}
        </section>}
        {visible('stereo') && <section className="info-section"><h3>Stereocenters</h3>
        <Feature label="R centers" value={String(properties.stereocenters.r)} feature="stereo_r" selected={selectedFeature} onClick={showFeature} />
        <Feature label="S centers" value={String(properties.stereocenters.s)} feature="stereo_s" selected={selectedFeature} onClick={showFeature} />
        <Feature label="Unassigned centers" value={String(properties.stereocenters.unassigned)} feature="stereo_unassigned" selected={selectedFeature} onClick={showFeature} />
        </section>}
        {visible('scaffold') && <section className="info-section"><h3>Core scaffold</h3>
        <Feature label="Murcko scaffold" value={properties.scaffold_smiles || 'None'} feature="core_scaffold" selected={selectedFeature} onClick={showFeature} />
        </section>}
       </>}
      </div> : <p className="muted">Molecule properties are unavailable.</p>}</section>
     </>}
     {mode === 'reaction' && <section className="card"><h2>SMIRKS</h2>
      <textarea value={smirks} onChange={event => {setSmirks(event.target.value);setReaction(null)}} placeholder="[C:1]=[O:2]>>[C:1]-[O:2]" aria-label="SMIRKS input" />
      {reaction && <p className="valid">✓ {reaction.reactant_templates} reactant{reaction.reactant_templates===1?'':'s'} → {reaction.product_templates} product{reaction.product_templates===1?'':'s'}{reaction.warning && ` · ${reaction.warning}`}</p>}
     </section>}
     {error && <div className="error" role="alert">{error}</div>}
    </aside>
   </main>
   {loadError && <ErrorDialog message={loadError} onClose={()=>setLoadError('')} />}
  </div>
 )
}
function Property({label,value}:{label:string;value:string}){return <div className="property"><span>{label}</span><strong>{value}</strong></div>}
function Feature({label,value,feature,selected,onClick,description}:{label:string;value:string;feature:StructureFeature;selected:StructureFeature|null;onClick:(feature:StructureFeature)=>void;description?:string}){return <button className={`property feature${selected===feature?' selected':''}`} onClick={()=>onClick(feature)} aria-pressed={selected===feature} title={description??`Highlight ${label.toLowerCase()}`}><span>{label}</span><strong>{value}</strong></button>}
