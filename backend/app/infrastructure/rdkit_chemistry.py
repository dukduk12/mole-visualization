from rdkit import Chem
from rdkit.Chem import Crippen, Descriptors, Lipinski, QED, rdMolDescriptors, rdChemReactions
from rdkit.Chem.Scaffolds import MurckoScaffold

FUNCTIONAL_GROUPS = {
    'fg_hydroxyl': Chem.MolFromSmarts('[OX2H][CX4]'),
    'fg_phenol': Chem.MolFromSmarts('[OX2H]-[c]'),
    'fg_ether': Chem.MolFromSmarts('[OD2]([#6;!$(C=O)])[#6;!$(C=O)]'),
    'fg_carbonyl': Chem.MolFromSmarts('[#6X3]=[OX1]'),
    'fg_aldehyde': Chem.MolFromSmarts('[#6X3H1,#6X3H2](=[OX1])'),
    'fg_ketone': Chem.MolFromSmarts('[CX3](=[OX1])([#6])[#6]'),
    'fg_amine': Chem.MolFromSmarts('[NX3;!$([N+](=O)[O-]);!$(NC=O);!$(NC=S);!$(NS(=O)=O);!$(NP=O);!$(NC(=N))]'),
    'fg_amide': Chem.MolFromSmarts('[#7X3][#6X3](=[OX1])'),
    'fg_carbonyl_nitrogen': Chem.MolFromSmarts('[#7X3][#6X3](=[OX1])'),
    'fg_carbamic_acid': Chem.MolFromSmarts('[NX3][CX3](=[OX1])[OX2H1]'),
    'fg_carboxylic_acid': Chem.MolFromSmarts('[CX3](=[OX1])[OX2H1]'),
    'fg_carboxylate': Chem.MolFromSmarts('[CX3](=[OX1])[O-]'),
    'fg_ester': Chem.MolFromSmarts('[CX3](=[OX1])[OX2][#6]'),
    'fg_carbamate': Chem.MolFromSmarts('[NX3][CX3](=[OX1])[OX2][#6;!$(C=O)]'),
    'fg_carbonate': Chem.MolFromSmarts('[OX2]([#6;!$(C=O)])[CX3](=[OX1])[O;X2,X1-]'),
    'fg_anhydride': Chem.MolFromSmarts('[CX3](=[OX1])[OX2][CX3](=[OX1])'),
    'fg_acyl_halide': Chem.MolFromSmarts('[CX3](=[OX1])[F,Cl,Br,I]'),
    'fg_thioester': Chem.MolFromSmarts('[CX3](=[OX1])[SX2][#6]'),
    'fg_other_carbonyl': Chem.MolFromSmarts('[#6X3]=[OX1]'),
    'fg_nitrile': Chem.MolFromSmarts('[CX2]#[NX1]'),
    'fg_nitro': Chem.MolFromSmarts('[N+](=[OX1])[O-]'),
    'fg_halide': Chem.MolFromSmarts('[#6][F,Cl,Br,I]'),
    'fg_thiol': Chem.MolFromSmarts('[SX2H]'),
    'fg_thioether': Chem.MolFromSmarts('[SX2]([#6;!$([#6]=O)])[#6;!$([#6]=O)]'),
    'fg_sulfonamide': Chem.MolFromSmarts('[SX4](=[OX1])(=[OX1])[NX3]'),
    'fg_sulfone': Chem.MolFromSmarts('[SX4](=[OX1])(=[OX1])([#6])[#6]'),
    'fg_phosphate': Chem.MolFromSmarts('[PX4](=[OX1])([O;X2,X1-])([O;X2,X1-])[O;X2,X1-]'),
    'fg_alkene': Chem.MolFromSmarts('[CX3]=[CX3]'),
    'fg_alkyne': Chem.MolFromSmarts('[CX2]#[CX2]'),
}

CARBONYL_SUBTYPES = (
    'fg_anhydride', 'fg_carbamate', 'fg_carbamic_acid', 'fg_carbonate',
    'fg_acyl_halide', 'fg_thioester', 'fg_carboxylate',
    'fg_carboxylic_acid', 'fg_ester', 'fg_amide', 'fg_aldehyde', 'fg_ketone',
)


class InvalidStructure(ValueError):
    pass


