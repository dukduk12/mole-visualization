import asyncio
import io
import json
import unittest
from threading import Event
from unittest.mock import Mock, patch
from urllib.error import HTTPError, URLError

from fastapi.testclient import TestClient
from rdkit import Chem

from app.api import molecule_routes
from app.api.rate_limits import POST_LIMITS
from app.application.name_lookup import CachedNameLookup, LookupLimitExceeded
from app.application.use_cases import MoleculeUseCases
from app.infrastructure.pubchem_names import PubChemNameLookup
from app.infrastructure.rdkit_chemistry import RdkitChemistry
from app.main import app


class PubChemNameTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app, client=(self._testMethodName, 50000))
        self.enterContext(patch.object(molecule_routes, 'service',
                                       MoleculeUseCases(RdkitChemistry(), PubChemNameLookup())))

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
        repeated = self.client.post('/api/molecules/iupac-name', json={'smiles': 'CCO'})
        self.assertEqual(repeated.json(), response.json())
        urlopen.assert_called_once()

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
        self.assertIsNone(self.client.post('/api/molecules/iupac-name', json={'smiles': 'CCO'}).json())
        urlopen.assert_called_once()
        with self.assertLogs('uvicorn.error.api', level='INFO') as logs:
            self.assertEqual(self.client.post('/api/molecules/iupac-name', json={'smiles': 'CCN'}).status_code, 503)
        self.assertIn('route=/api/molecules/iupac-name status=503', logs.output[0])
        self.assertEqual(self.client.post('/api/molecules/iupac-name', json={'smiles': 'CCN'}).status_code, 503)
        self.assertEqual(self.client.post('/api/molecules/iupac-name', json={'smiles': 'C('}).status_code, 422)
        self.assertEqual(urlopen.call_count, 3)

    @patch('app.infrastructure.pubchem_names.urlopen')
    def test_client_limit_rejects_even_cached_lookups(self, urlopen):
        urlopen.side_effect = HTTPError('pubchem', 404, 'Not Found', {}, None)
        for _ in range(POST_LIMITS['/api/molecules/iupac-name']):
            response = self.client.post('/api/molecules/iupac-name', json={'smiles': 'CCO'})
            self.assertEqual(response.status_code, 200)
        response = self.client.post('/api/molecules/iupac-name', json={'smiles': 'CCO'})
        self.assertEqual(response.status_code, 429)
        self.assertGreater(int(response.headers['Retry-After']), 0)
        urlopen.assert_called_once()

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


class CachedNameLookupTests(unittest.IsolatedAsyncioTestCase):
    async def test_simultaneous_equivalent_smiles_share_lookup_after_caller_cancels(self):
        loop = asyncio.get_running_loop()
        started = asyncio.Event()
        release = Event()
        result = {'name': 'ethanol', 'cid': 702}

        def fetch(smiles):
            loop.call_soon_threadsafe(started.set)
            if not release.wait(timeout=5):
                raise RuntimeError('Test did not release the upstream request')
            return result

        upstream = Mock()
        upstream.iupac_name.side_effect = fetch
        service = MoleculeUseCases(RdkitChemistry(), upstream)
        lookup = service.name_lookup
        original_lookup = lookup.iupac_name
        joining = asyncio.Event()

        async def join(smiles):
            joining.set()
            return await original_lookup(smiles)

        first = asyncio.create_task(service.iupac_name('OCC'))
        try:
            await asyncio.wait_for(started.wait(), timeout=5)
            first.cancel()
            with self.assertRaises(asyncio.CancelledError):
                await first
            with patch.object(lookup, 'MAX_CONCURRENT_CALLS', 1):
                with self.assertRaises(LookupLimitExceeded):
                    await service.iupac_name('CCN')
                with patch.object(lookup, 'iupac_name', join):
                    second = asyncio.create_task(service.iupac_name('CCO'))
                    await asyncio.wait_for(joining.wait(), timeout=5)
                    release.set()
                    self.assertEqual(await asyncio.wait_for(second, timeout=5), result)
        finally:
            release.set()
        upstream.iupac_name.assert_called_once_with('CCO')

    @patch('app.application.name_lookup.monotonic', return_value=0)
    async def test_upstream_rate_limit_and_cache_expiration(self, clock):
        upstream = Mock()
        upstream.iupac_name.return_value = None
        lookup = CachedNameLookup(upstream)
        for index in range(lookup.CALLS_PER_SECOND):
            await lookup.iupac_name(str(index))
        self.assertIsNone(await lookup.iupac_name('0'))
        with self.assertRaises(LookupLimitExceeded):
            await lookup.iupac_name('new')
        self.assertEqual(upstream.iupac_name.call_count, lookup.CALLS_PER_SECOND)

        clock.return_value = lookup.MISSING_TTL
        await lookup.iupac_name('0')
        self.assertEqual(upstream.iupac_name.call_count, lookup.CALLS_PER_SECOND + 1)


if __name__ == '__main__':
    unittest.main()
