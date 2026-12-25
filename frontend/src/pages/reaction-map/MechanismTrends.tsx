import type { MechanismClass } from '../../entities/chemistry/api'
import { mechanismGuideKo } from './mechanismTrends.ko'
import { SubstitutionCompetition } from './SubstitutionCompetition'
import './MechanismTrends.css'

export function MechanismTrends({ item }: { item: MechanismClass }) {
  const guide = mechanismGuideKo[item.id]
  if (!guide) return null
  return <section className="mechanism-trends" aria-label="반응 경향">
    <h4>반응 경향</h4>
    <dl>
      <div><dt>속도</dt><dd>{guide.rate}</dd></div>
      <div><dt>기질</dt><dd>{guide.substrate}</dd></div>
      <div><dt>판별</dt><dd>{guide.recognition}</dd></div>
      <div><dt>입체화학</dt><dd>{guide.stereo}</dd></div>
    </dl>
    {['sn1', 'sn2', 'e1', 'e2'].includes(item.id) && <SubstitutionCompetition />}
    <div className="mechanism-trend-list">{guide.trends.map(trend => <div className="mechanism-trend-row" key={trend.label}>
      <span>{trend.label}</span><div><strong>{trend.order}</strong><p>{trend.note}</p></div>
    </div>)}</div>
    <small>일반적인 경향입니다. 실제 생성물과 속도는 기질·시약·용매·온도에 따라 달라집니다.</small>
  </section>
}
