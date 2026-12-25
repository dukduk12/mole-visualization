import { useEffect, useState } from 'react'
import { chemistryApi, type MapEdge, type MechanismClass, type ReactionMapData } from '../../entities/chemistry/api'
import './ReactionMap.css'

const names: Record<string, string> = {
 alkane:'알케인', alkene:'알켄', alkyne:'알카인', cyclopropane:'사이클로프로페인', cyclobutane:'사이클로뷰테인', haloalkane:'할로알케인', aryl_halide:'아릴 할라이드', organometallic:'유기금속 화합물', alcohol:'알코올', enol:'에놀', ether:'에터', epoxide:'에폭사이드', oxetane:'옥세테인', peroxide:'과산화물', hemiacetal:'헤미아세탈', acetal:'아세탈', sugar:'당', aldehyde_ketone:'알데하이드·케톤', ketene:'케텐', quinone:'퀴논', carboxylic_acid:'카복실산', ester:'에스터', acid_chloride:'산 염화물', anhydride:'산 무수물', amide:'아마이드', nitrile:'나이트릴', carbamate:'카바메이트', urea:'요소', isocyanate:'아이소사이아네이트', amine:'아민', ammonium:'암모늄', amine_oxide:'아민 산화물', imine:'이민', enamine:'엔아민', nitro:'나이트로 화합물', azide:'아자이드', diazo:'다이아조 화합물', diazonium:'다이아조늄', azo:'아조 화합물', thiol:'싸이올', disulfide:'다이설파이드', sulfide:'설파이드', sulfoxide:'설폭사이드', sulfone:'설폰', thioacetal:'싸이오아세탈', sulfonate:'설포네이트 에스터', sulfonic_acid:'설폰산', arene:'아렌', phenol:'페놀',
}
const categoryNames: Record<string, string> = { Hydrolysis:'가수분해', Oxidation:'산화', Reduction:'환원', Substitution:'치환', 'Addition & elimination':'첨가·제거', 'Condensation & rearrangement':'축합·재배열' }
const familyNames: Record<string, string> = { 'Substitution & elimination':'치환·제거', 'Addition to pi bonds':'π 결합 첨가', 'Aromatic chemistry':'방향족 화학', 'Carbonyl chemistry':'카보닐 화학', 'Radicals and light':'라디칼·광반응', 'Concerted reorganisation':'협동 재배열', Catalysis:'촉매 반응', Redox:'산화·환원', Hydrocarbons:'탄화수소', 'Halogen & metal':'할로젠·금속', 'Alcohols & ethers':'알코올·에터', Carbonyls:'카보닐', 'Acids & derivatives':'산·유도체', Nitrogen:'질소', Sulfur:'황', Aromatics:'방향족' }
const classNames: Record<string, string> = { sn2:'SN2 · 이분자 친핵성 치환', sn1:'SN1 · 카보양이온 치환', e2:'E2 · 이분자 제거', e1:'E1 · 카보양이온 제거', electrophilic_addition:'친전자성 첨가', concerted_addition:'협동적 π 결합 첨가', eas:'EAS · 친전자성 방향족 치환', snar:'SNAr · 친핵성 방향족 치환', acyl_substitution:'친핵성 아실 치환', carbonyl_addition:'카보닐 친핵성 첨가', enolate_chemistry:'알파 탄소 반응', radical_chain:'라디칼 연쇄 반응', pericyclic:'고리형 전자 재배열', catalytic_cycle:'전이금속 촉매 순환', rearrangement:'1,2-이동 재배열', redox_transfer:'전자 전달 산화·환원', photochemical:'광화학 반응' }
const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '-')
const mechanismSteps: Record<string, { label: string; description: string }> = {
 concerted: { label: '동시 진행', description: '결합의 생성과 절단이 한 단계에서 함께 일어납니다.' },
 break_bond: { label: '결합 절단', description: '기존 결합이 끊어져 다음 중간체나 생성물로 이어집니다.' },
 make_bond: { label: '결합 생성', description: '새 원자 간 결합이 형성됩니다.' },
 add_proton: { label: '양성자 첨가', description: '반응 중심이 양성자를 받습니다.' },
 take_proton: { label: '양성자 제거', description: '염기 또는 반응 상대가 양성자를 가져갑니다.' },
 shift_1_2: { label: '1,2-이동', description: '인접한 결합 또는 치환기가 한 자리 이동합니다.' },
 radical_initiation: { label: '개시', description: '라디칼을 만드는 단계입니다.' },
 radical_propagation: { label: '전파', description: '라디칼이 다음 분자와 반응하며 연쇄가 이어집니다.' },
 radical_termination: { label: '종결', description: '라디칼끼리 반응해 연쇄가 끝납니다.' },
 oxidative_addition: { label: '산화적 첨가', description: '금속 중심에 기질의 결합 성분이 더해집니다.' },
 transmetalation: { label: '금속 간 이동', description: '유기기 등이 한 금속에서 다른 금속으로 옮겨갑니다.' },
 reductive_elimination: { label: '환원적 제거', description: '금속에 결합한 두 기가 새 결합을 만들며 떨어져 나갑니다.' },
 pericyclic: { label: '고리형 전자 이동', description: '여러 결합의 전자가 연결된 경로를 따라 재배치됩니다.' },
 photoexcitation: { label: '광여기', description: '빛을 흡수해 반응 가능한 들뜬 상태로 갑니다.' },
}

