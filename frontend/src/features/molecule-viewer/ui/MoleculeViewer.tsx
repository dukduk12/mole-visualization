import { useEffect, useRef } from 'react'
import * as $3Dmol from '3dmol'
export function MoleculeViewer({molBlock}:{molBlock:string}){const ref=useRef<HTMLDivElement>(null);useEffect(()=>{if(!ref.current||!molBlock)return;const viewer=$3Dmol.createViewer(ref.current,{backgroundColor:'white'});viewer.addModel(molBlock,'mol');viewer.setStyle({},{stick:{radius:0.14},sphere:{scale:0.27}});viewer.zoomTo();viewer.render();return()=>{viewer.clear();ref.current?.replaceChildren()}},[molBlock]);return <div className="viewer" ref={ref} aria-label="3D 분자 보기"/>}
