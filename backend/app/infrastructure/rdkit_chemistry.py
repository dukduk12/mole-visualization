from collections import Counter
from rdkit import Chem
from rdkit.Chem.Draw import rdMolDraw2D
from rdkit.Chem import Crippen, Descriptors, Lipinski, QED, rdMolDescriptors, rdChemReactions
from rdkit.Chem.Scaffolds import MurckoScaffold
from app.infrastructure.inorganic_profile import inorganic_profile, is_metal
from app.infrastructure.coordination_geometry import coordination_geometry
from app.infrastructure.isotope_pattern import isotope_pattern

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
    'fg_imine': Chem.MolFromSmarts('[CX3;!$([CX3](=[NX2])[NX3])]=[NX2;!$(N[O,N])]'),
    'fg_nitro': Chem.MolFromSmarts('[N+](=[OX1])[O-]'),
    'fg_halide': Chem.MolFromSmarts('[#6][F,Cl,Br,I]'),
    'fg_thiol': Chem.MolFromSmarts('[SX2H]'),
    'fg_thioether': Chem.MolFromSmarts('[SX2]([#6;!$([#6]=O)])[#6;!$([#6]=O)]'),
    'fg_sulfoxide': Chem.MolFromSmarts('[SX3](=[OX1])([#6])[#6]'),
    'fg_sulfonamide': Chem.MolFromSmarts('[SX4](=[OX1])(=[OX1])[NX3]'),
    'fg_sulfone': Chem.MolFromSmarts('[SX4](=[OX1])(=[OX1])([#6])[#6]'),
    'fg_phosphate': Chem.MolFromSmarts('[PX4](=[OX1])([O;X2,X1-])([O;X2,X1-])[O;X2,X1-]'),
    'fg_phosphonate': Chem.MolFromSmarts('[PX4](=[OX1])([#6])([O;X2,X1-])[O;X2,X1-]'),
    'fg_alkene': Chem.MolFromSmarts('[CX3]=[CX3]'),
    'fg_alkyne': Chem.MolFromSmarts('[CX2]#[CX2]'),
}

# Some SMILES use the charge-separated resonance form R2S(+)-O(-).
SULFOXIDE_CHARGE_SEPARATED = Chem.MolFromSmarts('[S+X3]([O-])([#6])[#6]')

CARBONYL_SUBTYPES = (
    'fg_anhydride', 'fg_carbamate', 'fg_carbamic_acid', 'fg_carbonate',
    'fg_acyl_halide', 'fg_thioester', 'fg_carboxylate',
    'fg_carboxylic_acid', 'fg_ester', 'fg_amide', 'fg_aldehyde', 'fg_ketone',
)


class InvalidStructure(ValueError):
    pass


