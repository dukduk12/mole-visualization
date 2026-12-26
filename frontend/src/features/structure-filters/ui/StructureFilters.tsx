import { useLayoutEffect, useRef, useState } from 'react'
import { useLanguage } from '../../../shared/i18n/language'

const filters = [['groups', 'Groups', '작용기'], ['rings', 'Rings', '고리'], ['other', 'Details', '세부'], ['stereo', 'Stereo', '입체'], ['scaffold', 'Scaffold', '골격']] as const

export function StructureFilters({ selected, onSelect }: { selected: string; onSelect: (filter: string) => void }) {
  const { language } = useLanguage()
  const barRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)
  const [visibleCount, setVisibleCount] = useState<number>(filters.length)
  const [open, setOpen] = useState(false)

  useLayoutEffect(() => {
    const bar = barRef.current
    const measure = measureRef.current
    if (!bar || !measure) return
    const update = () => {
      const widths = Array.from(measure.querySelectorAll('button')).map(button => button.offsetWidth)
      const available = bar.clientWidth
      const gap = 6
      const allWidth = widths.slice(0, filters.length).reduce((sum, width) => sum + width, 0) + gap * (filters.length - 1)
      if (allWidth <= available) { setVisibleCount(filters.length); setOpen(false); return }
      let count = 0
      let used = widths[filters.length]
      for (let index = 0; index < filters.length; index++) {
        const next = used + widths[index] + gap
        if (next > available) break
        used = next
        count++
      }
      setVisibleCount(Math.max(1, count))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(bar)
    return () => observer.disconnect()
  }, [language])

  const choose = (key: string) => { onSelect(key); setOpen(false) }
  return <div className="info-filters" ref={barRef} aria-label="Information filter">
    {filters.slice(0, visibleCount).map(([key, english, korean]) => <button key={key} className={selected === key ? 'active' : ''} onClick={() => choose(key)} aria-pressed={selected === key}>{language === 'ko' ? korean : english}</button>)}
    {visibleCount < filters.length && <div className="more-filters"><button className={filters.slice(visibleCount).some(([key]) => key === selected) ? 'active' : ''} onClick={() => setOpen(value => !value)} aria-expanded={open} aria-label="More structure filters">+</button>{open && <div className="more-filters-menu">{filters.slice(visibleCount).map(([key, english, korean]) => <button key={key} onClick={() => choose(key)} aria-pressed={selected === key}>{language === 'ko' ? korean : english}</button>)}</div>}</div>}
    <div className="filter-measure" ref={measureRef} aria-hidden="true">{filters.map(([key, english, korean]) => <button key={key} tabIndex={-1}>{language === 'ko' ? korean : english}</button>)}<button tabIndex={-1}>+</button></div>
  </div>
}
