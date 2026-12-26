import { useEffect, useRef, useState } from 'react'
import { chemistryApi, type MapEdge, type MechanismClass, type ReactionMapData } from '../../entities/chemistry/api'
import { MechanismAnimation } from './MechanismAnimation'
import { ReactionCoordinate } from './ReactionCoordinate'
import { StereochemistryCue } from './StereochemistryCue'
import './ReactionMechanismContext.css'
import { MechanismTrends } from './MechanismTrends'
import { Sn2Mechanism } from './Sn2Mechanism'
import { MapReactionPreview } from './MapReactionPreview'
import { categoryNotes, learningNotes } from './reactionMapLearning'
import { StatusScreen } from '../../shared/ui/StatusScreen'
import { LanguageSwitch } from '../../shared/i18n/LanguageSwitch'
import { useLanguage, useT } from '../../shared/i18n/language'
import englishNotes from './reactionMapLearning.en.json'
import './ReactionMap.css'

const classNames: Record<string, string> = { sn2:'SN2 · Nucleophilic substitution', alcohol_activation:'Alcohol activation', sn1:'SN1 · Cationic substitution', e2:'E2 · Bimolecular elimination', e1:'E1 · Cationic elimination', electrophilic_addition:'Electrophilic addition', concerted_addition:'Concerted addition', eas:'EAS · Electrophilic aromatic substitution', snar:'SNAr · Nucleophilic aromatic substitution', acyl_substitution:'Nucleophilic acyl substitution', carbonyl_addition:'Nucleophilic carbonyl addition', nitrile_addition:'Nucleophilic nitrile addition', amide_dehydration:'Primary amide dehydration', organocuprate_coupling:'Organocuprate coupling', enolate_chemistry:'Enolate chemistry', radical_chain:'Radical chain', pericyclic:'Pericyclic reaction', catalytic_cycle:'Transition metal catalysis', rearrangement:'1,2-Shift rearrangement', redox_transfer:'Oxidation & reduction', photochemical:'Photochemistry' }
const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '-')
const requestedMechanism = new URLSearchParams(window.location.search).get('mechanism')

