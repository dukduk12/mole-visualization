import type { MechanismClass } from '../../entities/chemistry/api'
import { mechanismGuideKo } from './mechanismTrends.ko'
import { SubstitutionCompetition } from './SubstitutionCompetition'
import './MechanismTrends.css'

export function MechanismTrends({ item }: { item: MechanismClass }) {
  const guide = mechanismGuideKo[item.id]
  if (!guide) return null
  return <section className="mechanism-trends" aria-label="반응 경향">
    <h4>Reaction trends</h4>
    <div className="mechanism-trend-list">{guide.trends.map(trend => <details key={trend.label}>
      <summary><span>{trend.label}</span><strong>{trend.order}</strong></summary><p>{trend.note}</p>
    </details>)}</div>
    {['sn1', 'sn2', 'e1', 'e2'].includes(item.id) && <details className="mechanism-competition-details"><summary>Substitution vs elimination</summary><SubstitutionCompetition /></details>}
  </section>
}