export function ReactionMap() {
 const [map, setMap] = useState<ReactionMapData | null>(null)
 const [error, setError] = useState('')
 const [zoom, setZoom] = useState(1)
 const [group, setGroup] = useState<string | null>(null)
 const [category, setCategory] = useState<string | null>(null)
 const [picked, setPicked] = useState<MapEdge | null>(null)
 const [knowledge, setKnowledge] = useState<string | null>('snar')
 useEffect(() => { chemistryApi.reactionMap().then(setMap).catch(() => setError('반응 지도를 불러오지 못했습니다.')) }, [])
 if (error) return <p role="alert">{error}</p>
 if (!map) return <p>반응 지도를 불러오는 중입니다…</p>
 const label = (id: string) => names[id] ?? map.nodes.find(node => node.id === id)?.label ?? id
 const relevant = (edge: MapEdge) => (!group || edge.from === group) && (!category || edge.rules.some(rule => rule.category === category))
 const related = picked ? picked.rules : group ? map.edges.filter(edge => edge.from === group).flatMap(edge => edge.rules) : []
 const activeClass = map.foundations.classes.find(item => item.id === knowledge)
 const representativeId = activeClass?.rules.find(id => map.edges.some(edge => edge.rules.some(rule => rule.id === id)))
 const representative = representativeId ? map.edges.flatMap(edge => edge.rules).find(rule => rule.id === representativeId) : null
 return <main className="reaction-map-page">
  <header className="reaction-map-header"><a href="/?mode=reaction" aria-label="편집기로 돌아가기" title="편집기로 돌아가기"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7" /></svg></a><span>Mole Studio</span></header>
  <div className="reaction-map-content">
   <div className="reaction-map-title"><div><h1>반응 지도</h1><p>작용기 사이의 변화를 한눈에 보고, 선이나 작용기를 눌러 반응을 살펴보세요.</p></div><div className="reaction-map-zoom"><button onClick={() => setZoom(Math.max(1, zoom - .3))} disabled={zoom === 1} aria-label="지도 축소">−</button><button onClick={() => setZoom(Math.min(2.2, zoom + .3))} aria-label="지도 확대">+</button></div></div>
   <div className="reaction-map-legend"><button className={!category ? 'active' : ''} onClick={() => setCategory(null)}>전체</button>{map.categories.map(item => <button key={item.name} className={category === item.name ? 'active' : ''} onClick={() => setCategory(category === item.name ? null : item.name)}><i style={{ background:item.color }} />{categoryNames[item.name] ?? item.name}</button>)}</div>
   <div className="reaction-map-scroll"><svg className="reaction-map-svg" viewBox={`0 0 ${map.width} ${map.height + 12}`} style={{ width:`${zoom * 100}%`, minWidth:zoom > 1 ? `${zoom * 1100}px` : undefined }} role="img" aria-label={`${map.nodes.length}개 작용기와 ${map.edges.length}개 연결을 표시한 반응 지도`}>
    <defs>{map.categories.map(item => <marker key={item.name} id={`map-head-${slug(item.name)}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill={item.color} /></marker>)}</defs>
    {map.columns.map((title,index) => <text key={title} className="reaction-map-column" x={map.column_x[index]} y={map.label_y}>{familyNames[title] ?? title}</text>)}
    {map.edges.map(edge => <path key={`${edge.from}-${edge.to}`} d={edge.path} fill="none" stroke={edge.color} strokeWidth={picked === edge ? edge.width + 2 : edge.width} markerEnd={`url(#map-head-${slug(edge.category)})`} className={`reaction-map-edge${relevant(edge) ? '' : ' dim'}${picked === edge ? ' selected' : ''}`} onClick={() => { setPicked(edge); setGroup(null) }}><title>{label(edge.from)} → {label(edge.to)} · {edge.rules.length}개 반응</title></path>)}
    {map.nodes.map(node => <g key={node.id} className={`reaction-map-node${group && group !== node.id ? ' dim' : ''}${group === node.id ? ' selected' : ''}`} role="button" tabIndex={0} onClick={() => { setGroup(group === node.id ? null : node.id); setPicked(null) }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setGroup(node.id); setPicked(null) } }}><rect x={node.x} y={node.y} width={map.node_width} height={map.node_height} rx={6} fill={node.fill} /><text x={node.x + 8} y={node.y + 19}>{label(node.id)}</text>{node.out > 0 && <text className="reaction-map-node-count" x={node.x + map.node_width - 8} y={node.y + 19}>{node.out}</text>}<title>{label(node.id)}에서 시작하는 반응 {node.out}개</title></g>)}
   </svg></div>
   {(picked || group) && <aside className="reaction-map-picked"><div><strong>{picked ? `${label(picked.from)} → ${label(picked.to)}` : `${label(group!)}에서 시작`}</strong><button onClick={() => { setPicked(null); setGroup(null) }} aria-label="선택 해제">×</button></div>{related.length ? related.map(rule => <a key={rule.id} href={`/?mode=reaction&rule=${encodeURIComponent(rule.id)}`}><span>{rule.name}</span><small>{categoryNames[rule.category] ?? rule.category} · {rule.conditions}</small></a>) : <p>이 작용기에서 시작하는 규칙이 없습니다.</p>}</aside>}
   <section className="reaction-knowledge" aria-label="유기화학 기전 지식"><h2>기전과 반응 경향</h2><p>대표 반응 그림과 일반적인 기전 흐름을 함께 보세요. 조건·기질에 따라 실제 경로는 달라집니다.</p><div className="reaction-knowledge-layout"><nav aria-label="기전 종류">{map.foundations.families.map(family => <div key={family}><h3>{familyNames[family] ?? family}</h3>{map.foundations.classes.filter(item => item.family === family).map(item => <button key={item.id} className={knowledge === item.id ? 'active' : ''} onClick={() => setKnowledge(item.id)}>{classNames[item.id] ?? item.title}</button>)}</div>)}</nav>{activeClass && <KnowledgeCard key={activeClass.id} item={activeClass} example={representative ? { id: representative.id, name: representative.name } : null} />}</div></section>
   <p className="reaction-map-source"><a href="/api/reactions/map" target="_blank" rel="noopener noreferrer">인쇄용 전체 지도 ↗</a></p>
  </div>
 </main>
}

function KnowledgeCard({ item, example }: { item: MechanismClass; example: { id: string; name: string } | null }) {
 const [stepIndex, setStepIndex] = useState(0)
 const step = item.steps[stepIndex]
 const stepInfo = mechanismSteps[step]
 return <article className="reaction-knowledge-card"><h3>{classNames[item.id] ?? item.title}</h3><p>{item.summary}</p>
  {example && <figure className="reaction-knowledge-example"><img src={`/api/reactions/${encodeURIComponent(example.id)}/image`} alt={`${example.name} 대표 반응의 반응물과 생성물`} loading="lazy" /><figcaption>대표 반응 · <a href={`/?mode=reaction&rule=${encodeURIComponent(example.id)}`}>{example.name} ↗</a></figcaption></figure>}
  {item.steps.length > 0 && <div className="reaction-steps"><strong>기전 흐름</strong><div role="group" aria-label="기전 단계">{item.steps.map((code,index) => <button key={`${code}-${index}`} type="button" className={stepIndex===index?'active':''} onClick={() => setStepIndex(index)} aria-pressed={stepIndex===index}><span>{index+1}</span>{mechanismSteps[code]?.label ?? code}</button>)}</div><p key={stepIndex}>{stepInfo?.description ?? '이 단계의 세부 경로는 기질과 조건에 따라 달라집니다.'}</p></div>}
  <dl><div><dt>적용 조건</dt><dd>{item.substrate}</dd></div><div><dt>속도</dt><dd>{item.rate}</dd></div><div><dt>구별법</dt><dd>{item.recognise}</dd></div><div><dt>입체화학</dt><dd>{item.stereochemistry}</dd></div></dl>{item.priorities.map(ladder => <div className="reaction-knowledge-priority" key={ladder.label}><strong>{ladder.label}</strong><span>{ladder.order.join(ladder.kind === 'order' ? ' > ' : ' → ')}</span><small>{ladder.note}</small></div>)}<small className="reaction-knowledge-source">{item.source}</small></article>
}