export function ReactionMap() {
 const { language } = useLanguage()
 const t = useT()
 const [map, setMap] = useState<ReactionMapData | null>(null)
 const [error, setError] = useState('')
 const [retry, setRetry] = useState(0)
 const [zoom, setZoom] = useState(1.15)
 const [group, setGroup] = useState<string | null>(null)
 const [category, setCategory] = useState<string | null>(null)
 const [picked, setPicked] = useState<MapEdge | null>(null)
 const [hover, setHover] = useState<{ edge: MapEdge; nodeId?: string } | null>(null)
 const [knowledge, setKnowledge] = useState<string | null>(requestedMechanism && classNames[requestedMechanism] ? requestedMechanism : 'snar')
 const mapScrollRef = useRef<HTMLDivElement>(null)
 useEffect(() => { let active = true; chemistryApi.reactionMap().then(result => { if (active) setMap(result) }).catch(() => { if (active) setError('반응 지도 데이터를 가져오지 못했습니다.') }); return () => { active = false } }, [retry])
 useEffect(() => { if (!map || !requestedMechanism || !map.foundations.classes.some(item => item.id === requestedMechanism)) return; const frame = requestAnimationFrame(() => document.querySelector('.reaction-knowledge')?.scrollIntoView({ block: 'start' })); return () => cancelAnimationFrame(frame) }, [map])
 if (error) return <StatusScreen kind="error" title={t('Reaction map unavailable','반응 지도를 열 수 없습니다')} message={t('Could not load reaction map data.','반응 지도 데이터를 가져오지 못했습니다.')} onRetry={() => { setError(''); setMap(null); setRetry(value => value + 1) }} />
 if (!map) return <StatusScreen kind="loading" title={t('Loading reaction map','반응 지도 불러오는 중')} message={t('Loading reactions and mechanisms…','반응과 기전 데이터를 불러오고 있습니다…')} />
 const label = (id: string) => map.nodes.find(node => node.id === id)?.label ?? id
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
  <header className="reaction-map-header"><a href="/?mode=reaction" aria-label="편집기로 돌아가기" title="편집기로 돌아가기"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5m7-7-7 7 7 7" /></svg></a><span>Mole Studio</span><LanguageSwitch /></header>
  <div className="reaction-map-content">
   <div className="reaction-map-title"><h1>{t('Reaction map','반응 지도')}</h1><div className="reaction-map-zoom"><button onClick={() => mapScrollRef.current?.scrollBy({ left:-460, behavior:'smooth' })} aria-label="지도 왼쪽으로 이동">←</button><button onClick={() => mapScrollRef.current?.scrollBy({ left:460, behavior:'smooth' })} aria-label="지도 오른쪽으로 이동">→</button><span>{t('Zoom','배율')} {Math.round(zoom * 100)}%</span><button onClick={() => setZoom(Math.max(1, Math.round((zoom - .2) * 100) / 100))} disabled={zoom === 1} aria-label="지도 축소">−</button><button onClick={() => setZoom(Math.min(2.35, Math.round((zoom + .2) * 100) / 100))} disabled={zoom === 2.35} aria-label="지도 확대">+</button></div></div>
   <div className="reaction-map-legend"><button className={!category ? 'active' : ''} onClick={() => setCategory(null)}>{t('All','전체')}</button>{map.categories.map(item => <button key={item.name} className={category === item.name ? 'active' : ''} onClick={() => setCategory(category === item.name ? null : item.name)} aria-label={`${item.name}: ${language === 'en' ? englishNotes.categories[item.name as keyof typeof englishNotes.categories]?.description : categoryNotes[item.name]?.description ?? ''}`}><i style={{ background:item.color }} />{item.name}<span className="reaction-category-tip" role="tooltip">{language === 'en' ? englishNotes.categories[item.name as keyof typeof englishNotes.categories]?.description : categoryNotes[item.name]?.description}</span></button>)}</div>
   {category && categoryNotes[category] && <p className="reaction-category-learn"><span>{language === 'en' ? englishNotes.categories[category as keyof typeof englishNotes.categories]?.description : categoryNotes[category].description}</span><a href={categoryNotes[category].url} target="_blank" rel="noopener noreferrer">{t('Read about','더 알아보기')} {category} ↗</a></p>}
   <div className="reaction-map-stage"><div className="reaction-map-scroll" ref={mapScrollRef}><svg className="reaction-map-svg" viewBox={`0 0 ${map.width} ${map.height + 12}`} style={{ width:map.width * zoom }} role="img" aria-label={`${map.nodes.length}개 작용기와 ${map.edges.length}개 연결을 표시한 반응 지도`}>
    <defs>{map.categories.map(item => <marker key={item.name} id={`map-head-${slug(item.name)}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill={item.color} /></marker>)}</defs>
    {map.columns.map((title,index) => <text key={title} className="reaction-map-column" x={map.column_x[index]} y={map.label_y}>{title}</text>)}
    {map.edges.map(edge => {
      const dim = !relevant(edge) || (hover ? hover.nodeId ? edge.from !== hover.nodeId && edge.to !== hover.nodeId : edge !== hover.edge : picked !== null && edge !== picked)
      const selected = hover?.nodeId ? edge.from === hover.nodeId || edge.to === hover.nodeId : focusEdge === edge || focusNode === edge.from
      return <g key={`${edge.from}-${edge.to}`} className={`reaction-map-edge-group${dim ? ' dim' : ''}${selected ? ' selected' : ''}`}><path d={edge.path} fill="none" stroke={edge.color} strokeWidth={focusEdge === edge ? edge.width + 2 : edge.width} markerEnd={`url(#map-head-${slug(edge.category)})`} className="reaction-map-edge" /><path d={edge.path} className="reaction-map-edge-hit" tabIndex={relevant(edge) ? 0 : -1} role="button" aria-label={`${label(edge.from)}에서 ${label(edge.to)}로, ${edge.rules.length}개 반응`} onMouseEnter={() => setHover({ edge })} onMouseLeave={() => setHover(null)} onFocus={() => setHover({ edge })} onBlur={() => setHover(null)} onClick={() => { setPicked(edge); setGroup(null) }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setPicked(edge); setGroup(null) } }} /></g>
    })}
    {map.nodes.map(node => <g key={node.id} className={`reaction-map-node${focusedNodes.size && !focusedNodes.has(node.id) ? ' dim' : ''}${focusedNodes.has(node.id) ? ' selected' : ''}`} role="button" tabIndex={0} onMouseEnter={() => { const edge = previewEdgeForNode(node.id); if (edge) setHover({ edge, nodeId:node.id }) }} onMouseLeave={() => setHover(null)} onFocus={() => { const edge = previewEdgeForNode(node.id); if (edge) setHover({ edge, nodeId:node.id }) }} onBlur={() => setHover(null)} onClick={() => { setGroup(group === node.id ? null : node.id); setPicked(null) }} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setGroup(node.id); setPicked(null) } }}><rect x={node.x} y={node.y} width={map.node_width} height={map.node_height} rx={6} fill={node.fill} /><text x={node.x + 8} y={node.y + 19}>{label(node.id)}</text>{node.out > 0 && <text className="reaction-map-node-count" x={node.x + map.node_width - 8} y={node.y + 19}>{node.out}</text>}<title>{label(node.id)}에서 시작하는 반응 {node.out}개</title></g>)}
   </svg></div>{hover && <MapReactionPreview key={hover.edge.rules.find(rule => rule.category === category)?.id ?? hover.edge.rules[0].id} edge={hover.edge} from={label(hover.edge.from)} to={label(hover.edge.to)} category={category} />}</div>
   {(picked || group) && <aside className="reaction-map-picked"><div><strong>{picked ? `${label(picked.from)} → ${label(picked.to)}` : `${t('From','출발')} ${label(group!)}`}</strong><button onClick={() => { setPicked(null); setGroup(null) }} aria-label="선택 해제">×</button></div>{related.length ? related.map(rule => <a key={rule.id} href={`/?mode=reaction&rule=${encodeURIComponent(rule.id)}`}><span>{rule.name}</span><small>{rule.category}</small></a>) : <p>{t('No rules start from this group.','이 작용기에서 시작하는 규칙이 없습니다.')}</p>}</aside>}
   <section className="reaction-knowledge" aria-label="유기화학 기전 지식"><h2>{t('Mechanisms','반응 기전')}</h2><div className="reaction-knowledge-layout"><nav aria-label="기전 종류">{map.foundations.families.map(family => <div key={family}><h3>{family}</h3>{map.foundations.classes.filter(item => item.family === family).map(item => <button key={item.id} className={knowledge === item.id ? 'active' : ''} onClick={() => setKnowledge(item.id)}>{classNames[item.id] ?? item.title}</button>)}</div>)}</nav>{activeClass && <KnowledgeCard key={activeClass.id} item={activeClass} example={representative ? { id: representative.id, name: representative.name } : null} />}</div></section>
   <p className="reaction-map-source"><a href="/api/reactions/map" download="mole-studio-reaction-map.svg">{t('Download SVG','SVG 다운로드')}</a></p>
  </div>
 </main>
}

