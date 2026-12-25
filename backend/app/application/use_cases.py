from app.domain.models import ChemistryPort, GeometryPort, NameLookupPort


class MoleculeUseCases:
    def __init__(self, chemistry: ChemistryPort, name_lookup: NameLookupPort | None = None,
                 geometry: GeometryPort | None = None):
        self.chemistry = chemistry
        self.name_lookup = name_lookup
        self.geometry = geometry

    def geometry_eligibility(self, smiles: str) -> dict:
        if self.geometry is None:
            raise RuntimeError('3D geometry is not configured')
        return self.geometry.eligibility(smiles)

    def geometry_3d(self, smiles: str) -> dict:
        if self.geometry is None:
            raise RuntimeError('3D geometry is not configured')
        return self.geometry.generate(smiles)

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
