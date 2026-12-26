import './ReactionCoordinate.css'
import { useReactionMapText } from './useReactionMapText'
import { useT } from '../../shared/i18n/language'

type Profile = { shape: 'one' | 'two'; intermediate?: string; note: string; reactant?: string; productY?: number }

const profiles: Record<string, Profile> = {
  sn2: { shape: 'one', note: '동시 결합 생성·이탈: 중간체 없음' },
  e2: { shape: 'one', note: '동시 탈양성자화·이탈: 중간체 없음' },
  sn1: { shape: 'two', intermediate: 'C⁺', note: '이온화 뒤 카보양이온 중간체' },
  e1: { shape: 'two', intermediate: 'C⁺', reactant: 'ROH₂⁺', note: '알코올 양성자화 이후 물 이탈·제거' },
  eas: { shape: 'two', intermediate: 'σ complex', note: '방향족성이 깨진 중간체 뒤 탈양성자화' },
  snar: { shape: 'two', intermediate: 'σ anion', note: '강한 NO₂ 활성화기의 단계적 경로 예시. SNAr가 항상 단계적인 것은 아닙니다.' },
  acyl_substitution: { shape: 'two', intermediate: 'Tetrahedral', note: '비누화 예시: 사면체 중간체 뒤 붕괴', productY: 103 },
  concerted_addition: { shape: 'one', note: '과산 에폭시화 예시: 독립된 중간체 없음', productY: 103 },
  pericyclic: { shape: 'one', note: '딜스–알더 예시: 고리형 전이상태', productY: 103 },
}

export function ReactionCoordinate({ id }: { id: string }) {
  const translate=useReactionMapText()
  const t=useT()
  const profile = profiles[id]
  if (!profile) return null
  const one = profile.shape === 'one'
  const productY = profile.productY ?? 94
  return <section className="reaction-coordinate" aria-label="정성적 반응 에너지 도식">
    <strong>{t('Reaction coordinate','반응 좌표')}</strong>
    <svg viewBox="0 0 350 136" role="img" aria-label={`${one ? '한 개의 전이상태와 중간체 없음' : `두 개의 전이상태와 ${profile.intermediate} 중간체`}. 에너지 높이는 실제 계산값이 아님`}>
      <path className="coordinate-axis" d="M31 12 V111 H337" />
      <text x="7" y="72" transform="rotate(-90 7 72)" className="coordinate-axis-label">{t('Free energy','자유 에너지')}</text>
      <text x="277" y="132" className="coordinate-axis-label">{t('Reaction progress →','반응 진행 →')}</text>
      <path className="coordinate-path" d={one ? `M39 94 C82 94 97 28 177 28 S264 ${productY} 326 ${productY}` : `M39 94 C69 94 86 29 112 29 S146 73 178 73 S217 38 243 38 S280 ${productY} 326 ${productY}`} />
      {one ? <><circle cx="177" cy="28" r="4" /><text x="166" y="18">TS</text></> : <><circle cx="112" cy="29" r="4" /><circle cx="178" cy="73" r="4" /><circle cx="243" cy="38" r="4" /><text x="89" y="18">TS₁</text><text x="160" y="94">{profile.intermediate}</text><text x="232" y="26">TS₂</text></>}
      <text x="39" y="108">{profile.reactant ?? t('Reactants','반응물')}</text><text x="288" y="118">{t('Products','생성물')}</text>
    </svg>
    <span>{translate(profile.note)}</span>
    <small>{t('Qualitative path; energy values were not calculated.','정성적 경로이며 에너지 값은 계산하지 않았습니다.')}</small>
  </section>
}
