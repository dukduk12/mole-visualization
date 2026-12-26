import { useState } from 'react'
import type { MapEdge } from '../../entities/chemistry/api'
import './MapReactionPreview.css'

export function MapReactionPreview({ edge, from, to, category }: { edge: MapEdge; from: string; to: string; category: string | null }) {
  const [imageFailed, setImageFailed] = useState(false)
  const rule = edge.rules.find(item => item.category === category) ?? edge.rules[0]

  return <aside className="map-reaction-preview" aria-label="대표 반응 구조식">
    <span className="map-reaction-preview-kicker">Example transformation</span>
    <strong>{from} → {to}</strong>
    <span>{rule.name}{edge.rules.length > 1 ? ` 외 ${edge.rules.length - 1}개 규칙` : ''}</span>
    {imageFailed
      ? <small>이 반응의 구조식을 표시할 수 없습니다.</small>
      : <img src={`/api/reactions/${encodeURIComponent(rule.id)}/image`} alt={`${rule.name} 반응물과 생성물의 구조식`} onError={() => setImageFailed(true)} />}
  </aside>
}
