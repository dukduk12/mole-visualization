import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { MoleculeEditor, type KetcherInstance } from '../../features/molecule-editor/ui/MoleculeEditor'
import { AtomIdOverlay } from '../../features/molecule-editor/ui/AtomIdOverlay'
import { SmilesInput } from '../../features/smiles-input/ui/SmilesInput'
import { SmilesAtomMap } from '../../features/smiles-input/ui/SmilesAtomMap'
import { chemistryApi, geometryEligibility, organicGeometry, type FunctionalGroup, type GeometryEligibility, type OrganicGeometry, type InorganicFormat, type InorganicStructure, type IupacName, type Properties, type StructureFeature } from '../../entities/chemistry/api'
import { ErrorDialog } from '../../shared/ui/ErrorDialog'
import { StructureFilters } from '../../features/structure-filters/ui/StructureFilters'
import { InorganicPanel } from '../../widgets/inorganic/InorganicPanel'
import { InorganicWorkspace } from '../../widgets/inorganic/InorganicWorkspace'
import { OrganicWorkspace } from '../../widgets/organic/OrganicWorkspace'
import { QuantumPanel } from '../../widgets/quantum/QuantumPanel'
import { ReactionPanel } from '../../widgets/reaction/ReactionPanel'
import './MoleculePage.css'
const starter='CC(=O)Oc1ccccc1C(=O)O'
const functionalGroups: {feature:FunctionalGroup;label:string}[] = [
 {feature:'fg_hydroxyl',label:'Alcohol OH'},
 {feature:'fg_phenol',label:'Phenol'},
 {feature:'fg_ether',label:'Ether'},
 {feature:'fg_carbonyl',label:'Carbonyl'},
 {feature:'fg_aldehyde',label:'Aldehyde'},
 {feature:'fg_ketone',label:'Ketone'},
 {feature:'fg_amine',label:'Amine'},
 {feature:'fg_amide',label:'Amide'},
 {feature:'fg_carbonyl_nitrogen',label:'C=O–N'},
 {feature:'fg_carbamic_acid',label:'Carbamic acid'},
 {feature:'fg_carboxylic_acid',label:'Carboxylic acid'},
 {feature:'fg_carboxylate',label:'Carboxylate'},
 {feature:'fg_ester',label:'Ester'},
 {feature:'fg_carbamate',label:'Carbamate'},
 {feature:'fg_carbonate',label:'Carbonate'},
 {feature:'fg_anhydride',label:'Anhydride bridges'},
 {feature:'fg_acyl_halide',label:'Acyl halide'},
 {feature:'fg_thioester',label:'Thioester'},
 {feature:'fg_other_carbonyl',label:'Other C=O sites'},
 {feature:'fg_nitrile',label:'Nitrile'},
 {feature:'fg_imine',label:'Imine'},
 {feature:'fg_nitro',label:'Nitro'},
 {feature:'fg_halide',label:'Organic halide'},
 {feature:'fg_thiol',label:'Thiol'},
 {feature:'fg_thioether',label:'Thioether'},
 {feature:'fg_sulfoxide',label:'Sulfoxide'},
 {feature:'fg_sulfonamide',label:'Sulfonamide'},
 {feature:'fg_sulfone',label:'Sulfone'},
 {feature:'fg_phosphate',label:'Phosphate'},
 {feature:'fg_phosphonate',label:'Phosphonate'},
 {feature:'fg_alkene',label:'Alkene'},
 {feature:'fg_alkyne',label:'Alkyne'},
]
const carbonylSubtypes: FunctionalGroup[] = ['fg_carboxylic_acid','fg_carboxylate','fg_ester','fg_carbonate','fg_anhydride','fg_acyl_halide','fg_thioester','fg_aldehyde','fg_ketone','fg_other_carbonyl']
const carbonylNitrogenSubtypes: FunctionalGroup[] = ['fg_amide','fg_carbamate','fg_carbamic_acid']
const oxygenSubtypes: FunctionalGroup[] = ['fg_hydroxyl','fg_phenol','fg_ether']
const nitrogenSubtypes: FunctionalGroup[] = ['fg_amine','fg_nitrile','fg_imine','fg_nitro']
const sulfurSubtypes: FunctionalGroup[] = ['fg_thiol','fg_thioether','fg_sulfoxide','fg_sulfonamide','fg_sulfone']
export function MoleculePage(){
 const [editor,setEditor]=useState<KetcherInstance|null>(null)
 const [smiles,setSmiles]=useState(starter),[input,setInput]=useState(starter)
 const [propertyResult,setPropertyResult]=useState<{smiles:string;properties:Properties}|null>(null)
 const properties=propertyResult?.smiles===smiles?propertyResult.properties:null
 const [iupacLookup,setIupacLookup]=useState<{smiles:string;status:'found'|'missing'|'error';result?:IupacName}|null>(null)
 const iupacCache=useRef(new Map<string,IupacName|null>())
 const [infoTab,setInfoTab]=useState<'basic'|'structure'|'inorganic'|'quantum'>('basic')
 const [inorganicView,setInorganicView]=useState<InorganicStructure|null>(null)
 const [inorganicSource,setInorganicSource]=useState<{content:string;format:InorganicFormat}|null>(null)
 const [donorOverrides,setDonorOverrides]=useState<Record<string,number[]>>({})
 const [showInorganicView,setShowInorganicView]=useState(false)
 const [organicView,setOrganicView]=useState<{smiles:string;structure:OrganicGeometry}|null>(null)
 const [showOrganicView,setShowOrganicView]=useState(false)
 const [geometryCheck,setGeometryCheck]=useState<{smiles:string;value:GeometryEligibility}|null>(null)
 const [geometryBusy,setGeometryBusy]=useState(false)
 const [geometryError,setGeometryError]=useState('')
 const currentOrganicView=organicView?.smiles===smiles&&showOrganicView?organicView.structure:null
 const organicEligibility=geometryCheck?.smiles===smiles?geometryCheck.value:null
 useEffect(()=>{if(!showInorganicView){const frame=requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));return()=>cancelAnimationFrame(frame)}},[showInorganicView])
 const [selectedFeature,setSelectedFeature]=useState<StructureFeature|null>(null)
 const [showAllGroups,setShowAllGroups]=useState(true)
 const [infoFilter,setInfoFilter]=useState('groups')
 const [loadError,setLoadError]=useState('')
 const [atomIds,setAtomIds]=useState<number[]|null>(null)
 const [numberingBusy,setNumberingBusy]=useState(false)
 const suppressChange=useRef(false)
 const numberedMolfile=useRef<string|null>(null)
 const [smirks,setSmirks]=useState('')
 const [error,setError]=useState(''),[busy,setBusy]=useState(false)
 const [mode,setMode]=useState<'molecule'|'reaction'>(new URLSearchParams(window.location.search).get('mode') === 'reaction' || new URLSearchParams(window.location.search).has('rule') ? 'reaction' : 'molecule')
 const modeRef=useRef(mode)
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null)
 const hideNumbers=useCallback(async(instance:KetcherInstance)=>{numberedMolfile.current=null;setAtomIds(null);await instance.settingsService?.updateSettings({showAtomIds:false})},[])
 const refresh=useCallback(async(instance:KetcherInstance)=>{try{const value=await instance.getSmiles();if(numberedMolfile.current===await instance.getMolfile())return;setSmiles(value);setInput(value);setSelectedFeature(null);await hideNumbers(instance);setError('')}catch{setError('This drawing cannot be converted to SMILES. Save reactions as RXN files.')}},[hideNumbers])
 useEffect(()=>{if(!editor)return;const subscription=editor.editor.subscribe('change',()=>{if(modeRef.current==='reaction'||suppressChange.current)return;if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(async()=>{if(numberedMolfile.current){try{if(await editor.getMolfile()===numberedMolfile.current)return}catch{}}await refresh(editor)},400)});void editor.setMolecule(starter).then(()=>refresh(editor)).catch(()=>setError('Could not load the initial molecule.'));return()=>{if(timer.current)clearTimeout(timer.current);editor.editor.unsubscribe('change',subscription)}},[editor,refresh])
 useEffect(()=>{if(!smiles)return;let active=true;chemistryApi.properties(smiles).then(data=>{if(active)setPropertyResult({smiles,properties:data})}).catch(()=>{if(active)setPropertyResult(null)});return()=>{active=false}},[smiles])
 useEffect(()=>{if(!smiles||mode!=='molecule')return;let active=true;geometryEligibility(smiles).then(value=>{if(active)setGeometryCheck({smiles,value})}).catch(()=>{if(active)setGeometryCheck({smiles,value:{eligible:false,reason:'3D service unavailable.'}})});return()=>{active=false}},[smiles,mode])
 const canonicalSmiles=properties?.canonical_smiles??''
 useEffect(()=>{
  if(!canonicalSmiles)return
  let active=true
  const cached=iupacCache.current.get(canonicalSmiles)
  const timeout=setTimeout(()=>{
   if(cached!==undefined){setIupacLookup({smiles:canonicalSmiles,status:cached?'found':'missing',result:cached??undefined});return}
   void chemistryApi.iupacName(canonicalSmiles).then(result=>{
    iupacCache.current.set(canonicalSmiles,result)
    if(active)setIupacLookup({smiles:canonicalSmiles,status:result?'found':'missing',result:result??undefined})
   }).catch(()=>{if(active)setIupacLookup({smiles:canonicalSmiles,status:'error'})})
  },cached!==undefined?0:650)
  return()=>{active=false;clearTimeout(timeout)}
 },[canonicalSmiles])
 const currentIupac=iupacLookup?.smiles===canonicalSmiles?iupacLookup:null
 async function load(){if(!editor)return;if(!input.trim()){setLoadError('Enter a SMILES string before loading.');return}setBusy(true);try{await chemistryApi.properties(input.trim());suppressChange.current=true;await hideNumbers(editor);await editor.setMolecule(input.trim());if(timer.current)clearTimeout(timer.current);await refresh(editor);setShowInorganicView(false);setShowOrganicView(false);setLoadError('')}catch(cause){setLoadError(cause instanceof Error?cause.message:'Check the SMILES syntax and try again.')}finally{suppressChange.current=false;setBusy(false)}}
 async function openOrganicView(){if(!organicEligibility?.eligible||geometryBusy)return;setGeometryBusy(true);setGeometryError('');try{const structure=organicView?.smiles===smiles?organicView.structure:await organicGeometry(smiles);setOrganicView({smiles,structure});setShowInorganicView(false);setShowOrganicView(true)}catch(cause){setGeometryError(cause instanceof Error?cause.message:'Could not generate 3D structure.')}finally{setGeometryBusy(false)}}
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
  if(!editor)return
  setShowInorganicView(false)
  if(atomIds){await hideNumbers(editor);return}
  if(!input.trim()){setLoadError('Enter a SMILES string before showing atom IDs.');return}
  setNumberingBusy(true)
  try{
   const typed=input.trim()
   await chemistryApi.properties(typed)
   if(typed!==smiles){suppressChange.current=true;await editor.setMolecule(typed);if(timer.current)clearTimeout(timer.current);const value=await editor.getSmiles();setSmiles(value);setInput(typed);suppressChange.current=false}
   const molfile=await editor.getMolfile()
   const result=await chemistryApi.atomMapping(molfile,typed)
   const editorIds=Array.from(editor.editor.struct().atoms.keys())
   if(editorIds.length!==result.drawing_indices.length)throw new Error('Could not match SMILES atoms to the drawing.')
   numberedMolfile.current=molfile
   setAtomIds(result.drawing_indices.map(index=>editorIds[index]))
   setLoadError('');setError('')
  }catch(cause){numberedMolfile.current=null;setLoadError(cause instanceof Error?cause.message:'Could not match SMILES atoms to the drawing.')}
  finally{suppressChange.current=false;setNumberingBusy(false)}
 }
 async function download(format:'ket'|'rxn'){if(!editor)return;try{const content=format==='ket'?await editor.getKet():await editor.getRxn();const url=URL.createObjectURL(new Blob([content],{type:'text/plain'}));const link=document.createElement('a');link.href=url;link.download=`molecule.${format}`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch{setError(format==='rxn'?'Draw a reaction arrow before exporting an RXN file.':'Could not save the file.')}}
 const visible=(filter:string)=>infoFilter===filter
 return (
  <div className="page">
   <header className="topbar">
    <div className="brand"><span className="brand-mark" aria-hidden="true">⬡</span><span className="brand-name">Mole Studio</span></div>
    <nav className="segmented workspace-switch" aria-label="Workspace mode">
     <button className={mode === 'molecule' ? 'active' : ''} onClick={() => { if(editor&&mode==='reaction'&&smiles)void editor.setMolecule(smiles).catch(()=>setError('Could not restore the molecule.')); modeRef.current='molecule'; setMode('molecule'); setShowInorganicView(false); setShowOrganicView(false); setSelectedFeature(null); setError('') }}>Molecule</button>
     <button className={mode === 'reaction' ? 'active' : ''} onClick={() => { modeRef.current='reaction'; setMode('reaction'); setShowInorganicView(false); setShowOrganicView(false); setSelectedFeature(null); if(editor)void hideNumbers(editor); setError('') }}>Reaction</button>
    </nav>
   </header>
   <main className="workspace">
    <section className="canvas-panel">
     <div className="panel-head"><h1>{showInorganicView ? 'Inorganic 3D structure' : currentOrganicView ? 'Organic 3D structure' : 'Editor'}</h1><div className="panel-actions">{mode === 'molecule' && (showInorganicView || currentOrganicView) ? <button className="return-to-editor" type="button" onClick={() => {setShowInorganicView(false);setShowOrganicView(false)}}>← Back to 2D</button> : <>{mode==='molecule'&&<button className="organic-3d-button" type="button" title={organicEligibility?.reason??'View a predicted 3D conformer'} disabled={!organicEligibility?.eligible||geometryBusy} onClick={() => void openOrganicView()}>{geometryBusy?'Generating…':'3D view'}</button>}<button className="drawing-save" type="button" title={mode === 'molecule' ? 'Save atoms, bonds, and layout in a Ketcher file' : 'Save the reaction as an RXN file'} onClick={() => void download(mode === 'molecule' ? 'ket' : 'rxn')}>Save</button></>}</div></div>
     {geometryError&&<p className="organic-3d-error" role="alert">{geometryError}</p>}
     <div className="editor-visible" style={{display:mode === 'molecule' && (showInorganicView||currentOrganicView) ? 'none' : undefined}}><MoleculeEditor onInit={setEditor} />{editor&&atomIds&&<AtomIdOverlay editor={editor} ids={atomIds} />}</div>
     {mode === 'molecule' && showInorganicView && inorganicView && <InorganicWorkspace structure={inorganicView} onDonorsChange={async(metal,donors)=>{if(!inorganicSource)throw new Error('Open a structure first.');const next={...donorOverrides};if(donors===null)delete next[metal];else next[metal]=donors;const result=await chemistryApi.inorganicStructure(inorganicSource.content,inorganicSource.format,next);setDonorOverrides(next);setInorganicView(result)}} />}
     {mode==='molecule'&&currentOrganicView&&<OrganicWorkspace structure={currentOrganicView} />}
    </section>
    <aside className="inspector">
     {mode === 'molecule' && <>
      <section className="card"><h2>SMILES</h2>
       <SmilesInput value={input} onChange={value=>{setInput(value);if(editor&&atomIds)void hideNumbers(editor)}} onCopy={()=>void navigator.clipboard.writeText(input)} />
       {atomIds && <SmilesAtomMap smiles={input.trim()} />}
       <div className="row"><button className="primary" onClick={() => void load()} disabled={!editor || busy}>Load</button><button onClick={()=>void toggleNumbering()} disabled={!editor||numberingBusy} aria-pressed={!!atomIds} aria-label={atomIds?'Hide atom IDs':'Show atom IDs'} title={atomIds?'Hide atom IDs':'Show atom IDs'}>#</button></div>
       {input.trim() && <a className="external-link" href={`https://pubchem.ncbi.nlm.nih.gov/#query=${encodeURIComponent(input.trim())}&input_type=smiles`} target="_blank" rel="noopener noreferrer">PubChem Search ↗</a>}
      </section>
      <section className="card"><h2>Molecule information</h2><div className="info-tabs molecule-info-tabs" aria-label="Molecule information tabs"><button className={infoTab==='basic'?'active':''} onClick={()=>{setInfoTab('basic');setShowInorganicView(false);editor?.editor.selection(null);setSelectedFeature(null)}}>Basic</button><button className={infoTab==='structure'?'active':''} onClick={()=>{setInfoTab('structure');setShowInorganicView(false);setInfoFilter('groups')}}>Structure</button><button className={infoTab==='inorganic'?'active':''} onClick={()=>{setInfoTab('inorganic');editor?.editor.selection(null);setSelectedFeature(null)}}>Inorganic</button><button className={infoTab==='quantum'?'active':''} onClick={()=>{setInfoTab('quantum');setShowInorganicView(false);editor?.editor.selection(null);setSelectedFeature(null)}}>Quantum</button></div>{infoTab==='structure' && <StructureFilters selected={infoFilter} onSelect={key=>{setInfoFilter(key);editor?.editor.selection(null);setSelectedFeature(null)}} />}{properties ? <div className={`property-list${infoTab==='basic'?' basic-info':''}`}>
       {infoTab==='basic' ? <>
        <div className="property iupac-property"><span>IUPAC name</span><strong aria-live="polite">{currentIupac?.status==='found'&&currentIupac.result?<a href={currentIupac.result.url} target="_blank" rel="noopener noreferrer">{currentIupac.result.name} ↗</a>:currentIupac?.status==='missing'?'Not found':currentIupac?.status==='error'?'Unavailable':'Looking up…'}</strong></div>
        <Property label="Molecular formula" value={properties.formula} />
        <Property label="Molecular weight" value={`${properties.molecular_weight.toFixed(2)} g/mol`} />
        <Property label="Exact mass" value={`${properties.exact_mass.toFixed(4)} Da`} />
        <ExplainedProperty label="DBE" value={properties.dbe===null?'—':String(properties.dbe)} explanation="Degrees of unsaturation: rings and π bonds. Shown for neutral CHNO/halogen molecules." />
        <ExplainedProperty label="LogP" value={properties.logp.toFixed(2)} explanation="Estimated octanol/water partition coefficient. Higher values mean greater lipophilicity." />
        <ExplainedProperty label="TPSA" value={`${properties.tpsa.toFixed(2)} Å²`} explanation="Topological polar surface area estimated from the molecule's polar atoms." />
        <Property label="H-bond donors / acceptors" value={`${properties.h_bond_donors} / ${properties.h_bond_acceptors}`} />
       </> : infoTab==='inorganic' ? <InorganicPanel profile={properties.inorganic_profile} analysis={inorganicView} onView={(result,source)=>{setInorganicSource(source);setDonorOverrides({});setInorganicView(result);setShowOrganicView(false);setShowInorganicView(true)}} /> : infoTab==='quantum' ? null : <>
        {visible('rings') && <section className="info-section"><h3>Ring types</h3>
        <FeatureRows items={[
         {label:'Aromatic rings',value:properties.aromatic_ring_count,feature:'aromatic_rings'},
         {label:'Total rings',value:properties.ring_count,feature:'rings'},
         {label:'Saturated rings',value:properties.saturated_ring_count,feature:'saturated_rings'},
         {label:'Aliphatic rings',value:properties.aliphatic_ring_count,feature:'aliphatic_rings'},
         {label:'Heterocycles',value:properties.heterocycle_count,feature:'heterocycles'},
         {label:'Spiro atoms',value:properties.spiro_atom_count,feature:'spiro_atoms'},
         {label:'Bridgehead atoms',value:properties.bridgehead_atom_count,feature:'bridgehead_atoms'},
        ]} selected={selectedFeature} onClick={showFeature} />
        </section>}
        {visible('other') && <section className="info-section"><h3>Other structure</h3>
        {properties.qed_applicable&&<div className="property" title="RDKit quantitative estimate of drug-likeness (0–1)"><span>QED</span><strong>{properties.qed.toFixed(3)}</strong></div>}
        <FeatureRows items={[
         {label:'Aromatic atoms',value:properties.aromatic_atom_count,feature:'aromatic_atoms'},
         {label:'Formal charge',value:properties.formal_charge,feature:'formal_charge'},
         {label:'Heteroatoms',value:properties.heteroatom_count,feature:'heteroatoms'},
         {label:'Rotatable bonds',value:properties.rotatable_bonds,feature:'rotatable_bonds'},
         {label:'Amide bonds',value:properties.amide_bond_count,feature:'amide_bonds'},
         {label:'Fraction Csp³',value:properties.fraction_csp3,display:`${(properties.fraction_csp3*100).toFixed(1)}%`,feature:'sp3_carbons',description:'The fraction of carbon atoms with sp³ hybridization.'},
        ]} selected={selectedFeature} onClick={showFeature} />
        </section>}
        {visible('groups') && <FunctionalGroupsPanel properties={properties} showAll={showAllGroups} onToggle={()=>setShowAllGroups(value=>!value)} selected={selectedFeature} onClick={showFeature} />}
        {visible('stereo') && <section className="info-section"><h3>Stereochemistry</h3>
        <FeatureRows items={[
         {label:'R centers',value:properties.stereocenters.r,feature:'stereo_r'},
         {label:'S centers',value:properties.stereocenters.s,feature:'stereo_s'},
         {label:'Unassigned centers',value:properties.stereocenters.unassigned,feature:'stereo_unassigned'},
         {label:'E double bonds',value:properties.double_bond_stereo.e,feature:'stereo_e'},
         {label:'Z double bonds',value:properties.double_bond_stereo.z,feature:'stereo_z'},
        ]} selected={selectedFeature} onClick={showFeature} />
        </section>}
        {visible('scaffold') && <section className="info-section"><h3>Core scaffold</h3>
        <Feature label="Murcko scaffold" value={properties.scaffold_smiles || 'None'} feature="core_scaffold" selected={selectedFeature} onClick={showFeature} />
        </section>}
       </>}
       <QuantumPanel smiles={properties.canonical_smiles} charge={properties.formal_charge} active={infoTab==='quantum'} />
      </div> : <p className="muted">Molecule properties are unavailable.</p>}</section>
     </>}
     {mode === 'reaction' && <ReactionPanel editor={editor} smirks={smirks} moleculeSmiles={smiles} onSmirksChange={setSmirks} onError={setError} />}
     {error && <div className="error" role="alert">{error}</div>}
    </aside>
   </main>
   {loadError && <ErrorDialog message={loadError} onClose={()=>setLoadError('')} />}
  </div>
 )
}
function Property({label,value}:{label:string;value:string}){return <div className="property"><span>{label}</span><strong>{value}</strong></div>}
function ExplainedProperty({label,value,explanation}:{label:string;value:string;explanation:string}){return <div className="property"><span className="property-with-help">{label}<details className="property-help"><summary aria-label={`About ${label}`}>i</summary><span className="property-help-text">{explanation}</span></details></span><strong>{value}</strong></div>}
type FeatureItem={label:string;value:number;display?:string;feature:StructureFeature;description?:string}
function groupItems(features:FunctionalGroup[],properties:Properties,showAll:boolean):FeatureItem[]{return functionalGroups.filter(({feature})=>features.includes(feature)&&(showAll||properties.functional_groups[feature]>0)).map(({feature,label})=>({feature,label,value:properties.functional_groups[feature]}))}
function CarbonylNitrogenGroup({properties,showAll,selected,onClick}:{properties:Properties;showAll:boolean;selected:StructureFeature|null;onClick:(feature:StructureFeature)=>void}){const count=properties.functional_groups.fg_carbonyl_nitrogen;return <div className="group-family group-family-nested"><Feature label="Amide-related (C=O–N)" value={String(count)} zero={count===0} feature="fg_carbonyl_nitrogen" selected={selected} onClick={onClick} /><div className="group-children"><FeatureRows items={groupItems(carbonylNitrogenSubtypes,properties,showAll)} selected={selected} onClick={onClick} /></div></div>}
function GroupRows({title,features,properties,showAll,selected,onClick}:{title:string;features:FunctionalGroup[];properties:Properties;showAll:boolean;selected:StructureFeature|null;onClick:(feature:StructureFeature)=>void}){const items=groupItems(features,properties,showAll);if(!items.length)return null;return <div className="group-section"><h4>{title}</h4><FeatureRows items={items} selected={selected} onClick={onClick} /></div>}
function FunctionalGroupsPanel({properties,showAll,onToggle,selected,onClick}:{properties:Properties;showAll:boolean;onToggle:()=>void;selected:StructureFeature|null;onClick:(feature:StructureFeature)=>void}){
 const groups=properties.functional_groups
 const sections=[
  {key:'carbonyl',active:groups.fg_carbonyl>0,content:<div className="group-family"><h4>Oxygen · carbonyl</h4>
   <Feature label="Carbonyl sites (C=O)" value={String(groups.fg_carbonyl)} zero={groups.fg_carbonyl===0} feature="fg_carbonyl" selected={selected} onClick={onClick} />
   <div className="group-children">
    {groups.fg_carbonyl_nitrogen>0 && <CarbonylNitrogenGroup properties={properties} showAll={showAll} selected={selected} onClick={onClick} />}
    <FeatureRows items={groupItems(carbonylSubtypes,properties,showAll)} selected={selected} onClick={onClick} />
    {showAll && groups.fg_carbonyl_nitrogen===0 && <CarbonylNitrogenGroup properties={properties} showAll={showAll} selected={selected} onClick={onClick} />}
   </div>
  </div>},
  ...([
   ['oxygen','Oxygen · other',oxygenSubtypes],
   ['nitrogen','Nitrogen · non-carbonyl',nitrogenSubtypes],
   ['sulfur','Sulfur',sulfurSubtypes],
   ['phosphorus','Phosphorus',['fg_phosphate','fg_phosphonate']],
   ['unsaturation','Unsaturation',['fg_alkene','fg_alkyne']],
   ['halogens','Halogens',['fg_halide']],
  ] as [string,string,FunctionalGroup[]][]).map(([key,title,features])=>({key,active:features.some(feature=>groups[feature]>0),content:<GroupRows title={title} features={features} properties={properties} showAll={showAll} selected={selected} onClick={onClick} />})),
 ]
 return <section className="info-section"><div className="property-group-head"><h3>Functional groups</h3><button className="group-toggle" onClick={onToggle}>{showAll?'Show detected':`Show all ${functionalGroups.length}`}</button></div>
  <div className="group-sections">{sections.filter(section=>showAll||section.active).toSorted((a,b)=>Number(b.active)-Number(a.active)).map(section=><Fragment key={section.key}>{section.content}</Fragment>)}</div>
  {!showAll && sections.every(section=>!section.active) && <p className="muted">None detected</p>}
 </section>
}
function FeatureRows({items,selected,onClick}:{items:FeatureItem[];selected:StructureFeature|null;onClick:(feature:StructureFeature)=>void}){return <>{items.toSorted((a,b)=>Number(a.value===0)-Number(b.value===0)).map(item=><Feature key={item.feature} label={item.label} value={item.display??String(item.value)} zero={item.value===0} feature={item.feature} selected={selected} onClick={onClick} description={item.description} />)}</>}
function Feature({label,value,zero=false,feature,selected,onClick,description}:{label:string;value:string;zero?:boolean;feature:StructureFeature;selected:StructureFeature|null;onClick:(feature:StructureFeature)=>void;description?:string}){return <button className={`property feature${selected===feature?' selected':''}${zero?' zero':''}`} onClick={()=>onClick(feature)} aria-pressed={selected===feature} title={description??`Highlight ${label.toLowerCase()}`}><span>{label}</span><strong>{value}</strong></button>}
