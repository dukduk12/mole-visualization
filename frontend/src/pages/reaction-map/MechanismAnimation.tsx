import { useEffect, useState } from 'react'
import { mechanismScenes, type DiagramFrame, type ElectronArrow } from './mechanismScenes'
import { PlaybackSpeed, type PlaybackRate } from './PlaybackSpeed'
import { useReactionMapText } from './useReactionMapText'
import { useT } from '../../shared/i18n/language'
import './MechanismAnimation.css'

function ElectronDiagram({ frame, focusedArrow }: { frame: DiagramFrame; focusedArrow: number | null }) {
  const translate=useReactionMapText()
  const arrowPath = (arrow: ElectronArrow) => `M ${arrow.from[0]} ${arrow.from[1]} Q ${arrow.control[0]} ${arrow.control[1]} ${arrow.to[0]} ${arrow.to[1]}`
  return <svg className="electron-diagram" viewBox="0 0 480 185" role="img" aria-label={`${translate(frame.title)}. ${translate(frame.caption)}`}>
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
        {bond.order === 3 && <><line x1={x1 + offsetX} y1={y1 + offsetY} x2={x2 + offsetX} y2={y2 + offsetY} /><line x1={x1 - offsetX} y1={y1 - offsetY} x2={x2 - offsetX} y2={y2 - offsetY} /></>}
      </g>
    })}
    {frame.arrows.map((arrow, index) => <g key={index} className={`electron-flow ${arrow.kind ?? 'pair'}${focusedArrow !== null && focusedArrow !== index ? ' muted' : ''}`}>
      <path d={arrowPath(arrow)} markerEnd={`url(#electron-${arrow.kind === 'single' ? 'single' : arrow.kind === 'light' ? 'light' : 'pair'}-head)`} pathLength="1" />
      {arrow.label && <text x={arrow.control[0]} y={arrow.control[1] - 7} textAnchor="middle">{translate(arrow.label)}</text>}
    </g>)}
    {frame.labels.map((label, index) => <text key={index} className={`electron-label${label.tone ? ` ${label.tone}` : ''}`} x={label.x} y={label.y} textAnchor="middle" dominantBaseline="middle">{translate(label.text)}</text>)}
  </svg>
}

export function MechanismAnimation({ id }: { id: string }) {
  const translate=useReactionMapText()
  const t=useT()
  const [stage, setStage] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<PlaybackRate>(1)
  const [focusedArrow, setFocusedArrow] = useState<number | null>(null)
  const sequence = mechanismScenes[id]

  useEffect(() => {
    if (!playing || !sequence) return
    const timer = window.setTimeout(() => {
      if (stage + 1 < sequence.length) { setFocusedArrow(null); setStage(stage + 1) }
      else setPlaying(false)
    }, 2500 / speed)
    return () => clearTimeout(timer)
  }, [playing, sequence, speed, stage])

  if (!sequence) return null
  const frame = sequence[stage]
  return <section className="mechanism-animation" aria-label="기전의 전자 이동 도식">
    <div className="mechanism-animation-head"><strong>{t('Electron flow','전자 이동')}</strong><div className="mechanism-playback-controls"><PlaybackSpeed value={speed} onChange={setSpeed} /><button type="button" onClick={() => { if (playing) setPlaying(false); else { setFocusedArrow(null); if (stage === sequence.length - 1) setStage(0); setPlaying(true) } }}>{playing ? t('Ⅱ Pause','Ⅱ 일시정지') : t('▶ Play','▶ 재생')}</button></div></div>
    <div className="mechanism-animation-scene" key={stage} style={{ '--rate': speed } as React.CSSProperties}>
      <span className="mechanism-animation-scene-number">{stage + 1} / {sequence.length}</span>
      <ElectronDiagram frame={frame} focusedArrow={focusedArrow} />
      <div className="mechanism-animation-explain" aria-live="polite"><strong>{translate(frame.title)}</strong><p>{translate(frame.caption)}</p></div>
      {frame.arrows.length > 1 && <div className="mechanism-arrow-focus" role="group" aria-label="전자 이동 화살표 선택">{frame.arrows.map((arrow, index) => <button type="button" key={index} className={focusedArrow === index ? 'active' : ''} aria-pressed={focusedArrow === index} onClick={() => { setPlaying(false); setFocusedArrow(focusedArrow === index ? null : index) }}>{arrow.label ? translate(arrow.label) : `${t('Electron','전자')} ${index + 1}`}</button>)}</div>}
    </div>
    <div className="mechanism-animation-frames" role="group" aria-label="기전 단계">
      {sequence.map((item, index) => <button type="button" key={index} className={`mechanism-animation-frame${stage === index ? ' active' : ''}${stage > index ? ' passed' : ''}`} onClick={() => { setPlaying(false); setFocusedArrow(null); setStage(index) }} aria-pressed={stage === index}><span className="mechanism-animation-number">{index + 1}</span><span className="mechanism-animation-caption">{translate(item.title)}</span></button>)}
    </div>
    <div className="mechanism-animation-legend">{sequence.some(item => item.arrows.some(arrow => !arrow.kind || arrow.kind === 'pair')) && <span>↷ {t('Electron pair','전자쌍')}</span>}{sequence.some(item => item.arrows.some(arrow => arrow.kind === 'single')) && <span>↣ {t('Single electron','홀전자')}</span>}{sequence.some(item => item.arrows.some(arrow => arrow.kind === 'light')) && <span>↝ {t('Light','빛')}</span>}</div>
  </section>
}
