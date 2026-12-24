import json
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from rdkit import Chem


class PubChemNameLookup:
    URL = 'https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/smiles/property/IUPACName,InChIKey/JSON'

    def iupac_name(self, smiles: str) -> dict | None:
        molecule = Chem.MolFromSmiles(smiles)
        expected_key = Chem.MolToInchiKey(molecule)
        request = Request(
            self.URL,
            data=urlencode({'smiles': smiles}).encode('utf-8'),
            headers={'Content-Type': 'application/x-www-form-urlencoded',
                     'User-Agent': 'MoleStudio/1.0 (PubChem on-demand name lookup)'},
        )
        try:
            with urlopen(request, timeout=10) as response:
                records = json.load(response).get('PropertyTable', {}).get('Properties', [])
        except HTTPError as exc:
            if exc.code == 404:
                return None
            raise RuntimeError('PubChem name lookup is unavailable. Try again later.') from exc
        except (URLError, TimeoutError, ValueError, KeyError) as exc:
            raise RuntimeError('PubChem name lookup is unavailable. Try again later.') from exc

        for record in records:
            if record.get('InChIKey') != expected_key:
                continue
            name, cid = record.get('IUPACName'), record.get('CID')
            if isinstance(name, str) and name and isinstance(cid, int):
                return {'name': name, 'cid': cid,
                        'url': f'https://pubchem.ncbi.nlm.nih.gov/compound/{cid}'}
        return None
