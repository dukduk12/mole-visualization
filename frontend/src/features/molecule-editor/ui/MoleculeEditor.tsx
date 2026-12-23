import { useMemo } from 'react'
import { Editor } from 'ketcher-react'
import { StandaloneStructServiceProvider } from 'ketcher-standalone'
import 'ketcher-react/dist/index.css'
export interface KetcherInstance {getSmiles:()=>Promise<string>;getMolfile:()=>Promise<string>;getKet:()=>Promise<string>;getRxn:()=>Promise<string>;setMolecule:(value:string)=>Promise<void>;settingsService?:{updateSettings:(settings:{showAtomIds:boolean})=>Promise<unknown>};editor:{render:{clientArea:HTMLElement;options:unknown;viewBox:unknown};subscribe:(name:string,handler:()=>void)=>unknown;unsubscribe:(name:string,subscription:unknown)=>void;struct:()=>{atoms:Map<number,{pp:{x:number;y:number}}>;bonds:Map<number,{begin:number;end:number}>};selection:(value?:{atoms?:number[];bonds?:number[]}|null)=>unknown}}
export function MoleculeEditor({onInit}:{onInit:(value:KetcherInstance)=>void}){const provider=useMemo(()=>new StandaloneStructServiceProvider(),[]);return <div className="editor"><Editor staticResourcesUrl="/" structServiceProvider={provider} errorHandler={message=>console.error(message)} onInit={value=>onInit(value as KetcherInstance)} disableMacromoleculesEditor /></div>}
