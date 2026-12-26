import { useEffect, useRef, useState } from 'react'
import type { QuantumResult } from '../../entities/chemistry/api'
import { useT } from '../../shared/i18n/language'
import './OrbitalViewer.css'

export function OrbitalViewer({ result, active }: { result: QuantumResult; active: boolean }) {
  const t=useT()
  const container = useRef<HTMLDivElement>(null)
  const [orbital, setOrbital] = useState<'homo' | 'lumo'>('homo')
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!active || !container.current) return
    const node = container.current
    let cancelled = false
    let viewer: import('3dmol').GLViewer | null = null
    void import('3dmol').then($3Dmol => {
      if (cancelled) return
      node.replaceChildren()
      viewer = $3Dmol.createViewer(node, { backgroundColor: '#ffffff' })
      viewer.addModel(result.optimized_xyz, 'xyz')
      viewer.setStyle({}, { stick: { radius: 0.15 }, sphere: { scale: 0.27 } })
      const volume = new $3Dmol.VolumeData(result.orbital_cubes[orbital], 'cube')
      viewer.addIsosurface(volume, { isoval: 0.04, color: '#167782', opacity: 0.72, smoothness: 1 })
      viewer.addIsosurface(volume, { isoval: -0.04, color: '#e89b36', opacity: 0.72, smoothness: 1 })
      viewer.zoomTo()
      viewer.render()
      setError(false)
    }).catch(() => { if (!cancelled) setError(true) })
    return () => {
      cancelled = true
      viewer?.clear()
      node.replaceChildren()
    }
  }, [active, orbital, result])

  return <section className="orbital-viewer-section">
    <div className="orbital-viewer-heading"><h3>{t('3D orbital')}</h3><div role="group" aria-label="Select orbital"><button type="button" className={orbital === 'homo' ? 'active' : ''} onClick={() => setOrbital('homo')}>HOMO</button><button type="button" className={orbital === 'lumo' ? 'active' : ''} onClick={() => setOrbital('lumo')}>LUMO</button></div></div>
    <div ref={container} className="orbital-viewer-canvas" aria-label={`${orbital.toUpperCase()} three-dimensional orbital surface`} />
    {error ? <p role="alert">{t('3D viewer unavailable on this device.','이 기기에서 3D 뷰어를 사용할 수 없습니다.')}</p> : <div className="orbital-viewer-legend"><span><i className="orbital-phase-positive" /> {t('Positive phase')}</span><span><i className="orbital-phase-negative" /> {t('Negative phase')}</span></div>}
  </section>
}
