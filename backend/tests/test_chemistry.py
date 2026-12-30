import unittest
from html import escape
from fastapi.testclient import TestClient
from rdkit import Chem
from rdkit.Chem import AllChem, rdChemReactions
from app.main import app


class ChemistryApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app, client=(self.id(), 50000))

    def test_properties_and_invalid_smiles(self):
        valid = self.client.post('/api/molecules/properties', json={'smiles': 'CCO'})
        self.assertEqual(valid.status_code, 200)
        self.assertEqual(valid.json()['formula'], 'C2H6O')
        self.assertEqual(valid.json()['canonical_smiles'], 'CCO')
        self.assertEqual(valid.json()['aromatic_ring_count'], 0)
        benzene = self.client.post('/api/molecules/properties', json={'smiles': 'c1ccccc1'})
        self.assertEqual(benzene.json()['aromatic_ring_count'], 1)
        self.assertEqual(benzene.json()['aromatic_atom_count'], 6)
        invalid = self.client.post('/api/molecules/properties', json={'smiles': 'C('})
        self.assertEqual(invalid.status_code, 422)

    def test_additional_structure_descriptors(self):
        spiro = self.client.post('/api/molecules/properties', json={'smiles': 'C1CCC2(CC1)CCCC2'}).json()
        self.assertEqual(spiro['spiro_atom_count'], 1)
        self.assertEqual(spiro['aliphatic_ring_count'], 2)
        self.assertEqual(spiro['bridgehead_atom_count'], 0)
        amide = self.client.post('/api/molecules/properties', json={'smiles': 'CC(=O)N'}).json()
        self.assertEqual(amide['amide_bond_count'], 1)
        self.assertGreaterEqual(amide['qed'], 0)
        self.assertLessEqual(amide['qed'], 1)
        molfile = Chem.MolToMolBlock(Chem.MolFromSmiles('C1CCC2(CC1)CCCC2'))
        highlighted = self.client.post('/api/molecules/highlight', json={'molfile': molfile, 'feature': 'spiro_atoms'})
        self.assertEqual(len(highlighted.json()['atom_indices']), 1)

    def test_real_molecules_combine_descriptors_without_double_counting(self):
        cases = {
            'paracetamol': {
                'smiles': 'CC(=O)Nc1ccc(O)cc1', 'formula': 'C8H9NO2', 'dbe': 5,
                'rings': 1, 'category': 'organic',
                'groups': {'fg_phenol': 1, 'fg_hydroxyl': 0, 'fg_amide': 1,
                           'fg_amine': 0, 'fg_carbonyl': 1},
            },
            'acetophenone': {
                'smiles': 'CC(=O)c1ccccc1', 'formula': 'C8H8O', 'dbe': 5,
                'rings': 1, 'category': 'organic',
                'groups': {'fg_ketone': 1, 'fg_aldehyde': 0, 'fg_carbonyl': 1},
            },
            'dimethyl sulfoxide': {
                'smiles': 'CS(C)=O', 'formula': 'C2H6OS', 'dbe': None,
                'rings': 0, 'category': 'organic',
                'groups': {'fg_sulfoxide': 1, 'fg_sulfone': 0, 'fg_thioether': 0},
            },
            'glycine zwitterion': {
                'smiles': '[NH3+]CC(=O)[O-]', 'formula': 'C2H5NO2', 'dbe': 1,
                'rings': 0, 'category': 'organic',
                'groups': {'fg_carboxylate': 1, 'fg_carboxylic_acid': 0,
                           'fg_amine': 0, 'fg_carbonyl': 1},
            },
            'pyridine': {
                'smiles': 'c1ccncc1', 'formula': 'C5H5N', 'dbe': 4,
                'rings': 1, 'category': 'organic',
                'groups': {'fg_amine': 0},
            },
        }
        for name, case in cases.items():
            with self.subTest(molecule=name):
                response = self.client.post('/api/molecules/properties',
                                            json={'smiles': case['smiles']})
                self.assertEqual(response.status_code, 200)
                result = response.json()
                self.assertEqual(result['formula'], case['formula'])
                self.assertEqual(result['dbe'], case['dbe'])
                self.assertEqual(result['aromatic_ring_count'], case['rings'])
                self.assertEqual(result['inorganic_profile']['category'], case['category'])
                for group, count in case['groups'].items():
                    self.assertEqual(result['functional_groups'][group], count, group)
                for group, count in case['groups'].items():
                    if count == 0:
                        continue
                    molfile = Chem.MolToMolBlock(Chem.MolFromSmiles(case['smiles']))
                    highlight = self.client.post('/api/molecules/highlight',
                                                 json={'molfile': molfile,
                                                       'feature': group})
                    self.assertEqual(highlight.status_code, 200)
                    self.assertTrue(highlight.json()['atom_indices'], group)

    def test_dbe_and_double_bond_stereochemistry(self):
        for smiles, dbe in [('CCO', 0), ('c1ccccc1', 4), ('CC(=O)O', 1), ('C#N', 2)]:
            result = self.client.post('/api/molecules/properties', json={'smiles': smiles})
            self.assertEqual(result.status_code, 200)
            self.assertEqual(result.json()['dbe'], dbe)
        for smiles in ('[NH4+]', 'CCO.O', 'O=P(O)(O)O'):
            result = self.client.post('/api/molecules/properties', json={'smiles': smiles})
            self.assertIsNone(result.json()['dbe'])
        for smiles, feature, expected in [('F/C=C/F', 'stereo_e', 'e'),
                                           ('F/C=C\\F', 'stereo_z', 'z')]:
            result = self.client.post('/api/molecules/properties', json={'smiles': smiles}).json()
            self.assertEqual(result['double_bond_stereo'][expected], 1)
            molfile = Chem.MolToMolBlock(Chem.MolFromSmiles(smiles))
            highlight = self.client.post('/api/molecules/highlight',
                                         json={'molfile': molfile, 'feature': feature})
            self.assertEqual(highlight.status_code, 200)
            self.assertEqual(len(highlight.json()['bond_indices']), 1)

    def test_reaction_preview_is_rxn(self):
        response = self.client.post('/api/reactions/preview', json={'smirks': '[C:1]=[O:2]>>[C:1]-[O:2]'})
        self.assertEqual(response.status_code, 200)
        self.assertIn('$RXN', response.json()['rxn_block'])
        preview = rdChemReactions.ReactionFromRxnBlock(response.json()['rxn_block'])
        self.assertIsNotNone(preview)
        self.assertTrue(all(atom.GetAtomMapNum() == 0
                            for template in (*preview.GetReactants(), *preview.GetProducts())
                            for atom in template.GetAtoms()))

    def test_reaction_center_follows_atom_maps(self):
        smirks = '[C:1](=[O:2])[OX2:3][#6:4]>>[C:1](=[O:2])[OH].[OH:3][#6:4]'
        preview = self.client.post('/api/reactions/preview', json={'smirks': smirks}).json()
        center = preview['center']
        # Reactant atoms 0-3, product atoms 4-6 (acid) and 7-8 (alcohol).
        self.assertEqual(center['atom_symbols'], ['C', 'O', 'O', 'C', 'C', 'O', 'O', 'O', 'C'])
        self.assertEqual(center['reactant_atoms'], [0, 2])
        self.assertEqual(center['reactant_bonds'], [1])
        self.assertEqual(center['product_atoms'], [4, 6])
        self.assertEqual(center['product_bonds'], [4])
        self.assertEqual(center['changed_bonds'], [])
        self.assertEqual(preview['changes'], {'broken': ['C–O'], 'formed': ['C–O'], 'changed': []})
        reduction = self.client.post('/api/reactions/preview', json={'smirks': '[C:1]=[O:2]>>[C:1]-[O:2]'}).json()
        self.assertEqual(reduction['center']['changed_bonds'], [0, 1])
        self.assertEqual(reduction['changes']['changed'], ['C=O → C–O'])
        ionised = self.client.post('/api/reactions/preview', json={'smirks': '[C:1](=[O:2])[OH:3]>>[C:1](=[O:2])[O-:3]'}).json()
        self.assertEqual(ionised['changes']['changed'], ['O → O⁻'])
        self.assertEqual(ionised['center']['reactant_atoms'], [2])

    def test_leaving_group_bonds_are_drawn_but_not_listed(self):
        smirks = '[C:1](=[O:2])[CX4:3][C](=O)[OH]>>[C:1](=[O:2])[C:3]'
        preview = self.client.post('/api/reactions/preview', json={'smirks': smirks}).json()
        self.assertEqual(preview['changes']['broken'], ['C–C'])
        self.assertEqual(len(preview['center']['reactant_bonds']), 3)
        halide = self.client.post('/api/reactions/validate', json={'smirks': '[CX4:1][Cl,Br,I]>>[C:1][OH]'}).json()
        self.assertEqual(halide['changes'], {'broken': ['C–X'], 'formed': ['C–O'], 'changed': []})

    def test_reaction_library_rules_run_on_their_examples(self):
        response = self.client.get('/api/reactions/library')
        self.assertEqual(response.status_code, 200)
        payload = response.json()
        library = payload['reactions']
        self.assertGreaterEqual(len(library), 168)
        self.assertEqual(len({rule['id'] for rule in library}), len(library))
        self.assertEqual(len(payload['categories']), 6)
        concept_ids = {concept['id'] for concept in self.client.get('/api/reactions/concepts').json()}
        for rule in library:
            with self.subTest(rule=rule['id']):
                self.assertTrue(rule['example_products'], 'rule produced nothing from its example')
                changes = rule['changes']
                self.assertTrue(changes['broken'] or changes['formed'] or changes['changed'])
                self.assertIn(rule['category'], payload['categories'])
                self.assertIn(rule['stress'], payload['stresses'])
                self.assertIn(rule['topic'], payload['topics'])
                self.assertTrue(rule['concepts'], 'rule links to no concept')
                for concept in rule['concepts']:
                    self.assertIn(concept, concept_ids)
                for field in ('name', 'transformation', 'conditions', 'description'):
                    self.assertTrue(rule[field].strip(), f'{field} is empty')
        by_id = {rule['id']: rule for rule in library}
        self.assertEqual(by_id['ester_hydrolysis']['example_products'], 'CC(=O)O.O=C(O)c1ccccc1O')
        self.assertEqual(by_id['nitro_reduction']['example_products'], 'Nc1ccccc1')
        self.assertEqual(by_id['diels_alder']['example_products'], 'O=C1OC(=O)C2CC=CCC12')
        # Markovnikov and anti-Markovnikov additions must differ on the same alkene.
        self.assertEqual(by_id['alkene_hydration']['example_products'], 'CC(C)O')
        self.assertEqual(by_id['hydroboration_oxidation']['example_products'], 'CCCO')
        self.assertEqual(by_id['alkyne_hydration']['example_products'], 'CC(C)=O')
        self.assertEqual(by_id['alkyne_hydroboration']['example_products'], 'CCC=O')
        self.assertEqual(by_id['benzylic_oxidation']['example_products'], 'O=C(O)c1ccccc1')
        self.assertEqual(by_id['claisen_condensation']['example_products'], 'CCOC(=O)CC(C)=O.CCO')

    def _apply(self, rule_id: str, reactants: str) -> list[str]:
        rule = next(rule for rule in self.client.get('/api/reactions/library').json()['reactions']
                    if rule['id'] == rule_id)
        response = self.client.post('/api/reactions/apply', json={'reactants': reactants, 'smirks': rule['smirks']})
        self.assertEqual(response.status_code, 200)
        return sorted(outcome['products'] for result in response.json() for outcome in result['outcomes'])

    def test_rules_that_over_match_say_what_they_over_match(self):
        """The SMIRKS stay plain, so a rule that can fire on the wrong group must say so."""
        library = {rule['id']: rule for rule in self.client.get('/api/reactions/library').json()['reactions']}
        for rule_id, wrong_group in (('williamson_ether', 'carboxylic acid'),
                                     ('halide_to_alcohol', 'chloroform'), ('friedel_crafts_acylation', 'nitrobenzene')):
            with self.subTest(rule=rule_id):
                caveat = library[rule_id]['caveat']
                self.assertTrue(caveat.strip(), 'rule over-matches but declares nothing')
                self.assertIn(wrong_group.split()[-1], caveat.lower())

    def test_mechanism_audit_excludes_counterexample_substrates(self):
        """Net templates must not suggest these documented wrong reaction families."""
        rules = {rule['id']: rule for rule in self.client.get('/api/reactions/library').json()['reactions']}
        counterexamples = (
            ('aldose_reduction', 'CN(C)C=O', 0),  # formamide, not an aldose
            ('aldose_oxidation', 'COC=O', 0),  # formate ester
            ('hofmann_elimination', 'CC[N+](=O)[O-]', 0),  # nitro, not ammonium
            ('alcohol_dehydration', 'CCO', 0),  # primary alcohol, not E1
            ('amide_dehydration', 'NC(N)=O', 0),  # urea, not carboxamide
            ('amide_dehydration', 'COC(N)=O', 0),  # carbamate
            ('grignard_formation', 'CC(=O)Cl', 0),  # acyl halide
            ('claisen_condensation', 'CCOC(=O)C(C)C', 1),  # one alpha H only
        )
        for rule_id, smiles, template_index in counterexamples:
            with self.subTest(rule=rule_id, substrate=smiles):
                reaction = rdChemReactions.ReactionFromSmarts(rules[rule_id]['smirks'])
                self.assertFalse(Chem.MolFromSmiles(smiles).HasSubstructMatch(
                    reaction.GetReactantTemplate(template_index)))
        for rule_id, example in (
            ('epoxide_amine_opening', 'CC1CO1.CN'),
            ('epoxide_grignard', 'CC1CO1.C[Mg]Br'),
        ):
            with self.subTest(rule=rule_id):
                reaction = rdChemReactions.ReactionFromSmarts(rules[rule_id]['smirks'])
                products = reaction.RunReactants(tuple(Chem.MolFromSmiles(part) for part in example.split('.')))
                self.assertEqual(len(products), 1, 'terminal epoxide should have one attack site')

    def test_mechanism_audit_classifies_representative_routes(self):
        rules = {rule['id']: rule for rule in self.client.get('/api/reactions/library').json()['reactions']}
        expected = {
            'nitrile_hydration': 'nitrile_addition',
            'benzylic_oxidation': 'redox_transfer',
            'thiol_to_disulfide': 'redox_transfer',
            'sandmeyer': 'catalytic_cycle',
            'enol_ether_hydrolysis': 'electrophilic_addition',
            'aldose_oxidation': 'redox_transfer',
            'photo_2_2_cycloaddition': 'photochemical',
            'amide_dehydration': 'amide_dehydration',
            'gilman_coupling': 'organocuprate_coupling',
        }
        for rule_id, mechanism_class in expected.items():
            with self.subTest(rule=rule_id):
                self.assertEqual(rules[rule_id]['mechanism_class'], mechanism_class)

    def test_every_rule_cites_a_source(self):
        for rule in self.client.get('/api/reactions/library').json()['reactions']:
            with self.subTest(rule=rule['id']):
                self.assertTrue(rule['source_title'].strip())
                self.assertTrue(rule['source_url'].startswith('https://'))
                if not rule['textbook']:
                    self.assertNotIn('wikipedia.org', rule['source_url'])

    def test_rules_still_fire_on_their_own_group(self):
        must_fire = [
            ('ether_autoxidation', 'CCOCC', 'CCOC(C)OO'),
            ('ether_autoxidation', 'C1COCCO1', 'OOC1COCCO1'),
            ('alpha_halogenation', 'CC(C)=O', 'CC(=O)CBr'),
            ('grignard_addition', 'CC(C)=O.C[Mg]Br', 'CC(C)(C)O'),
            ('grignard_addition', 'CC=O.C[Mg]Br', 'CC(C)O'),
            ('grignard_ester', 'CC(=O)OC.C[Mg]Br.C[Mg]Br', 'CC(C)(C)O.CO'),
            ('grignard_ester', 'CCOC(=O)c1ccccc1.CC[Mg]Br.CC[Mg]Br', 'CCC(O)(CC)c1ccccc1.CCO'),
            ('williamson_ether', 'CCO.CBr', 'CCOC'),
            ('halide_to_alcohol', 'CCBr', 'CCO'),
            ('friedel_crafts_acylation', 'c1ccccc1.CC(=O)Cl', 'CC(=O)c1ccccc1'),
        ]
        for rule_id, reactants, expected in must_fire:
            with self.subTest(rule=rule_id):
                self.assertIn(expected, self._apply(rule_id, reactants))

    def test_rules_match_only_their_own_functional_group(self):
        """Each rule names one functional group; neighbouring groups that look alike must not match."""
        must_not_fire = [
            ('ester_hydrolysis', 'COC(=O)NC'), ('ester_hydrolysis', 'COC(=O)OC'), ('ester_hydrolysis', 'CC(=O)OC(C)=O'),
            ('amide_hydrolysis', 'CNC(=O)NC'), ('amide_hydrolysis', 'COC(=O)NC'),
            ('imine_formation', 'CC(=O)Cl.CN'), ('carbonyl_reduction', 'O=C=O'),
            ('wittig_reaction', 'CC(=O)OC.C=P(c1ccccc1)(c1ccccc1)c1ccccc1'),
            ('aldol_addition', 'CC(=O)OC.CC=O'), ('alpha_halogenation', 'CC(=O)O'), ('alpha_halogenation', 'CC(=O)OC'),
            ('ether_autoxidation', 'CCOC(C)=O'),
        ]
        for rule_id, reactants in must_not_fire:
            with self.subTest(rule=rule_id, reactants=reactants):
                self.assertEqual(self._apply(rule_id, reactants), [])
        self.assertEqual(self._apply('urea_hydrolysis', 'CNC(=O)NC'), ['CN.O=C=O.CN'])
        self.assertEqual(self._apply('grignard_formation', 'CCCl'), ['C[CH2][Mg][Cl]'])
        self.assertEqual(self._apply('haloform_reaction', 'CC(C)=O'), ['CC(=O)O.IC(I)I'])
        self.assertEqual(self._apply('nazarov_cyclization', 'C=CC(=O)C=C'), ['O=C1C=CCC1'])

    def test_cutting_a_ring_bond_opens_the_ring_into_one_molecule(self):
        """A rule written as A.B on the product side must not copy the rest of a ring into both halves."""
        self.assertEqual(self._apply('ester_hydrolysis', 'O=C1CCCO1'), ['O=C(O)CCCO'])
        self.assertEqual(self._apply('amide_hydrolysis', 'O=C1CCCN1'), ['NCCCC(=O)O'])
        self.assertEqual(self._apply('ozonolysis', 'C1=CCCCC1'), ['O=CCCCCC=O'])
        # Open chains still fall apart into two molecules.
        self.assertEqual(self._apply('ester_hydrolysis', 'CC(=O)OCC'), ['CC(=O)O.CCO'])

    def test_map_carries_mechanism_foundations_and_priority_orders(self):
        """Each mechanism type sits on the map with ordered ladders, and every rule belongs to one."""
        foundations = self.client.get('/api/reactions/map-data').json()['foundations']
        classes = {item['id']: item for item in foundations['classes']}
        self.assertEqual(len(classes), 21)
        self.assertEqual(sum(len(item['rules']) for item in classes.values()), 168)
        for item in classes.values():
            with self.subTest(mechanism=item['id']):
                self.assertIn(item['family'], foundations['families'])
                self.assertGreaterEqual(len(item['priorities']), 3)
                for ladder in item['priorities']:
                    self.assertTrue(ladder['label'] and ladder['note'] and ladder['order'])
                    self.assertIn(ladder['kind'], ('order', 'sequence', 'cases'))
        # SNAr's leaving-group order is the reverse of SN2's, which is the point of showing both.
        def ladder(mechanism, label):
            return next(item['order'] for item in classes[mechanism]['priorities'] if item['label'].startswith(label))
        self.assertTrue(ladder('snar', 'Leaving group')[0].startswith('F'))
        self.assertIn('I⁻', ladder('sn2', 'Leaving group')[0])
        self.assertEqual(ladder('acyl_substitution', 'Acyl derivative')[0], 'acid chloride')
        svg = self.client.get('/api/reactions/map').text
        self.assertEqual(svg.count('class="foundation"'), 21)
        self.assertIn('Mechanism foundations and priority orders', svg)

    def test_smirks_guide_examples(self):
        """The SMIRKS guide in the reaction panel quotes these exact results; keep them true."""
        def run(smirks, reactants):
            response = self.client.post('/api/reactions/apply', json={'reactants': reactants, 'smirks': smirks})
            self.assertEqual(response.status_code, 200)
            return sorted(outcome['products'] for result in response.json() for outcome in result['outcomes'])
        lactonise = '([OH:1][CX4:4].[C:2](=[O:3])[OH])>>[C:2](=[O:3])[O:1][C:4]'
        open_ester = '[C:1](=[O:2])[O:3][CX4:4]>>[C:1](=[O:2])[OH].[OH:3][C:4]'
        cases = [('[CX3:1]=[O:2]>>[C:1][OH:2]', 'CC=O', ['CCO']),
                 ('[CH3:1][Br:2].[OH2:3]>>[CH3:1][OH:3].[Br:2]', 'CBr.O', ['CO.Br']),
                 # Without parentheses the two pieces must be two molecules.
                 ('[OH:1][CX4:4].[C:2](=[O:3])[OH]>>[C:2](=[O:3])[O:1][C:4]', 'OCCCC(=O)O', []),
                 (lactonise, 'OCCCC(=O)O', ['O=C1CCCO1']),
                 (lactonise, 'CCO.CC(=O)O', ['CCOC(C)=O']),
                 (open_ester, 'O=C1CCCO1', ['O=C(O)CCCO']),
                 (open_ester, 'CC(=O)OCC', ['CC(=O)O.CCO']),
                 ('[C:1]=[C:2][C:3]=[C:4].[C:5]=[C:6]>>[C:1]1[C:2]=[C:3][C:4][C:5][C:6]1', 'C=CC=C.C=C', ['C1=CCCCC1'])]
        for smirks, reactants, expected in cases:
            with self.subTest(smirks=smirks, reactants=reactants):
                self.assertEqual(run(smirks, reactants), expected)

    def test_similar_reactions_share_bond_changes(self):
        """A hand-written lactonisation should find the esterifications, and say which bonds they share."""
        response = self.client.post('/api/reactions/similar', json={
            'smirks': '([OH:1][CX4:4].[C:2](=[O:3])[OH])>>[C:2](=[O:3])[O:1][C:4]'})
        self.assertEqual(response.status_code, 200)
        similar = response.json()
        self.assertLessEqual(len(similar), 5)
        self.assertIn('fischer_esterification', [item['id'] for item in similar])
        self.assertIn('Formed C–O', similar[0]['shared'])
        self.assertEqual([item['score'] for item in similar], sorted((item['score'] for item in similar), reverse=True))
        # A library rule is never listed as similar to itself.
        library = self.client.get('/api/reactions/library').json()['reactions']
        rule = next(item for item in library if item['id'] == 'ester_hydrolysis')
        others = self.client.post('/api/reactions/similar', json={'smirks': rule['smirks']}).json()
        self.assertNotIn('ester_hydrolysis', [item['id'] for item in others])
        self.assertEqual(self.client.post('/api/reactions/similar', json={'smirks': 'not a rule'}).status_code, 422)

    def test_grignard_adds_once_only_to_aldehydes_and_ketones(self):
        """An ester takes two equivalents, so the single-addition rule must not offer a product for it."""
        for reactants in ('CC(=O)OC.C[Mg]Br', 'CC(=O)O.C[Mg]Br', 'CC(N)=O.C[Mg]Br'):
            with self.subTest(reactants=reactants):
                self.assertEqual(self._apply('grignard_addition', reactants), [])
        # An acid has no alkoxy group to lose, so the double-addition rule leaves it alone too.
        self.assertEqual(self._apply('grignard_ester', 'CC(=O)O.C[Mg]Br.C[Mg]Br'), [])

    def test_regiochemistry_of_alkene_additions(self):
        """Markovnikov and anti-Markovnikov must disagree, and internal alkenes must work."""
        self.assertEqual(self._apply('alkene_hydration', 'CC=C'), ['CC(C)O'])
        self.assertEqual(self._apply('hydroboration_oxidation', 'CC=C'), ['CCCO'])
        # A trisubstituted alkene puts the OH on the more substituted carbon.
        self.assertEqual(self._apply('alkene_hydration', 'CC=C(C)C'), ['CCC(C)(C)O'])
        # Internal alkenes were missed by the earlier terminal-only pattern.
        self.assertEqual(self._apply('alkene_hydrohalogenation', 'CC=CC'), ['CCC(C)Br'])
        # Ethylene and tetrasubstituted alkenes were missed by the H-count pattern.
        self.assertEqual(self._apply('alkene_hydrohalogenation', 'C=C'), ['CCBr'])
        self.assertEqual(self._apply('alkene_hydrohalogenation', 'CC(C)=C(C)C'), ['CC(C)C(C)(C)Br'])
        self.assertEqual(self._apply('hydroboration_oxidation', 'CC(C)=C'), ['CC(C)CO'])
        self.assertEqual(self._apply('alkyne_hydration', 'CC#C'), ['CC(C)=O'])
        self.assertEqual(self._apply('alkyne_hydroboration', 'CC#C'), ['CCC=O'])

    def test_rules_that_cannot_model_everything_say_so(self):
        """Stereochemistry and ring directing effects are not carried by these SMIRKS."""
        library = {rule['id']: rule for rule in self.client.get('/api/reactions/library').json()['reactions']}
        for rule_id in ('alkyne_lindlar', 'epoxidation', 'alkene_halogenation', 'diels_alder',
                        'aromatic_nitration', 'friedel_crafts_alkylation', 'dehydrohalogenation'):
            with self.subTest(rule=rule_id):
                self.assertTrue(library[rule_id]['caveat'].strip(), 'rule needs a caveat')
        # Ring substitution offers every free position because directing effects are not modelled.
        self.assertEqual(len(self._apply('aromatic_nitration', 'Oc1ccccc1')), 3)

    def test_every_rule_draws_its_example(self):
        """Figures are generated from the rule's own example, so no rule can be left without one."""
        rules = self.client.get('/api/reactions/library').json()['reactions']
        for rule in rules:
            with self.subTest(rule=rule['id']):
                response = self.client.get(f"/api/reactions/{rule['id']}/image")
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.headers['content-type'], 'image/svg+xml')
                body = response.text
                self.assertIn('<svg', body)
                self.assertGreater(len(body), 1000, 'drawing looks empty')
        self.assertEqual(self.client.get('/api/reactions/not_a_rule/image').status_code, 404)

    def test_every_rule_has_a_mechanism_built_from_known_steps(self):
        """Each rule explains itself as a sequence of the few recurring mechanism steps."""
        data = self.client.get('/api/reactions/library').json()
        known = {element['id'] for element in data['elements']}
        groups = {group['id'] for group in data['groups']}
        families = {family['id'] for family in data['families']}
        self.assertTrue(data['mechanism_source'].strip())
        for element in data['elements']:
            with self.subTest(element=element['id']):
                for field in ('title', 'summary', 'use_when', 'source'):
                    self.assertTrue(element[field].strip(), field)
        for group in data['groups']:
            self.assertIn(group['family'], families)
        for rule in data['reactions']:
            with self.subTest(rule=rule['id']):
                self.assertTrue(rule['mechanism'], 'rule has no mechanism')
                self.assertIn(rule['from_group'], groups)
                self.assertIn(rule['to_group'], groups)
                for step in rule['mechanism']:
                    self.assertIn(step['element'], known)
                    self.assertTrue(step['text'].strip())
        # Every group on the map is reachable: it is named by at least one rule.
        named = {rule['from_group'] for rule in data['reactions']} | {rule['to_group'] for rule in data['reactions']}
        self.assertEqual(named, groups)

    def test_every_rule_names_one_mechanism_class(self):
        """SN2, SN1, E2 and the rest are what tie unrelated-looking rules together."""
        data = self.client.get('/api/reactions/library').json()
        classes = {item['id']: item for item in data['classes']}
        families = set(data['class_families'])
        elements = {element['id'] for element in data['elements']}
        for item in data['classes']:
            with self.subTest(mechanism_class=item['id']):
                for field in ('title', 'summary', 'rate', 'substrate', 'stereochemistry', 'recognise', 'source'):
                    self.assertTrue(item[field].strip(), field)
                self.assertIn(item['family'], families)
                self.assertTrue(set(item['steps']) <= elements)
        for rule in data['reactions']:
            self.assertIn(rule['mechanism_class'], classes)
        # Every class earns its place: none is left without a rule.
        used = {rule['mechanism_class'] for rule in data['reactions']}
        self.assertEqual(used, set(classes))
        # The classic pairs must not be muddled with each other.
        by_id = {rule['id']: rule['mechanism_class'] for rule in data['reactions']}
        self.assertEqual(by_id['halide_to_nitrile'], 'sn2')
        self.assertEqual(by_id['tosylation'], 'alcohol_activation')
        self.assertEqual(by_id['dehydrohalogenation'], 'e2')
        self.assertEqual(by_id['alcohol_dehydration'], 'e1')
        self.assertEqual(by_id['acetal_hydrolysis'], 'sn1')
        self.assertEqual(by_id['aromatic_nitration'], 'eas')
        self.assertEqual(by_id['ester_hydrolysis'], 'acyl_substitution')
        self.assertEqual(by_id['grignard_addition'], 'carbonyl_addition')
        self.assertEqual(by_id['radical_halogenation'], 'radical_chain')
        self.assertEqual(by_id['diels_alder'], 'pericyclic')
        self.assertEqual(by_id['suzuki_coupling'], 'catalytic_cycle')

    def test_snar_example_uses_methoxide_and_yields_neutral_ether(self):
        rules = {rule['id']: rule for rule in self.client.get('/api/reactions/library').json()['reactions']}
        rule = rules['snar']
        self.assertIn('C[O-]', rule['example'])
        reaction = rdChemReactions.ReactionFromSmarts(rule['smirks'])
        reactants = tuple(Chem.MolFromSmiles(smiles) for smiles in rule['example'].split('.'))
        products = reaction.RunReactants(reactants)
        self.assertTrue(products)
        self.assertIn('COc1ccc([N+](=O)[O-])cc1', {Chem.MolToSmiles(product[0]) for product in products})

    def test_map_data_matches_the_drawn_map(self):
        """The picture and the clickable map read the same layout, so they cannot drift apart."""
        data = self.client.get('/api/reactions/map-data').json()
        library = self.client.get('/api/reactions/library').json()
        self.assertEqual(len(data['nodes']), len(library['groups']))
        pairs = {(rule['from_group'], rule['to_group']) for rule in library['reactions']}
        self.assertEqual(len(data['edges']), len(pairs))
        self.assertEqual(sum(len(edge['rules']) for edge in data['edges']), len(library['reactions']))
        svg = self.client.get('/api/reactions/map').text
        for edge in data['edges']:
            self.assertIn(f'd="{edge["path"]}"', svg)
        for node in data['nodes']:
            self.assertIn(f'x="{node["x"]}" y="{node["y"]}"', svg)
        # A node's badge counts the rules that leave it.
        starts = {node['id']: node['out'] for node in data['nodes']}
        for rule_id, count in starts.items():
            self.assertEqual(count, sum(1 for rule in library['reactions'] if rule['from_group'] == rule_id))

    def test_reaction_map_draws_every_rule(self):
        response = self.client.get('/api/reactions/map')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers['content-type'], 'image/svg+xml')
        svg = response.text
        self.assertTrue(svg.startswith('<svg'))
        library = self.client.get('/api/reactions/library').json()
        for group in library['groups']:
            self.assertIn(f'data-group="{group["id"]}"', svg)
        # Arrows are bundled by group pair, so the map holds one path per pair.
        pairs = {(rule['from_group'], rule['to_group']) for rule in library['reactions']}
        self.assertEqual(svg.count('class="edge"'), len(pairs))
        for rule in library['reactions']:
            self.assertIn(escape(rule['name']), svg)

    def test_every_concept_is_linked_and_complete(self):
        concepts = self.client.get('/api/reactions/concepts').json()
        self.assertGreaterEqual(len(concepts), 14)
        self.assertEqual(len({concept['id'] for concept in concepts}), len(concepts))
        linked = {name for rule in self.client.get('/api/reactions/library').json()['reactions']
                  for name in rule['concepts']}
        for concept in concepts:
            with self.subTest(concept=concept['id']):
                self.assertTrue(concept['title'].strip())
                self.assertTrue(concept['summary'].strip())
                self.assertGreaterEqual(len(concept['body']), 2)
                self.assertTrue(all(paragraph.strip() for paragraph in concept['body']))
                self.assertTrue(concept['examples'])
                self.assertIn(concept['id'], linked, 'concept is not referenced by any rule')

    def test_apply_library_to_drawn_molecule(self):
        response = self.client.post('/api/reactions/apply', json={'reactants': 'CC(=O)Oc1ccccc1C(=O)O'})
        self.assertEqual(response.status_code, 200)
        results = {result['rule_id']: result for result in response.json()}
        self.assertIn('ester_hydrolysis', results)
        self.assertNotIn('keto_enol', results)  # esters are not enolised by this rule
        outcome = results['ester_hydrolysis']['outcomes'][0]
        self.assertEqual(outcome['products'], 'CC(=O)O.O=C(O)c1ccccc1O')
        center = outcome['center']
        symbols = center['atom_symbols']
        # The acyl carbon and the ester oxygen of aspirin are the reacting atoms.
        self.assertEqual(center['reactant_atoms'], [1, 3])
        self.assertEqual([symbols[index] for index in center['reactant_atoms']], ['C', 'O'])
        self.assertEqual(len(center['reactant_bonds']), 1)
        self.assertEqual(sorted(symbols[index] for index in center['product_atoms']), ['C', 'O', 'O'])
        self.assertIn('$RXN', outcome['rxn_block'])

    def test_apply_single_rule_and_two_reactant_rules(self):
        ester = self.client.post('/api/reactions/apply', json={
            'reactants': 'CC(=O)O.CCO',
            'smirks': '[C:1](=[O:2])[OH].[OH:3][CX4:4]>>[C:1](=[O:2])[O:3][C:4]'}).json()
        self.assertEqual(ester[0]['rule_id'], 'fischer_esterification')
        self.assertEqual(ester[0]['outcomes'][0]['products'], 'CCOC(C)=O')
        # A one-molecule input never satisfies a two-reactant rule.
        alone = self.client.post('/api/reactions/apply', json={'reactants': 'CC(=O)O'}).json()
        self.assertNotIn('fischer_esterification', {result['rule_id'] for result in alone})
        custom = self.client.post('/api/reactions/apply', json={'reactants': 'CCO', 'smirks': '[C:1]=[O:2]>>[C:1]-[O:2]'}).json()
        self.assertEqual(custom[0]['name'], 'Current rule')
        self.assertEqual(custom[0]['outcomes'], [])
        invalid = self.client.post('/api/reactions/apply', json={'reactants': 'C('})
        self.assertEqual(invalid.status_code, 422)

    def test_highlight_returns_drawing_atom_indices(self):
        benzene = Chem.MolToMolBlock(Chem.MolFromSmiles('c1ccccc1O'))
        response = self.client.post('/api/molecules/highlight', json={'molfile': benzene, 'feature': 'aromatic_rings'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['atom_indices'], list(range(6)))
        self.assertEqual(len(response.json()['bond_indices']), 6)
        hetero = self.client.post('/api/molecules/highlight', json={'molfile': benzene, 'feature': 'heteroatoms'})
        self.assertEqual(hetero.json()['atom_indices'], [6])

    def test_functional_groups_count_and_highlight(self):
        smiles = 'CC(=O)N'
        properties = self.client.post('/api/molecules/properties', json={'smiles': smiles}).json()
        self.assertEqual(properties['functional_groups']['fg_amide'], 1)
        self.assertEqual(properties['functional_groups']['fg_carbonyl'], 1)
        self.assertEqual(properties['functional_groups']['fg_amine'], 0)
        molfile = Chem.MolToMolBlock(Chem.MolFromSmiles(smiles))
        highlight = self.client.post('/api/molecules/highlight', json={'molfile': molfile, 'feature': 'fg_amide'})
        self.assertEqual(highlight.status_code, 200)
        self.assertEqual(highlight.json()['atom_indices'], [1, 2, 3])
        aspirin = self.client.post('/api/molecules/properties', json={'smiles': 'CC(=O)Oc1ccccc1C(=O)O'}).json()
        self.assertEqual(aspirin['functional_groups']['fg_ester'], 1)
        self.assertEqual(aspirin['functional_groups']['fg_carboxylic_acid'], 1)
        self.assertEqual(aspirin['functional_groups']['fg_carbonyl'], 2)
        self.assertEqual(aspirin['functional_groups']['fg_hydroxyl'], 0)
        self.assertEqual(self.client.post('/api/molecules/properties', json={'smiles': 'CCO'}).json()['functional_groups']['fg_hydroxyl'], 1)
        nitro = self.client.post('/api/molecules/properties', json={'smiles': 'O=[N+]([O-])c1ccccc1'}).json()
        self.assertEqual(nitro['functional_groups']['fg_nitro'], 1)
        self.assertEqual(nitro['functional_groups']['fg_amine'], 0)
        phosphate = self.client.post('/api/molecules/properties', json={'smiles': 'COP(=O)(O)O'}).json()
        self.assertEqual(phosphate['functional_groups']['fg_phosphate'], 1)

    def test_curated_functional_groups_have_matches(self):
        samples = {
            'fg_hydroxyl': 'CCO', 'fg_phenol': 'Oc1ccccc1', 'fg_ether': 'COC',
            'fg_carbonyl': 'CC=O', 'fg_aldehyde': 'C=O', 'fg_ketone': 'CC(=O)C',
            'fg_amine': 'CCN', 'fg_amide': 'CC(=O)N',
            'fg_carbonyl_nitrogen': 'COC(=O)N', 'fg_carbamic_acid': 'NC(=O)O',
            'fg_carboxylic_acid': 'CC(=O)O', 'fg_carboxylate': 'CC(=O)[O-]',
            'fg_ester': 'CC(=O)OC', 'fg_carbamate': 'COC(=O)N',
            'fg_carbonate': 'COC(=O)OC', 'fg_anhydride': 'CC(=O)OC(=O)C',
            'fg_acyl_halide': 'CC(=O)Cl', 'fg_thioester': 'CC(=O)SC',
            'fg_other_carbonyl': 'CC(=O)P(C)C', 'fg_nitrile': 'CC#N',
            'fg_imine': 'CC=NC',
            'fg_nitro': 'O=[N+]([O-])c1ccccc1', 'fg_halide': 'CCCl',
            'fg_thiol': 'CCS', 'fg_thioether': 'CSC', 'fg_sulfoxide': 'CS(C)=O',
            'fg_sulfonamide': 'CS(=O)(=O)N', 'fg_sulfone': 'CS(=O)(=O)C',
            'fg_phosphate': 'COP(=O)(O)O', 'fg_phosphonate': 'CP(=O)(O)O',
            'fg_alkene': 'C=CC', 'fg_alkyne': 'CC#C',
        }
        for feature, smiles in samples.items():
            with self.subTest(feature=feature):
                properties = self.client.post('/api/molecules/properties', json={'smiles': smiles}).json()
                self.assertEqual(properties['functional_groups'][feature], 1)
                molfile = Chem.MolToMolBlock(Chem.MolFromSmiles(smiles))
                result = self.client.post('/api/molecules/highlight',
                                          json={'molfile': molfile, 'feature': feature}).json()
                self.assertTrue(result['atom_indices'])

    def test_overlapping_group_patterns_are_classified_once(self):
        samples = {
            'COC(=O)N': {'fg_carbamate': 1, 'fg_ester': 0, 'fg_amide': 0,
                         'fg_carbonyl_nitrogen': 1, 'fg_carbonyl': 1},
            'COC(=O)OC': {'fg_carbonate': 1, 'fg_ester': 0, 'fg_carbonyl': 1},
            'COC(=O)O': {'fg_carbonate': 1, 'fg_ester': 0,
                          'fg_carboxylic_acid': 0, 'fg_carbonyl': 1},
            'COC(=O)[O-]': {'fg_carbonate': 1, 'fg_ester': 0,
                            'fg_carboxylate': 0, 'fg_carbonyl': 1},
            'CC(=O)OC(=O)C': {'fg_anhydride': 1, 'fg_ester': 0, 'fg_carbonyl': 2},
            'CC(=O)Cl': {'fg_acyl_halide': 1, 'fg_halide': 0, 'fg_carbonyl': 1},
            'ClC(Cl)=O': {'fg_acyl_halide': 1, 'fg_halide': 0, 'fg_carbonyl': 1},
            'NC(=O)N': {'fg_amide': 1, 'fg_carbonyl_nitrogen': 1,
                        'fg_carbonyl': 1, 'fg_amine': 0},
            'NS(=O)(=O)N': {'fg_sulfonamide': 1, 'fg_amine': 0},
            'NC(=O)O': {'fg_carbamic_acid': 1, 'fg_carboxylic_acid': 0,
                        'fg_amide': 0, 'fg_carbonyl_nitrogen': 1, 'fg_carbonyl': 1},
            'NC(=O)Cl': {'fg_acyl_halide': 1, 'fg_amide': 0, 'fg_halide': 0},
            'CC(=O)[O-]': {'fg_carboxylate': 1, 'fg_carboxylic_acid': 0,
                           'fg_other_carbonyl': 0, 'fg_carbonyl': 1},
            'CC(=O)SC': {'fg_thioester': 1, 'fg_thioether': 0,
                          'fg_other_carbonyl': 0, 'fg_carbonyl': 1},
            'C=O': {'fg_aldehyde': 1, 'fg_other_carbonyl': 0, 'fg_carbonyl': 1},
            'NC=O': {'fg_aldehyde': 0, 'fg_amide': 1, 'fg_carbonyl': 1},
            'COP(=O)([O-])[O-]': {'fg_phosphate': 1},
            'NP(=O)(OC)OC': {'fg_amine': 0},
            'NC(=N)N': {'fg_amine': 0},
            'NC(=S)C': {'fg_amine': 0},
            'Cn1c(=O)c2c(ncn2C)n(C)c1=O': {'fg_carbonyl': 2, 'fg_amide': 2,
                                            'fg_other_carbonyl': 0},
            'O=c1cc[nH]c(=O)[nH]1': {'fg_carbonyl': 2, 'fg_amide': 2},
            'C[S+](C)[O-]': {'fg_sulfoxide': 1, 'fg_sulfone': 0,
                             'fg_thioether': 0},
            'CS(C)=O': {'fg_sulfoxide': 1, 'fg_sulfone': 0,
                        'fg_thioether': 0},
            'CS(=O)(=O)C': {'fg_sulfoxide': 0, 'fg_sulfone': 1},
            'CP(=O)(OC)OC': {'fg_phosphonate': 1, 'fg_phosphate': 0},
            'CP(=O)([O-])[O-]': {'fg_phosphonate': 1, 'fg_phosphate': 0},
            'COP(=O)(O)O': {'fg_phosphonate': 0, 'fg_phosphate': 1},
            'CP(=O)(C)O': {'fg_phosphonate': 0, 'fg_phosphate': 0},
            'CC=NC': {'fg_imine': 1, 'fg_amine': 0},
            'CC(=N)N': {'fg_imine': 0},
            'CC=NO': {'fg_imine': 0},
            'CC=NN': {'fg_imine': 0},
            'CC#N': {'fg_imine': 0, 'fg_nitrile': 1},
            'CC(=O)OC': {'fg_ester': 1, 'fg_carbamate': 0, 'fg_carbonate': 0},
            'CC(=O)N': {'fg_amide': 1, 'fg_carbamate': 0},
            'Oc1ccccc1': {'fg_phenol': 1, 'fg_hydroxyl': 0, 'fg_ether': 0},
        }
        for smiles, expected in samples.items():
            with self.subTest(smiles=smiles):
                groups = self.client.post('/api/molecules/properties', json={'smiles': smiles}).json()['functional_groups']
                for feature, count in expected.items():
                    self.assertEqual(groups[feature], count, feature)
                molfile = Chem.MolToMolBlock(Chem.MolFromSmiles(smiles))
                for feature, count in expected.items():
                    highlighted = self.client.post('/api/molecules/highlight',
                                                   json={'molfile': molfile, 'feature': feature}).json()
                    self.assertEqual(bool(highlighted['atom_indices']), count > 0, feature)
                if smiles == 'NC(=O)N':
                    self.assertEqual(self.client.post('/api/molecules/highlight',
                                     json={'molfile': molfile, 'feature': 'fg_amide'}).json()['atom_indices'],
                                     [0, 1, 2, 3])
                if smiles == 'NS(=O)(=O)N':
                    self.assertEqual(self.client.post('/api/molecules/highlight',
                                     json={'molfile': molfile, 'feature': 'fg_sulfonamide'}).json()['atom_indices'],
                                     [0, 1, 2, 3, 4])

    def test_explicit_hydrogen_highlight_agrees_with_group_count(self):
        for smiles, feature in [('C=O', 'fg_aldehyde'),
                                ('OC=O', 'fg_carboxylic_acid'),
                                ('[O-]C=O', 'fg_carboxylate')]:
            with self.subTest(smiles=smiles):
                molecule = Chem.AddHs(Chem.MolFromSmiles(smiles))
                AllChem.Compute2DCoords(molecule)
                count = self.client.post('/api/molecules/properties',
                                         json={'smiles': smiles}).json()['functional_groups'][feature]
                highlighted = self.client.post('/api/molecules/highlight',
                                               json={'molfile': Chem.MolToMolBlock(molecule),
                                                     'feature': feature}).json()
                self.assertEqual(count, 1)
                self.assertTrue(highlighted['atom_indices'])

    def test_stereocenter_counts_and_highlight(self):
        assigned = 'N[C@@](C)(O)F'
        properties = self.client.post('/api/molecules/properties', json={'smiles': assigned}).json()
        self.assertEqual(properties['stereocenters']['r'] + properties['stereocenters']['s'], 1)
        label = 'stereo_r' if properties['stereocenters']['r'] else 'stereo_s'
        molfile = Chem.MolToMolBlock(Chem.MolFromSmiles(assigned))
        result = self.client.post('/api/molecules/highlight', json={'molfile': molfile, 'feature': label}).json()
        self.assertEqual(result['atom_indices'], [1])
        unassigned = self.client.post('/api/molecules/properties', json={'smiles': 'NC(C)(O)F'}).json()
        self.assertEqual(unassigned['stereocenters']['unassigned'], 1)

    def test_ring_types_count_and_highlight(self):
        pyridine = self.client.post('/api/molecules/properties', json={'smiles': 'c1ccncc1'}).json()
        self.assertEqual(pyridine['heterocycle_count'], 1)
        self.assertEqual(pyridine['ring_count'], 1)
        cyclohexane = 'C1CCCCC1'
        properties = self.client.post('/api/molecules/properties', json={'smiles': cyclohexane}).json()
        self.assertEqual(properties['saturated_ring_count'], 1)
        molfile = Chem.MolToMolBlock(Chem.MolFromSmiles(cyclohexane))
        highlight = self.client.post('/api/molecules/highlight', json={'molfile': molfile, 'feature': 'saturated_rings'})
        self.assertEqual(highlight.status_code, 200)
        self.assertEqual(highlight.json()['atom_indices'], list(range(6)))

    def test_scaffold_smiles_and_highlight(self):
        aspirin = 'CC(=O)Oc1ccccc1C(=O)O'
        properties = self.client.post('/api/molecules/properties', json={'smiles': aspirin}).json()
        self.assertEqual(properties['scaffold_smiles'], 'c1ccccc1')
        molfile = Chem.MolToMolBlock(Chem.MolFromSmiles(aspirin))
        highlight = self.client.post('/api/molecules/highlight', json={'molfile': molfile, 'feature': 'core_scaffold'})
        self.assertEqual(highlight.status_code, 200)
        self.assertEqual(len(highlight.json()['atom_indices']), 6)
        self.assertEqual(len(highlight.json()['bond_indices']), 6)
        acyclic = self.client.post('/api/molecules/properties', json={'smiles': 'CCO'}).json()
        self.assertEqual(acyclic['scaffold_smiles'], '')

    def test_smiles_atom_order_maps_to_drawing_atom_order(self):
        molecule = Chem.MolFromSmiles('CCO')
        drawing = Chem.RenumberAtoms(molecule, [2, 1, 0])
        molfile = Chem.MolToMolBlock(drawing)
        response = self.client.post('/api/molecules/atom-mapping', json={'molfile': molfile, 'smiles': 'CCO'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['drawing_indices'], [2, 1, 0])
        mismatch = self.client.post('/api/molecules/atom-mapping', json={'molfile': molfile, 'smiles': 'CCN'})
        self.assertEqual(mismatch.status_code, 422)

    def test_reaction_rule(self):
        response = self.client.post('/api/reactions/validate', json={'smirks': '[C:1]=[O:2]>>[C:1]-[O:2]'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['reactant_templates'], 1)
        invalid = self.client.post('/api/reactions/validate', json={'smirks': 'CCO'})
        self.assertEqual(invalid.status_code, 422)


if __name__ == '__main__':
    unittest.main()
