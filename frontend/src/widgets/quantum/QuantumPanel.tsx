import { useEffect, useState } from 'react'
import { chemistryApi, type QuantumEligibility, type QuantumResult } from '../../entities/chemistry/api'
import { OrbitalViewer } from './OrbitalViewer'
import './QuantumPanel.css'

export function QuantumPanel({ smiles, charge, active }: { smiles: string; charge: number; active: boolean }) {
  const [unpaired, setUnpaired] = useState(0)
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [calculation, setCalculation] = useState<{ key: string; result: QuantumResult } | null>(null)
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null)
  const [checked, setChecked] = useState<{ key: string; value: QuantumEligibility } | null>(null)
  const key = `${smiles}|${unpaired}`
  const eligibility = checked?.key === key ? checked.value : null
  const result = calculation?.key === key ? calculation.result : null
  const error = failure?.key === key ? failure.message : null
  const maxFukui = result ? Math.max(0, ...result.fukui_indices.flatMap(item => [item.f_plus, item.f_minus])) : 0
  const topGain = result?.fukui_indices.length ? result.fukui_indices.reduce((best, item) => item.f_plus > best.f_plus ? item : best) : null
  const topLoss = result?.fukui_indices.length ? result.fukui_indices.reduce((best, item) => item.f_minus > best.f_minus ? item : best) : null
  useEffect(() => {
    if (!active) return
    let cancelled = false
    chemistryApi.quantumEligibility(smiles, unpaired)
      .then(value => { if (!cancelled) setChecked({ key, value }) })
      .catch(() => { if (!cancelled) setChecked({ key, value: { eligible: false, reason: 'Quantum service unavailable.' } }) })
    return () => { cancelled = true }
  }, [active, smiles, unpaired, key])

  async function calculate() {
    const requestedKey = key
    setBusyKey(requestedKey)
    setFailure(null)
    try {
      const data = await chemistryApi.quantum(smiles, unpaired)
      setCalculation({ key: requestedKey, result: data })
    } catch (cause) {
      setFailure({ key: requestedKey, message: cause instanceof Error ? cause.message : 'Quantum calculation failed.' })
    } finally {
      setBusyKey(null)
    }
  }

  return <div className="quantum-panel" hidden={!active}>
    <div className="quantum-setup">
      <div><span>Net charge</span><strong>{charge > 0 ? `+${charge}` : charge}</strong></div>
      <label><span>Unpaired electrons</span><input type="number" min="0" max="4" step="1" value={unpaired} onChange={event => setUnpaired(Math.min(4, Math.max(0, Math.trunc(Number(event.target.value) || 0))))} aria-label="Unpaired electrons" title="0 = closed shell; this is not spin multiplicity" /></label>
    </div>
    {eligibility?.reason && <p className="quantum-warning">{eligibility.reason}</p>}
    <button className="quantum-run" onClick={() => void calculate()} disabled={!!busyKey || !eligibility?.eligible}>{busyKey ? 'Calculating…' : 'Calculate 3D orbitals'}</button>
    {error && <p className="quantum-error" role="alert">{error}</p>}
    {result && <div className="quantum-result">
      <div className="quantum-result-head" title="Semiempirical gas-phase calculation on an optimized 3D structure"><strong>{result.method}</strong><span>xTB {result.xtb_version}</span></div>
      <div className="orbital-diagram" aria-label="HOMO and LUMO energy levels" title="Calculated orbital gap; not a measured optical gap">
        <div className="orbital-level lumo"><span>LUMO</span><i /><strong>{result.lumo_ev.toFixed(3)} eV</strong></div>
        <div className="orbital-gap">Gap {result.gap_ev.toFixed(3)} eV</div>
        <div className="orbital-level homo"><span>{result.unpaired_electrons ? 'HOMO / SOMO' : 'HOMO'}</span><i /><strong>{result.homo_ev.toFixed(3)} eV</strong></div>
      </div>
      <OrbitalViewer result={result} active={active} />
      <section className="fukui-section"><h3>Atomic Fukui indices</h3>
        <div className="fukui-highlights">
          {topGain && topGain.f_plus > 0 && <div><span>Electron gain · f+</span><strong>{topGain.element}{topGain.atom}</strong></div>}
          {topLoss && topLoss.f_minus > 0 && <div><span>Electron loss · f−</span><strong>{topLoss.element}{topLoss.atom}</strong></div>}
        </div>
        <div className="fukui-table" role="table" aria-label="Atomic Fukui indices">
          <div role="row" className="fukui-head"><span role="columnheader">Atom</span><span role="columnheader">f+</span><span role="columnheader">f−</span></div>
          {result.fukui_indices.map(item => <div role="row" key={item.atom}><span role="cell">{item.atom} · {item.element}</span><span role="cell" className="fukui-value"><i style={{width:`${maxFukui > 0 ? Math.max(0,item.f_plus)/maxFukui*100 : 0}%`}} /><strong>{item.f_plus.toFixed(3)}</strong></span><span role="cell" className="fukui-value loss"><i style={{width:`${maxFukui > 0 ? Math.max(0,item.f_minus)/maxFukui*100 : 0}%`}} /><strong>{item.f_minus.toFixed(3)}</strong></span></div>)}
        </div>
      </section>
      <details className="quantum-extra"><summary>More results</summary>
        <div className="quantum-metrics"><div><span>Dipole moment</span><strong>{result.dipole_debye.toFixed(3)} D</strong></div><div><span>Total energy</span><strong>{result.total_energy_hartree.toFixed(6)} Eh</strong></div></div>
        <details className="quantum-charges"><summary>Atomic partial charges</summary><div>{result.atom_charges.map(item => <div key={item.atom}><span>{item.atom} · {item.element}</span><strong>{item.charge >= 0 ? '+' : ''}{item.charge.toFixed(3)}</strong></div>)}</div></details>
      </details>
    </div>}
  </div>
}
