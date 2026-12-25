import { useState } from 'react'
import { chemistryApi, type InorganicFormat, type InorganicStructure } from '../../entities/chemistry/api'
import './CoordinationGeometryPanel.css'

const xyzExample = '7\nIdealized CoN6 donor positions (not a measured complex)\nCo 0 0 0\nN 2 0 0\nN -2 0 0\nN 0 2 0\nN 0 -2 0\nN 0 0 2\nN 0 0 -2'
const exampleFiles = {
  sdf: '/examples/idealized-cisplatin.sdf',
  cif: '/examples/nacl-rocksalt.cif',
} as const

export function CoordinationGeometryPanel({ onView, analysis }: { onView: (result: InorganicStructure, source: {content:string;format:InorganicFormat}) => void; analysis: InorganicStructure | null }) {
  const [content, setContent] = useState('')
  const [format, setFormat] = useState<InorganicFormat>('xyz')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function analyze() {
    setBusy(true)
    setError('')
    try {
      onView(await chemistryApi.inorganicStructure(content, format), {content, format})
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not analyze this structure.')
    } finally {
      setBusy(false)
    }
  }

  async function loadExample(kind: 'xyz' | 'sdf' | 'cif') {
    setError('')
    setFormat(kind)
    if (kind === 'xyz') { setContent(xyzExample); return }
    setContent('')
    try {
      const response = await fetch(exampleFiles[kind])
      if (!response.ok) throw new Error('Could not load the example.')
      setContent(await response.text())
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load the example.') }
  }

  return <section className="coordination-geometry">
    <h3>3D structure</h3>
    <div className="inorganic-format" role="group" aria-label="Structure file format">{(['xyz', 'sdf', 'mol2', 'cif'] as const).map(value => <button type="button" key={value} className={format === value ? 'active' : ''} aria-pressed={format === value} onClick={() => setFormat(value)}>{value.toUpperCase()}</button>)}</div>
    <textarea value={content} onChange={event => setContent(event.target.value)} rows={5} aria-label={`${format.toUpperCase()} structure`} placeholder={`Paste ${format.toUpperCase()} coordinates or open a file`} spellCheck={false} />
    <div className="coordination-actions">
      <label>Open file<input type="file" accept=".xyz,.sdf,.mol,.mol2,.cif,text/plain" onChange={event => {
        const file = event.target.files?.[0]
        if (!file) return
        if (file.size > 200_000) { setError('Structure file must be 200 KB or smaller.'); return }
        setContent('')
        const extension = file.name.split('.').pop()?.toLowerCase()
        if (extension && ['xyz', 'sdf', 'mol', 'mol2', 'cif'].includes(extension)) setFormat(extension === 'mol' ? 'sdf' : extension as InorganicFormat)
        void file.text().then(text => { setContent(text); setError('') })
        event.target.value = ''
      }} /></label>
      <button type="button" onClick={() => void analyze()} disabled={!content.trim() || busy}>{busy ? 'Analyzing…' : 'View in editor'}</button>
    </div>
    <div className="coordination-examples"><span>Examples · idealized</span><div><button type="button" onClick={() => void loadExample('sdf')}>Pt complex</button><button type="button" onClick={() => void loadExample('xyz')}>CoN₆</button><button type="button" onClick={() => void loadExample('cif')}>NaCl crystal</button></div></div>
    {error && <p className="coordination-error" role="alert">{error}</p>}
    {analysis && <div className="coordination-results"><strong>{analysis.centers.length ? `${analysis.centers.length} metal site${analysis.centers.length === 1 ? '' : 's'}` : 'No metal site found'}</strong><span>{analysis.format.toUpperCase()} · {analysis.atoms.length} atoms</span></div>}
  </section>
}
