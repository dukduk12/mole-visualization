import { useEffect, useState } from 'react'
import { mechanismScenes, type DiagramFrame, type ElectronArrow } from './mechanismScenes'
import './MechanismAnimation.css'

function ElectronDiagram({ frame }: { frame: DiagramFrame }) {
  const arrowPath = (arrow: ElectronArrow) => `M ${arrow.from[0]} ${arrow.from[1]} Q ${arrow.control[0]} ${arrow.control[1]} ${arrow.to[0]} ${arrow.to[1]}`
  return <svg className="electron-diagram" viewBox="0 0 480 185" role="img" aria-label={`${frame.title}. ${frame.caption}`}>
    <defs>
      <marker id="electron-pair-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M1 1 L9 5 L1 9" fill="none" stroke="#087c86" strokeWidth="1.8" /></marker>
      <marker id="electron-single-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M1 1 L9 5 L3 5" fill="none" stroke="#a46f2b" strokeWidth="1.8" /></marker>
      <marker id="electron-light-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M1 1 L9 5 L1 9" fill="none" stroke="#7458a7" strokeWidth="1.8" /></marker>
    </defs>
    {frame.bonds.map((bond, index) => {
      const [x1, y1] = bond.from
      const [x2, y2] = bond.to
      const dx = x2 - x1
      const dy = y2 - y1
      const length = Math.hypot(dx, dy) || 1
      const offsetX = -dy / length * 4
      const offsetY = dx / length * 4
      return <g key={index} className={bond.partial ? 'electron-bond partial' : 'electron-bond'}>
        <line x1={x1} y1={y1} x2={x2} y2={y2} />
        {bond.order === 2 && <line x1={x1 + offsetX} y1={y1 + offsetY} x2={x2 + offsetX} y2={y2 + offsetY} />}
      </g>
    })}
    {frame.arrows.map((arrow, index) => <g key={index} className={`electron-flow ${arrow.kind ?? 'pair'}`}>
      <path d={arrowPath(arrow)} markerEnd={`url(#electron-${arrow.kind === 'single' ? 'single' : arrow.kind === 'light' ? 'light' : 'pair'}-head)`} pathLength="1" />
      {arrow.label && <text x={arrow.control[0]} y={arrow.control[1] - 7} textAnchor="middle">{arrow.label}</text>}
    </g>)}
    {frame.labels.map((label, index) => <text key={index} className={`electron-label${label.tone ? ` ${label.tone}` : ''}`} x={label.x} y={label.y} textAnchor="middle" dominantBaseline="middle">{label.text}</text>)}
  </svg>
}

export function MechanismAnimation({ id }: { id: string }) {
  const [stage, setStage] = useState(0)
  const [playing, setPlaying] = useState(false)
  const sequence = mechanismScenes[id]

  useEffect(() => {
    if (!playing || !sequence) return
    const timers = sequence.slice(1).map((_, index) => window.setTimeout(() => setStage(index + 1), (index + 1) * 1000))
    timers.push(window.setTimeout(() => setPlaying(false), sequence.length * 1000))
    return () => timers.forEach(clearTimeout)
  }, [playing, sequence])

  if (!sequence) return null
  const frame = sequence[stage]
  return <section className="mechanism-animation" aria-label="기전의 전자 이동 도식">
    <div className="mechanism-animation-head"><strong>기전 변화</strong><button type="button" onClick={() => { setStage(0); setPlaying(true) }} disabled={playing}>{playing ? '재생 중…' : '▶ 재생'}</button></div>
    <div className="mechanism-animation-scene" key={stage}>
      <span className="mechanism-animation-scene-number">{stage + 1} / {sequence.length}</span>
      <ElectronDiagram frame={frame} />
      <div className="mechanism-animation-explain"><strong>{frame.title}</strong><p>{frame.caption}</p></div>
    </div>
    <div className="mechanism-animation-frames" role="group" aria-label="기전 단계">
      {sequence.map((item, index) => <button type="button" key={index} className={`mechanism-animation-frame${stage === index ? ' active' : ''}${stage > index ? ' passed' : ''}`} onClick={() => { setPlaying(false); setStage(index) }} aria-pressed={stage === index}><span className="mechanism-animation-number">{index + 1}</span><span className="mechanism-animation-caption">{item.title}</span></button>)}
    </div>
    <div className="mechanism-animation-legend">{sequence.some(item => item.arrows.some(arrow => !arrow.kind || arrow.kind === 'pair')) && <span>↷ 전자쌍</span>}{sequence.some(item => item.arrows.some(arrow => arrow.kind === 'single')) && <span>↣ 홀전자</span>}{sequence.some(item => item.arrows.some(arrow => arrow.kind === 'light')) && <span>↝ 빛</span>}</div>
    <small>{id === 'catalytic_cycle' ? '금속 결합 화살표는 스즈키 순환의 형식적 결합 변화입니다. 실제 전자 구조와 리간드별 경로를 뜻하지 않습니다.' : '대표 반응의 반응 중심을 단순화한 교육용 도식입니다. 조건별 실제 경로와 중간체는 달라질 수 있습니다.'}</small>
  </section>
}
