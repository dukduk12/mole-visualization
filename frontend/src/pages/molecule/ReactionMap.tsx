import { useEffect, useMemo, useState } from 'react'
import { chemistryApi, type ReactionMapData } from '../../shared/api/chemistry'
import './ReactionMap.css'

const names: Record<string, string> = {
 alkane:'알케인', alkene:'알켄', alkyne:'알카인', cyclopropane:'사이클로프로페인', cyclobutane:'사이클로뷰테인', haloalkane:'할로알케인', aryl_halide:'아릴 할라이드', organometallic:'유기금속 화합물', alcohol:'알코올', enol:'에놀', ether:'에터', epoxide:'에폭사이드', oxetane:'옥세테인', peroxide:'과산화물', hemiacetal:'헤미아세탈', acetal:'아세탈', sugar:'당', aldehyde_ketone:'알데하이드·케톤', ketene:'케텐', quinone:'퀴논', carboxylic_acid:'카복실산', ester:'에스터', acid_chloride:'산 염화물', anhydride:'산 무수물', amide:'아마이드', nitrile:'나이트릴', carbamate:'카바메이트', urea:'요소', isocyanate:'아이소사이아네이트', amine:'아민', ammonium:'암모늄', amine_oxide:'아민 산화물', imine:'이민', enamine:'엔아민', nitro:'나이트로 화합물', azide:'아자이드', diazo:'다이아조 화합물', diazonium:'다이아조늄', azo:'아조 화합물', thiol:'싸이올', disulfide:'다이설파이드', sulfide:'설파이드', sulfoxide:'설폭사이드', sulfone:'설폰', thioacetal:'싸이오아세탈', sulfonate:'설포네이트 에스터', sulfonic_acid:'설폰산', arene:'아렌', phenol:'페놀',
}
const categoryNames: Record<string, string> = { Hydrolysis:'가수분해', Oxidation:'산화', Reduction:'환원', Substitution:'치환', 'Addition & elimination':'첨가·제거', 'Condensation & rearrangement':'축합·재배열' }

export function ReactionMap() {
 const [map, setMap] = useState<ReactionMapData | null>(null)
 const [error, setError] = useState('')
 const [group, setGroup] = useState('')
 const [category, setCategory] = useState('')
 const [query, setQuery] = useState('')
 useEffect(() => { chemistryApi.reactionMap().then(setMap).catch(() => setError('반응 지도를 불러오지 못했습니다.')) }, [])
 const nodes = map?.nodes ?? []
 const selected = group || nodes.find(node => node.out > 0)?.id || ''
 const edges = useMemo(() => (map?.edges ?? []).filter(edge => edge.from === selected).map(edge => ({ ...edge, rules: category ? edge.rules.filter(rule => rule.category === category) : edge.rules })).filter(edge => edge.rules.length && (!query || `${names[edge.to] ?? edge.to} ${edge.rules.map(rule => rule.name).join(' ')}`.toLowerCase().includes(query.toLowerCase()))).sort((a,b) => b.rules.length-a.rules.length), [map, selected, category, query])
 if (error) return <p role="alert">{error}</p>
 if (!map) return <p>반응 지도를 불러오는 중입니다…</p>
 const label = (id: string) => names[id] ?? map.nodes.find(node => node.id === id)?.label ?? id
 return <main className="reaction-map-page">
  <header className="reaction-map-header"><a href="/?mode=reaction">← 편집기로 돌아가기</a><span>Mole Studio</span></header>
  <div className="reaction-map-content">
   <h1>반응 지도</h1>
   <p className="reaction-map-lede">출발 작용기를 선택하면 만들 수 있는 작용기와 관련 반응을 볼 수 있습니다.</p>
   <div className="reaction-map-controls">
    <label>출발 작용기<select value={selected} onChange={event => setGroup(event.target.value)}>{nodes.filter(node => node.out > 0).map(node => <option key={node.id} value={node.id}>{label(node.id)} · {node.out}</option>)}</select></label>
    <label>반응 유형<select value={category} onChange={event => setCategory(event.target.value)}><option value="">전체</option>{map.categories.map(item => <option key={item.name} value={item.name}>{categoryNames[item.name] ?? item.name}</option>)}</select></label>
    <label>검색<input value={query} onChange={event => setQuery(event.target.value)} placeholder="생성 작용기 또는 반응명" /></label>
   </div>
   <section className="reaction-map-results" aria-label="관련 반응">
    <h2>{label(selected)}에서 시작하는 반응 <small>{edges.reduce((total, edge) => total + edge.rules.length, 0)}개</small></h2>
    {edges.length === 0 && <p>조건에 맞는 반응이 없습니다.</p>}
    {edges.map(edge => <article key={`${edge.from}-${edge.to}`} className="reaction-map-transition">
     <h3><span>{label(edge.from)}</span><b aria-hidden="true">→</b><span>{label(edge.to)}</span><small>{edge.rules.length}개</small></h3>
     <div className="reaction-map-rules">{edge.rules.map(rule => <a key={rule.id} href={`/?mode=reaction&rule=${encodeURIComponent(rule.id)}`}><span>{rule.name}</span><small>{categoryNames[rule.category] ?? rule.category}</small><span aria-hidden="true">↗</span></a>)}</div>
    </article>)}
   </section>
   <p className="reaction-map-footnote">반응식을 보려면 반응명을 눌러 편집기로 이동하세요.</p>
  </div>
 </main>
}
