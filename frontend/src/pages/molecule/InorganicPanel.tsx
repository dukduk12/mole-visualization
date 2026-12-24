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
      <strong>{titles[profile.category]}</strong>
    </div>
    <div className="inorganic-category-list">
      <section className={`inorganic-category${ionDetected ? ' detected' : ''}`}>
        <div className="inorganic-category-heading"><h3>Ions &amp; salts</h3><span>{ionDetected ? 'Detected' : 'Not indicated'}</span></div>
        {ionDetected && <p>{profile.ionic_component_count} charged component{profile.ionic_component_count === 1 ? '' : 's'}</p>}
      </section>
      <section className={`inorganic-category${coordinationDetected ? ' detected' : ''}`}>
        <div className="inorganic-category-heading"><h3>Coordination</h3><span>{coordinationDetected ? 'Detected' : 'Not indicated'}</span></div>
        {coordinationDetected && <p>{profile.coordination_center_count} metal center{profile.coordination_center_count === 1 ? '' : 's'} · {profile.coordination_bond_count} metal–ligand bond{profile.coordination_bond_count === 1 ? '' : 's'}</p>}
      </section>
      <section className="inorganic-category unavailable">
        <div className="inorganic-category-heading"><h3>Solid / crystal</h3><span>Unknown</span></div>
        <p>CIF required</p>
      </section>
    </div>
    <div className="inorganic-details">
      <div><span>Net formal charge</span><strong>{profile.net_charge > 0 ? `+${profile.net_charge}` : profile.net_charge}</strong></div>
      <div><span>Components</span><strong>{profile.fragment_count}</strong></div>
      <div><span>Metals</span><strong>{profile.metal_symbols.join(', ') || 'None'}</strong></div>
    </div>
  </div>
}
