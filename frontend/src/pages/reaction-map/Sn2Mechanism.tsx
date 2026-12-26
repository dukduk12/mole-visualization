import { useEffect, useState } from 'react'
import { PlaybackSpeed, type PlaybackRate } from './PlaybackSpeed'
import './MechanismAnimation.css'
import './Sn2Mechanism.css'

const stages = ['배면 공격', '한 개의 전이상태', '입체 반전']

function Carbon({ x, mirror = false }: { x: number; mirror?: boolean }) {
  const direction = mirror ? 1 : -1
  return <g>
    <circle cx={x} cy="103" r="16" fill="#fff" stroke="#91aeb4" strokeWidth="2" />
    <text x={x} y="109" textAnchor="middle" className="stereo-sn2-carbon">C</text>
    <path d={`M${x + 8 * direction} 91 L${x + 40 * direction} 43 L${x + 33 * direction} 40 Z`} fill="#278b93" />
    <text x={x + 45 * direction} y="35" textAnchor="middle" className="stereo-sn2-group">H</text>
    <line x1={x + 8 * direction} y1="113" x2={x + 38 * direction} y2="150" stroke="#b78045" strokeWidth="3" strokeDasharray="3 4" />
    <text x={x + 44 * direction} y="167" textAnchor="middle" className="stereo-sn2-group">Et</text>
    <line x1={x + 16 * direction} y1="103" x2={x + 54 * direction} y2="103" stroke="#566c75" strokeWidth="2" />
    <text x={x + 63 * direction} y="109" textAnchor="middle" className="stereo-sn2-group">Me</text>
  </g>
}

export function Sn2Mechanism() {
  const [stage, setStage] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState<PlaybackRate>(1)

  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => {
      if (stage < 2) setStage(stage + 1)
      else setPlaying(false)
    }, 2500 / speed)
    return () => clearTimeout(timer)
  }, [playing, speed, stage])

  return <section className="stereo-sn2" aria-label="SN2 배면 공격과 입체 반전">
    <div className="stereo-sn2-heading"><strong>SN2 · 배면 공격과 입체 반전</strong><div className="mechanism-playback-controls"><PlaybackSpeed value={speed} onChange={setSpeed} /><button type="button" onClick={() => { if (playing) setPlaying(false); else { if (stage === 2) setStage(0); setPlaying(true) } }}>{playing ? 'Ⅱ 일시정지' : '▶ 재생'}</button></div></div>
    <div className="stereo-sn2-canvas">
      <svg viewBox="0 0 760 215" role="img" aria-label="친핵체가 브로민의 반대편에서 공격하고 한 전이상태를 거쳐, 수소와 에틸기의 앞뒤 배열이 뒤집힌 생성물이 되는 도식">
        <g className={`stereo-sn2-step${stage === 0 ? ' active' : ''}`}>
          <text x="123" y="201" textAnchor="middle" className="stereo-sn2-stage-label">기질 · 반전 전</text>
          <text x="27" y="108" className="stereo-sn2-nu">I⁻</text>
          <path d="M54 102 Q75 73 102 92" className="stereo-sn2-arrow" markerEnd="url(#sn2-arrowhead)" />
          <line x1="139" y1="103" x2="177" y2="103" stroke="#a96f38" strokeWidth="3" />
          <text x="184" y="109" className="stereo-sn2-x">Br</text>
          <Carbon x={123} />
          <path d="M151 110 Q176 131 201 114" className="stereo-sn2-arrow" markerEnd="url(#sn2-arrowhead)" />
        </g>
        <path d="M229 103 L269 103" className="stereo-sn2-flow" markerEnd="url(#sn2-flowhead)" />
        <g className={`stereo-sn2-step${stage === 1 ? ' active' : ''}`}>
          <text x="379" y="201" textAnchor="middle" className="stereo-sn2-stage-label">전이상태 · 중간체 없음</text>
          <text x="285" y="109" className="stereo-sn2-nu">Iδ⁻</text>
          <line x1="316" y1="103" x2="361" y2="103" className="stereo-sn2-partial" />
          <circle cx="379" cy="103" r="15" fill="#fff" stroke="#91aeb4" strokeWidth="2" />
          <text x="379" y="109" textAnchor="middle" className="stereo-sn2-carbon">C</text>
          <line x1="394" y1="103" x2="439" y2="103" className="stereo-sn2-partial" />
          <text x="443" y="109" className="stereo-sn2-x">Brδ⁻</text>
          <line x1="379" y1="88" x2="379" y2="47" stroke="#278b93" strokeWidth="2" />
          <text x="379" y="37" textAnchor="middle" className="stereo-sn2-group">H</text>
          <path d="M373 115 L359 153 L368 154 Z" fill="#278b93" />
          <text x="359" y="168" textAnchor="middle" className="stereo-sn2-group">Et</text>
          <line x1="385" y1="115" x2="402" y2="153" stroke="#566c75" strokeWidth="2" strokeDasharray="3 4" />
          <text x="404" y="168" textAnchor="middle" className="stereo-sn2-group">Me</text>
          <text x="276" y="93" className="stereo-sn2-bracket">[</text><text x="493" y="93" className="stereo-sn2-bracket">]‡</text>
        </g>
        <path d="M511 103 L550 103" className="stereo-sn2-flow" markerEnd="url(#sn2-flowhead)" />
        <g className={`stereo-sn2-step${stage === 2 ? ' active' : ''}`}>
          <text x="635" y="201" textAnchor="middle" className="stereo-sn2-stage-label">생성물 · 반전 후</text>
          <text x="562" y="109" className="stereo-sn2-nu">I</text>
          <line x1="577" y1="103" x2="619" y2="103" stroke="#278b93" strokeWidth="3" />
          <Carbon x={635} mirror />
          <text x="730" y="109" className="stereo-sn2-x">Br⁻</text>
        </g>
        <defs>
          <marker id="sn2-arrowhead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10" fill="none" stroke="#278b93" strokeWidth="2" /></marker>
          <marker id="sn2-flowhead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10" fill="#8da6ab" /></marker>
        </defs>
      </svg>
    </div>
    <div className="stereo-sn2-stages" role="group" aria-label="SN2 기전 단계">{stages.map((label, index) => <button key={label} type="button" className={stage === index ? 'active' : ''} onClick={() => { setPlaying(false); setStage(index) }} aria-pressed={stage === index}>{index + 1}. {label}</button>)}</div>
    <p>예: 2-브로모뷰테인 + I⁻. I⁻가 Br 반대편에서 접근하는 동안 C–Br 결합이 끊어지고, H·Me·Et의 공간 배열이 뒤집힙니다.</p>
    <small>입체중심이 있을 때 배열이 반전됩니다. R/S 기호의 변화는 반응 전후 CIP 우선순위에 따라 확인해야 합니다.</small>
  </section>
}
