export type PlaybackRate = 0.5 | 1 | 2

export function PlaybackSpeed({ value, onChange }: { value: PlaybackRate; onChange: (value: PlaybackRate) => void }) {
  return <label className="mechanism-playback-speed">Speed <select value={value} onChange={event => onChange(Number(event.target.value) as PlaybackRate)}><option value={0.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option></select></label>
}
