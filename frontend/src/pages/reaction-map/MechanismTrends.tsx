import type { MechanismClass } from '../../entities/chemistry/api'
import { mechanismGuideKo } from './mechanismTrends.ko'
import { SubstitutionCompetition } from './SubstitutionCompetition'
import { useReactionMapText } from './useReactionMapText'
import { useT } from '../../shared/i18n/language'
import './MechanismTrends.css'

export function MechanismTrends({ item }: { item: MechanismClass }) {
  const translate=useReactionMapText()
  const t=useT()
  const guide = mechanismGuideKo[item.id]
  if (!guide) return null
  return <section className="mechanism-trends" aria-label="반응 경향">
    <h4>{t('Reaction trends','반응 경향')}</h4>
    <div className="mechanism-trend-list">{guide.trends.map(trend => <details key={trend.label}>
      <summary><span>{translate(trend.label)}</span><strong>{translate(trend.order)}</strong></summary><p>{translate(trend.note)}</p>
    </details>)}</div>
    {['sn1', 'sn2', 'e1', 'e2'].includes(item.id) && <details className="mechanism-competition-details"><summary>{t('Substitution vs elimination','치환과 제거의 경쟁')}</summary><SubstitutionCompetition /></details>}
  </section>
}
