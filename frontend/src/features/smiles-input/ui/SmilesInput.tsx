import './SmilesInput.css'

export function SmilesInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <textarea
    className="smiles-input"
    value={value}
    onChange={event => onChange(event.target.value)}
    aria-label="SMILES input"
    spellCheck={false}
    autoCapitalize="off"
    autoCorrect="off"
  />
}
