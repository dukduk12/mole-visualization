import unittest

from fastapi.testclient import TestClient

from app.main import app


OCTAHEDRAL = '''7
Fe with six donors
Fe 0 0 0
N 2 0 0
N -2 0 0
N 0 2 0
N 0 -2 0
N 0 0 2
N 0 0 -2
'''
SQUARE_PLANAR = '''5
Pt with four chlorides
Pt 0 0 0
Cl 2.3 0 0
Cl -2.3 0 0
Cl 0 2.3 0
Cl 0 -2.3 0
'''
TETRAHEDRAL = '''5
Zn with four chlorides
Zn 0 0 0
Cl 1.3 1.3 1.3
Cl 1.3 -1.3 -1.3
Cl -1.3 1.3 -1.3
Cl -1.3 -1.3 1.3
'''
TRIGONAL_PRISMATIC = '''7
Fe with two triangular ligand faces
Fe 0 0 0
N 1.5 0 1.299
N -0.75 1.299 1.299
N -0.75 -1.299 1.299
N 1.5 0 -1.299
N -0.75 1.299 -1.299
N -0.75 -1.299 -1.299
'''


class CoordinationGeometryTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def analyze(self, xyz):
        response = self.client.post('/api/molecules/coordination-geometry', json={'xyz': xyz})
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()['centers']

    def test_common_coordination_shapes(self):
        cases = ((OCTAHEDRAL, 'Octahedral-like', 6),
                 (SQUARE_PLANAR, 'Square planar-like', 4),
                 (TETRAHEDRAL, 'Tetrahedral-like', 4),
                 (TRIGONAL_PRISMATIC, 'Trigonal prismatic-like', 6))
        for xyz, expected, count in cases:
            with self.subTest(expected=expected):
                centers = self.analyze(xyz)
                self.assertEqual(len(centers), 1)
                self.assertEqual(centers[0]['coordination_number'], count)
                self.assertEqual(centers[0]['geometry'], expected)
                self.assertLess(centers[0]['angular_deviation_deg'], 0.1)
                self.assertEqual(len(centers[0]['donor_atoms']), count)

    def test_distorted_octahedron_and_unsupported_shell(self):
        distorted = OCTAHEDRAL.replace('N 2 0 0', 'N 1.9 0.3 0')
        center = self.analyze(distorted)[0]
        self.assertEqual(center['geometry'], 'Octahedral-like')
        self.assertGreater(center['angular_deviation_deg'], 0)
        one_donor = '2\nOnly one ligand\nFe 0 0 0\nN 2 0 0\n'
        self.assertEqual(self.analyze(one_donor)[0]['geometry'], 'Unassigned')
        distant_atom = OCTAHEDRAL.replace('7\n', '8\n', 1) + 'N 8 0 0\n'
        self.assertEqual(self.analyze(distant_atom)[0]['coordination_number'], 6)
        planar_six = OCTAHEDRAL.replace('N 0 0 2', 'N 1.4 1.4 0').replace(
            'N 0 0 -2', 'N -1.4 -1.4 0')
        self.assertEqual(self.analyze(planar_six)[0]['geometry'], 'Unassigned')

    def test_xyz_input_is_validated_and_metals_are_required(self):
        for xyz in ('nonsense', '2\nBad\nFe 0 0 0\nN 2 0 0\nN 1 0 0',
                    '2\nBad\nFe 0 0 0\nN nan 0 0',
                    '2\nBad\nFe 0 0 0\nXx 2 0 0'):
            with self.subTest(xyz=xyz):
                response = self.client.post('/api/molecules/coordination-geometry', json={'xyz': xyz})
                self.assertEqual(response.status_code, 422)
        self.assertEqual(self.analyze('2\nNo metal\nO 0 0 0\nH 1 0 0\n'), [])


if __name__ == '__main__':
    unittest.main()
