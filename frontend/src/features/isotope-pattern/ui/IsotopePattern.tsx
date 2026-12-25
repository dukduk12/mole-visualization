import './IsotopePattern.css'

export interface IsotopePeaks { m:number; m1:number; m2:number }

export function IsotopePattern({ peaks }: { peaks:IsotopePeaks }) {
 const rows = [['M', peaks.m], ['M+1', peaks.m1], ['M+2', peaks.m2]] as const
 return <section className="isotope-pattern" aria-label="Predicted isotope pattern">
  <div className="isotope-pattern-title"><strong>Isotope pattern</strong><span>natural abundance · M = 100</span></div>
  {rows.map(([label, value]) => <div className="isotope-pattern-row" key={label}><span>{label}</span><div className="isotope-pattern-track"><div style={{width:`${Math.min(100, value)}%`}} /></div><output>{value.toFixed(1)}</output></div>)}
 </section>
}
