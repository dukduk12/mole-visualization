import { useState } from 'react'
import { chemistryApi, type InorganicFormat, type InorganicStructure } from '../../entities/chemistry/api'
import { useT } from '../../shared/i18n/language'
import './CoordinationGeometryPanel.css'

const xyzExample = '7\nIdealized CoN6 donor positions (not a measured complex)\nCo 0 0 0\nN 2 0 0\nN -2 0 0\nN 0 2 0\nN 0 -2 0\nN 0 0 2\nN 0 0 -2'
const exampleFiles = {
  sdf: '/examples/idealized-cisplatin.sdf',
  cif: '/examples/nacl-rocksalt.cif',
} as const

export function CoordinationGeometryPanel({ onView, analysis }: { onView: (result: InorganicStructure, source: {content:string;format:InorganicFormat}) => void; analysis: InorganicStructure | null }) {
  const t=useT()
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
    <h3>{t('3D structure','3D 구조')}</h3>
    <div className="inorganic-format" role="group" aria-label="Structure file format">{(['xyz', 'sdf', 'mol2', 'cif'] as const).map(value => <button type="button" key={value} className={format === value ? 'active' : ''} aria-pressed={format === value} onClick={() => setFormat(value)}>{value.toUpperCase()}</button>)}</div>
    <textarea value={content} onChange={event => setContent(event.target.value)} rows={5} aria-label={`${format.toUpperCase()} structure`} placeholder={t(`Paste ${format.toUpperCase()} coordinates or open a file`,`${format.toUpperCase()} 좌표를 붙여넣거나 파일을 여세요`)} spellCheck={false} />
    <div className="coordination-actions">
      <label>{t('Open file','파일 열기')}<input type="file" accept=".xyz,.sdf,.mol,.mol2,.cif,text/plain" onChange={event => {
        const file = event.target.files?.[0]
        if (!file) return
        if (file.size > 200_000) { setError('Structure file must be 200 KB or smaller.'); return }
        setContent('')
        const extension = file.name.split('.').pop()?.toLowerCase()
        if (extension && ['xyz', 'sdf', 'mol', 'mol2', 'cif'].includes(extension)) setFormat(extension === 'mol' ? 'sdf' : extension as InorganicFormat)
        void file.text().then(text => { setContent(text); setError('') })
        event.target.value = ''
      }} /></label>
      <button type="button" onClick={() => void analyze()} disabled={!content.trim() || busy}>{busy ? t('Analyzing…','분석 중…') : t('View in editor','편집기에서 보기')}</button>
    </div>
    <div className="coordination-examples"><span>{t('Examples · idealized','예시 · 이상화된 구조')}</span><div><button type="button" onClick={() => void loadExample('sdf')}>Pt complex</button><button type="button" onClick={() => void loadExample('xyz')}>CoN₆</button><button type="button" onClick={() => void loadExample('cif')}>NaCl crystal</button></div></div>
    {error && <p className="coordination-error" role="alert">{error}</p>}
    {analysis && <div className="coordination-results"><strong>{analysis.centers.length ? t(`${analysis.centers.length} metal site${analysis.centers.length === 1 ? '' : 's'}`,`금속 중심 ${analysis.centers.length}개`) : t('No metal site found','금속 중심 없음')}</strong><span>{analysis.format.toUpperCase()} · {analysis.atoms.length} {t('atoms','개 원자')}</span></div>}
  </section>
}
