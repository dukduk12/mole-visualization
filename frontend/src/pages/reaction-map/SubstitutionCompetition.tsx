import { useState } from 'react'
import { useReactionMapText } from './useReactionMapText'
import { useT } from '../../shared/i18n/language'
import './SubstitutionCompetition.css'

type Outcome = { reagent: string; path: string; why: string }

const matrix: Record<string, Outcome[]> = {
  '메틸': [
    { reagent: '강한 친핵체·약염기', path: 'SN2', why: '탄소가 열려 있어 배면 공격이 쉽습니다.' },
    { reagent: '작은 강염기', path: 'SN2', why: 'β-탄소가 없어 E2가 불가능합니다.' },
    { reagent: '부피 큰 강염기', path: 'SN2', why: 'E2에 필요한 β-수소가 없습니다. 반응은 느릴 수 있습니다.' },
    { reagent: '약한 친핵체·약염기', path: '느림', why: 'SN1에 필요한 메틸 양이온이 매우 불안정합니다.' },
  ],
  '1차': [
    { reagent: '강한 친핵체·약염기', path: 'SN2', why: '배면 접근이 쉽고 β-수소 제거 성향은 작습니다.' },
    { reagent: '작은 강염기', path: 'SN2 우세', why: '대개 치환이 빠르지만 구조와 온도에 따라 E2가 경쟁합니다.' },
    { reagent: '부피 큰 강염기', path: 'E2 증가', why: '붐비는 염기는 탄소보다 β-수소에 접근하기 쉽습니다.' },
    { reagent: '약한 친핵체·약염기', path: '느림', why: '1차 카보양이온 형성이 불리합니다.' },
  ],
  '2차': [
    { reagent: '강한 친핵체·약염기', path: 'SN2 가능', why: '극성 비양성자성 용매가 치환을 돕지만 입체 장애가 있습니다.' },
    { reagent: '작은 강염기', path: 'E2 우세', why: 'β-수소 제거가 배면 치환과 경쟁합니다.' },
    { reagent: '부피 큰 강염기', path: 'E2', why: '탄소 공격이 더 막혀 제거로 기웁니다.' },
    { reagent: '약한 친핵체·약염기', path: 'SN1 + E1', why: '이온화 가능한 용매에서 느리게 진행하며 가열 시 E1 비율이 늘 수 있습니다.' },
  ],
  '3차': [
    { reagent: '강한 친핵체·약염기', path: 'SN2 불가', why: '입체 장애로 배면 공격이 막힙니다. 용매가 이온화를 돕는지 따로 봅니다.' },
    { reagent: '작은 강염기', path: 'E2', why: '배면 치환은 막히고 염기가 β-수소를 제거합니다.' },
    { reagent: '부피 큰 강염기', path: 'E2', why: '큰 염기는 탄소 대신 β-수소를 제거합니다.' },
    { reagent: '약한 친핵체·약염기', path: 'SN1 + E1', why: '물·알코올 같은 이온화 용매에서 가능하며 가열하면 E1 비율이 늘 수 있습니다.' },
  ],
}

export function SubstitutionCompetition() {
  const translate=useReactionMapText()
  const t=useT()
  const [substrate, setSubstrate] = useState('2차')
  const substrateLabels: Record<string, string> = { '메틸': 'Methyl', '1차': 'Primary', '2차': 'Secondary', '3차': 'Tertiary' }
  return <section className="substitution-competition" aria-label="치환과 제거 반응의 경쟁">
    <h5>{t('Substitution vs elimination','치환과 제거의 경쟁')}</h5>
    <div className="substitution-competition-pick" role="group" aria-label="이탈기가 붙은 탄소 종류">
      {Object.keys(matrix).map(name => <button key={name} type="button" className={substrate === name ? 'active' : ''} aria-pressed={substrate === name} onClick={() => setSubstrate(name)}>{substrateLabels[name]}</button>)}
    </div>
    <div className="substitution-competition-grid">
      {matrix[substrate].map(outcome => <div key={outcome.reagent}>
        <span>{translate(outcome.reagent)}</span><strong>{translate(outcome.path)}</strong><p>{translate(outcome.why)}</p>
      </div>)}
    </div>
    <small>{translate('기질·용매·온도에 따라 달라지는 교육용 경향입니다. Brown 9판 §9.8–9.9.')}</small>
  </section>
}
