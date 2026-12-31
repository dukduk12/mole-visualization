import asyncio

from app.application.name_lookup import CachedNameLookup
from app.domain.models import ChemistryPort, NameLookupPort


class MoleculeUseCases:
    def __init__(self, chemistry: ChemistryPort, name_lookup: NameLookupPort | None = None):
        self.chemistry = chemistry
        self.name_lookup = CachedNameLookup(name_lookup) if name_lookup is not None else None

    def properties(self, smiles: str) -> dict:
        return self.chemistry.properties(smiles)

    async def iupac_name(self, smiles: str) -> dict | None:
        if self.name_lookup is None:
            raise RuntimeError('Name lookup is not configured')
        canonical_smiles = await asyncio.to_thread(self.chemistry.canonical_smiles, smiles)
        return await self.name_lookup.iupac_name(canonical_smiles)

    def highlight(self, molfile: str, feature: str) -> dict:
        return self.chemistry.highlight(molfile, feature)

    def atom_mapping(self, molfile: str, smiles: str) -> dict:
        return self.chemistry.atom_mapping(molfile, smiles)
