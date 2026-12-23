import { useEffect, useRef, useState } from 'react'
import { CoordinateTransformation, Vec2, type Render } from 'ketcher-core'
import type { KetcherInstance } from './MoleculeEditor'

type Point = { x: number; y: number }
type Badge = Point & { id: number; number: number }
const directions = [[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]]

function openDirections(id: number, atom: Point, points: Map<number, Point>, bonds: {begin:number;end:number}[]) {
  const angles = bonds.flatMap(bond => {
    const other = bond.begin === id ? bond.end : bond.end === id ? bond.begin : null
    const point = other === null ? null : points.get(other)
    return point ? [Math.atan2(point.y-atom.y, point.x-atom.x)] : []
  }).sort((a,b)=>a-b)
  if (!angles.length) return directions
  let start = angles[0], largest = 0
  for (let i=0; i<angles.length; i++) {
    const end = i+1<angles.length ? angles[i+1] : angles[0]+Math.PI*2
    if (end-angles[i]>largest) {largest=end-angles[i];start=angles[i]}
  }
  const middle = start+largest/2
  return [-.35,0,.35].map(delta=>[Math.cos(middle+delta),Math.sin(middle+delta)])
}

function distanceToSegment(point: Point, start: Point, end: Point) {
  const dx = end.x - start.x, dy = end.y - start.y
  const t = Math.max(0, Math.min(1, ((point.x-start.x)*dx+(point.y-start.y)*dy)/(dx*dx+dy*dy || 1)))
  return Math.hypot(point.x-start.x-t*dx, point.y-start.y-t*dy)
}

function insideRing(point: Point, polygon: Point[]) {
  let inside = false
  for (let i=0, j=polygon.length-1; i<polygon.length; j=i++) {
    const a=polygon[i], b=polygon[j]
    if ((a.y>point.y)!==(b.y>point.y) && point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x) inside=!inside
  }
  return inside
}

export function AtomIdOverlay({ editor, ids }: { editor: KetcherInstance; ids: number[] }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [badges, setBadges] = useState<Badge[]>([])
  useEffect(() => {
    let frame = 0
    let last = ''
    let lastChecked = 0
    const update = (now: number) => {
      frame = requestAnimationFrame(update)
      if (now - lastChecked < 100) return
      lastChecked = now
      const root = rootRef.current
      const render = editor.editor.render
      if (root && render?.clientArea) {
        const rootRect = root.getBoundingClientRect()
        const canvasRect = render.clientArea.getBoundingClientRect()
        const struct = editor.editor.struct()
        const points = new Map<number, Point>()
        for (const [id, atom] of struct.atoms) {
          const view = CoordinateTransformation.modelToView(new Vec2(atom.pp), render as Render)
          points.set(id, { x: view.x + canvasRect.left - rootRect.left, y: view.y + canvasRect.top - rootRect.top })
        }
        const segments = Array.from(struct.bonds.values()).flatMap(bond => {
          const start = points.get(bond.begin), end = points.get(bond.end)
          return start && end ? [{ start, end }] : []
        })
        const bonds = Array.from(struct.bonds.values())
        const rings = Array.from(struct.loops.values()).map(loop=>loop.hbs.flatMap(hb=>{
          const begin=struct.halfBonds.get(hb)?.begin
          const point=begin===undefined?undefined:points.get(begin)
          return point?[point]:[]
        })).filter(ring=>ring.length>=3)
        const placed: Badge[] = []
        for (const [index, id] of ids.entries()) {
          const atom = points.get(id)
          if (!atom) continue
          let best: Point | null = null, bestScore = -Infinity
          const labeled=struct.atoms.get(id)?.label!=='C'
          for (const radius of labeled?[24,30,36]:[19,24,30]) for (const [vx, vy] of openDirections(id,atom,points,bonds)) {
            const candidate = { x: atom.x + vx * radius, y: atom.y + vy * radius }
            if (candidate.x < 14 || candidate.y < 12 || candidate.x > rootRect.width-14 || candidate.y > rootRect.height-12) continue
            if (rings.some(ring=>insideRing(candidate,ring))) continue
            const bondClearance = Math.min(40, ...segments.map(({start,end}) => distanceToSegment(candidate,start,end)))
            const atomClearance = Math.min(40, ...Array.from(points.entries()).filter(([other])=>other!==id).map(([,point])=>Math.hypot(candidate.x-point.x,candidate.y-point.y)))
            const labelClearance = Math.min(40, ...placed.map(point=>Math.hypot(candidate.x-point.x,candidate.y-point.y)))
            if (bondClearance<9 || atomClearance<12 || labelClearance<16) continue
            const score = Math.min(bondClearance*1.5, atomClearance, labelClearance, 18) - radius*.6
            if (score > bestScore) { bestScore=score; best=candidate }
          }
          if (best) placed.push({id,number:index+1,...best})
        }
        const signature = JSON.stringify(placed.map(({id,x,y})=>[id,Math.round(x),Math.round(y)]))
        if (signature !== last) { last=signature; setBadges(placed) }
      }
    }
    frame = requestAnimationFrame(update)
    return () => cancelAnimationFrame(frame)
  }, [editor, ids])
  return <div className="atom-id-overlay" ref={rootRef} aria-label="SMILES atom numbers">{badges.map(({id,number,x,y})=><span key={id} className="atom-id-badge" style={{left:x,top:y}}>{number}</span>)}</div>
}
