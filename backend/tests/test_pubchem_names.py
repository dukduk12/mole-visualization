import io
import json
import unittest
from unittest.mock import patch
from urllib.error import HTTPError, URLError

from fastapi.testclient import TestClient
from rdkit import Chem

from app.main import app


class PubChemNameTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    @patch('app.infrastructure.pubchem_names.urlopen')
    def test_lookup_matches_structure_and_uses_post(self, urlopen):
        key = Chem.MolToInchiKey(Chem.MolFromSmiles('CCO'))
        payload = {'PropertyTable': {'Properties': [
            {'CID': 702, 'IUPACName': 'ethanol', 'InChIKey': key}]}}
        urlopen.return_value.__enter__.return_value = io.BytesIO(json.dumps(payload).encode())
        response = self.client.post('/api/molecules/iupac-name', json={'smiles': 'OCC'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {'name': 'ethanol', 'cid': 702,
                                           'url': 'https://pubchem.ncbi.nlm.nih.gov/compound/702'})
        request = urlopen.call_args.args[0]
        self.assertEqual(request.get_method(), 'POST')
        self.assertIn(b'smiles=CCO', request.data)

    @patch('app.infrastructure.pubchem_names.urlopen')
    def test_different_structure_is_not_named(self, urlopen):
        payload = {'PropertyTable': {'Properties': [
            {'CID': 962, 'IUPACName': 'water', 'InChIKey': 'WRONG'}]}}
        urlopen.return_value.__enter__.return_value = io.BytesIO(json.dumps(payload).encode())
        response = self.client.post('/api/molecules/iupac-name', json={'smiles': 'CCO'})
        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.json())

    @patch('app.infrastructure.pubchem_names.urlopen')
    def test_missing_and_unavailable_are_distinct(self, urlopen):
        urlopen.side_effect = HTTPError('pubchem', 404, 'Not Found', {}, None)
        self.assertIsNone(self.client.post('/api/molecules/iupac-name', json={'smiles': 'CCO'}).json())
        urlopen.side_effect = URLError('offline')
        self.assertEqual(self.client.post('/api/molecules/iupac-name', json={'smiles': 'CCO'}).status_code, 503)
        urlopen.assert_called()
        self.assertEqual(self.client.post('/api/molecules/iupac-name', json={'smiles': 'C('}).status_code, 422)

    def test_qed_visibility_for_organic_and_inorganic_inputs(self):
        cases = {
            'CC(=O)Oc1ccccc1C(=O)O': True,
            'CCO': True,
            'O=C=O': False,
            'O=C([O-])[O-]': False,
            'O=P(O)(O)O': False,
            '[Na+].[Cl-]': False,
            '[Fe+2]': False,
            '[Co+3].N.N.N.N.N.N': False,
        }
        for smiles, applicable in cases.items():
            with self.subTest(smiles=smiles):
                response = self.client.post('/api/molecules/properties', json={'smiles': smiles})
                self.assertEqual(response.status_code, 200)
                self.assertIs(response.json()['qed_applicable'], applicable)


if __name__ == '__main__':
    unittest.main()
