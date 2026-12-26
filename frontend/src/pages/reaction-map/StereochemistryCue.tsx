import './StereochemistryCue.css'
import { useReactionMapText } from './useReactionMapText'
import { useT } from '../../shared/i18n/language'

const cues: Record<string, { title: string; detail: string }> = {
  sn1: { title: 'Planar cation · attack from both faces', detail: '두 면에서 공격할 수 있습니다. 아세탈에서는 산소가 안정화한 옥소카베늄 이온을 거치며, 이온쌍 때문에 정확한 1:1 생성비는 보장되지 않습니다.' },
  e2: { title: 'Anti-periplanar H–C–C–X', detail: 'H와 X의 180° 반평면 배열이 선호됩니다. 고정된 계에서는 다른 배열도 가능하며, 고리에서는 접근 가능한 배열이 생성물을 제한합니다.' },
  concerted_addition: { title: 'Epoxidation · syn transfer', detail: '두 C–O 결합이 같은 면에서 생겨 출발 알켄의 상대 입체배치가 보존됩니다.' },
  pericyclic: { title: 'Diels–Alder · stereospecificity', detail: '친다이엔체의 cis/trans 관계가 생성물에 이어집니다. endo/exo 선택은 조건과 기질에 따라 달라집니다.' },
}

function StereoSketch({ id }: { id: string }) {
  const t=useT()
  if (id === 'e2') return <svg viewBox="0 0 350 112" role="img" aria-label="뉴먼 투영: 앞 탄소의 수소와 뒤 탄소의 이탈기가 180도 반대 방향">
    <circle cx="175" cy="55" r="18" /><circle className="stereo-dot" cx="175" cy="55" r="4" /><path d="M175 51 V21 M171 58 L143 77 M179 58 L207 77 M175 73 V93 M160 45 L145 34 M190 45 L205 34" /><text x="175" y="13">H</text><text x="175" y="107">X</text><text x="145" y="91">R</text><text x="210" y="91">R</text><text x="138" y="29">R</text><text x="212" y="29">R</text><text x="263" y="59">H–X: 180°</text><text x="56" y="58">{t('front Cβ · back Cα','앞 Cβ · 뒤 Cα')}</text>
  </svg>
  if (id === 'sn1') return <svg viewBox="0 0 350 112" role="img" aria-label="평면 카보양이온을 친핵체가 앞면 또는 뒷면에서 공격">
    <defs><marker id="stereo-attack-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M1 1 L9 5 L1 9" /></marker></defs>
    <path d="M153 57 H134 M190 49 L215 39 M190 66 L215 79" /><text x="175" y="59">C⁺</text><text x="117" y="58">R¹</text><text x="231" y="35">R²</text><text x="231" y="85">R³</text><path className="stereo-direction" d="M175 9 V33" markerEnd="url(#stereo-attack-head)" /><path className="stereo-direction" d="M175 108 V83" markerEnd="url(#stereo-attack-head)" /><text x="103" y="19">{t('front-face Nu','앞면 Nu')}</text><text x="274" y="104">{t('back-face Nu','뒷면 Nu')}</text>
  </svg>
  return <svg viewBox="0 0 350 112" role="img" aria-label={id === 'pericyclic' ? '딜스 알더에서 cis 치환기 관계가 생성물에도 cis로 이어짐' : '에폭시화에서 알켄의 cis 치환기 관계가 에폭사이드에도 cis로 이어짐'}>
    <text x="66" y="15">cis</text><text x="271" y="15">cis</text>
    <path d="M45 70 H105 M45 75 H105 M45 68 L35 38 M105 68 L115 38" /><text x="26" y="31">R</text><text x="124" y="31">R</text>
    <path className="stereo-direction" d="M146 69 H199" />
    {id === 'concerted_addition' ? <><path d="M251 75 L302 75 L276 30 Z" /><text x="276" y="23">O</text><path className="stereo-wedge" d="M251 76 L232 100 L239 101 Z M302 76 L314 101 L321 100 Z" /></> : <><path d="M249 47 L303 47 L321 75 L303 95 L249 95 L231 75 Z M251 51 H301" /><path className="stereo-wedge" d="M249 95 L230 106 L238 109 Z M303 95 L314 109 L322 106 Z" /></>}
    <text x="218" y="109">R</text><text x="332" y="109">R</text>
  </svg>
}

export function StereochemistryCue({ id }: { id: string }) {
  const translate=useReactionMapText()
  const t=useT()
  const cue = cues[id]
  if (!cue) return null
  return <section className="stereochemistry-cue" aria-label="입체화학 도식"><strong>{cue.title}</strong><StereoSketch id={id} /><p>{translate(cue.detail)}</p><small>{t('This is not a stereochemical prediction for the input molecule.','입력 분자의 입체 예측은 아닙니다.')}</small></section>
}
