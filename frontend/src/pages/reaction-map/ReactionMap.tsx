import { useEffect, useRef, useState } from 'react'
import { chemistryApi, type MapEdge, type MechanismClass, type ReactionMapData } from '../../entities/chemistry/api'
import { MechanismAnimation } from './MechanismAnimation'
import { ReactionCoordinate } from './ReactionCoordinate'
import { StereochemistryCue } from './StereochemistryCue'
import './ReactionMechanismContext.css'
import { MechanismTrends } from './MechanismTrends'
import { Sn2Mechanism } from './Sn2Mechanism'
import { MapReactionPreview } from './MapReactionPreview'
import './ReactionMap.css'

const names: Record<string, string> = {
 alkane:'알케인', alkene:'알켄', alkyne:'알카인', cyclopropane:'사이클로프로페인', cyclobutane:'사이클로뷰테인', haloalkane:'할로알케인', aryl_halide:'아릴 할라이드', organometallic:'유기금속 화합물', alcohol:'알코올', enol:'에놀', ether:'에터', epoxide:'에폭사이드', oxetane:'옥세테인', peroxide:'과산화물', hemiacetal:'헤미아세탈', acetal:'아세탈', sugar:'당', aldehyde_ketone:'알데하이드·케톤', ketene:'케텐', quinone:'퀴논', carboxylic_acid:'카복실산', ester:'에스터', acid_chloride:'산 염화물', anhydride:'산 무수물', amide:'아마이드', nitrile:'나이트릴', carbamate:'카바메이트', urea:'요소', isocyanate:'아이소사이아네이트', amine:'아민', ammonium:'암모늄', amine_oxide:'아민 산화물', imine:'이민', enamine:'엔아민', nitro:'나이트로 화합물', azide:'아자이드', diazo:'다이아조 화합물', diazonium:'다이아조늄', azo:'아조 화합물', thiol:'싸이올', disulfide:'다이설파이드', sulfide:'설파이드', sulfoxide:'설폭사이드', sulfone:'설폰', thioacetal:'싸이오아세탈', sulfonate:'설포네이트 에스터', sulfonic_acid:'설폰산', arene:'아렌', phenol:'페놀',
}
const categoryNames: Record<string, string> = { Hydrolysis:'가수분해', Oxidation:'산화', Reduction:'환원', Substitution:'치환', 'Addition & elimination':'첨가·제거', 'Condensation & rearrangement':'축합·재배열' }
const categoryDescriptions: Record<string, string> = {
 Hydrolysis:'물이 결합을 끊거나 치환하여 생성물을 만드는 반응입니다.',
 Oxidation:'원자의 산화수가 높아지는 방향으로 전자나 수소가 이동하는 반응입니다.',
 Reduction:'원자의 산화수가 낮아지는 방향으로 전자나 수소를 얻는 반응입니다.',
 Substitution:'기존 원자나 원자단이 다른 원자나 원자단으로 바뀌는 반응입니다.',
 'Addition & elimination':'다중 결합에 원자단이 더해지거나 원자단이 빠져 다중 결합이 생깁니다.',
 'Condensation & rearrangement':'작은 분자가 빠지며 결합하거나 원자단이 이동해 골격이 바뀝니다.',
}
 const familyNames: Record<string, string> = { 'Substitution & elimination':'치환·제거', 'Addition to pi bonds':'π 결합 첨가', 'Aromatic chemistry':'방향족 화학', 'Carbonyl chemistry':'카보닐 화학', 'Radicals and light':'라디칼·광반응', 'Concerted reorganisation':'협동 재배열', Catalysis:'촉매 반응', Redox:'산화·환원', Hydrocarbons:'탄화수소', 'Halogen & metal':'할로젠·금속', 'Alcohols & ethers':'알코올·에터', Carbonyls:'카보닐', 'Acids & derivatives':'산·유도체', Nitrogen:'질소', Sulfur:'황', Aromatics:'방향족' }
