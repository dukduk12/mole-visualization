import unittest
from fastapi.testclient import TestClient
from app.main import app


class ChemistryApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_properties_and_invalid_smiles(self):
        valid = self.client.post('/api/molecules/properties', json={'smiles': 'CCO'})
        self.assertEqual(valid.status_code, 200)
        self.assertEqual(valid.json()['formula'], 'C2H6O')
        self.assertEqual(valid.json()['canonical_smiles'], 'CCO')
        invalid = self.client.post('/api/molecules/properties', json={'smiles': 'C('})
        self.assertEqual(invalid.status_code, 422)

    def test_conformer_has_3d_coordinates(self):
        response = self.client.post('/api/molecules/conformer', json={'smiles': 'CCO'})
        self.assertEqual(response.status_code, 200)
        self.assertIn('V2000', response.json()['mol_block'])

    def test_reaction_rule(self):
        response = self.client.post('/api/reactions/validate', json={'smirks': '[C:1]=[O:2]>>[C:1]-[O:2]'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['reactant_templates'], 1)
        invalid = self.client.post('/api/reactions/validate', json={'smirks': 'CCO'})
        self.assertEqual(invalid.status_code, 422)


if __name__ == '__main__':
    unittest.main()
