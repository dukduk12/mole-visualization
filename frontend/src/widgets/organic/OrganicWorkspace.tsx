import { useEffect, useRef, useState } from 'react'
import type { OrganicGeometry } from '../../entities/chemistry/api'
import './OrganicWorkspace.css'

export function OrganicWorkspace({ structure }: { structure: OrganicGeometry }) {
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
      viewer.addModel(structure.xyz, 'xyz')
      viewer.setStyle({}, { stick: { radius: 0.13 }, sphere: { scale: 0.25 } })
      viewer.zoomTo()
      viewer.render()
      setError(false)
    }).catch(() => { if (!cancelled) setError(true) })
    return () => { cancelled = true; viewer?.clear(); node.replaceChildren() }
  }, [structure])

  return <div className="organic-workspace">
    <div ref={container} className="organic-viewer" aria-label="Interactive 3D organic molecule" />
    {error && <p role="alert">3D viewer unavailable on this device.</p>}
    <div className="organic-method">{structure.method} · one predicted conformer</div>
  </div>
}