const classNames: Record<string, string> = { sn2:'SN2 · 이분자 친핵성 치환', alcohol_activation:'알코올 활성화 · 토실화', sn1:'SN1 · 양이온성 치환', e2:'E2 · 이분자 제거', e1:'E1 · 카보양이온 제거', electrophilic_addition:'친전자성 첨가', concerted_addition:'협동적 π 결합 첨가', eas:'EAS · 친전자성 방향족 치환', snar:'SNAr · 친핵성 방향족 치환', acyl_substitution:'친핵성 아실 치환', carbonyl_addition:'카보닐 친핵성 첨가', nitrile_addition:'나이트릴 친핵성 첨가', amide_dehydration:'1차 아마이드 탈수', organocuprate_coupling:'유기구리 시약 커플링', enolate_chemistry:'알파 탄소 반응', radical_chain:'라디칼 연쇄 반응', pericyclic:'고리형 전자 재배열', catalytic_cycle:'전이금속 촉매 순환', rearrangement:'1,2-이동 재배열', redox_transfer:'전자 전달 산화·환원', photochemical:'광화학 반응' }
const exampleNames: Record<string, string> = {
 epoxide_hydrolysis:'에폭사이드 가수분해', halide_to_alcohol:'할로알케인의 알코올 치환', tosylation:'알코올의 토실화', acetal_hydrolysis:'아세탈 가수분해', dehydrohalogenation:'할로젠화수소 제거', alcohol_dehydration:'알코올 탈수', alkene_hydrohalogenation:'알켄에 할로젠화수소 첨가', epoxidation:'알켄 에폭시화', aromatic_nitration:'방향족 나이트로화', snar:'친핵성 방향족 치환', ester_hydrolysis:'에스터 가수분해', imine_hydrolysis:'이민 가수분해', michael_addition:'마이클 첨가', benzylic_oxidation:'벤질 위치 산화', allylic_bromination:'알릴 위치 브로민화', diels_alder:'딜스–알더 고리첨가', alkene_hydrogenation:'알켄 수소화', suzuki_coupling:'스즈키 교차 커플링', hofmann_rearrangement:'호프만 재배열', primary_alcohol_oxidation:'1차 알코올의 알데하이드 산화', norrish_type_i:'노리시 I형 절단',
}
const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '-')

