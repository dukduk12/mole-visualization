import { useEffect, useRef, useState } from 'react'
import { chemistryApi, type CoordinationGeometry } from '../../shared/api/chemistry'
import './CoordinationGeometryPanel.css'

type Analysis = { xyz: string; data: CoordinationGeometry }

function GeometryViewer({ analysis }: { analysis: Analysis }) {
  const container = useRef<HTMLDivElement>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    const node = container.current
    if (!node) return
    let cancelled = false
    let viewer: import('3dmol').GLViewer | null = null
    void import('3dmol').then($3Dmol => {
      if (cancelled) return
      viewer = $3Dmol.createViewer(node, { backgroundColor: '#ffffff' })
      viewer.addModel(analysis.xyz, 'xyz')
      viewer.setStyle({}, { sphere: { scale: 0.28 } })
      const rows = analysis.xyz.trim().split(/\r?\n/).slice(2).map(row => row.trim().split(/\s+/))
      const point = (atom: number) => ({ x: Number(rows[atom - 1][1]), y: Number(rows[atom - 1][2]), z: Number(rows[atom - 1][3]) })
      for (const center of analysis.data.centers) {
        for (const donor of center.donor_atoms) {
          viewer.addCylinder({ start: point(center.atom), end: point(donor), radius: 0.11, color: '#167782' })
        }
      }
      viewer.zoomTo()
      viewer.render()
      setError(false)
    }).catch(() => { if (!cancelled) setError(true) })
    return () => { cancelled = true; viewer?.clear(); node.replaceChildren() }
  }, [analysis])

  return <>{error && <p role="alert">3D viewer unavailable on this device.</p>}
    <div className="coordination-viewer" ref={container} aria-label="3D coordination structure" />
  </>
}

export function CoordinationGeometryPanel() {
  const [xyz, setXyz] = useState('')
  const [analysis, setAnalysis] = useState<Analysis | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function analyze() {
    setBusy(true)
    setError('')
    setAnalysis(null)
    try {
      const data = await chemistryApi.coordinationGeometry(xyz)
      setAnalysis({ xyz, data })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not analyze XYZ coordinates.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="coordination-geometry">
    <h3>3D coordination geometry</h3>
    <p>Supply XYZ coordinates in Å. Shape is inferred from nearby atoms, not from the 2D drawing.</p>
    <textarea value={xyz} onChange={event => { setXyz(event.target.value); setAnalysis(null) }} rows={5} aria-label="XYZ coordinates" placeholder={'7\nFe–N6 example\nFe 0 0 0\nN 2 0 0\nN -2 0 0\nN 0 2 0\nN 0 -2 0\nN 0 0 2\nN 0 0 -2'} />
    <div className="coordination-actions">
      <label>Open .xyz<input type="file" accept=".xyz,text/plain" onChange={event => {
        const file = event.target.files?.[0]
        if (!file) return
        if (file.size > 50_000) { setError('XYZ file must be 50 KB or smaller.'); return }
        void file.text().then(text => { setXyz(text); setAnalysis(null); setError('') })
      }} /></label>
      <button type="button" onClick={() => void analyze()} disabled={!xyz.trim() || busy}>{busy ? 'Analyzing…' : 'Analyze shape'}</button>
    </div>
    {error && <p className="coordination-error" role="alert">{error}</p>}
    {analysis && <div className="coordination-results">
      {analysis.data.centers.length ? <>
        <GeometryViewer analysis={analysis} />
        {analysis.data.centers.map(center => <div className="coordination-center" key={center.atom}>
          <div><strong>{center.element}{center.atom}</strong><span>CN {center.coordination_number}</span></div>
          <strong>{center.geometry}</strong>
          {center.angular_deviation_deg !== null && <small>Angular deviation {center.angular_deviation_deg.toFixed(1)}°</small>}
        </div>)}
      </> : <p>No coordination metal found in these coordinates.</p>}
    </div>}
  </section>
}
