CREATE TABLE IF NOT EXISTS molecules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL,
    smiles TEXT NOT NULL,
    ket TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_molecules_created_at ON molecules (created_at DESC);
