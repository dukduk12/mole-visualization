from rdkit import Chem
from rdkit.Chem import AllChem

from app.domain.errors import InvalidStructure
from app.infrastructure.inorganic_profile import is_metal


class OrganicGeometry:
    """Generate a single approximate conformer for editor inspection."""

    def _prepare(self, smiles: str) -> Chem.Mol:
        molecule = Chem.MolFromSmiles(smiles)
        if molecule is None or not molecule.GetNumAtoms():
            raise InvalidStructure('Invalid SMILES.')
        if len(Chem.GetMolFrags(molecule)) != 1:
            raise InvalidStructure('Load one connected molecule.')
        if any(is_metal(atom.GetAtomicNum()) for atom in molecule.GetAtoms()):
            raise InvalidStructure('Metal structures use Inorganic 3D.')
        if not any(atom.GetAtomicNum() == 6 for atom in molecule.GetAtoms()):
            raise InvalidStructure('3D view is available for organic molecules.')
        if molecule.GetNumHeavyAtoms() > 50:
            raise InvalidStructure('Limit: 50 heavy atoms.')
        molecule = Chem.AddHs(molecule)
        if molecule.GetNumAtoms() > 100:
            raise InvalidStructure('Limit: 100 total atoms.')
        return molecule

    def eligibility(self, smiles: str) -> dict:
        try:
            self._prepare(smiles)
        except InvalidStructure as exc:
            return {'eligible': False, 'reason': str(exc)}
        return {'eligible': True, 'reason': None}

    def generate(self, smiles: str) -> dict:
        molecule = self._prepare(smiles)
        parameters = AllChem.ETKDGv3()
        parameters.randomSeed = 0xC0FFEE
        if AllChem.EmbedMolecule(molecule, parameters) != 0:
            parameters.useRandomCoords = True
            if AllChem.EmbedMolecule(molecule, parameters) != 0:
                raise InvalidStructure('Could not generate a 3D conformer.')
        method = 'ETKDGv3'
        if AllChem.MMFFHasAllMoleculeParams(molecule):
            if AllChem.MMFFOptimizeMolecule(molecule, maxIters=200) == 0:
                method += ' + MMFF94'
        elif AllChem.UFFHasAllMoleculeParams(molecule):
            if AllChem.UFFOptimizeMolecule(molecule, maxIters=200) == 0:
                method += ' + UFF'
        return {'xyz': Chem.MolToXYZBlock(molecule), 'method': method}
