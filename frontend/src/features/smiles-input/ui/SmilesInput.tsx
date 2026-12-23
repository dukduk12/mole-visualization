import './SmilesInput.css'

export function SmilesInput({ value, onChange, onCopy }: { value: string; onChange: (value: string) => void; onCopy: () => void }) {
  return <div className="smiles-input-wrap"><textarea
    className="smiles-input"
    value={value}
    onChange={event => onChange(event.target.value)}
    aria-label="SMILES input"
    spellCheck={false}
    autoCapitalize="off"
    autoCorrect="off"
  /><button className="smiles-copy" type="button" onClick={onCopy} aria-label="Copy SMILES" title="Copy SMILES"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg></button></div>
}
