import type { InorganicFormat, InorganicProfile, InorganicStructure } from '../../entities/chemistry/api'
import { CoordinationGeometryPanel } from './CoordinationGeometryPanel'
import { useT } from '../../shared/i18n/language'
import './InorganicPanel.css'

const titles: Record<InorganicProfile['category'], string> = {
  ion: 'Ion / ionic components',
  coordination: 'Coordination connectivity',
  molecular: 'Molecular inorganic species',
  organic: 'Organic molecule',
}

export function InorganicPanel({ profile, onView, analysis }: { profile: InorganicProfile; onView: (result: InorganicStructure, source: {content:string;format:InorganicFormat}) => void; analysis: InorganicStructure | null }) {
  const t=useT()
  const ionDetected = profile.ionic_component_count > 0
  const coordinationDetected = profile.coordination_bond_count > 0
  return <div className="inorganic-panel">
    <div className="inorganic-summary">
      <span className="inorganic-summary-mark" aria-hidden="true">{profile.category === 'coordination' ? '◆' : profile.category === 'ion' ? '±' : '◇'}</span>
      <strong>{t(titles[profile.category],{ion:'이온 성분',coordination:'배위 결합',molecular:'무기 분자',organic:'유기 분자'}[profile.category])}</strong>
    </div>
    {(ionDetected || coordinationDetected) && <div className="inorganic-signals">
      {ionDetected && <span>{t('Charged components','전하를 띤 성분')} <strong>{profile.ionic_component_count}</strong></span>}
      {coordinationDetected && <span>{t('Metal–ligand bonds','금속–리간드 결합')} <strong>{profile.coordination_bond_count}</strong></span>}
    </div>}
    <div className="inorganic-details">
      <div><span>{t('Net formal charge','순 형식 전하')}</span><strong>{profile.net_charge > 0 ? `+${profile.net_charge}` : profile.net_charge}</strong></div>
      <div><span>{t('Components','성분')}</span><strong>{profile.fragment_count}</strong></div>
      <div><span>{t('Metals','금속')}</span><strong>{profile.metal_symbols.join(', ') || t('None','없음')}</strong></div>
    </div>
    <CoordinationGeometryPanel onView={onView} analysis={analysis} />
  </div>
}