export function ReactionMap() {
 const [map, setMap] = useState<ReactionMapData | null>(null)
 const [error, setError] = useState('')
 const [zoom, setZoom] = useState(1.15)
 const [group, setGroup] = useState<string | null>(null)
 const [category, setCategory] = useState<string | null>(null)
 const [picked, setPicked] = useState<MapEdge | null>(null)
 const [hover, setHover] = useState<{ edge: MapEdge; nodeId?: string } | null>(null)
 const [knowledge, setKnowledge] = useState<string | null>('snar')
 const mapScrollRef = useRef<HTMLDivElement>(null)
 useEffect(() => { chemistryApi.reactionMap().then(setMap).catch(() => setError('반응 지도를 불러오지 못했습니다.')) }, [])
 if (error) return <p role="alert">{error}</p>
 if (!map) return <p>반응 지도를 불러오는 중입니다…</p>
 const label = (id: string) => names[id] ?? map.nodes.find(node => node.id === id)?.label ?? id
 const relevant = (edge: MapEdge) => (!group || edge.from === group) && (!category || edge.rules.some(rule => rule.category === category))
 const related = picked ? picked.rules : group ? map.edges.filter(edge => edge.from === group).flatMap(edge => edge.rules) : []
 const focusNode = hover ? hover.nodeId : group
 const focusEdge = hover?.nodeId ? null : hover?.edge ?? picked
 const previewEdgeForNode = (id: string) => map.edges.find(edge => edge.from === id && relevant(edge)) ?? map.edges.find(edge => edge.to === id && relevant(edge))
 const focusedNodes = new Set(hover?.nodeId
   ? map.edges.filter(edge => relevant(edge) && (edge.from === hover.nodeId || edge.to === hover.nodeId)).flatMap(edge => [edge.from, edge.to])
   : focusEdge ? [focusEdge.from, focusEdge.to]
   : group ? map.edges.filter(edge => relevant(edge) && edge.from === group).flatMap(edge => [edge.from, edge.to])
   : [])
 const activeClass = map.foundations.classes.find(item => item.id === knowledge)
 const preferredExample: Record<string, string> = { sn1:'acetal_hydrolysis', sn2:'halide_to_alcohol', e1:'alcohol_dehydration', e2:'dehydrohalogenation', eas:'aromatic_nitration', snar:'snar', concerted_addition:'epoxidation', pericyclic:'diels_alder', acyl_substitution:'saponification', radical_chain:'allylic_bromination', catalytic_cycle:'suzuki_coupling', carbonyl_addition:'grignard_addition', enolate_chemistry:'michael_addition', rearrangement:'pinacol_rearrangement', photochemical:'norrish_type_i' }
 const representativeId = activeClass?.rules.find(id => id === preferredExample[activeClass.id] && map.edges.some(edge => edge.rules.some(rule => rule.id === id))) ?? activeClass?.rules.find(id => map.edges.some(edge => edge.rules.some(rule => rule.id === id)))
 const representative = representativeId ? map.edges.flatMap(edge => edge.rules).find(rule => rule.id === representativeId) : null
 return <main className="reaction-map-page">
  <header className="reaction-map-header"><a href="/?mode=reaction" aria-label="편집기로 돌아가기" title="편집기로 돌아가기"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7" /></svg></a><span>Mole Studio</span></header>
  <div className="reaction-map-content">
   <div className="reaction-map-title"><h1>반응 지도</h1><div className="reaction-map-zoom"><button onClick={() => mapScrollRef.current?.scrollBy({ left:-460, behavior:'smooth' })} aria-label="지도 왼쪽으로 이동">←</button><button onClick={() => mapScrollRef.current?.scrollBy({ left:460, behavior:'smooth' })} aria-label="지도 오른쪽으로 이동">→</button><span>지도 {Math.round(zoom * 100)}%</span><button onClick={() => setZoom(Math.max(1, Math.round((zoom - .2) * 100) / 100))} disabled={zoom === 1} aria-label="지도 축소">−</button><button onClick={() => setZoom(Math.min(2.35, Math.round((zoom + .2) * 100) / 100))} disabled={zoom === 2.35} aria-label="지도 확대">+</button></div></div>
   <div className="reaction-map-legend"><button className={!category ? 'active' : ''} onClick={() => setCategory(null)}>전체</button>{map.categories.map(item => <button key={item.name} className={category === item.name ? 'active' : ''} onClick={() => setCategory(category === item.name ? null : item.name)} aria-label={`${categoryNames[item.name] ?? item.name}: ${categoryDescriptions[item.name] ?? ''}`}><i style={{ background:item.color }} />{categoryNames[item.name] ?? item.name}<span className="reaction-category-tip" role="tooltip">{categoryDescriptions[item.name]}</span></button>)}</div>
   <div className="reaction-map-stage"><div className="reaction-map-scroll" ref={mapScrollRef}><svg className="reaction-map-svg" viewBox={`0 0 ${map.width} ${map.height + 12}`} style={{ width:map.width * zoom }} role="img" aria-label={`${map.nodes.length}개 작용기와 ${map.edges.length}개 연결을 표시한 반응 지도`}>
    <defs>{map.categories.map(item => <marker key={item.name} id={`map-head-${slug(item.name)}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill={item.color} /></marker>)}</defs>
    {map.columns.map((title,index) => <text key={title} className="reaction-map-column" x={map.column_x[index]} y={map.label_y}>{familyNames[title] ?? title}</text>)}
    {map.edges.map(edge => {
      const dim = !relevant(edge) || (hover ? hover.nodeId ? edge.from !== hover.nodeId && edge.to !== hover.nodeId : edge !== hover.edge : picked !== null && edge !== picked)
      const selected = hover?.nodeId ? edge.from === hover.nodeId || edge.to === hover.nodeId : focusEdge === edge || focusNode === edge.from
      return <g key={`${edge.from}-${edge.to}`} className={`reaction-map-edge-group${dim ? ' dim' : ''}${selected ? ' selected' : ''}`}><path d={edge.path} fill="none" stroke={edge.color} strokeWidth={focusEdge === edge ? edge.width + 2 : edge.width} markerEnd={`url(#map-head-${slug(edge.category)})`} className="reaction-map-edge" /><path d={edge.path} className="reaction-map-edge-hit" tabIndex={relevant(edge) ? 0 : -1} role="button" aria-label={`${label(edge.from)}에서 ${label(edge.to)}로, ${edge.rules.length}개 반응`} onMouseEnter={() => setHover({ edge })} onMouseLeave={() => setHover(null)} onFocus={() => setHover({ edge })} onBlur={() => setHover(null)} onClick={() => { setPicked(edge); setGroup(null) }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setPicked(edge); setGroup(null) } }} /></g>
    })}
    {map.nodes.map(node => <g key={node.id} className={`reaction-map-node${focusedNodes.size && !focusedNodes.has(node.id) ? ' dim' : ''}${focusedNodes.has(node.id) ? ' selected' : ''}`} role="button" tabIndex={0} onMouseEnter={() => { const edge = previewEdgeForNode(node.id); if (edge) setHover({ edge, nodeId:node.id }) }} onMouseLeave={() => setHover(null)} onFocus={() => { const edge = previewEdgeForNode(node.id); if (edge) setHover({ edge, nodeId:node.id }) }} onBlur={() => setHover(null)} onClick={() => { setGroup(group === node.id ? null : node.id); setPicked(null) }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setGroup(node.id); setPicked(null) } }}><rect x={node.x} y={node.y} width={map.node_width} height={map.node_height} rx={6} fill={node.fill} /><text x={node.x + 8} y={node.y + 19}>{label(node.id)}</text>{node.out > 0 && <text className="reaction-map-node-count" x={node.x + map.node_width - 8} y={node.y + 19}>{node.out}</text>}<title>{label(node.id)}에서 시작하는 반응 {node.out}개</title></g>)}
   </svg></div>{hover && <MapReactionPreview key={hover.edge.rules.find(rule => rule.category === category)?.id ?? hover.edge.rules[0].id} edge={hover.edge} from={label(hover.edge.from)} to={label(hover.edge.to)} category={category} />}</div>
   {(picked || group) && <aside className="reaction-map-picked"><div><strong>{picked ? `${label(picked.from)} → ${label(picked.to)}` : `${label(group!)}에서 시작`}</strong><button onClick={() => { setPicked(null); setGroup(null) }} aria-label="선택 해제">×</button></div>{related.length ? related.map(rule => <a key={rule.id} href={`/?mode=reaction&rule=${encodeURIComponent(rule.id)}`}><span>{exampleNames[rule.id] ?? rule.name}</span><small>{categoryNames[rule.category] ?? rule.category}</small></a>) : <p>이 작용기에서 시작하는 규칙이 없습니다.</p>}</aside>}
   <section className="reaction-knowledge" aria-label="유기화학 기전 지식"><h2>기전</h2><div className="reaction-knowledge-layout"><nav aria-label="기전 종류">{map.foundations.families.map(family => <div key={family}><h3>{familyNames[family] ?? family}</h3>{map.foundations.classes.filter(item => item.family === family).map(item => <button key={item.id} className={knowledge === item.id ? 'active' : ''} onClick={() => setKnowledge(item.id)}>{classNames[item.id] ?? item.title}</button>)}</div>)}</nav>{activeClass && <KnowledgeCard key={activeClass.id} item={activeClass} example={representative ? { id: representative.id, name: exampleNames[representative.id] ?? representative.name } : null} />}</div></section>
   <p className="reaction-map-source"><a href="/api/reactions/map" download="mole-studio-reaction-map.svg">SVG 저장</a></p>
  </div>
 </main>
}

