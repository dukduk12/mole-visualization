import { useEffect, useRef, useState } from 'react'
import type { InorganicStructure } from '../../shared/api/chemistry'
import './InorganicWorkspace.css'

const point = (position: number[]) => ({ x: position[0], y: position[1], z: position[2] })
function angle(a: number[], center: number[], b: number[]) {
  const first = a.map((value, index) => value - center[index])
  const second = b.map((value, index) => value - center[index])
  const dot = first.reduce((sum, value, index) => sum + value * second[index], 0)
  const length = (values: number[]) => Math.hypot(...values)
  return Math.acos(Math.max(-1, Math.min(1, dot / (length(first) * length(second))))) * 180 / Math.PI
}

export function InorganicWorkspace({ structure }: { structure: InorganicStructure }) {
  const container = useRef<HTMLDivElement>(null)
  const [centerIndex, setCenterIndex] = useState(0)
  const [showPolyhedron, setShowPolyhedron] = useState(true)
  const [showCell, setShowCell] = useState(true)
  const [picked, setPicked] = useState<number[]>([])
  const [error, setError] = useState(false)
  const center = structure.centers[centerIndex] ?? structure.centers[0]
  const pickedDonors = picked.filter(index => center?.donor_atoms.includes(index)).slice(-2)
  const measuredAngle = center && pickedDonors.length === 2 ? angle(structure.atoms[pickedDonors[0] - 1].position, structure.atoms[center.atom - 1].position, structure.atoms[pickedDonors[1] - 1].position) : null
  const pickedAtom = picked.length ? structure.atoms[picked[picked.length - 1] - 1] : null
  const pickedDistance = center?.distances.find(item => item.atom === pickedAtom?.index)
  const fit = center?.angular_deviation_deg === null || center?.angular_deviation_deg === undefined ? null : center.geometry === 'Unassigned' ? 'Ambiguous' : center.angular_deviation_deg < 8 ? 'Strong' : 'Moderate'

  useEffect(() => {
    const node = container.current
    if (!node) return
    let cancelled = false
    let viewer: import('3dmol').GLViewer | null = null
    void import('3dmol').then($3Dmol => {
      if (cancelled) return
      viewer = $3Dmol.createViewer(node, { backgroundColor: '#ffffff' })
      const xyz = `${structure.atoms.length}\n${structure.format} structure\n${structure.atoms.map(atom => `${atom.element} ${atom.position.join(' ')}`).join('\n')}`
      viewer.addModel(xyz, 'xyz')
      viewer.setStyle({}, { sphere: { scale: 0.28 } })
      for (const bond of structure.bonds) {
        const start = point(structure.atoms[bond.a - 1].position)
        const end = point(structure.atoms[bond.b - 1].position)
        if (bond.kind === 'coordination') viewer.addLine({ start, end, color: '#087c86', linewidth: 3, dashed: true })
        else viewer.addCylinder({ start, end, radius: 0.09, color: '#a0adb5' })
      }
      if (center) {
        viewer.setStyle({ index: center.atom - 1 }, { sphere: { scale: 0.43, color: '#087c86' } })
        if (showPolyhedron && center.donor_atoms.length >= 3 && center.donor_atoms.length <= 6 && center.geometry !== 'Unassigned') {
          const origin = structure.atoms[center.atom - 1].position
          for (let i = 0; i < center.donor_atoms.length; i++) for (let j = i + 1; j < center.donor_atoms.length; j++) {
            const first = structure.atoms[center.donor_atoms[i] - 1].position
            const second = structure.atoms[center.donor_atoms[j] - 1].position
            if (angle(first, origin, second) < 135) viewer.addLine({ start: point(first), end: point(second), color: '#9bc7ca', linewidth: 1 })
          }
        }
      }
      if (structure.cell && showCell) {
        const [a, b, c] = structure.cell.vectors
        const corner = (x: number, y: number, z: number) => point([0, 1, 2].map(i => x * a[i] + y * b[i] + z * c[i]))
        for (let axis = 0; axis < 3; axis++) for (let u = 0; u <= 1; u++) for (let v = 0; v <= 1; v++) {
          const start = [0, 0, 0], end = [0, 0, 0]
          start[axis] = 0; end[axis] = 1
          start[(axis + 1) % 3] = end[(axis + 1) % 3] = u
          start[(axis + 2) % 3] = end[(axis + 2) % 3] = v
          viewer.addLine({ start: corner(start[0], start[1], start[2]), end: corner(end[0], end[1], end[2]), color: '#adc0c3', linewidth: 1 })
        }
      }
      viewer.setClickable({}, true, (atom: { index?: number; serial?: number }) => {
        const index = atom.index !== undefined ? atom.index + 1 : atom.serial
        if (index && index <= structure.atoms.length) setPicked(previous => [...previous.slice(-1), index])
      })
      viewer.zoomTo()
      viewer.render()
      setError(false)
    }).catch(() => { if (!cancelled) setError(true) })
    return () => { cancelled = true; viewer?.clear(); node.replaceChildren() }
  }, [structure, center, showPolyhedron, showCell])

  return <div className="inorganic-workspace">
    <div className="inorganic-viewer-toolbar">
      {structure.centers.length > 1 && <label>Metal site <select value={centerIndex} onChange={event => { setCenterIndex(Number(event.target.value)); setPicked([]) }}>{structure.centers.map((item, index) => <option key={item.atom} value={index}>{item.element}{item.atom}</option>)}</select></label>}
      <label><input type="checkbox" checked={showPolyhedron} onChange={event => setShowPolyhedron(event.target.checked)} /> Coordination shape</label>
      {structure.cell && <label><input type="checkbox" checked={showCell} onChange={event => setShowCell(event.target.checked)} /> Unit cell</label>}
    </div>
    <div className="inorganic-viewer" ref={container} aria-label="Interactive 3D inorganic structure" />
    {error && <p className="inorganic-viewer-error" role="alert">3D viewer unavailable on this device.</p>}
    <div className="inorganic-viewer-footer"><div><strong>{center ? `${center.element}${center.atom} · CN ${center.coordination_number} · ${center.geometry}` : 'No metal site found'}</strong>{center?.isomer && <span>{center.isomer.label} · {center.isomer.ligand} ligands</span>}{fit && <span title="Angle-based shape fit, not a statistical probability">{fit} shape fit · angular deviation {center.angular_deviation_deg}°</span>}{center?.runner_up && <span>Alternative: {center.runner_up.geometry} ({center.runner_up.angular_deviation_deg}°)</span>}</div><div className="inorganic-pick-result">{pickedAtom ? <><strong>{pickedAtom.label} · atom {pickedAtom.index}</strong>{pickedAtom.ligand && <span>Ligand {pickedAtom.ligand}</span>}{pickedDistance && <span>Metal distance {pickedDistance.angstrom.toFixed(3)} Å</span>}{measuredAngle !== null && <span>Donor angle {measuredAngle.toFixed(1)}°</span>}</> : <span>Click an atom to inspect it; click two donors for their angle.</span>}</div></div>
    {structure.cell && <div className="inorganic-cell-meta">{structure.cell.space_group} · cell {structure.cell.parameters.slice(0, 3).map(value => value.toFixed(2)).join(' × ')} Å</div>}
    <p className="inorganic-source-note">{structure.note}</p>
  </div>
}
