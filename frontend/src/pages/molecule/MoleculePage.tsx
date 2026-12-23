import { useCallback, useEffect, useRef, useState } from 'react'
import { MoleculeEditor, type KetcherInstance } from '../../features/molecule-editor/ui/MoleculeEditor'
import { MoleculeViewer } from '../../features/molecule-viewer/ui/MoleculeViewer'
import { chemistryApi, type Properties, type ReactionInfo } from '../../shared/api/chemistry'
import './MoleculePage.css'
const starter='CC(=O)Oc1ccccc1C(=O)O'
export function MoleculePage(){
 const [editor,setEditor]=useState<KetcherInstance|null>(null)
 const [smiles,setSmiles]=useState(starter),[input,setInput]=useState(starter)
 const [properties,setProperties]=useState<Properties|null>(null),[molBlock,setMolBlock]=useState('')
 const [smirks,setSmirks]=useState(''),[reaction,setReaction]=useState<ReactionInfo|null>(null)
 const [error,setError]=useState(''),[view,setView]=useState<'2d'|'3d'>('2d'),[busy,setBusy]=useState(false)
 const [mode,setMode]=useState<'molecule'|'reaction'>('molecule')
 const modeRef=useRef(mode)
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null)
 const refresh=useCallback(async(instance:KetcherInstance)=>{try{const value=await instance.getSmiles();setSmiles(value);setInput(value);setError('')}catch{setError('현재 그림은 SMILES로 변환할 수 없습니다. 반응식은 RXN으로 저장하세요.')}},[])
 useEffect(()=>{if(!editor)return;const subscription=editor.editor.subscribe('change',()=>{if(modeRef.current==='reaction')return;if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>void refresh(editor),400)});void editor.setMolecule(starter).then(()=>refresh(editor)).catch(()=>setError('초기 분자를 불러오지 못했습니다.'));return()=>{if(timer.current)clearTimeout(timer.current);editor.editor.unsubscribe('change',subscription)}},[editor,refresh])
 useEffect(()=>{if(!smiles){setProperties(null);return}let active=true;chemistryApi.properties(smiles).then(data=>{if(active)setProperties(data)}).catch(()=>{if(active)setProperties(null)});return()=>{active=false}},[smiles])
 async function load(){if(!editor||!input.trim())return;setBusy(true);try{await editor.setMolecule(input.trim());await refresh(editor);setView('2d')}catch{setError('SMILES를 구조식으로 불러오지 못했습니다.')}finally{setBusy(false)}}
 async function show3d(){if(!smiles)return;setBusy(true);try{const result=await chemistryApi.conformer(smiles);setMolBlock(result.mol_block);setView('3d');setError('')}catch(cause){setError(cause instanceof Error?cause.message:'3D 구조 생성 실패')}finally{setBusy(false)}}
 async function download(format:'ket'|'rxn'){if(!editor)return;try{const content=format==='ket'?await editor.getKet():await editor.getRxn();const url=URL.createObjectURL(new Blob([content],{type:'text/plain'}));const link=document.createElement('a');link.href=url;link.download=`molecule.${format}`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch{setError(format==='rxn'?'반응 화살표가 있는 구조식에서만 RXN을 저장할 수 있습니다.':'저장에 실패했습니다.')}}
 async function validate(){try{setReaction(await chemistryApi.reaction(smirks));setError('')}catch(cause){setReaction(null);setError(cause instanceof Error?cause.message:'SMIRKS 검증 실패')}}
 return (
  <div className="page">
   <header className="topbar">
    <div className="brand"><span>⬡</span> Mole Studio</div>
    <div className="top-actions"><button onClick={() => void download(mode === 'molecule' ? 'ket' : 'rxn')}>{mode === 'molecule' ? 'KET 저장' : 'RXN 저장'}</button></div>
   </header>
   <main className="workspace">
    <section className="canvas-panel">
     <div className="panel-head">
      <h1>구조식 편집</h1>
      <div className="panel-controls">
       <div className="segmented" aria-label="편집 모드">
        <button className={mode === 'molecule' ? 'active' : ''} onClick={() => { modeRef.current='molecule'; setMode('molecule'); setView('2d'); setError('') }}>분자</button>
        <button className={mode === 'reaction' ? 'active' : ''} onClick={() => { modeRef.current='reaction'; setMode('reaction'); setView('2d'); setError('') }}>반응</button>
       </div>
       {mode === 'molecule' && <div className="segmented">
        <button className={view === '2d' ? 'active' : ''} onClick={() => setView('2d')}>2D 편집</button>
        <button className={view === '3d' ? 'active' : ''} onClick={() => void show3d()} disabled={busy}>3D 보기</button>
       </div>}
      </div>
     </div>
     <div className={view === '2d' ? 'editor-visible' : 'editor-hidden'}><MoleculeEditor onInit={setEditor} /></div>
     {view === '3d' && <MoleculeViewer molBlock={molBlock} />}
    </section>
    <aside className="inspector">
     {mode === 'molecule' && <>
      <section className="card"><h2>SMILES</h2><p>입력하면 2D 구조식으로 변환합니다.</p>
       <textarea value={input} onChange={event => setInput(event.target.value)} aria-label="SMILES 입력" />
       <div className="row"><button className="primary" onClick={() => void load()} disabled={!editor || busy}>구조식 불러오기</button><button onClick={() => void navigator.clipboard.writeText(smiles)} disabled={!smiles}>복사</button></div>
      </section>
      <section className="card"><h2>분자 정보</h2>{properties ? <div className="property-list">
       <Property label="분자식" value={properties.formula} />
       <Property label="분자량" value={`${properties.molecular_weight.toFixed(2)} g/mol`} />
       <Property label="정확 질량" value={`${properties.exact_mass.toFixed(4)} Da`} />
       <Property label="LogP" value={properties.logp.toFixed(2)} />
       <Property label="TPSA" value={`${properties.tpsa.toFixed(2)} Å²`} />
       <Property label="수소 결합 공여체 / 수용체" value={`${properties.h_bond_donors} / ${properties.h_bond_acceptors}`} />
       <Property label="회전 가능 결합" value={String(properties.rotatable_bonds)} />
       <Property label="고리 / 무거운 원자" value={`${properties.ring_count} / ${properties.heavy_atom_count}`} />
       <p className="valid">✓ 유효한 분자</p>
      </div> : <p className="muted">백엔드 연결 후 물성값이 표시됩니다.</p>}</section>
     </>}
     {mode === 'reaction' && <section className="card"><h2>반응 규칙 · SMIRKS</h2><p>원자 매핑이 포함된 반응 규칙을 검증합니다.</p>
      <textarea value={smirks} onChange={event => setSmirks(event.target.value)} placeholder="[C:1]=[O:2]>>[C:1]-[O:2]" aria-label="SMIRKS 입력" />
      <button onClick={() => void validate()} disabled={!smirks.trim()}>규칙 검증</button>
      {reaction && <p className="valid">✓ 반응물 {reaction.reactant_templates}개 → 생성물 {reaction.product_templates}개{reaction.warning && ` · ${reaction.warning}`}</p>}
     </section>}
     {error && <div className="error" role="alert">{error}</div>}
    </aside>
   </main>
  </div>
 )
}
function Property({label,value}:{label:string;value:string}){return <div className="property"><span>{label}</span><strong>{value}</strong></div>}