class RdkitChemistry:
    def coordination_geometry(self, xyz: str) -> dict:
        try:
            return coordination_geometry(xyz)
        except ValueError as exc:
            raise InvalidStructure(str(exc)) from exc

    def _functional_group_matches(self, molecule):
        matches = {name: molecule.GetSubstructMatches(pattern)
                   for name, pattern in FUNCTIONAL_GROUPS.items()}
        matches['fg_sulfoxide'] += molecule.GetSubstructMatches(SULFOXIDE_CHARGE_SEPARATED)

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

    @staticmethod
    def _double_bond_stereo(molecule):
        return {bond.GetIdx(): bond.GetStereo() for bond in molecule.GetBonds()
                if bond.GetBondType() == Chem.BondType.DOUBLE
                and bond.GetStereo() in (Chem.BondStereo.STEREOE, Chem.BondStereo.STEREOZ)}

    @staticmethod
    def _dbe(molecule):
        # The usual DBE formula applies to neutral, closed-shell CHNO/halogen
        # molecules. Other valence models and disconnected mixtures need care.
        allowed = {1, 6, 7, 8, 9, 17, 35, 53}
        if (Chem.GetFormalCharge(molecule) != 0 or len(Chem.GetMolFrags(molecule)) != 1
                or any(atom.GetAtomicNum() not in allowed or atom.GetNumRadicalElectrons()
                       for atom in molecule.GetAtoms())):
            return None
        counts = Counter(atom.GetAtomicNum() for atom in Chem.AddHs(molecule).GetAtoms())
        value = (2 * counts[6] + 2 + counts[7] - counts[1]
                 - sum(counts[element] for element in (9, 17, 35, 53))) / 2
        return int(value) if value >= 0 and value.is_integer() else None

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
        double_bond_stereo = self._double_bond_stereo(molecule)
        scaffold = MurckoScaffold.GetScaffoldForMol(molecule)
        # QED models drug likeness for organic compounds, not ions, salts, or
        # inorganic carbon species such as CO2 and carbonate.
        has_organic_carbon = any(
            atom.GetAtomicNum() == 6 and (
                any(neighbor.GetAtomicNum() == 6 for neighbor in atom.GetNeighbors())
                or atom.GetTotalNumHs(includeNeighbors=True) > 0
                or any(neighbor.GetAtomicNum() in (7, 9, 17, 35, 53)
                       and molecule.GetBondBetweenAtoms(atom.GetIdx(), neighbor.GetIdx()).GetBondType() == Chem.BondType.SINGLE
                       for neighbor in atom.GetNeighbors()))
            for atom in molecule.GetAtoms()
        )
        has_metal = any(is_metal(atom.GetAtomicNum()) for atom in molecule.GetAtoms())
        qed_applicable = has_organic_carbon and not has_metal and len(Chem.GetMolFrags(molecule)) == 1
        return {
            'canonical_smiles': Chem.MolToSmiles(molecule, isomericSmiles=True),
            'formula': rdMolDescriptors.CalcMolFormula(molecule),
            'molecular_weight': Descriptors.MolWt(molecule),
            'exact_mass': Descriptors.ExactMolWt(molecule),
            'dbe': self._dbe(molecule),
            'isotope_pattern': isotope_pattern(molecule),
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
            'qed_applicable': qed_applicable,
            'inorganic_profile': inorganic_profile(molecule, has_organic_carbon),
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
            'double_bond_stereo': {
                'e': sum(stereo == Chem.BondStereo.STEREOE for stereo in double_bond_stereo.values()),
                'z': sum(stereo == Chem.BondStereo.STEREOZ for stereo in double_bond_stereo.values()),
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
        elif feature in ('stereo_e', 'stereo_z'):
            expected = Chem.BondStereo.STEREOE if feature == 'stereo_e' else Chem.BondStereo.STEREOZ
            for index, stereo in self._double_bond_stereo(molecule).items():
                if stereo == expected:
                    bond = molecule.GetBondWithIdx(index)
                    bonds.add(index)
                    atoms.update((bond.GetBeginAtomIdx(), bond.GetEndAtomIdx()))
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

    def _reaction_center(self, reaction) -> dict:
        """Find the atoms and bonds a mapped reaction rule changes.

        Atoms are compared through their atom-map numbers. Indices are given in
        the order the RXN block lists molecules (reactants, agents, products),
        which is also the order an editor reads them in.
        """
        sides = {'reactant': list(reaction.GetReactants()), 'product': list(reaction.GetProducts())}
        agents = list(reaction.GetAgents())

        def side_info(templates):
            atoms, bonds = {}, {}
            for template in templates:
                for atom in template.GetAtoms():
                    if atom.GetAtomMapNum():
                        atoms[atom.GetAtomMapNum()] = atom
                for bond in template.GetBonds():
                    begin, end = bond.GetBeginAtom().GetAtomMapNum(), bond.GetEndAtom().GetAtomMapNum()
                    if begin and end:
                        bonds[frozenset((begin, end))] = bond.GetBondType()
            return atoms, bonds

        info = {side: side_info(templates) for side, templates in sides.items()}
        symbols = {Chem.BondType.SINGLE: '–', Chem.BondType.DOUBLE: '=',
                   Chem.BondType.TRIPLE: '≡', Chem.BondType.AROMATIC: ':'}

        def element(atom):
            symbol = atom.GetSymbol()
            if symbol == '*':
                smarts = atom.GetSmarts()
                symbol = 'X' if any(halogen in smarts for halogen in ('F', 'Cl', 'Br', 'I')) else 'R'
            return symbol

        def charge(atom):
            value = atom.GetFormalCharge()
            return {0: '', 1: '⁺', -1: '⁻'}.get(value, f'{value:+d}')

        def label(bond, bond_type=None):
            first, second = sorted((element(bond.GetBeginAtom()), element(bond.GetEndAtom())),
                                   key=lambda symbol: (symbol != 'C', symbol))
            return f'{first}{symbols.get(bond_type or bond.GetBondType(), "~")}{second}'

        result = {'reactant_atoms': [], 'reactant_bonds': [], 'product_atoms': [], 'product_bonds': [],
                  'changed_bonds': [], 'atom_symbols': [], 'broken': [], 'formed': [], 'changed': []}
        atom_offset = bond_offset = 0
        ordered = [('reactant', template) for template in sides['reactant']]
        ordered += [('agent', template) for template in agents]
        ordered += [('product', template) for template in sides['product']]
        for side, template in ordered:
            result['atom_symbols'] += [atom.GetSymbol() for atom in template.GetAtoms()]
            if side != 'agent':
                other = 'product' if side == 'reactant' else 'reactant'
                other_atoms, other_bonds = info[other]
                center_atoms: set[int] = set()
                for atom in template.GetAtoms():
                    mapped = other_atoms.get(atom.GetAtomMapNum()) if atom.GetAtomMapNum() else None
                    # A query such as [CX4,c] has no single element (atomic
                    # number 0), so it only counts as changed against a
                    # different element when both sides name one.
                    element_changed = (mapped is not None and mapped.GetAtomicNum() and atom.GetAtomicNum()
                                       and mapped.GetAtomicNum() != atom.GetAtomicNum())
                    if mapped is None or element_changed or mapped.GetFormalCharge() != atom.GetFormalCharge():
                        center_atoms.add(atom.GetIdx())
                        if mapped is not None and side == 'reactant':
                            result['changed'].append(f'{element(atom)}{charge(atom)} → {element(mapped)}{charge(mapped)}')
                for bond in template.GetBonds():
                    key = frozenset((bond.GetBeginAtom().GetAtomMapNum(), bond.GetEndAtom().GetAtomMapNum()))
                    other_type = other_bonds.get(key) if 0 not in key else None
                    if other_type == bond.GetBondType():
                        continue
                    center_atoms.update((bond.GetBeginAtomIdx(), bond.GetEndAtomIdx()))
                    if other_type is None:
                        result[f'{side}_bonds'].append(bond_offset + bond.GetIdx())
                        # Bonds inside a leaving or incoming fragment are drawn
                        # but not listed: only the bonds joining it to mapped
                        # atoms are actually broken or formed.
                        if key != {0}:
                            result['broken' if side == 'reactant' else 'formed'].append(label(bond))
                    else:
                        result['changed_bonds'].append(bond_offset + bond.GetIdx())
                        if side == 'reactant':
                            result['changed'].append(f'{label(bond)} → {label(bond, other_type)}')
                result[f'{side}_atoms'] += sorted(atom_offset + index for index in center_atoms)
            atom_offset += template.GetNumAtoms()
            bond_offset += template.GetNumBonds()
        for key in ('broken', 'formed', 'changed'):
            counts = Counter(result[key])
            result[key] = [f'{name} ×{count}' if count > 1 else name for name, count in counts.items()]
        return result

    def reaction(self, smirks: str) -> dict:
        reaction, warnings = self._reaction(smirks)
        center = self._reaction_center(reaction)
        return {'valid': True, 'reactant_templates': reaction.GetNumReactantTemplates(),
                'product_templates': reaction.GetNumProductTemplates(),
                'changes': {key: center[key] for key in ('broken', 'formed', 'changed')},
                'warning': f'{warnings} mapping warning(s)' if warnings else None}

    def reaction_signature(self, smirks: str) -> dict:
        """Describe a rule in three comparable sets.

        ``bonds`` names each bond the rule breaks, forms or changes; ``atoms``
        names the reactant atoms at the reaction center, telling an aromatic
        carbon from an aliphatic one; ``bits`` is RDKit's structural reaction
        fingerprint, which says what the reactant and product patterns contain.
        """
        reaction, _ = self._reaction(smirks)
        center = self._reaction_center(reaction)
        bonds = [f'{kind}:{label}' for kind in ('broken', 'formed', 'changed') for label in center[kind]]
        atoms = [atom for template in reaction.GetReactants() for atom in template.GetAtoms()]
        names = [('ar:' if atoms[index].GetIsAromatic() else '') + center['atom_symbols'][index]
                 for index in center['reactant_atoms'] if index < len(atoms)]
        fingerprint = rdChemReactions.CreateStructuralFingerprintForReaction(reaction)
        return {'bonds': bonds, 'atoms': names, 'bits': list(fingerprint.GetOnBits())}

    def reaction_preview(self, smirks: str) -> dict:
        reaction, warnings = self._reaction(smirks)
        center = self._reaction_center(reaction)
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
                'changes': {key: center[key] for key in ('broken', 'formed', 'changed')},
                'center': {key: center[key] for key in ('reactant_atoms', 'reactant_bonds', 'product_atoms',
                                                         'product_bonds', 'changed_bonds', 'atom_symbols')},
                'warning': f'{warnings} mapping warning(s)' if warnings else None}

    def reaction_image(self, reactants: str, products: str, width: int = 560, height: int = 170) -> str:
        """Draw a concrete example reaction as an SVG, with each reactant coloured."""
        if not reactants or not products or len(reactants) + len(products) > 4000:
            raise InvalidStructure('Nothing to draw')
        for part in (*reactants.split('.'), *products.split('.')):
            if Chem.MolFromSmiles(part) is None:
                raise InvalidStructure('Invalid molecule in this example')
        try:
            reaction = rdChemReactions.ReactionFromSmarts(f'{reactants}>>{products}', useSmiles=True)
            if reaction is None:
                raise InvalidStructure('Could not draw this example')
            drawer = rdMolDraw2D.MolDraw2DSVG(width, height)
            drawer.drawOptions().clearBackground = False
            drawer.DrawReaction(reaction, highlightByReactant=True)
            drawer.FinishDrawing()
        except InvalidStructure:
            raise
        except Exception as exc:
            raise InvalidStructure('Could not draw this example') from exc
        return drawer.GetDrawingText()

    @staticmethod
    def _single_product(reaction):
        """Join every product template into one before running a rule.

        RDKit copies the untouched atoms of a reactant into each product
        template they connect to. When a rule cuts a ring bond, the two halves
        are still one chain, so separate templates would each receive the whole
        chain twice. One joined template receives it once; the molecules are
        split apart afterwards.
        """
        if reaction.GetNumProductTemplates() < 2:
            return reaction
        joined = rdChemReactions.ChemicalReaction()
        for template in reaction.GetReactants():
            joined.AddReactantTemplate(template)
        products = list(reaction.GetProducts())
        product = products[0]
        for other in products[1:]:
            product = Chem.CombineMols(product, other)
        joined.AddProductTemplate(product)
        joined.Initialize()
        return joined

    def apply_reaction(self, smirks: str, reactants: str, limit: int = 4) -> list[dict]:
        """Run a rule on real molecules and draw each distinct outcome.

        A one-template rule treats the whole input as one molecule; a rule
        with more templates needs one dot-separated molecule per template and
        returns no outcomes when the count does not fit.
        """
        reaction, _ = self._reaction(smirks)
        if not reactants or len(reactants) > 2000:
            raise InvalidStructure('Invalid reactant SMILES')
        count = reaction.GetNumReactantTemplates()
        molecules = [Chem.MolFromSmiles(part) for part in ([reactants] if count == 1 else reactants.split('.'))]
        if any(molecule is None or molecule.GetNumAtoms() == 0 for molecule in molecules):
            raise InvalidStructure('Invalid reactant SMILES')
        if len(molecules) != count or sum(molecule.GetNumAtoms() for molecule in molecules) > 150:
            return []

        center = self._reaction_center(reaction)
        template_maps = [atom.GetAtomMapNum() for template in reaction.GetReactants() for atom in template.GetAtoms()]
        center_maps = {template_maps[index] for index in center['reactant_atoms'] if template_maps[index]}

        outcomes, seen = [], set()
        for merged in self._single_product(reaction).RunReactants(tuple(molecules), 100):
            try:
                products = Chem.GetMolFrags(merged[0], asMols=True, sanitizeFrags=False)
                for product in products:
                    Chem.SanitizeMol(product)
            except Exception:
                continue
            key = '.'.join(Chem.MolToSmiles(product) for product in products)
            if key in seen:
                continue
            seen.add(key)
            outcomes.append(self._draw_outcome(molecules, products, center_maps, key))
            if len(outcomes) == limit:
                break
        return outcomes

    def _draw_outcome(self, molecules, products, center_maps: set[int], key: str) -> dict:
        kept: set[tuple[int, int]] = set()
        reactant_center: set[tuple[int, int]] = set()
        product_center: list[set[int]] = []
        for product in products:
            atoms = set()
            for atom in product.GetAtoms():
                if not atom.HasProp('react_atom_idx'):
                    atoms.add(atom.GetIdx())  # added by the rule
                    continue
                source = (atom.GetIntProp('react_idx'), atom.GetIntProp('react_atom_idx'))
                kept.add(source)
                if atom.HasProp('old_mapno') and atom.GetIntProp('old_mapno') in center_maps:
                    atoms.add(atom.GetIdx())
                    reactant_center.add(source)
            product_center.append(atoms)
        # Reactant atoms that reach no product were removed by the rule.
        for molecule_index, molecule in enumerate(molecules):
            reactant_center.update((molecule_index, atom.GetIdx()) for atom in molecule.GetAtoms()
                                   if (molecule_index, atom.GetIdx()) not in kept)

        drawing = rdChemReactions.ChemicalReaction()
        result = {'reactant_atoms': [], 'reactant_bonds': [], 'product_atoms': [], 'product_bonds': [],
                  'changed_bonds': [], 'atom_symbols': []}
        atom_offset = bond_offset = 0
        pieces = [('reactant', molecule, {index for source, index in reactant_center if source == position})
                  for position, molecule in enumerate(molecules)]
        pieces += [('product', product, atoms) for product, atoms in zip(products, product_center)]
        for side, molecule, atoms in pieces:
            copy = Chem.Mol(molecule)
            for atom in copy.GetAtoms():
                atom.SetAtomMapNum(0)
            try:
                Chem.Kekulize(copy, clearAromaticFlags=True)
            except Exception:
                pass
            (drawing.AddReactantTemplate if side == 'reactant' else drawing.AddProductTemplate)(copy)
            result['atom_symbols'] += [atom.GetSymbol() for atom in copy.GetAtoms()]
            result[f'{side}_atoms'] += sorted(atom_offset + index for index in atoms)
            result[f'{side}_bonds'] += [bond_offset + bond.GetIdx() for bond in copy.GetBonds()
                                        if bond.GetBeginAtomIdx() in atoms and bond.GetEndAtomIdx() in atoms]
            atom_offset += copy.GetNumAtoms()
            bond_offset += copy.GetNumBonds()
        try:
            rdChemReactions.Compute2DCoordsForReaction(drawing)
            rxn_block = rdChemReactions.ReactionToRxnBlock(drawing)
        except Exception as exc:
            raise InvalidStructure('Could not draw this reaction outcome') from exc
        return {'products': key, 'rxn_block': rxn_block, 'center': result}
