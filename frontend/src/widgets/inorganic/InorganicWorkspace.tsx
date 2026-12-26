import { useEffect, useRef, useState } from 'react'
import type { InorganicStructure } from '../../entities/chemistry/api'
import { useT } from '../../shared/i18n/language'
import './InorganicWorkspace.css'

const point = (position: number[]) => ({ x: position[0], y: position[1], z: position[2] })
function angle(a: number[], center: number[], b: number[]) {
  const first = a.map((value, index) => value - center[index])
  const second = b.map((value, index) => value - center[index])
  const dot = first.reduce((sum, value, index) => sum + value * second[index], 0)
  const length = (values: number[]) => Math.hypot(...values)
  return Math.acos(Math.max(-1, Math.min(1, dot / (length(first) * length(second))))) * 180 / Math.PI
}

function styleDonors(viewer: import('3dmol').GLViewer, center: InorganicStructure['centers'][number] | undefined, donors: number[], editing: boolean) {
  viewer.setStyle({}, { sphere: { scale: 0.28 } })
  if (center) viewer.setStyle({ index: center.atom - 1 }, { sphere: { scale: 0.43, color: '#087c86' } })
  for (const donor of donors) viewer.setStyle({ index: donor - 1 }, { sphere: { scale: editing ? 0.42 : 0.34, color: editing ? '#b8762f' : '#087c86' } })
  viewer.render()
}

