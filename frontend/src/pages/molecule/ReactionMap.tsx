import { useEffect, useState } from 'react'
import { chemistryApi, type ReactionMapData, type MapEdge } from '../../shared/api/chemistry'
import './ReactionMap.css'

/** The whole library as one picture: functional groups as boxes, rules as arrows.
 *
 * Hovering a group dims everything that does not start there. Clicking a group
 * or an arrow opens the rules behind it, and each rule can be loaded into the
 * editor or used to filter the library below. The layout comes from the server,
 * so this and the downloadable SVG always agree. */
export function ReactionMap({ onPickRule, onPickGroup }: {
 onPickRule: (smirks: string) => void
 onPickGroup: (group: string, label: string) => void
}) {
 const [map, setMap] = useState<ReactionMapData | null>(null)
 const [error, setError] = useState('')
 const [hover, setHover] = useState<string | null>(null)
 const [picked, setPicked] = useState<{ title: string; edges: MapEdge[] } | null>(null)

 useEffect(() => {
  chemistryApi.reactionMap().then(setMap).catch(() => setError('Could not load the reaction map.'))
 }, [])

 if (error) return <p className="muted">{error}</p>
 if (!map) return <p className="muted">Loading the map…</p>

 const labelOf = (id: string) => map.nodes.find(node => node.id === id)?.label ?? id
 const openGroup = (id: string) => {
  const edges = map.edges.filter(edge => edge.from === id)
  setPicked({ title: `${labelOf(id)} turns into`, edges })
  onPickGroup(id, labelOf(id))
 }
 const openEdge = (edge: MapEdge) => setPicked({ title: `${labelOf(edge.from)} → ${labelOf(edge.to)}`, edges: [edge] })
 const dim = (id: string, from: string) => hover !== null && hover !== from && hover !== id

 return <>
  <div className="map-scroll">
   <svg className="map-svg" viewBox={`0 0 ${map.width} ${map.height + 12}`} style={{ minWidth: map.width * 0.62 }}
    role="img" aria-label={`Reaction map: ${map.edges.length} arrows between ${map.nodes.length} functional groups`}>
    <defs>{map.categories.map(category => <marker key={category.name} id={`head-${slug(category.name)}`}
     viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
     <path d="M0,0 L10,5 L0,10 z" fill={category.color} /></marker>)}</defs>
    {map.columns.map((title, index) => <text key={title} className="map-column" x={map.column_x[index]} y={map.label_y}>{title.toUpperCase()}</text>)}
    {map.edges.map(edge => <path key={`${edge.from}-${edge.to}`} d={edge.path} fill="none"
     stroke={edge.color} strokeWidth={edge.width} markerEnd={`url(#head-${slug(edge.category)})`}
     className={`map-edge${hover === edge.from ? ' lit' : ''}${hover !== null && hover !== edge.from ? ' dim' : ''}`}
     onClick={() => openEdge(edge)}>
     <title>{edge.rules.map(rule => rule.name).join('; ')}</title>
    </path>)}
    {map.nodes.map(node => <g key={node.id} className={`map-node${dim(node.id, node.id) ? ' dim' : ''}`}
     onMouseEnter={() => setHover(node.id)} onMouseLeave={() => setHover(null)}
     onClick={() => openGroup(node.id)} role="button" tabIndex={0}
     onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openGroup(node.id) } }}>
     <rect x={node.x} y={node.y} width={map.node_width} height={map.node_height} rx={6} fill={node.fill} />
     <text className="map-label" x={node.x + 10} y={node.y + 19}>{node.label}</text>
     {node.out > 0 && <text className="map-badge" x={node.x + map.node_width - 8} y={node.y + 19}>{node.out}</text>}
     <title>{node.out ? `${node.label}: ${node.out} rule(s) start here` : `${node.label}: an end point`}</title>
    </g>)}
   </svg>
  </div>

  <div className="map-legend">{map.categories.map(category =>
   <span key={category.name}><i style={{ background: category.color }} />{category.name}</span>)}
  </div>

  {picked && <div className="map-picked">
   <span className="map-picked-head"><strong>{picked.title}</strong>
    <button onClick={() => setPicked(null)} aria-label="Close">×</button></span>
   {!picked.edges.length && <p className="muted">Nothing starts from this group; it is an end point.</p>}
   {picked.edges.map(edge => <div key={`${edge.from}-${edge.to}`} className="map-picked-group">
    <span className="map-picked-to" style={{ borderColor: edge.color }}>→ {labelOf(edge.to)}</span>
    {edge.rules.map(rule => <button key={rule.id} className="map-picked-rule" onClick={() => onPickRule(rule.id)}>
     <strong>{rule.name}</strong><span>{rule.conditions}</span>
    </button>)}
   </div>)}
  </div>}
 </>
}

function slug(text: string) {
 return text.toLowerCase().replace(/[^a-z0-9]/g, '-')
}
