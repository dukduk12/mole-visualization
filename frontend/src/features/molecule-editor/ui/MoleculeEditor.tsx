import { useMemo } from 'react'
import { Editor } from 'ketcher-react'
import { KetSerializer } from 'ketcher-core'
import { StandaloneStructServiceProvider } from 'ketcher-standalone'
import 'ketcher-react/dist/index.css'
export interface KetcherInstance {getSmiles:()=>Promise<string>;getMolfile:()=>Promise<string>;getKet:()=>Promise<string>;getRxn:()=>Promise<string>;setMolecule:(value:string)=>Promise<void>;settingsService?:{updateSettings:(settings:{showAtomIds:boolean})=>Promise<unknown>};editor:{render:{clientArea:HTMLElement;options:unknown;viewBox:unknown};subscribe:(name:string,handler:()=>void)=>unknown;unsubscribe:(name:string,subscription:unknown)=>void;struct:()=>{atoms:Map<number,{pp:{x:number;y:number};label:string}>;bonds:Map<number,{begin:number;end:number}>;loops:Map<number,{hbs:number[]}>;halfBonds:Map<number,{begin:number}>};selection:(value?:{atoms?:number[];bonds?:number[]}|null)=>unknown;highlights:{create:(...highlights:{atoms:number[];bonds:number[];rgroupAttachmentPoints:number[];color:string}[])=>void;clear:()=>void}}}
export function MoleculeEditor({ onInit }: { onInit: (editor: KetcherInstance, snapshot: () => string) => void }) {
  const provider = useMemo(() => new StandaloneStructServiceProvider(), [])
  return (
    <div className="editor">
      <Editor staticResourcesUrl="/" structServiceProvider={provider} errorHandler={message => console.error(message)}
        onInit={value => {
          const serializer = new KetSerializer()
          onInit(value as unknown as KetcherInstance, () => serializer.serialize(value.editor.struct()))
        }}
        disableMacromoleculesEditor />
    </div>
  )
}