function KnowledgeCard({ item, example }: { item: MechanismClass; example: { id: string; name: string } | null }) {
 return <article className="reaction-knowledge-card"><h3>{classNames[item.id] ?? item.title}</h3>
  {!['sn1', 'sn2'].includes(item.id) && example && <figure className="reaction-knowledge-example"><img src={`/api/reactions/${encodeURIComponent(example.id)}/image`} alt={`${example.name}의 반응물과 생성물`} loading="lazy" /><figcaption><a href={`/?mode=reaction&rule=${encodeURIComponent(example.id)}`}>{example.name} ↗</a></figcaption></figure>}
  {item.id==='sn2'?<Sn2Mechanism />:<MechanismAnimation id={item.id} />}
  <div className="reaction-mechanism-context"><ReactionCoordinate id={item.id} /><StereochemistryCue id={item.id} /></div>
  <MechanismTrends item={item} />
  <small className="reaction-knowledge-source">출처: <a href={item.id === 'photochemical' ? 'https://goldbook.iupac.org/terms/view/P04585' : 'https://www.cengage.com/c/organic-chemistry-9e-brown-iverson-anslyn-foote/9780357451861/'} target="_blank" rel="noopener noreferrer">{item.source.replace('Brown, Organic Chemistry 9e,', 'Brown 유기화학 9판,')} ↗</a></small></article>
}
