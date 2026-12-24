import unittest
from fastapi.testclient import TestClient
from rdkit import Chem
from rdkit.Chem import rdChemReactions
from app.main import app


class ChemistryApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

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

    def test_reaction_preview_is_rxn(self):
        response = self.client.post('/api/reactions/preview', json={'smirks': '[C:1]=[O:2]>>[C:1]-[O:2]'})
        self.assertEqual(response.status_code, 200)
        self.assertIn('$RXN', response.json()['rxn_block'])
        preview = rdChemReactions.ReactionFromRxnBlock(response.json()['rxn_block'])
        self.assertIsNotNone(preview)
        self.assertTrue(all(atom.GetAtomMapNum() == 0
                            for template in (*preview.GetReactants(), *preview.GetProducts())
                            for atom in template.GetAtoms()))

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
            'fg_carbonyl': 'CC=O', 'fg_aldehyde': 'CC=O', 'fg_ketone': 'CC(=O)C',
            'fg_amine': 'CCN', 'fg_amide': 'CC(=O)N', 'fg_carboxylic_acid': 'CC(=O)O',
            'fg_ester': 'CC(=O)OC', 'fg_nitrile': 'CC#N',
            'fg_nitro': 'O=[N+]([O-])c1ccccc1', 'fg_halide': 'CCCl',
            'fg_thiol': 'CCS', 'fg_thioether': 'CSC',
            'fg_sulfonamide': 'CS(=O)(=O)N', 'fg_sulfone': 'CS(=O)(=O)C',
            'fg_phosphate': 'COP(=O)(O)O', 'fg_alkene': 'C=CC', 'fg_alkyne': 'CC#C',
        }
        for feature, smiles in samples.items():
            with self.subTest(feature=feature):
                properties = self.client.post('/api/molecules/properties', json={'smiles': smiles}).json()
                self.assertEqual(properties['functional_groups'][feature], 1)
                molfile = Chem.MolToMolBlock(Chem.MolFromSmiles(smiles))
                result = self.client.post('/api/molecules/highlight',
                                          json={'molfile': molfile, 'feature': feature}).json()
                self.assertTrue(result['atom_indices'])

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
