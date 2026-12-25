import type { InorganicFormat, InorganicProfile, InorganicStructure } from '../../entities/chemistry/api'
import { CoordinationGeometryPanel } from './CoordinationGeometryPanel'
import './InorganicPanel.css'

const titles: Record<InorganicProfile['category'], string> = {
  ion: 'Ion / ionic components',
  coordination: 'Coordination connectivity',
  molecular: 'Molecular inorganic species',
  organic: 'Organic molecule',
}

export function InorganicPanel({ profile, onView, analysis }: { profile: InorganicProfile; onView: (result: InorganicStructure, source: {content:string;format:InorganicFormat}) => void; analysis: InorganicStructure | null }) {
  const ionDetected = profile.ionic_component_count > 0
  const coordinationDetected = profile.coordination_bond_count > 0
  return <div className="inorganic-panel">
    <div className="inorganic-summary">
      <span className="inorganic-summary-mark" aria-hidden="true">{profile.category === 'coordination' ? '◆' : profile.category === 'ion' ? '±' : '◇'}</span>
      <strong>{titles[profile.category]}</strong>
    </div>
    {(ionDetected || coordinationDetected) && <div className="inorganic-signals">
      {ionDetected && <span>Charged components <strong>{profile.ionic_component_count}</strong></span>}
      {coordinationDetected && <span>Metal–ligand bonds <strong>{profile.coordination_bond_count}</strong></span>}
    </div>}
    <div className="inorganic-details">
      <div><span>Net formal charge</span><strong>{profile.net_charge > 0 ? `+${profile.net_charge}` : profile.net_charge}</strong></div>
      <div><span>Components</span><strong>{profile.fragment_count}</strong></div>
      <div><span>Metals</span><strong>{profile.metal_symbols.join(', ') || 'None'}</strong></div>
    </div>
    <CoordinationGeometryPanel onView={onView} analysis={analysis} />
  </div>
}
