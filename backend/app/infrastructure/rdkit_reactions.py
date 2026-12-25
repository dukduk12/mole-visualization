from collections import Counter

from rdkit import Chem
from rdkit.Chem import rdChemReactions
from rdkit.Chem.Draw import rdMolDraw2D

from app.domain.errors import InvalidStructure


class RdkitReactions:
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
