import unittest

from fastapi.testclient import TestClient

from app.main import app


class InorganicProfileTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def profile(self, smiles):
        response = self.client.post('/api/molecules/properties', json={'smiles': smiles})
        self.assertEqual(response.status_code, 200)
        return response.json()['inorganic_profile']

    def test_ions_and_salts_include_neutral_ionic_pairs(self):
        salt = self.profile('[Na+].[Cl-]')
        self.assertEqual(salt['category'], 'ion')
        self.assertEqual(salt['net_charge'], 0)
        self.assertEqual(salt['charged_atom_count'], 2)
        self.assertEqual(salt['ionic_component_count'], 2)
        self.assertEqual(salt['fragment_count'], 2)
        self.assertEqual(salt['metal_symbols'], ['Na'])
        self.assertEqual(self.profile('[Fe+2]')['category'], 'ion')

    def test_coordination_requires_explicit_metal_ligand_bonds(self):
        complex_profile = self.profile('[NH3]->[Cu+2]<-[NH3]')
        self.assertEqual(complex_profile['category'], 'coordination')
        self.assertEqual(complex_profile['coordination_center_count'], 1)
        self.assertEqual(complex_profile['coordination_bond_count'], 2)
        self.assertEqual(complex_profile['net_charge'], 2)
        self.assertEqual(self.profile('[Co+3].N.N.N.N.N.N')['category'], 'ion')
        self.assertEqual(self.profile('[Co+3].N.N.N.N.N.N')['coordination_bond_count'], 0)
        self.assertEqual(self.profile('[Na]Cl')['coordination_bond_count'], 0)

    def test_neutral_inorganic_and_organic_remain_distinct(self):
        self.assertEqual(self.profile('O=P(O)(O)O')['category'], 'molecular')
        self.assertEqual(self.profile('O=C=O')['category'], 'molecular')
        self.assertEqual(self.profile('CCO')['category'], 'organic')
        nitrobenzene = self.profile('O=[N+]([O-])c1ccccc1')
        self.assertEqual(nitrobenzene['category'], 'organic')
        self.assertEqual(nitrobenzene['ionic_component_count'], 0)

    def test_smiles_never_claims_a_crystal_phase(self):
        for smiles in ('[Na+].[Cl-]', '[NH3]->[Cu+2]<-[NH3]', 'O=C=O', 'CCO'):
            with self.subTest(smiles=smiles):
                self.assertEqual(self.profile(smiles)['solid_state'], 'unknown')


if __name__ == '__main__':
    unittest.main()
