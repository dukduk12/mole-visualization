import unittest
from pathlib import Path

from fastapi.testclient import TestClient
from rdkit import Chem

from app.infrastructure.inorganic_structure import analyze_structure
from app.main import app


EXAMPLES = Path(__file__).resolve().parents[2] / 'frontend' / 'public' / 'examples'


def molblock(symbols, positions, bonds):
    builder = Chem.RWMol()
    for symbol in symbols:
        builder.AddAtom(Chem.Atom(symbol))
    for first, second in bonds:
        builder.AddBond(first, second, Chem.BondType.SINGLE)
    molecule = builder.GetMol()
    conf = Chem.Conformer(len(symbols))
    conf.Set3D(True)
    for index, position in enumerate(positions):
        conf.SetAtomPosition(index, position)
    molecule.AddConformer(conf)
    return Chem.MolToMolBlock(molecule)


class InorganicStructureTests(unittest.TestCase):
    def test_xyz_octahedral_geometry_and_distances(self):
        xyz = '7\nideal CoN6\nCo 0 0 0\nN 2 0 0\nN -2 0 0\nN 0 2 0\nN 0 -2 0\nN 0 0 2\nN 0 0 -2'
        result = analyze_structure(xyz, 'xyz')
        center = result['centers'][0]
        self.assertEqual(center['geometry'], 'Octahedral-like')
        self.assertEqual(center['coordination_number'], 6)
        self.assertEqual(center['angular_deviation_deg'], 0)
        self.assertEqual(len(center['distances']), 6)
        self.assertIsNone(center['isomer'])

    def test_sdf_ligands_and_cis_trans(self):
        content = (EXAMPLES / 'idealized-cisplatin.sdf').read_text(encoding='utf-8')
        cis = analyze_structure(content, 'sdf')
        self.assertEqual(cis['centers'][0]['isomer']['label'], 'cis')
        self.assertEqual(cis['atoms'][1]['ligand'], 'NH3')
        self.assertEqual(sum(bond['kind'] == 'covalent' for bond in cis['bonds']), 6)
        molecule = Chem.MolFromMolBlock(content, sanitize=False, removeHs=False)
        conf = molecule.GetConformer()
        conf.SetAtomPosition(2, (-2, 0, 0))
        conf.SetAtomPosition(3, (0, 2.3, 0))
        trans = analyze_structure(Chem.MolToMolBlock(molecule), 'sdf')
        self.assertEqual(trans['centers'][0]['isomer']['label'], 'trans')

    def test_mol2_bonds_are_read(self):
        mol2 = '''@<TRIPOS>MOLECULE
Pt complex
5 4 0 0 0
SMALL
NO_CHARGES
@<TRIPOS>ATOM
1 Pt1 0 0 0 Pt 1 CMP 0
2 N1 2 0 0 N.3 1 CMP 0
3 N2 0 2 0 N.3 1 CMP 0
4 Cl1 -2.3 0 0 Cl 1 CMP 0
5 Cl2 0 -2.3 0 Cl 1 CMP 0
@<TRIPOS>BOND
1 1 2 1
2 1 3 1
3 1 4 1
4 1 5 1
'''
        result = analyze_structure(mol2, 'mol2')
        self.assertEqual(result['centers'][0]['geometry'], 'Square planar-like')
        self.assertEqual(result['centers'][0]['isomer']['label'], 'cis')

    def test_octahedral_fac_mer_labels(self):
        positions = [(2, 0, 0), (-2, 0, 0), (0, 2, 0), (0, -2, 0), (0, 0, 2), (0, 0, -2)]
        for n_indices, expected in [({0, 2, 4}, 'fac'), ({0, 1, 2}, 'mer')]:
            with self.subTest(expected=expected):
                rw = Chem.RWMol()
                rw.AddAtom(Chem.Atom('Co'))
                for index in range(6):
                    rw.AddAtom(Chem.Atom('N' if index in n_indices else 'Cl'))
                    rw.AddBond(0, index + 1, Chem.BondType.SINGLE)
                molecule = rw.GetMol()
                conf = Chem.Conformer(7)
                conf.Set3D(True)
                conf.SetAtomPosition(0, (0, 0, 0))
                for index, position in enumerate(positions, 1):
                    conf.SetAtomPosition(index, position)
                molecule.AddConformer(conf)
                result = analyze_structure(Chem.MolToMolBlock(molecule), 'sdf')
                self.assertEqual(result['centers'][0]['geometry'], 'Octahedral-like')
                self.assertEqual(result['centers'][0]['isomer']['label'], expected)

    def test_manual_donors_override_and_validation(self):
        xyz = '7\nideal CoN6\nCo 0 0 0\nN 2 0 0\nN -2 0 0\nN 0 2 0\nN 0 -2 0\nN 0 0 2\nN 0 0 -2'
        selected = analyze_structure(xyz, 'xyz', {'1': [2, 3, 4, 5]})
        center = selected['centers'][0]
        self.assertEqual(center['coordination_number'], 4)
        self.assertEqual(center['geometry'], 'Square planar-like')
        self.assertEqual(center['donor_source'], 'manual')
        self.assertEqual(len(selected['bonds']), 4)
        self.assertEqual(analyze_structure(xyz, 'xyz')['centers'][0]['coordination_number'], 6)
        with self.assertRaisesRegex(ValueError, 'distinct'):
            analyze_structure(xyz, 'xyz', {'1': [2, 2]})
        with self.assertRaisesRegex(ValueError, 'outside'):
            analyze_structure(xyz, 'xyz', {'1': [99]})

    def test_chelating_and_bridging_ligands(self):
        chelate = molblock(['Ni', 'N', 'N', 'C', 'C'],
                           [(0, 0, 0), (2, 0, 0), (0, 2, 0), (3, 1, 0), (1, 3, 0)],
                           [(0, 1), (0, 2), (1, 3), (3, 4), (4, 2)])
        result = analyze_structure(chelate, 'sdf')
        self.assertEqual(len(result['ligands']), 1)
        self.assertEqual(result['ligands'][0]['binding'], 'chelating')
        self.assertEqual(result['ligands'][0]['sites'], [{'metal': 1, 'donors': [2, 3]}])
        bridge = molblock(['Ni', 'Ni', 'O'], [(-2, 0, 0), (2, 0, 0), (0, 0, 0)], [(0, 2), (1, 2)])
        result = analyze_structure(bridge, 'sdf')
        self.assertEqual(result['ligands'][0]['binding'], 'bridging')
        self.assertEqual({site['metal'] for site in result['ligands'][0]['sites']}, {1, 2})

    def test_cif_expands_symmetry_and_periodic_neighbors(self):
        content = (EXAMPLES / 'nacl-rocksalt.cif').read_text(encoding='utf-8')
        crystal = analyze_structure(content, 'cif')
        self.assertEqual(crystal['cell']['space_group'], 'F m -3 m')
        self.assertEqual(crystal['centers'][0]['coordination_number'], 6)
        self.assertEqual(crystal['centers'][0]['geometry'], 'Octahedral-like')
        self.assertGreater(len(crystal['atoms']), 8)
        self.assertIsNone(crystal['centers'][0]['isomer'])

    def test_api_rejects_invalid_and_accepts_example(self):
        client = TestClient(app)
        bad = client.post('/api/molecules/inorganic-structure', json={'format': 'cif', 'content': 'not a cif'})
        self.assertEqual(bad.status_code, 422)
        good = client.post('/api/molecules/inorganic-structure', json={'format': 'sdf', 'content': (EXAMPLES / 'idealized-cisplatin.sdf').read_text(encoding='utf-8')})
        self.assertEqual(good.status_code, 200)
        self.assertEqual(good.json()['centers'][0]['isomer']['label'], 'cis')
        edited = client.post('/api/molecules/inorganic-structure', json={'format': 'sdf', 'content': (EXAMPLES / 'idealized-cisplatin.sdf').read_text(encoding='utf-8'), 'donor_overrides': {'1': [2, 3, 4]}})
        self.assertEqual(edited.status_code, 200)
        self.assertEqual(edited.json()['centers'][0]['coordination_number'], 3)


if __name__ == '__main__':
    unittest.main()
