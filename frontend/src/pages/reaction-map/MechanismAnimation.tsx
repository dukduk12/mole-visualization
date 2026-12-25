import { useEffect, useState } from 'react'
import './MechanismAnimation.css'

type Frame = { structure: string; caption: string }

const frames: Record<string, Frame[]> = {
  alcohol_activation: [
    { structure: 'R*–OH + TsCl', caption: '알코올 산소가 황에 접근' },
    { structure: 'R*–O–SO₂Tol', caption: '황에서 Cl 이탈·염기가 H 제거' },
    { structure: 'R*–OTs', caption: 'C–O 결합 유지 · 입체 배열 보존' },
  ],
  sn1: [
    { structure: 'R–X', caption: '이탈기가 결합된 기질' },
    { structure: 'R⁺  +  X⁻', caption: '카보양이온 형성' },
    { structure: 'R–Nu', caption: '친핵체가 결합' },
  ],
  e2: [
    { structure: 'H–C–C–X  +  B⁻', caption: '염기와 이탈기 준비' },
    { structure: 'B···H–C–C···X', caption: '수소 제거와 이탈 동시 진행' },
    { structure: 'C=C  +  HB  +  X⁻', caption: '이중 결합 형성' },
  ],
  e1: [
    { structure: 'C–C–X', caption: '이탈기가 결합된 기질' },
    { structure: 'C–C⁺  +  X⁻', caption: '카보양이온 형성' },
    { structure: 'C=C', caption: '수소 제거 후 이중 결합' },
  ],
  electrophilic_addition: [
    { structure: 'C=C  +  E⁺', caption: 'π 결합이 친전자체에 접근' },
    { structure: 'E–C–C⁺', caption: '양전하 중간체' },
    { structure: 'E–C–C–Nu', caption: '친핵체가 결합' },
  ],
  concerted_addition: [
    { structure: 'C=C  +  과산', caption: '예시: 알켄 에폭시화' },
    { structure: 'O 전달 전이상태', caption: '두 C–O 결합이 함께 형성' },
    { structure: '에폭사이드 고리', caption: '별도 양이온 중간체 없이 생성' },
  ],
  eas: [
    { structure: 'Ar–H  +  E⁺', caption: '방향족 고리가 친전자체에 접근' },
    { structure: '고리(H)(E)⁺', caption: 'σ-복합체 형성' },
    { structure: 'Ar–E  +  H⁺', caption: '방향족성 회복' },
  ],
  snar: [
    { structure: 'Ar–X  +  Nu⁻', caption: '전자 부족 고리에 접근' },
    { structure: '고리(X)(Nu)⁻', caption: '음이온성 중간체' },
    { structure: 'Ar–Nu  +  X⁻', caption: '이탈기 분리·방향족성 회복' },
  ],
  acyl_substitution: [
    { structure: 'R–C(=O)–X', caption: '아실 유도체' },
    { structure: 'R–C(O⁻)(Nu)–X', caption: '사면체 중간체' },
    { structure: 'R–C(=O)–Nu', caption: '이탈기 분리' },
  ],
  carbonyl_addition: [
    { structure: 'R₂C=O  +  Nu⁻', caption: '카보닐에 친핵체 접근' },
    { structure: 'R₂C(O⁻)–Nu', caption: '산소에 음전하 형성' },
    { structure: 'R₂C(OH)–Nu', caption: '양성자 이동' },
  ],
  enolate_chemistry: [
    { structure: 'R–CO–CH₂–R', caption: 'α-수소가 있는 카보닐' },
    { structure: '엔올레이트', caption: '염기가 α-수소 제거' },
    { structure: 'α-결합 형성', caption: 'α-탄소가 친핵체로 작용' },
  ],
  radical_chain: [
    { structure: 'R–R  →  2 R·', caption: '개시: 라디칼 생성' },
    { structure: 'R·  →  생성물 + R·', caption: '전파: 새 라디칼 재생' },
    { structure: 'R· + R·  →  R–R', caption: '종결: 라디칼 소멸' },
  ],
  pericyclic: [
    { structure: 'π 결합 배열', caption: '반응 궤도가 맞춰짐' },
    { structure: '고리형 전이상태', caption: '전자들이 연결된 경로로 이동' },
    { structure: '새 결합 배열', caption: '한 단계에서 결합 재배치' },
  ],
  catalytic_cycle: [
    { structure: 'M + R–X', caption: '금속에 기질 결합' },
    { structure: 'M–R + 결합 상대', caption: '금속 중심에서 결합 상대 이동' },
    { structure: 'R–R′ + M', caption: '생성물 방출·촉매 재생' },
  ],
  rearrangement: [
    { structure: '전자 부족 중심', caption: '이웃한 이동 가능 원자단' },
    { structure: '1,2-이동', caption: '결합 전자쌍과 함께 이동' },
    { structure: '새 골격', caption: '원자 연결 관계 변화' },
  ],
  redox_transfer: [
    { structure: '출발 산화 상태', caption: '반응물' },
    { structure: 'e⁻ / H⁻ / O 이동', caption: '시약에 따른 전달' },
    { structure: '변화된 산화 상태', caption: '산화 또는 환원 생성물' },
  ],
  photochemical: [
    { structure: '분자 + hν', caption: '빛 흡수' },
    { structure: '들뜬 상태', caption: '바닥 상태와 다른 반응성' },
    { structure: '결합 변화', caption: '광반응 생성물' },
  ],
}

export function MechanismAnimation({ id }: { id: string }) {
  const [stage, setStage] = useState(0)
  const [playing, setPlaying] = useState(false)
  const sequence = frames[id]

  useEffect(() => {
    if (!playing || !sequence) return
    const second = window.setTimeout(() => setStage(1), 750)
    const third = window.setTimeout(() => setStage(2), 1600)
    const stop = window.setTimeout(() => setPlaying(false), 2300)
    return () => { clearTimeout(second); clearTimeout(third); clearTimeout(stop) }
  }, [playing, sequence])

  if (!sequence) return null
  return <div className="mechanism-animation" aria-label="기전 개념 도식">
    <div className="mechanism-animation-head"><strong>기전 변화</strong><button type="button" onClick={() => { setStage(0); setPlaying(true) }} disabled={playing}>{playing ? '재생 중…' : '▶ 재생'}</button></div>
    <div className="mechanism-animation-scene" key={stage} role="img" aria-label={`${stage + 1}단계: ${sequence[stage].structure}, ${sequence[stage].caption}`}>
      <span className="mechanism-animation-scene-number">{stage + 1} / {sequence.length}</span>
      <strong>{sequence[stage].structure}</strong><span>{sequence[stage].caption}</span>
    </div>
    <div className="mechanism-animation-frames" role="group" aria-label="기전 단계">
      {sequence.map((frame, index) => <button type="button" key={index} className={`mechanism-animation-frame${stage === index ? ' active' : ''}${stage > index ? ' passed' : ''}`} onClick={() => { setPlaying(false); setStage(index) }} aria-pressed={stage === index}>
        <span className="mechanism-animation-number">{index + 1}</span><span className="mechanism-animation-caption">{frame.caption}</span>
      </button>)}
    </div>
    <small>결합 변화의 개념 도식이며 특정 분자의 전자 이동을 계산한 결과는 아닙니다.</small>
  </div>
}
