from rdkit import Chem
from rdkit.Chem import AllChem, Crippen, Descriptors, Lipinski, rdMolDescriptors
from rdkit.Chem.rdChemReactions import ReactionFromSmarts


class InvalidStructure(ValueError):
    pass


class RdkitChemistry:
    def _molecule(self, smiles: str):
        if not smiles or len(smiles) > 2000:
            raise InvalidStructure('SMILES must contain 1–2000 characters')
        molecule = Chem.MolFromSmiles(smiles)
        if molecule is None or molecule.GetNumAtoms() == 0:
            raise InvalidStructure('Invalid SMILES')
        return molecule

    def properties(self, smiles: str) -> dict:
        molecule = self._molecule(smiles)
        return {
            'canonical_smiles': Chem.MolToSmiles(molecule, isomericSmiles=True),
            'formula': rdMolDescriptors.CalcMolFormula(molecule),
            'molecular_weight': Descriptors.MolWt(molecule),
            'exact_mass': Descriptors.ExactMolWt(molecule),
            'logp': Crippen.MolLogP(molecule),
            'tpsa': rdMolDescriptors.CalcTPSA(molecule),
            'h_bond_donors': Lipinski.NumHDonors(molecule),
            'h_bond_acceptors': Lipinski.NumHAcceptors(molecule),
            'rotatable_bonds': Lipinski.NumRotatableBonds(molecule),
            'ring_count': Lipinski.RingCount(molecule),
            'heavy_atom_count': molecule.GetNumHeavyAtoms(),
        }

    def conformer(self, smiles: str) -> str:
        molecule = self._molecule(smiles)
        if molecule.GetNumAtoms() > 100:
            raise InvalidStructure('3D generation is limited to 100 atoms')
        molecule = Chem.AddHs(molecule)
        params = AllChem.ETKDGv3()
        params.randomSeed = 42
        params.maxIterations = 100
        if AllChem.EmbedMolecule(molecule, params) != 0:
            raise InvalidStructure('Could not generate a 3D conformer')
        if AllChem.MMFFHasAllMoleculeParams(molecule):
            AllChem.MMFFOptimizeMolecule(molecule, maxIters=100)
        return Chem.MolToMolBlock(molecule)

    def reaction(self, smirks: str) -> dict:
        if not smirks or len(smirks) > 4000 or '>>' not in smirks:
            raise InvalidStructure('SMIRKS must contain reactants>>products')
        try:
            reaction = ReactionFromSmarts(smirks)
            if reaction is None:
                raise InvalidStructure('Invalid SMIRKS')
            warnings, errors = reaction.Validate()
            if errors:
                raise InvalidStructure('Invalid reaction templates')
            return {'valid': True, 'reactant_templates': reaction.GetNumReactantTemplates(),
                    'product_templates': reaction.GetNumProductTemplates(),
                    'warning': f'{warnings} mapping warning(s)' if warnings else None}
        except InvalidStructure:
            raise
        except Exception as exc:
            raise InvalidStructure('Invalid SMIRKS') from exc
