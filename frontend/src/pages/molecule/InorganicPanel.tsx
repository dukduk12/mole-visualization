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
      <span className="inorganic-summary-mark" aria-hidden="true">{profile.category === 'coordination' ? '◆' : profile.category === 'ion' ? '±' : '◇'}</span>
      <strong>{titles[profile.category]}</strong>
    </div>
    <div className="inorganic-category-list">
      {ionDetected && <section className="inorganic-category detected"><div className="inorganic-category-heading"><h3>Ions &amp; salts</h3><strong>{profile.ionic_component_count}</strong></div><p>Charged components</p></section>}
      {coordinationDetected && <section className="inorganic-category detected"><div className="inorganic-category-heading"><h3>Coordination</h3><strong>{profile.coordination_bond_count}</strong></div><p>Metal–ligand bonds · {profile.coordination_center_count} center{profile.coordination_center_count === 1 ? '' : 's'}</p></section>}
      {!ionDetected && !coordinationDetected && <p className="inorganic-empty">No ionic or coordination features detected</p>}
    </div>
    <div className="inorganic-details">
      <div><span>Net formal charge</span><strong>{profile.net_charge > 0 ? `+${profile.net_charge}` : profile.net_charge}</strong></div>
      <div><span>Components</span><strong>{profile.fragment_count}</strong></div>
      <div><span>Metals</span><strong>{profile.metal_symbols.join(', ') || 'None'}</strong></div>
      <div><span>Solid / crystal</span><strong>Unknown · CIF needed</strong></div>
    </div>
  </div>
}
