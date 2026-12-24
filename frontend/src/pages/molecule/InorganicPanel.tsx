import type { InorganicProfile } from '../../shared/api/chemistry'
import './InorganicPanel.css'

const titles: Record<InorganicProfile['category'], string> = {
  ion: 'Ion / ionic components',
  coordination: 'Coordination connectivity',
  molecular: 'Molecular inorganic species',
  organic: 'Organic molecule',
}

export function InorganicPanel({ profile }: { profile: InorganicProfile }) {
  const ionDetected = profile.ionic_component_count > 0
  const coordinationDetected = profile.coordination_bond_count > 0
  return <div className="inorganic-panel">
    <div className="inorganic-summary">
      <span className="inorganic-eyebrow">From the current SMILES</span>
      <strong>{titles[profile.category]}</strong>
      <span>Connectivity and formal charges only; physical phase is not inferred.</span>
    </div>
    <div className="inorganic-category-list">
      <section className={`inorganic-category${ionDetected ? ' detected' : ''}`}>
        <div className="inorganic-category-heading"><h3>Ions &amp; salts</h3><span>{ionDetected ? 'Detected' : 'Not indicated'}</span></div>
        <p>{ionDetected ? `${profile.ionic_component_count} charged component${profile.ionic_component_count === 1 ? '' : 's'} across ${profile.fragment_count} connected component${profile.fragment_count === 1 ? '' : 's'}.` : 'No connected component has a net formal charge.'}</p>
      </section>
      <section className={`inorganic-category${coordinationDetected ? ' detected' : ''}`}>
        <div className="inorganic-category-heading"><h3>Coordination</h3><span>{coordinationDetected ? 'Detected' : 'Not indicated'}</span></div>
        <p>{coordinationDetected ? `${profile.coordination_center_count} metal center${profile.coordination_center_count === 1 ? '' : 's'} with ${profile.coordination_bond_count} explicit metal–ligand bond${profile.coordination_bond_count === 1 ? '' : 's'}.` : 'Requires explicit bonds to a transition-metal center; disconnected ligands do not establish coordination.'}</p>
      </section>
      <section className="inorganic-category unavailable">
        <div className="inorganic-category-heading"><h3>Solid / crystal</h3><span>Unknown</span></div>
        <p>SMILES does not establish a solid phase or unit cell. Crystal classification needs a structure file such as CIF.</p>
      </section>
    </div>
    <div className="inorganic-details">
      <div><span>Net formal charge</span><strong>{profile.net_charge > 0 ? `+${profile.net_charge}` : profile.net_charge}</strong></div>
      <div><span>Components</span><strong>{profile.fragment_count}</strong></div>
      <div><span>Metals</span><strong>{profile.metal_symbols.join(', ') || 'None'}</strong></div>
    </div>
  </div>
}
