import { useCallback, useEffect, useRef, useState } from 'react'
import { MoleculeEditor, type KetcherInstance } from '../../features/molecule-editor/ui/MoleculeEditor'
import { chemistryApi, type Properties, type ReactionInfo } from '../../shared/api/chemistry'
import './MoleculePage.css'
const starter='CC(=O)Oc1ccccc1C(=O)O'
export function MoleculePage(){
 const [editor,setEditor]=useState<KetcherInstance|null>(null)
 const [smiles,setSmiles]=useState(starter),[input,setInput]=useState(starter)
 const [properties,setProperties]=useState<Properties|null>(null)
 const [infoTab,setInfoTab]=useState<'basic'|'structure'>('basic')
 const [smirks,setSmirks]=useState(''),[reaction,setReaction]=useState<ReactionInfo|null>(null)
 const [error,setError]=useState(''),[busy,setBusy]=useState(false)
 const [mode,setMode]=useState<'molecule'|'reaction'>('molecule')
 const modeRef=useRef(mode)
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null)
 const refresh=useCallback(async(instance:KetcherInstance)=>{try{const value=await instance.getSmiles();setSmiles(value);setInput(value);setError('')}catch{setError('현재 그림은 SMILES로 변환할 수 없습니다. 반응식은 RXN으로 저장하세요.')}},[])
 useEffect(()=>{if(!editor)return;const subscription=editor.editor.subscribe('change',()=>{if(modeRef.current==='reaction')return;if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>void refresh(editor),400)});void editor.setMolecule(starter).then(()=>refresh(editor)).catch(()=>setError('초기 분자를 불러오지 못했습니다.'));return()=>{if(timer.current)clearTimeout(timer.current);editor.editor.unsubscribe('change',subscription)}},[editor,refresh])
 useEffect(()=>{if(!smiles){setProperties(null);return}let active=true;chemistryApi.properties(smiles).then(data=>{if(active)setProperties(data)}).catch(()=>{if(active)setProperties(null)});return()=>{active=false}},[smiles])
 async function load(){if(!editor||!input.trim())return;setBusy(true);try{await editor.setMolecule(input.trim());await refresh(editor)}catch{setError('SMILES를 구조식으로 불러오지 못했습니다.')}finally{setBusy(false)}}
 async function download(format:'ket'|'rxn'){if(!editor)return;try{const content=format==='ket'?await editor.getKet():await editor.getRxn();const url=URL.createObjectURL(new Blob([content],{type:'text/plain'}));const link=document.createElement('a');link.href=url;link.download=`molecule.${format}`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch{setError(format==='rxn'?'반응 화살표가 있는 구조식에서만 RXN을 저장할 수 있습니다.':'저장에 실패했습니다.')}}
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
   }catch(cause){if(!cancelled){setReaction(null);setError(cause instanceof Error?cause.message:'반응 규칙을 그릴 수 없습니다.')}}
  },650)
  return()=>{cancelled=true;clearTimeout(debounce)}
 },[mode,smirks,editor])
 return (
  <div className="page">
   <header className="topbar">
    <div className="brand"><span>⬡</span> Mole Studio</div>
    <div className="top-actions"><button title={mode === 'molecule' ? '원자·결합과 편집 위치를 보존하는 Ketcher 파일' : '반응식을 RXN 파일로 저장'} onClick={() => void download(mode === 'molecule' ? 'ket' : 'rxn')}>{mode === 'molecule' ? '편집 파일 저장 (.ket)' : '반응식 저장 (.rxn)'}</button></div>
   </header>
   <main className="workspace">
    <section className="canvas-panel">
     <div className="panel-head">
      <h1>편집기</h1>
      <div className="panel-controls">
       <div className="segmented" aria-label="편집 모드">
        <button className={mode === 'molecule' ? 'active' : ''} onClick={() => { modeRef.current='molecule'; setMode('molecule'); setError('') }}>분자</button>
        <button className={mode === 'reaction' ? 'active' : ''} onClick={() => { modeRef.current='reaction'; setMode('reaction'); setError('') }}>반응</button>
       </div>
      </div>
     </div>
     <div className="editor-visible"><MoleculeEditor onInit={setEditor} /></div>
    </section>
    <aside className="inspector">
     {mode === 'molecule' && <>
      <section className="card"><h2>SMILES</h2>
       <textarea value={input} onChange={event => setInput(event.target.value)} aria-label="SMILES 입력" />
       <div className="row"><button className="primary" onClick={() => void load()} disabled={!editor || busy}>구조식 불러오기</button><button onClick={() => void navigator.clipboard.writeText(smiles)} disabled={!smiles}>복사</button></div>
       {input.trim() && <a className="external-link" href={`https://pubchem.ncbi.nlm.nih.gov/#query=${encodeURIComponent(input.trim())}&input_type=smiles`} target="_blank" rel="noopener noreferrer">PubChem에서 SMILES 검색 ↗</a>}
      </section>
      <section className="card"><h2>분자 정보</h2><div className="info-tabs" aria-label="분자 정보 종류"><button className={infoTab==='basic'?'active':''} onClick={()=>setInfoTab('basic')}>기본</button><button className={infoTab==='structure'?'active':''} onClick={()=>setInfoTab('structure')}>구조</button></div>{properties ? <div className="property-list">
       {infoTab==='basic' ? <>
        <Property label="분자식" value={properties.formula} />
        <Property label="분자량" value={`${properties.molecular_weight.toFixed(2)} g/mol`} />
        <Property label="정확 질량" value={`${properties.exact_mass.toFixed(4)} Da`} />
        <Property label="LogP" value={properties.logp.toFixed(2)} />
        <Property label="TPSA" value={`${properties.tpsa.toFixed(2)} Å²`} />
        <Property label="수소 결합 공여체 / 수용체" value={`${properties.h_bond_donors} / ${properties.h_bond_acceptors}`} />
       </> : <>
        <Property label="아로마틱 고리" value={String(properties.aromatic_ring_count)} />
        <Property label="아로마틱 원자" value={String(properties.aromatic_atom_count)} />
        <Property label="전체 고리" value={String(properties.ring_count)} />
        <Property label="형식 전하" value={String(properties.formal_charge)} />
        <Property label="헤테로원자" value={String(properties.heteroatom_count)} />
        <Property label="회전 가능 결합" value={String(properties.rotatable_bonds)} />
        <Property label="무거운 원자" value={String(properties.heavy_atom_count)} />
        <Property label="sp³ 탄소 비율" value={`${(properties.fraction_csp3*100).toFixed(1)}%`} />
       </>}
       <p className="valid">✓ 유효한 분자</p>
      </div> : <p className="muted">백엔드 연결 후 물성값이 표시됩니다.</p>}</section>
     </>}
     {mode === 'reaction' && <section className="card"><h2>반응 규칙 · Reaction SMARTS</h2><p>규칙을 입력하거나, 편집기에서 분자와 반응 화살표를 직접 그릴 수 있습니다.</p>
      <textarea value={smirks} onChange={event => {setSmirks(event.target.value);setReaction(null)}} placeholder="[C:1]=[O:2]>>[C:1]-[O:2]" aria-label="반응 규칙 입력" />
      {reaction && <p className="valid">✓ 반응물 {reaction.reactant_templates}개 → 생성물 {reaction.product_templates}개{reaction.warning && ` · ${reaction.warning}`}</p>}
     </section>}
     {error && <div className="error" role="alert">{error}</div>}
    </aside>
   </main>
  </div>
 )
}
function Property({label,value}:{label:string;value:string}){return <div className="property"><span>{label}</span><strong>{value}</strong></div>}
