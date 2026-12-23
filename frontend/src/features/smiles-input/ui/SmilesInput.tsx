import { useRef } from 'react'
import './SmilesInput.css'

const tokenPattern = /\[[^\]]*\]|Br|Cl|[A-Z][a-z]?|se|as|[bcnops]|%\d{2}|\d|[-=#:~\\/]|[().]|\*|[\s\S]/g

function tokenClass(token: string): string {
  if (/^%?\d/.test(token)) return 'ring'
  if (/^[().]$/.test(token)) return 'branch'
  if (/^[-=#:~\\/]$/.test(token)) return 'bond'
  const atom = token.startsWith('[') ? token.match(/^\[\d*([A-Z][a-z]?|[bcnops]|se|as)/)?.[1] : token
  if (atom === 'C') return 'carbon'
  if (atom === 'c') return 'aromatic'
  if (atom === 'N' || atom === 'n') return 'nitrogen'
  if (atom === 'O' || atom === 'o') return 'oxygen'
  if (atom === 'S' || atom === 's' || atom === 'P' || atom === 'p') return 'sulfur'
  if (atom === 'F' || atom === 'Cl' || atom === 'Br' || atom === 'I') return 'halogen'
  return 'other'
}

export function SmilesInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const overlay = useRef<HTMLPreElement>(null)
  const tokens = value.match(tokenPattern) ?? []

  return <div className="smiles-input">
    <pre ref={overlay} className="smiles-highlight" aria-hidden="true">{tokens.map((token, index) => <span className={`smiles-token ${tokenClass(token)}`} key={index}>{token}</span>)}{'\n'}</pre>
    <textarea
      value={value}
      onChange={event => onChange(event.target.value)}
      onScroll={event => { if (overlay.current) { overlay.current.scrollTop = event.currentTarget.scrollTop; overlay.current.scrollLeft = event.currentTarget.scrollLeft } }}
      aria-label="SMILES input"
      spellCheck={false}
      autoCapitalize="off"
      autoCorrect="off"
    />
  </div>
}