function KnowledgeCard({ item, example }: { item: MechanismClass; example: { id: string; name: string } | null }) {
 const { language } = useLanguage()
 const t = useT()
 const note = learningNotes[item.id]
 const english = englishNotes.learning[item.id as keyof typeof englishNotes.learning]
 return <article className="reaction-knowledge-card"><h3>{classNames[item.id] ?? item.title}</h3>
  {note && <div className="reaction-learning-note"><p>{language === 'en' ? english?.analogy ?? note.analogy : note.analogy}</p><p>{language === 'en' ? english?.chemistry ?? note.chemistry : note.chemistry}</p><small>{language === 'en' ? english?.caution ?? note.caution : note.caution}</small><a href={note.url} target="_blank" rel="noopener noreferrer">{t('Learn this mechanism','기전 더 보기')} ↗</a></div>}
  {!['sn1', 'sn2'].includes(item.id) && example && <figure className="reaction-knowledge-example"><img src={`/api/reactions/${encodeURIComponent(example.id)}/image`} alt={`${example.name}의 반응물과 생성물`} loading="lazy" /><figcaption><a href={`/?mode=reaction&rule=${encodeURIComponent(example.id)}`}>{example.name} ↗</a></figcaption></figure>}
  {item.id==='sn2'?<Sn2Mechanism />:<MechanismAnimation id={item.id} />}
  <div className="reaction-mechanism-context"><ReactionCoordinate id={item.id} /><StereochemistryCue id={item.id} /></div>
  <MechanismTrends item={item} />
  <small className="reaction-knowledge-source">{t('Source','출처')}: <a href="https://www.cengage.com/c/organic-chemistry-9e-brown-iverson-anslyn-foote/9780357451861/" target="_blank" rel="noopener noreferrer">{item.source} ↗</a></small></article>
}