export function InorganicWorkspace({ structure, onDonorsChange }: { structure: InorganicStructure; onDonorsChange: (metal: number, donors: number[] | null) => Promise<void> }) {
  const t=useT()
  const container = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<import('3dmol').GLViewer | null>(null)
  const editingRef = useRef(false)
  const draftRef = useRef<number[]>([])
  const [centerIndex, setCenterIndex] = useState(0)
  const [showPolyhedron, setShowPolyhedron] = useState(true)
  const [showCell, setShowCell] = useState(true)
  const [picked, setPicked] = useState<number[]>([])
  const [error, setError] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<number[]>([])
  const [editError, setEditError] = useState('')
  const [saving, setSaving] = useState(false)
  const center = structure.centers[centerIndex] ?? structure.centers[0]
  const nearby = center ? structure.atoms.filter(atom => atom.element !== 'H' && !structure.centers.some(item => item.atom === atom.index) && Math.hypot(...atom.position.map((value, axis) => value - structure.atoms[center.atom - 1].position[axis])) <= 5).sort((a,b)=>Math.hypot(...a.position.map((value, axis) => value - structure.atoms[center.atom - 1].position[axis]))-Math.hypot(...b.position.map((value, axis) => value - structure.atoms[center.atom - 1].position[axis]))).slice(0, 50) : []
  const visibleLigands = structure.ligands.filter(ligand => ligand.sites.some(site => site.metal === center?.atom))
  const pickedDonors = picked.filter(index => center?.donor_atoms.includes(index)).slice(-2)
  const measuredAngle = center && pickedDonors.length === 2 ? angle(structure.atoms[pickedDonors[0] - 1].position, structure.atoms[center.atom - 1].position, structure.atoms[pickedDonors[1] - 1].position) : null
  const pickedAtom = picked.length ? structure.atoms[picked[picked.length - 1] - 1] : null
  const pickedDistance = center?.distances.find(item => item.atom === pickedAtom?.index)
  const fit = center?.angular_deviation_deg === null || center?.angular_deviation_deg === undefined ? null : center.geometry === 'Unassigned' ? 'Ambiguous' : center.angular_deviation_deg < 8 ? 'Strong' : 'Moderate'

  useEffect(() => { editingRef.current = editing; draftRef.current = draft }, [editing, draft])

  function toggleDraft(index: number) {
    setEditError('')
    setDraft(previous => previous.includes(index) ? previous.filter(item => item !== index) : previous.length < 12 ? [...previous, index] : previous)
  }

  async function applyDraft() {
    if (!center) return
    setSaving(true)
    setEditError('')
    try {
      await onDonorsChange(center.atom, draft)
      setEditing(false)
      setPicked([])
    } catch (cause) {
      setEditError(cause instanceof Error ? cause.message : 'Could not update donor atoms.')
    } finally { setSaving(false) }
  }

  async function resetDonors() {
    if (!center) return
    setSaving(true)
    setEditError('')
    try {
      await onDonorsChange(center.atom, null)
      setEditing(false)
      setPicked([])
    } catch (cause) {
      setEditError(cause instanceof Error ? cause.message : 'Could not restore detected donors.')
    } finally { setSaving(false) }
  }

  useEffect(() => {
    if (viewerRef.current) styleDonors(viewerRef.current, center, editing ? draft : center?.donor_atoms ?? [], editing)
  }, [center, draft, editing])

  useEffect(() => {
    const node = container.current
    if (!node) return
    let cancelled = false
    let viewer: import('3dmol').GLViewer | null = null
    void import('3dmol').then($3Dmol => {
      if (cancelled) return
      viewer = $3Dmol.createViewer(node, { backgroundColor: '#ffffff' })
      viewerRef.current = viewer
      const xyz = `${structure.atoms.length}\n${structure.format} structure\n${structure.atoms.map(atom => `${atom.element} ${atom.position.join(' ')}`).join('\n')}`
      viewer.addModel(xyz, 'xyz')
      viewer.setStyle({}, { sphere: { scale: 0.28 } })
      for (const bond of structure.bonds) {
        const start = point(structure.atoms[bond.a - 1].position)
        const end = point(structure.atoms[bond.b - 1].position)
        if (bond.kind === 'coordination') {
          const ligand = structure.ligands.find(item => item.atoms.includes(bond.a) || item.atoms.includes(bond.b))
          const color = ligand?.binding.includes('bridging') ? '#b8762f' : ligand?.binding.includes('chelating') ? '#8658a7' : '#087c86'
          viewer.addLine({ start, end, color, linewidth: 3, dashed: true })
        }
        else viewer.addCylinder({ start, end, radius: 0.09, color: '#a0adb5' })
      }
      if (center) {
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
        if (!index || index > structure.atoms.length) return
        if (editingRef.current) {
          const candidate = structure.atoms[index - 1]
          if (candidate.element !== 'H' && !structure.centers.some(item => item.atom === index) && center && Math.hypot(...candidate.position.map((value, axis) => value - structure.atoms[center.atom - 1].position[axis])) <= 5) toggleDraft(index)
        } else setPicked(previous => [...previous.slice(-1), index])
      })
      styleDonors(viewer, center, editingRef.current ? draftRef.current : center?.donor_atoms ?? [], editingRef.current)
      viewer.zoomTo()
      viewer.render()
      setError(false)
    }).catch(() => { if (!cancelled) setError(true) })
    return () => { cancelled = true; if (viewerRef.current === viewer) viewerRef.current = null; viewer?.clear(); node.replaceChildren() }
  }, [structure, center, showPolyhedron, showCell])

  return <div className="inorganic-workspace">
    <div className="inorganic-viewer-toolbar">
      {structure.centers.length > 1 && <label>{t("Metal site")} <select value={centerIndex} onChange={event => { setCenterIndex(Number(event.target.value)); setEditing(false); setDraft([]); setPicked([]) }}>{structure.centers.map((item, index) => <option key={item.atom} value={index}>{item.element}{item.atom}</option>)}</select></label>}
      <label><input type="checkbox" checked={showPolyhedron} onChange={event => setShowPolyhedron(event.target.checked)} /> {t("Coordination shape")}</label>
      {structure.cell && <label><input type="checkbox" checked={showCell} onChange={event => setShowCell(event.target.checked)} /> {t("Unit cell")}</label>}
      {center && <button className="inorganic-edit-trigger" type="button" onClick={() => { setEditing(!editing);setDraft(center.donor_atoms);setEditError('');setPicked([]) }}>{editing ? 'Cancel edit' : 'Edit donors'}</button>}
    </div>
    {editing && center && <div className="inorganic-donor-editor"><div className="inorganic-donor-head"><strong>{t("Select donor atoms for")} {center.element}{center.atom}</strong><span>{draft.length} {t("selected · click atoms in 3D or below")}</span></div><div className="inorganic-donor-choices">{nearby.map(atom => <button type="button" key={atom.index} className={draft.includes(atom.index) ? 'selected' : ''} aria-pressed={draft.includes(atom.index)} onClick={() => toggleDraft(atom.index)}>{atom.label}{atom.index}{atom.ligand && <small>{atom.ligand}</small>}</button>)}</div><div className="inorganic-donor-actions"><button type="button" onClick={() => void applyDraft()} disabled={saving}>{saving ? t('Updating…') : t('Apply selection')}</button><button type="button" onClick={() => void resetDonors()} disabled={saving}>{t("Use file / detected")}</button></div>{editError && <p role="alert">{editError}</p>}</div>}
    <div className="inorganic-viewer" ref={container} aria-label="Interactive 3D inorganic structure" />
    {error && <p className="inorganic-viewer-error" role="alert">{t("3D viewer unavailable on this device.")}</p>}
    <div className="inorganic-viewer-footer"><div><strong>{center ? `${center.element}${center.atom} · CN ${center.coordination_number} · ${center.geometry}` : t('No metal site found')}</strong>{center?.isomer && <span>{center.isomer.label} · {center.isomer.ligand} ligands</span>}{fit && <span title="Angle-based shape fit, not a statistical probability">{fit} {t("shape fit · angular deviation")} {center.angular_deviation_deg}°</span>}{center?.runner_up && <span>{t("Alternative:")} {center.runner_up.geometry} ({center.runner_up.angular_deviation_deg}°)</span>}</div><div className="inorganic-pick-result">{pickedAtom ? <><strong>{pickedAtom.label} · {t("atom")} {pickedAtom.index}</strong>{pickedAtom.ligand && <span>{t("Ligand")} {pickedAtom.ligand}</span>}{pickedDistance && <span>{t("Metal distance")} {pickedDistance.angstrom.toFixed(3)} Å</span>}{measuredAngle !== null && <span>{t("Donor angle")} {measuredAngle.toFixed(1)}°</span>}</> : <span>{t("Select atoms to measure distance or angle.")}</span>}</div></div>
    {visibleLigands.length > 0 && <div className="inorganic-ligand-list"><strong>{t("Coordinating ligands")}</strong><div>{visibleLigands.map(ligand => <div key={ligand.id} className="inorganic-ligand-row"><span className={`inorganic-ligand-dot ${ligand.binding.includes('bridging') ? 'bridging' : ligand.binding}`} /><span><b>{ligand.formula}</b><small>{t("Atoms")} {ligand.atoms.join(', ')} · {t("donor")} {ligand.sites.find(site => site.metal === center?.atom)?.donors.join(', ')}</small></span><em>{ligand.binding}{ligand.sites.some(site => site.metal === center?.atom && site.donors.length > 1) ? ` · ${ligand.sites.find(site => site.metal === center?.atom)?.donors.length}-dentate` : ''}</em>{ligand.sites.length > 1 && <small>{t("Metals")} {ligand.sites.map(site => site.metal).join(', ')}</small>}</div>)}</div></div>}
    {structure.cell && <div className="inorganic-cell-meta">{structure.cell.space_group} · {t("cell")} {structure.cell.parameters.slice(0, 3).map(value => value.toFixed(2)).join(' × ')} Å</div>}
    <details className="inorganic-source-note"><summary>{t("Data notes")}</summary><p>{structure.note}</p></details>
  </div>
}