class RdkitChemistry:
    def _functional_group_matches(self, molecule):
        matches = {name: molecule.GetSubstructMatches(pattern)
                   for name, pattern in FUNCTIONAL_GROUPS.items()}

        # A carbonyl can satisfy multiple SMARTS (for example, a carbamate
        # matches both ester and amide). Assign each center to one subtype.
        def centers(feature, match):
            if feature == 'fg_anhydride':
                return {match[0], match[3]}
            if feature in ('fg_carbamate', 'fg_carbamic_acid', 'fg_amide'):
                return {match[1]}
            if feature == 'fg_carbonate':
                return {match[2]}
            return {match[0]}

        classified_centers = set()
        for feature in CARBONYL_SUBTYPES:
            selected = []
            feature_centers = set()
            for match in matches[feature]:
                matched_centers = centers(feature, match)
                if feature == 'fg_aldehyde':
                    carbon = molecule.GetAtomWithIdx(match[0])
                    if carbon.GetTotalNumHs(includeNeighbors=True) != 2 and not any(
                            neighbor.GetAtomicNum() == 6 for neighbor in carbon.GetNeighbors()):
                        continue
                if feature in ('fg_carboxylic_acid', 'fg_carboxylate'):
                    carbon = molecule.GetAtomWithIdx(match[0])
                    if not carbon.GetTotalNumHs(includeNeighbors=True) and not any(
                            neighbor.GetAtomicNum() == 6 for neighbor in carbon.GetNeighbors()):
                        continue
                if matched_centers.isdisjoint(classified_centers):
                    selected.append(match)
                    feature_centers.update(matched_centers)
            matches[feature] = tuple(selected)
            classified_centers.update(feature_centers)

        matches['fg_other_carbonyl'] = tuple(
            match for match in matches['fg_carbonyl']
            if match[0] not in classified_centers)

        # This parent covers the amide-like classes selected above.
        nitrogen_carbonyl_centers = ({match[1] for match in matches['fg_amide']}
                                     | {match[1] for match in matches['fg_carbamate']}
                                     | {match[1] for match in matches['fg_carbamic_acid']})
        matches['fg_carbonyl_nitrogen'] = tuple(
            match for match in matches['fg_carbonyl_nitrogen']
            if match[1] in nitrogen_carbonyl_centers)

        acyl_halide_centers = {match[0] for match in matches['fg_acyl_halide']}
        matches['fg_halide'] = tuple(match for match in matches['fg_halide']
                                    if match[0] not in acyl_halide_centers)
        return matches

    def _functional_group_counts(self, matches):
        counts = {name: len(group_matches) for name, group_matches in matches.items()}
        # Urea and sulfamide can have two N attachments on one C=O or SO2.
        # Count the functional center once, while highlighting both bonds.
        counts['fg_amide'] = len({match[1] for match in matches['fg_amide']})
        counts['fg_carbonyl_nitrogen'] = len({match[1] for match in matches['fg_carbonyl_nitrogen']})
        counts['fg_acyl_halide'] = len({match[0] for match in matches['fg_acyl_halide']})
        counts['fg_carbonate'] = len({match[2] for match in matches['fg_carbonate']})
        counts['fg_sulfonamide'] = len({match[0] for match in matches['fg_sulfonamide']})
        return counts

    def _stereocenters(self, molecule):
        return Chem.FindMolChiralCenters(molecule, includeUnassigned=True, force=True)

    def _molecule(self, smiles: str):
        if not smiles or len(smiles) > 2000:
            raise InvalidStructure('SMILES must contain 1–2000 characters')
        molecule = Chem.MolFromSmiles(smiles)
        if molecule is None or molecule.GetNumAtoms() == 0:
            raise InvalidStructure('Invalid SMILES')
        return molecule

    def properties(self, smiles: str) -> dict:
        molecule = self._molecule(smiles)
        stereocenters = self._stereocenters(molecule)
        scaffold = MurckoScaffold.GetScaffoldForMol(molecule)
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
            'saturated_ring_count': rdMolDescriptors.CalcNumSaturatedRings(molecule),
            'aliphatic_ring_count': rdMolDescriptors.CalcNumAliphaticRings(molecule),
            'heterocycle_count': rdMolDescriptors.CalcNumHeterocycles(molecule),
            'spiro_atom_count': rdMolDescriptors.CalcNumSpiroAtoms(molecule),
            'bridgehead_atom_count': rdMolDescriptors.CalcNumBridgeheadAtoms(molecule),
            'amide_bond_count': rdMolDescriptors.CalcNumAmideBonds(molecule),
            'qed': QED.qed(molecule),
            'aromatic_ring_count': rdMolDescriptors.CalcNumAromaticRings(molecule),
            'aromatic_atom_count': sum(atom.GetIsAromatic() for atom in molecule.GetAtoms()),
            'formal_charge': Chem.GetFormalCharge(molecule),
            'heteroatom_count': Descriptors.NumHeteroatoms(molecule),
            'fraction_csp3': rdMolDescriptors.CalcFractionCSP3(molecule),
            'functional_groups': self._functional_group_counts(self._functional_group_matches(molecule)),
            'stereocenters': {
                'r': sum(label == 'R' for _, label in stereocenters),
                's': sum(label == 'S' for _, label in stereocenters),
                'unassigned': sum(label == '?' for _, label in stereocenters),
            },
            'scaffold_smiles': Chem.MolToSmiles(scaffold) if scaffold.GetNumAtoms() else '',
        }

    def highlight(self, molfile: str, feature: str) -> dict:
        molecule = Chem.MolFromMolBlock(molfile, sanitize=True, removeHs=False)
        if molecule is None or molecule.GetNumAtoms() == 0:
            raise InvalidStructure('Invalid molecule drawing')

        atoms: set[int] = set()
        bonds: set[int] = set()
        ring_info = molecule.GetRingInfo()

        if feature == 'core_scaffold':
            scaffold = MurckoScaffold.GetScaffoldForMol(molecule)
            if scaffold.GetNumAtoms():
                match = molecule.GetSubstructMatch(scaffold)
                if match:
                    atoms.update(match)
                    for scaffold_bond in scaffold.GetBonds():
                        bond = molecule.GetBondBetweenAtoms(match[scaffold_bond.GetBeginAtomIdx()],
                                                            match[scaffold_bond.GetEndAtomIdx()])
                        if bond is not None:
                            bonds.add(bond.GetIdx())
        elif feature.startswith('stereo_'):
            labels = {'stereo_r': 'R', 'stereo_s': 'S', 'stereo_unassigned': '?'}
            if feature not in labels:
                raise InvalidStructure('Unknown structure feature')
            atoms.update(index for index, label in self._stereocenters(molecule)
                         if label == labels[feature])
        elif feature in FUNCTIONAL_GROUPS:
            pattern = FUNCTIONAL_GROUPS[feature]
            for match in self._functional_group_matches(molecule)[feature]:
                atoms.update(match)
                for pattern_bond in pattern.GetBonds():
                    bond = molecule.GetBondBetweenAtoms(match[pattern_bond.GetBeginAtomIdx()],
                                                        match[pattern_bond.GetEndAtomIdx()])
                    if bond is not None:
                        bonds.add(bond.GetIdx())
        elif feature in ('saturated_rings', 'aliphatic_rings', 'heterocycles'):
            for atom_ring, bond_ring in zip(ring_info.AtomRings(), ring_info.BondRings()):
                if feature == 'saturated_rings':
                    matches = all(molecule.GetBondWithIdx(index).GetBondType() == Chem.BondType.SINGLE
                                  and not molecule.GetBondWithIdx(index).GetIsAromatic() for index in bond_ring)
                elif feature == 'aliphatic_rings':
                    matches = any(not molecule.GetBondWithIdx(index).GetIsAromatic() for index in bond_ring)
                elif feature == 'heterocycles':
                    matches = any(molecule.GetAtomWithIdx(index).GetAtomicNum() != 6 for index in atom_ring)
                if matches:
                    atoms.update(atom_ring)
                    bonds.update(bond_ring)
        elif feature == 'aromatic_rings':
            for atom_ring, bond_ring in zip(ring_info.AtomRings(), ring_info.BondRings()):
                if all(molecule.GetAtomWithIdx(index).GetIsAromatic() for index in atom_ring):
                    atoms.update(atom_ring)
                    bonds.update(bond_ring)
        elif feature == 'aromatic_atoms':
            atoms.update(atom.GetIdx() for atom in molecule.GetAtoms() if atom.GetIsAromatic())
        elif feature == 'rings':
            for atom_ring, bond_ring in zip(ring_info.AtomRings(), ring_info.BondRings()):
                atoms.update(atom_ring)
                bonds.update(bond_ring)
        elif feature == 'formal_charge':
            atoms.update(atom.GetIdx() for atom in molecule.GetAtoms() if atom.GetFormalCharge())
        elif feature == 'heteroatoms':
            atoms.update(atom.GetIdx() for atom in molecule.GetAtoms() if atom.GetAtomicNum() not in (1, 6))
        elif feature in ('spiro_atoms', 'bridgehead_atoms'):
            indices: list[int] = []
            if feature == 'spiro_atoms':
                rdMolDescriptors.CalcNumSpiroAtoms(molecule, indices)
            else:
                rdMolDescriptors.CalcNumBridgeheadAtoms(molecule, indices)
            atoms.update(indices)
        elif feature == 'amide_bonds':
            for match in molecule.GetSubstructMatches(Chem.MolFromSmarts('[NX3][CX3](=[OX1])')):
                atoms.update(match)
                bond = molecule.GetBondBetweenAtoms(match[0], match[1])
                if bond is not None:
                    bonds.add(bond.GetIdx())
        elif feature == 'rotatable_bonds':
            for start, end in molecule.GetSubstructMatches(Lipinski.RotatableBondSmarts):
                bond = molecule.GetBondBetweenAtoms(start, end)
                if bond is not None:
                    atoms.update((start, end))
                    bonds.add(bond.GetIdx())
        elif feature == 'sp3_carbons':
            atoms.update(atom.GetIdx() for atom in molecule.GetAtoms()
                         if atom.GetAtomicNum() == 6 and atom.GetHybridization() == Chem.HybridizationType.SP3)
        else:
            raise InvalidStructure('Unknown structure feature')

        return {'atom_indices': sorted(atoms), 'bond_indices': sorted(bonds)}

    def atom_mapping(self, molfile: str, smiles: str) -> dict:
        drawing = Chem.MolFromMolBlock(molfile, sanitize=True, removeHs=False)
        source = Chem.MolFromSmiles(smiles)
        if drawing is None or source is None or source.GetNumAtoms() == 0:
            raise InvalidStructure('Invalid molecule or SMILES')
        if source.GetNumAtoms() > 150:
            raise InvalidStructure('Atom numbering supports up to 150 atoms')
        match = drawing.GetSubstructMatch(source, useChirality=True)
        if (len(match) != source.GetNumAtoms() or drawing.GetNumAtoms() != source.GetNumAtoms()
                or drawing.GetNumBonds() != source.GetNumBonds()):
            raise InvalidStructure('Load this SMILES into the editor before showing atom numbers')
        return {'drawing_indices': list(match)}

    def _reaction(self, smirks: str):
        if not smirks or len(smirks) > 4000 or '>>' not in smirks:
            raise InvalidStructure('Reaction rule must contain reactants>>products')
        try:
            reaction = rdChemReactions.ReactionFromSmarts(smirks)
            if reaction is None:
                raise InvalidStructure('Invalid reaction rule')
            warnings, errors = reaction.Validate()
            if errors:
                raise InvalidStructure('Invalid reaction templates')
            return reaction, warnings
        except InvalidStructure:
            raise
        except Exception as exc:
            raise InvalidStructure('Invalid reaction rule') from exc

    def reaction(self, smirks: str) -> dict:
        reaction, warnings = self._reaction(smirks)
        return {'valid': True, 'reactant_templates': reaction.GetNumReactantTemplates(),
                'product_templates': reaction.GetNumProductTemplates(),
                'warning': f'{warnings} mapping warning(s)' if warnings else None}

    def reaction_preview(self, smirks: str) -> dict:
        reaction, warnings = self._reaction(smirks)
        try:
            # Atom maps identify corresponding atoms in the rule; they are not
            # useful labels in the editable structure preview.
            for template in (*reaction.GetReactants(), *reaction.GetProducts(), *reaction.GetAgents()):
                for atom in template.GetAtoms():
                    atom.SetAtomMapNum(0)
            rdChemReactions.Compute2DCoordsForReaction(reaction)
            rxn_block = rdChemReactions.ReactionToRxnBlock(reaction)
        except Exception as exc:
            raise InvalidStructure('Could not draw this reaction rule') from exc
        return {'rxn_block': rxn_block,
                'reactant_templates': reaction.GetNumReactantTemplates(),
                'product_templates': reaction.GetNumProductTemplates(),
                'warning': f'{warnings} mapping warning(s)' if warnings else None}
