from app.domain.models import ChemistryPort, MoleculeRepository, MoleculeRecord, NameLookupPort


class MoleculeUseCases:
    def __init__(self, chemistry: ChemistryPort, repository: MoleculeRepository | None = None,
                 name_lookup: NameLookupPort | None = None):
        self.chemistry = chemistry
        self.repository = repository
        self.name_lookup = name_lookup

    def properties(self, smiles: str) -> dict:
        return self.chemistry.properties(smiles)

    def iupac_name(self, smiles: str) -> dict | None:
        canonical_smiles = self.chemistry.properties(smiles)['canonical_smiles']
        if self.name_lookup is None:
            raise RuntimeError('Name lookup is not configured')
        return self.name_lookup.iupac_name(canonical_smiles)

    def highlight(self, molfile: str, feature: str) -> dict:
        return self.chemistry.highlight(molfile, feature)

    def atom_mapping(self, molfile: str, smiles: str) -> dict:
        return self.chemistry.atom_mapping(molfile, smiles)

    def validate_reaction(self, smirks: str) -> dict:
        return self.chemistry.reaction(smirks)

    def preview_reaction(self, smirks: str) -> dict:
        return self.chemistry.reaction_preview(smirks)

    def save(self, name: str, smiles: str, ket: str) -> MoleculeRecord:
        canonical_smiles = self.chemistry.properties(smiles)['canonical_smiles']
        if self.repository is None:
            raise RuntimeError('Database is not configured')
        return self.repository.save(name, canonical_smiles, ket)

    def list(self) -> list[MoleculeRecord]:
        if self.repository is None:
            raise RuntimeError('Database is not configured')
        return self.repository.list()
