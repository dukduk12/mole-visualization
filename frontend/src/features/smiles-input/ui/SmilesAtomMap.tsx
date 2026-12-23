import './SmilesInput.css'

const atomToken = /\[[^\]]+\]|Br|Cl|[BCNOPSFIbcnops*]/g

export function SmilesAtomMap({ smiles }: { smiles: string }) {
  const parts: React.ReactNode[] = []
  let last = 0
  let index = 0
  for (const match of smiles.matchAll(atomToken)) {
    if (match.index > last) parts.push(smiles.slice(last, match.index))
    parts.push(<span className="mapped-atom" key={match.index}>{match[0]}<span className="mapped-atom-number">{index++ + 1}</span></span>)
    last = match.index + match[0].length
  }
  if (last < smiles.length) parts.push(smiles.slice(last))
  return <div className="smiles-atom-map" aria-label="SMILES with matching editor atom IDs">{parts}</div>
}
